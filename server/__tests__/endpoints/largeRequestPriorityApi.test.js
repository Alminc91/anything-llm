/* eslint-env jest, node */
// Priorität großer Anfragen über die Entwickler-API
// (Spezifikation issues/priority-chatbot-vllm.md, Fassung 3, NAK-3, HC5):
// Ein `priority` im Body (flach am OpenAI-Endpunkt oder unter `llmOptions`)
// gelangt nie in den Provider-Body; nur die Regel „groß“ entscheidet.
// Echte Routen, echte Chat-Handler (OpenAICompatibleChat, ApiChatHandler),
// echte Optionsprüfung und echter GenericOpenAiLLM; gemockt sind nur
// Datenbank-Modelle, Vektorsuche und der openai-Client.
// (Routen-Gerüst wie llmRequestOptionsEndpoints.test.js, Handler-Gerüst wie
// utils/chats/llmRequestOptionsChats.test.js)

jest.mock("../../utils/AiProviders/modelMap", () => ({
  MODEL_MAP: { get: () => 128_000 },
}));
jest.mock("../../utils/prisma", () => ({}));
jest.mock("../../models/workspace", () => ({
  Workspace: {
    get: jest.fn(),
    _resolveVectorSearchMode: jest.fn().mockResolvedValue("default"),
  },
}));
jest.mock("../../models/workspaceThread", () => ({
  WorkspaceThread: { get: jest.fn() },
}));
jest.mock("../../models/workspaceChats", () => ({
  WorkspaceChats: {
    new: jest.fn().mockResolvedValue({ chat: { id: 42 } }),
    markThreadHistoryInvalidV2: jest.fn(),
  },
}));
jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn() },
}));
jest.mock("../../models/eventLogs", () => ({
  EventLogs: { logEvent: jest.fn() },
}));
jest.mock("../../utils/middleware/validApiKey", () => ({
  validApiKey: jest.fn(),
}));
jest.mock("../../utils/helpers", () => ({
  getLLMProvider: jest.fn(),
  getLLMProviderClass: jest.fn(),
  getBaseLLMProviderModel: jest.fn(),
  getEmbeddingEngineSelection: jest.fn(),
  getVectorDbClass: jest.fn(),
  getMessageLimitInfo: jest.fn(),
  getMessageLimitErrorText: jest.fn(),
  checkWorkspaceMessagesLimit: jest.fn(),
}));
jest.mock("../../utils/chats/index", () => ({
  chatPrompt: jest.fn().mockResolvedValue("System"),
  sourceIdentifier: jest.fn(),
  recentChatHistory: jest
    .fn()
    .mockResolvedValue({ rawHistory: [], chatHistory: [] }),
  grepAllSlashCommands: jest.fn(async (message) => message),
}));
jest.mock("../../utils/agents/ephemeral", () => ({
  EphemeralAgentHandler: { isAgentInvocation: () => false },
  EphemeralEventListener: class {},
}));
jest.mock("../../utils/collectorApi", () => ({ CollectorApi: class {} }));
jest.mock("../../utils/DocumentManager", () => ({
  DocumentManager: class {
    pinnedDocs() {
      return Promise.resolve([]);
    }
  },
}));
jest.mock("../../utils/helpers/chat/queryRewriter", () => ({
  rewriteQueryForSearch: jest.fn(async ({ userQuery }) => userQuery),
}));
jest.mock("../../utils/chats/courseInventory", () => ({
  courseInventoryGuard: jest.fn().mockResolvedValue(null),
}));
jest.mock("../../utils/chats/metadataFilterResolver", () => ({
  startMetadataFilterResolution: jest.fn(() => null),
}));
jest.mock("../../utils/helpers/chat", () => ({
  fillSourceWindow: jest.fn(() => ({ contextTexts: [], sources: [] })),
  messageArrayCompressor: jest.fn(async (_llm, messageArray) => messageArray),
}));
jest.mock("../../endpoints/utils", () => ({
  getModelTag: jest.fn(() => "test-model"),
  getAnythingLLMUserAgent: jest.fn(() => "AnythingLLM-Test"),
}));

