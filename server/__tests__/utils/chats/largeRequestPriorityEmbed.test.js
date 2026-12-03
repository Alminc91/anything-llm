/* eslint-env jest, node */
// Priorität großer Anfragen über den echten Widget-Pfad
// (Spezifikation issues/priority-chatbot-vllm.md, Fassung 2b, AK-5):
// streamChatWithForEmbed mit echtem GenericOpenAiLLM, echtem Query-Rewriter
// und echtem Filter-Normalizer (KIE-480); nur der openai-Client, Datenbank
// und Vektorsuche sind gemockt. Flottenwerte: max_tokens 1024. Kleine
// Eingabe: kein priority bei Antwort, Rewrite und Filter; großer Kontext
// (über der Eingabegrenze, derzeit 48.000 Zeichen): die Antwort schickt
// priority 10.
// (Test-Gerüst wie genericOpenAiThinkingCallers.test.js)

jest.mock("../../../utils/AiProviders/modelMap", () => ({
  MODEL_MAP: { get: () => 128_000 },
}));
// Datenbank: keine Systemeinstellungen (Filter-Standard an), eine frühere
// Runde derselben Unterhaltung (damit der Rewriter läuft)
jest.mock("../../../utils/prisma", () => ({
  system_settings: { findFirst: jest.fn().mockResolvedValue(null) },
  embed_chats: { findMany: jest.fn().mockResolvedValue([]) },
}));
jest.mock("../../../models/embedChats", () => ({
  EmbedChats: {
    new: jest.fn().mockResolvedValue({ chat: { id: 42 }, message: null }),
    forEmbedByUser: jest.fn(),
    earlierPrompts: jest.fn().mockResolvedValue([]),
  },
}));
jest.mock("../../../models/workspace", () => ({
  Workspace: {
    _resolveVectorSearchMode: jest.fn().mockResolvedValue("default"),
  },
}));
jest.mock("../../../models/documents", () => ({
  Document: { where: jest.fn().mockResolvedValue([]) },
}));
jest.mock("../../../utils/helpers", () => ({
  getVectorDbClass: jest.fn(),
  getLLMProvider: jest.fn(),
}));
jest.mock("../../../utils/chats/index", () => ({
  chatPrompt: jest.fn().mockResolvedValue("System"),
  sourceIdentifier: jest.fn(),
}));
jest.mock("../../../utils/DocumentManager", () => ({
  DocumentManager: class {
    pinnedDocs() {
      return Promise.resolve([]);
    }
  },
}));
jest.mock("../../../utils/chats/courseInventory", () => ({
  courseInventoryGuard: jest.fn().mockResolvedValue(null),
}));
jest.mock("../../../utils/helpers/chat", () => ({
  fillSourceWindow: jest.fn(({ searchResults = [] }) => ({
    sources: searchResults,
    contextTexts: searchResults.map((s) => s.text),
  })),
  // Kompression ist hier nicht Gegenstand: Nachrichten unverändert weiter
  messageArrayCompressor: jest.fn(async (_llm, messageArray) => messageArray),
}));

const helpers = require("../../../utils/helpers");
const { EmbedChats } = require("../../../models/embedChats");
const { streamChatWithForEmbed } = require("../../../utils/chats/embed");
const {
  GenericOpenAiLLM,
} = require("../../../utils/AiProviders/genericOpenAi");

const {
  INPUT_LIMIT: LIMIT,
  formatChars,
} = require("../../helpers/largeRequestPriorityBody");

const PRIORITY_ENV = "GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY";
// Kontext mit 1.000 Zeichen über der Eingabegrenze
const LARGE_CONTEXT = LIMIT + 1_000;
const ENV_KEYS = [
  PRIORITY_ENV,
  "GENERIC_OPEN_AI_BASE_PATH",
  "GENERIC_OPEN_AI_MODEL_PREF",
  "GENERIC_OPEN_AI_MAX_TOKENS",
  "GENERIC_OPEN_AI_MODEL_TOKEN_LIMIT",
  "GENERIC_OPEN_AI_API_KEY",
  "GENERIC_OPEN_AI_ENABLE_THINKING",
  "GENERIC_OPENAI_STREAMING_DISABLED",
];
const savedEnv = {};

const REPLY = "Der Yogakurs beginnt am Montag um 18 Uhr.";
const REWRITTEN = "Wann beginnt der Yogakurs?";
const FILTER = '{"date_from":"today"}';
const SENTENCE = "Yoga für Anfänger, montags 18 Uhr, Raum 3, 10 Termine. ";

/** Kursdokument mit `chars` Zeichen (Fließtext, Token-Schätzung bleibt schnell). */
function courseText(chars) {
  return SENTENCE.repeat(Math.ceil(chars / SENTENCE.length)).slice(0, chars);
}

/** Echter Provider, nur der openai-Client ist gemockt. */
function makeConnector() {
  const llm = new GenericOpenAiLLM({
    embedTextInput: jest.fn(),
    embedChunks: jest.fn(),
  });
  const create = jest.fn((body) => {
    if (body.stream)
      return Promise.resolve({
        [Symbol.asyncIterator]: async function* () {
          yield { choices: [{ delta: { content: REPLY } }] };
          yield { choices: [{ delta: {}, finish_reason: "stop" }] };
        },
      });
    // Filter-Normalizer fragt mit Temperatur 0, der Rewriter mit 0,1
    const content = body.temperature === 0 ? FILTER : REWRITTEN;
    return Promise.resolve({
      choices: [{ message: { content }, finish_reason: "stop" }],
      usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 },
    });
  });
  llm.openai = { chat: { completions: { create } } };
  return { llm, create };
}