const { Workspace } = require("../../models/workspace");
const helpers = require("../../utils/helpers");
const { GenericOpenAiLLM } = require("../../utils/AiProviders/genericOpenAi");
const { apiOpenAICompatibleEndpoints } = require("../../endpoints/api/openai");
const { apiWorkspaceEndpoints } = require("../../endpoints/api/workspace");

const { INPUT_LIMIT: LIMIT } = require("../helpers/largeRequestPriorityBody");

const PRIORITY_ENV = "GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY";
// Groß nur über die Eingabe (D11): eine Nachricht über der Eingabegrenze.
const LARGE_MESSAGE = "x".repeat(LIMIT + 1);
const ENV_KEYS = [
  PRIORITY_ENV,
  "GENERIC_OPEN_AI_BASE_PATH",
  "GENERIC_OPEN_AI_MODEL_PREF",
  "GENERIC_OPEN_AI_MAX_TOKENS",
  "GENERIC_OPEN_AI_MODEL_TOKEN_LIMIT",
  "GENERIC_OPEN_AI_API_KEY",
  "GENERIC_OPEN_AI_ENABLE_THINKING",
  "LLM_REQUEST_MAX_TOKENS_CEILING",
  "LLM_CHAT_TEMPLATE_KWARGS_ALLOWLIST",
];
const savedEnv = {};

const REPLY = "391";

function collectRoutes(register) {
  const routes = {};
  const app = new Proxy(
    {},
    {
      get:
        (_target, method) =>
        (path, ...handlers) => {
          routes[`${String(method).toUpperCase()} ${path}`] =
            handlers[handlers.length - 1];
        },
    }
  );
  register(app);
  return routes;
}

function mockResponse() {
  const res = {
    statusCode: 200,
    body: undefined,
    status: jest.fn((code) => {
      res.statusCode = code;
      return res;
    }),
    json: jest.fn((body) => {
      res.body = body;
      return res;
    }),
    end: jest.fn(() => res),
    setHeader: jest.fn(),
    flushHeaders: jest.fn(),
    write: jest.fn(),
    on: jest.fn(),
    removeListener: jest.fn(),
  };
  return res;
}

const openaiChat = collectRoutes(apiOpenAICompatibleEndpoints)[
  "POST /v1/openai/chat/completions"
];
const workspaceRoutes = collectRoutes(apiWorkspaceEndpoints);
const workspaceChat = workspaceRoutes["POST /v1/workspace/:slug/chat"];
const workspaceStreamChat =
  workspaceRoutes["POST /v1/workspace/:slug/stream-chat"];

let create;

/** Echter Provider, nur der openai-Client ist gemockt. */
function makeConnector() {
  const llm = new GenericOpenAiLLM({
    embedTextInput: jest.fn(),
    embedChunks: jest.fn(),
  });
  create = jest.fn((body) => {
    if (body.stream)
      return Promise.resolve({
        [Symbol.asyncIterator]: async function* () {
          yield { choices: [{ delta: { content: REPLY } }] };
          yield { choices: [{ delta: {}, finish_reason: "stop" }] };
        },
      });
    return Promise.resolve({
      choices: [{ message: { content: REPLY }, finish_reason: "stop" }],
      usage: { prompt_tokens: 10, completion_tokens: 1, total_tokens: 11 },
    });
  });
  llm.openai = { chat: { completions: { create } } };
  return llm;
}

/** Der eine Body, der an den Provider ging. */
function providerBody() {
  expect(create).toHaveBeenCalledTimes(1);
  return create.mock.calls[0][0];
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
  process.env[PRIORITY_ENV] = "10";
  const workspace = {
    id: 1,
    slug: "ws",
    name: "WS",
    chatMode: "chat",
    openAiTemp: 0.7,
    chatProvider: "generic-openai",
  };
  Workspace.get.mockResolvedValue(workspace);
  helpers.getLLMProvider.mockImplementation(() => makeConnector());
  helpers.getLLMProviderClass.mockReturnValue({
    promptWindowLimit: () => 131072,
  });
  helpers.getVectorDbClass.mockReturnValue({
    hasNamespace: jest.fn().mockResolvedValue(true),
    namespaceCount: jest.fn().mockResolvedValue(0),
    performSimilaritySearch: jest.fn(),
  });
  helpers.getMessageLimitInfo.mockResolvedValue({
    messageCount: 0,
    messagesLimit: null,
    contingent: "0/Unlimited",
  });
  helpers.checkWorkspaceMessagesLimit.mockResolvedValue({
    limitReached: false,
  });
});