function makeEmbed() {
  return {
    id: 3,
    chat_mode: "chat",
    message_limit: 20,
    visual_config: JSON.stringify({ courseCards: "off" }),
    workspace: {
      id: 9,
      slug: "chatbot",
      messagesLimit: null,
      topN: 4,
      queryRewriteMode: "on",
    },
  };
}

/** Ein Widget-Chat; liefert die Bodies je Rolle (Antwort, Rewrite, Filter). */
async function runEmbedChat({ contextChars = 2_000 } = {}) {
  const { llm, create } = makeConnector();
  helpers.getLLMProvider.mockReturnValue(llm);
  let filters;
  helpers.getVectorDbClass.mockReturnValue({
    hasNamespace: jest.fn().mockResolvedValue(true),
    namespaceCount: jest.fn().mockResolvedValue(10),
    performSimilaritySearch: jest.fn(async ({ filtersPromise }) => {
      filters = await filtersPromise;
      const text = courseText(contextChars);
      return {
        contextTexts: [text],
        sources: [{ text, title: "Yoga" }],
        message: null,
      };
    }),
  });
  const log = [];
  const response = {
    locals: {},
    write: jest.fn((raw) => log.push(JSON.parse(raw.slice(6)))),
    on: jest.fn(),
    removeListener: jest.fn(),
  };
  await streamChatWithForEmbed(response, makeEmbed(), "und wann?", "sess", {
    conversationId: "conv",
    displayMode: "inline",
  });
  const text = log
    .filter((c) => c.type === "textResponseChunk")
    .map((c) => c.textResponse)
    .join("");
  const bodies = create.mock.calls.map(([body]) => body);
  return {
    text,
    filters,
    answer: bodies.filter((b) => b.stream === true),
    rewrite: bodies.filter((b) => !b.stream && b.temperature === 0.1),
    filter: bodies.filter((b) => !b.stream && b.temperature === 0),
    all: bodies,
  };
}

beforeAll(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterAll(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  console.log.mockRestore();
  console.warn.mockRestore();
  console.error.mockRestore();
});

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of ENV_KEYS) delete process.env[key];
  process.env.GENERIC_OPEN_AI_BASE_PATH = "http://litellm.invalid/v1";
  process.env.GENERIC_OPEN_AI_MODEL_PREF = "Chat1";
  process.env.GENERIC_OPEN_AI_MAX_TOKENS = "1024";
  process.env.GENERIC_OPEN_AI_MODEL_TOKEN_LIMIT = "131072";
  process.env.GENERIC_OPEN_AI_API_KEY = "test-key";
  // Eine frühere Runde derselben Unterhaltung: der Rewriter läuft
  EmbedChats.forEmbedByUser.mockResolvedValue([
    {
      id: 1,
      prompt: "Gibt es Yoga?",
      response: JSON.stringify({ text: "Ja, montags.", sources: [] }),
      session_id: "sess",
      conversation_id: "conv",
    },
  ]);
});

describe("AK-5: Widget-Pfad mit Flottenwerten (max_tokens 1024)", () => {
  test("Voraussetzung: Antwort, Rewrite und Filter laufen über den Provider", async () => {
    process.env[PRIORITY_ENV] = "10";
    const run = await runEmbedChat();
    expect(run.answer).toHaveLength(1);
    expect(run.rewrite).toHaveLength(1);
    expect(run.filter).toHaveLength(1);
    expect(run.all).toHaveLength(3);
    expect(run.filters?.stage).toBe("llm");
    expect(run.text).toBe(REPLY);
  });

  test("kleine Eingabe: kein priority bei Antwort, Rewrite und Filter", async () => {
    process.env[PRIORITY_ENV] = "10";
    const run = await runEmbedChat({ contextChars: 2_000 });
    for (const body of run.all) {
      expect(body.max_tokens).toBe(1024);
      expect(body).not.toHaveProperty("priority");
    }
    expect(run.text).toBe(REPLY);
  });

  test(`großer Kontext (über ${formatChars(LIMIT)} Zeichen): die Antwort schickt priority 10`, async () => {
    process.env[PRIORITY_ENV] = "10";
    const run = await runEmbedChat({ contextChars: LARGE_CONTEXT });
    const [answer] = run.answer;
    expect(answer.max_tokens).toBe(1024);
    expect(answer.priority).toBe(10);
    expect(typeof answer.priority).toBe("number");
    // Rewrite und Filter sehen den Kontext nicht: weiter klein
    for (const body of [...run.rewrite, ...run.filter])
      expect(body).not.toHaveProperty("priority");
    expect(run.text).toBe(REPLY);
  });

  test("Streaming aus: großer Kontext, Antwort über getChatCompletion mit priority", async () => {
    process.env[PRIORITY_ENV] = "10";
    process.env.GENERIC_OPENAI_STREAMING_DISABLED = "true";
    const run = await runEmbedChat({ contextChars: LARGE_CONTEXT });
    const answers = run.all.filter(
      (b) => b.temperature !== 0 && b.temperature !== 0.1
    );
    expect(answers).toHaveLength(1);
    expect(answers[0].priority).toBe(10);
  });

  test("NAK-1: ohne Variable auch bei großem Kontext kein priority", async () => {
    const run = await runEmbedChat({ contextChars: LARGE_CONTEXT });
    for (const body of run.all) expect(body).not.toHaveProperty("priority");
    expect(run.text).toBe(REPLY);
  });
});