describe("NAK-3: POST /v1/openai/chat/completions (Felder flach im Body)", () => {
  async function call(body) {
    const res = mockResponse();
    await openaiChat(
      {
        body: {
          model: "ws",
          messages: [{ role: "user", content: "Was ist 17*23?" }],
          ...body,
        },
      },
      res
    );
    expect(res.status).not.toHaveBeenCalledWith(400);
    expect(res.status).not.toHaveBeenCalledWith(500);
    return res;
  }

  test.each([-1000, -10, 0, "-10", 1000])(
    "kleine Anfrage mit priority %j: kein priority im Provider-Body",
    async (priority) => {
      await call({ priority, max_tokens: 1024 });
      const body = providerBody();
      expect(body.max_tokens).toBe(1024);
      expect(body).not.toHaveProperty("priority");
    }
  );

  test("Stream, kleine Anfrage mit priority -10: kein priority im Provider-Body", async () => {
    await call({ stream: true, priority: -10 });
    const body = providerBody();
    expect(body.stream).toBe(true);
    expect(body).not.toHaveProperty("priority");
  });

  test("D11: kleine Anfrage mit max_tokens 8192 und priority -10: kein priority", async () => {
    await call({ priority: -10, max_tokens: 8192 });
    const body = providerBody();
    expect(body.max_tokens).toBe(8192);
    expect(body).not.toHaveProperty("priority");
  });

  test("große Anfrage mit priority -10: die Regel setzt 10", async () => {
    await call({
      priority: -10,
      max_tokens: 1024,
      messages: [{ role: "user", content: LARGE_MESSAGE }],
    });
    const body = providerBody();
    expect(body.max_tokens).toBe(1024);
    expect(body.priority).toBe(10);
  });

  test("ohne Variable: priority des Aufrufers wird nie durchgereicht", async () => {
    delete process.env[PRIORITY_ENV];
    await call({
      priority: 5,
      max_tokens: 4096,
      messages: [{ role: "user", content: LARGE_MESSAGE }],
    });
    expect(providerBody()).not.toHaveProperty("priority");
  });
});

describe("NAK-3: POST /v1/workspace/:slug/chat (Optionen unter llmOptions)", () => {
  async function call(route, body) {
    const res = mockResponse();
    await route(
      {
        params: { slug: "ws" },
        body: { message: "Was ist 17*23?", mode: "chat", ...body },
      },
      res
    );
    expect(res.status).not.toHaveBeenCalledWith(400);
    expect(res.status).not.toHaveBeenCalledWith(500);
    return res;
  }

  test("kleine Anfrage mit llmOptions.priority -10: kein priority", async () => {
    await call(workspaceChat, { llmOptions: { priority: -10 } });
    const body = providerBody();
    expect(body.max_tokens).toBe(1024);
    expect(body).not.toHaveProperty("priority");
  });

  test("Stream, kleine Anfrage mit llmOptions.priority -10: kein priority", async () => {
    await call(workspaceStreamChat, { llmOptions: { priority: -10 } });
    const body = providerBody();
    expect(body.stream).toBe(true);
    expect(body).not.toHaveProperty("priority");
  });

  test("D11: kleine Anfrage mit llmOptions.max_tokens 8192: kein priority", async () => {
    await call(workspaceChat, {
      llmOptions: { priority: -10, max_tokens: 8192 },
    });
    const body = providerBody();
    expect(body.max_tokens).toBe(8192);
    expect(body).not.toHaveProperty("priority");
  });

  test("große Anfrage mit llmOptions.priority -10: die Regel setzt 10", async () => {
    await call(workspaceChat, {
      message: LARGE_MESSAGE,
      llmOptions: { priority: -10, max_tokens: 2048 },
    });
    const body = providerBody();
    expect(body.max_tokens).toBe(2048);
    expect(body.priority).toBe(10);
  });

  test("priority auf oberster Ebene des Bodys: kein priority", async () => {
    await call(workspaceChat, { priority: -10 });
    expect(providerBody()).not.toHaveProperty("priority");
  });
});
