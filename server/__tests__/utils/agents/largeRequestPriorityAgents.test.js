/* eslint-env jest, node */
// Priorität großer Anfragen per GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY bei
// Agenten (Spezifikation issues/priority-chatbot-vllm.md, Fassung 3, AK-4,
// AK-4b, NAK-1, NAK-5): aibitat-Provider generic-openai und litellm (Chat
// und Stream) sowie der LangChain-Weg (LangChainChatModel, summarize.js).
// Der openai-Client wird gemockt; geprüft wird der Body, der an
// `chat.completions.create` geht. Nach D11 zählt nur die Eingabe.

jest.mock("../../../models/systemPromptVariables");
jest.mock("../../../models/systemSettings");

const { ChatOpenAI } = require("@langchain/openai");
const Provider = require("../../../utils/agents/aibitat/providers/ai-provider");
const GenericOpenAiProvider = require("../../../utils/agents/aibitat/providers/genericOpenAi");
const LiteLLMProvider = require("../../../utils/agents/aibitat/providers/litellm");
const {
  summarizeContent,
} = require("../../../utils/agents/aibitat/utils/summarize");
const {
  expectSentBody,
  INPUT_LIMIT: LIMIT,
  formatChars,
} = require("../../helpers/largeRequestPriorityBody");

const PRIORITY_ENV = "GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY";
const ENV_KEYS = [
  PRIORITY_ENV,
  "GENERIC_OPEN_AI_BASE_PATH",
  "GENERIC_OPEN_AI_MAX_TOKENS",
  "GENERIC_OPEN_AI_API_KEY",
  "GENERIC_OPENAI_STREAMING_DISABLED",
  "LITE_LLM_BASE_PATH",
  "LITE_LLM_MODEL_PREF",
  "LITE_LLM_API_KEY",
  "OPENAI_API_KEY",
];
const savedEnv = {};

// Fließtext statt eines wiederholten Zeichens (Token-Schätzung bleibt schnell)
const SENTENCE = "Der Yogakurs beginnt am Montag um 18 Uhr im Raum 3. ";
/** Text mit genau `chars` Zeichen. */
function text(chars) {
  return SENTENCE.repeat(Math.ceil(chars / SENTENCE.length)).slice(0, chars);
}

const SMALL = [{ role: "user", content: "Wann beginnt der Kurs?" }];
const LARGE = [{ role: "user", content: text(LIMIT + 1) }];
const EXACT = [{ role: "user", content: text(LIMIT) }];
// Absätze mit mehr Zeichen als die Grenze (für summarize in einem Aufruf)
const PARAGRAPH = "Absatz.\n\n";
const LARGE_PARAGRAPHS = PARAGRAPH.repeat(
  Math.ceil((LIMIT + 1) / PARAGRAPH.length)
);

/** Gemockter create; `reply` ist ein Text oder eine Funktion des Bodys. */
function mockCreate(reply = "Am Montag.") {
  return jest.fn((body) => {
    const content = typeof reply === "function" ? reply(body) : reply;
    if (body.stream)
      return Promise.resolve({
        [Symbol.asyncIterator]: async function* () {
          yield { choices: [{ delta: { content } }] };
          yield { choices: [{ delta: {}, finish_reason: "stop" }] };
        },
      });
    return Promise.resolve({
      choices: [{ message: { content }, finish_reason: "stop" }],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });
  });
}

/** Agenten-Provider mit gemocktem Client. */
function withClient(provider) {
  const create = mockCreate();
  provider._client = { chat: { completions: { create } } };
  provider.providerLog = () => {};
  return { provider, create };
}

/** Chat (#handleFunctionCallChat) und Stream (#handleFunctionCallStream). */
async function agentBodies(makeProvider, messages) {
  const chat = withClient(makeProvider());
  await chat.provider.complete(messages, []);
  const stream = withClient(makeProvider());
  await stream.provider.stream(messages, [], null);
  expect(chat.create).toHaveBeenCalledTimes(1);
  expect(stream.create).toHaveBeenCalledTimes(1);
  return {
    chat: chat.create.mock.calls[0][0],
    stream: stream.create.mock.calls[0][0],
  };
}

const makeGeneric = () => new GenericOpenAiProvider({ model: "Chat1" });
const makeLite = () => new LiteLLMProvider({ model: "Chat1" });

/**
 * Body, den ChatOpenAI am Stand vor der Änderung für `provider` sendet
 * (Konfiguration aus LangChainChatModel, temperature 0, ohne Streaming;
 * mit ff80fa5b2 gegengeprüft). litellm schickt kein max_tokens.
 */
function langChainBodyBefore(provider, content) {
  return {
    model: "Chat1",
    temperature: 0,
    top_p: 1,
    frequency_penalty: 0,
    presence_penalty: 0,
    ...(provider === "generic-openai" && { max_tokens: 1024 }),
    n: 1,
    stream: false,
    messages: [{ role: "user", content }],
  };
}

/** LangChain-Modell mit gemocktem Client (ersetzt nur den openai-Client). */
function langChainModel(provider, config = {}) {
  const model = Provider.LangChainChatModel(provider, {
    temperature: 0,
    model: "Chat1",
    ...config,
  });
  const create = mockCreate("Zusammenfassung.");
  model.client = { chat: { completions: { create } } };
  return { model, create };
}

beforeAll(() => {
  for (const key of ENV_KEYS) savedEnv[key] = process.env[key];
  jest.spyOn(console, "log").mockImplementation(() => {});
});

afterAll(() => {
  for (const key of ENV_KEYS) {
    if (savedEnv[key] === undefined) delete process.env[key];
    else process.env[key] = savedEnv[key];
  }
  console.log.mockRestore();
});

beforeEach(() => {
  for (const key of ENV_KEYS) delete process.env[key];
  process.env.GENERIC_OPEN_AI_BASE_PATH = "http://litellm.invalid/v1";
  process.env.GENERIC_OPEN_AI_MAX_TOKENS = "1024";
  process.env.GENERIC_OPEN_AI_API_KEY = "test-key";
  process.env.LITE_LLM_BASE_PATH = "http://litellm.invalid";
  process.env.LITE_LLM_MODEL_PREF = "Chat1";
  process.env.LITE_LLM_API_KEY = "test-key";
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  console.warn.mockRestore();
  jest.restoreAllMocks();
  jest.spyOn(console, "log").mockImplementation(() => {});
});

describe("AK-4: Agenten-Provider generic-openai", () => {
  beforeEach(() => {
    process.env[PRIORITY_ENV] = "10";
  });

  test("Chat mit kleiner Eingabe und max_tokens 1024: kein priority", async () => {
    const { chat } = await agentBodies(makeGeneric, SMALL);
    expect(chat.max_tokens).toBe(1024);
    expect(chat).not.toHaveProperty("priority");
    expect(Object.keys(chat)).toEqual([
      "model",
      "temperature",
      "messages",
      "max_tokens",
    ]);
  });

  test("Chat mit großer Eingabe: priority", async () => {
    const { chat } = await agentBodies(makeGeneric, LARGE);
    expect(chat.priority).toBe(10);
    expect(chat.max_tokens).toBe(1024);
  });

  test(`Chat mit genau ${formatChars(LIMIT)} Zeichen: kein priority`, async () => {
    const { chat } = await agentBodies(makeGeneric, EXACT);
    expect(chat).not.toHaveProperty("priority");
  });

  test.each(["1501", "8192"])(
    "D11: Chat mit maxTokens %s und kleiner Eingabe: kein priority",
    async (envMax) => {
      process.env.GENERIC_OPEN_AI_MAX_TOKENS = envMax;
      const { chat } = await agentBodies(makeGeneric, SMALL);
      expectSentBody(chat, {
        model: "Chat1",
        temperature: 0,
        messages: SMALL,
        max_tokens: Number(envMax),
      });
    }
  );

  test("D11: Chat mit maxTokens 8192 und großer Eingabe: priority", async () => {
    process.env.GENERIC_OPEN_AI_MAX_TOKENS = "8192";
    const { chat } = await agentBodies(makeGeneric, LARGE);
    expect(chat.max_tokens).toBe(8192);
    expect(chat.priority).toBe(10);
  });

  test("Stream ohne max_tokens und kleine Eingabe: kein priority", async () => {
    const { stream } = await agentBodies(makeGeneric, SMALL);
    expectSentBody(stream, { model: "Chat1", stream: true, messages: SMALL });
  });

  test(`Stream ohne max_tokens und genau ${formatChars(LIMIT)} Zeichen: kein priority`, async () => {
    const { stream } = await agentBodies(makeGeneric, EXACT);
    expect(stream).not.toHaveProperty("max_tokens");
    expect(stream).not.toHaveProperty("priority");
  });

  test("Stream ohne max_tokens und große Eingabe: priority", async () => {
    const { stream } = await agentBodies(makeGeneric, LARGE);
    expectSentBody(stream, {
      model: "Chat1",
      stream: true,
      messages: LARGE,
      priority: 10,
    });
  });
});

describe("AK-4b: Agenten-Provider litellm (ohne max_tokens)", () => {
  test("kleine Eingabe: Chat und Stream ohne priority", async () => {
    process.env[PRIORITY_ENV] = "10";
    const { chat, stream } = await agentBodies(makeLite, SMALL);
    expectSentBody(chat, { model: "Chat1", messages: SMALL });
    expectSentBody(stream, { model: "Chat1", stream: true, messages: SMALL });
  });

  test(`genau ${formatChars(LIMIT)} Zeichen: Chat und Stream ohne priority`, async () => {
    process.env[PRIORITY_ENV] = "10";
    const { chat, stream } = await agentBodies(makeLite, EXACT);
    expect(chat).not.toHaveProperty("priority");
    expect(stream).not.toHaveProperty("priority");
  });

  test("große Eingabe: Chat und Stream mit priority", async () => {
    process.env[PRIORITY_ENV] = "10";
    const { chat, stream } = await agentBodies(makeLite, LARGE);
    expectSentBody(chat, { model: "Chat1", messages: LARGE, priority: 10 });
    expectSentBody(stream, {
      model: "Chat1",
      stream: true,
      messages: LARGE,
      priority: 10,
    });
  });

  test("große Eingabe: priority mit anderem Wert", async () => {
    process.env[PRIORITY_ENV] = "-5";
    const { chat, stream } = await agentBodies(makeLite, LARGE);
    expect(chat.priority).toBe(-5);
    expect(stream.priority).toBe(-5);
  });
});

describe("AK-4: LangChain-Weg (LangChainChatModel)", () => {
  beforeEach(() => {
    process.env[PRIORITY_ENV] = "10";
  });

  test("generic-openai mit großer Eingabe: priority, max_tokens 1024", async () => {
    const { model, create } = langChainModel("generic-openai");
    await model.invoke(text(LIMIT + 1));
    const body = create.mock.calls[0][0];
    expect(body.max_tokens).toBe(1024);
    expect(body.priority).toBe(10);
  });

  test(`generic-openai mit genau ${formatChars(LIMIT)} Zeichen und max_tokens 1024: kein priority`, async () => {
    const { model, create } = langChainModel("generic-openai");
    await model.invoke(text(LIMIT));
    const body = create.mock.calls[0][0];
    expect(body.max_tokens).toBe(1024);
    expect(body).not.toHaveProperty("priority");
  });

  test("D11: generic-openai mit GENERIC_OPEN_AI_MAX_TOKENS 8192 und kleiner Eingabe: kein priority", async () => {
    process.env.GENERIC_OPEN_AI_MAX_TOKENS = "8192";
    const { model, create } = langChainModel("generic-openai");
    await model.invoke("Kurz.");
    expectSentBody(create.mock.calls[0][0], {
      ...langChainBodyBefore("generic-openai", "Kurz."),
      max_tokens: 8192,
    });
  });

  test("D11: generic-openai mit GENERIC_OPEN_AI_MAX_TOKENS 8192 und großer Eingabe: priority", async () => {
    process.env.GENERIC_OPEN_AI_MAX_TOKENS = "8192";
    const { model, create } = langChainModel("generic-openai");
    await model.invoke(text(LIMIT + 1));
    const body = create.mock.calls[0][0];
    expect(body.max_tokens).toBe(8192);
    expect(body.priority).toBe(10);
  });

  test("AK-4b: litellm ohne max_tokens und kleine Eingabe: kein priority", async () => {
    const { model, create } = langChainModel("litellm");
    await model.invoke("Kurz.");
    const body = create.mock.calls[0][0];
    expect(body.max_tokens).toBeUndefined();
    expect(body).not.toHaveProperty("priority");
  });

  test("AK-4b: litellm ohne max_tokens und große Eingabe: priority", async () => {
    const { model, create } = langChainModel("litellm");
    await model.invoke(text(LIMIT + 1));
    const body = create.mock.calls[0][0];
    expect(body.max_tokens).toBeUndefined();
    expect(body.priority).toBe(10);
  });

  test("Stream-Modus des LangChain-Modells: priority bei großer Eingabe", async () => {
    const { model, create } = langChainModel("generic-openai", {
      streaming: true,
    });
    await model.invoke(text(LIMIT + 1));
    const body = create.mock.calls[0][0];
    expect(body.stream).toBe(true);
    expect(body.priority).toBe(10);
  });

  test(`L1: Regel je Aufruf auf derselben Instanz (klein, groß, genau ${formatChars(LIMIT)}, groß)`, async () => {
    const { model, create } = langChainModel("generic-openai");
    for (const chars of [10, LIMIT + 1, LIMIT, LIMIT + 10_000])
      await model.invoke(text(chars));
    const bodies = create.mock.calls.map(([body]) => body);
    expect(bodies).toHaveLength(4);
    expectSentBody(bodies[0], langChainBodyBefore("generic-openai", text(10)));
    expectSentBody(bodies[1], {
      ...langChainBodyBefore("generic-openai", text(LIMIT + 1)),
      priority: 10,
    });
    expectSentBody(
      bodies[2],
      langChainBodyBefore("generic-openai", text(LIMIT))
    );
    expectSentBody(bodies[3], {
      ...langChainBodyBefore("generic-openai", text(LIMIT + 10_000)),
      priority: 10,
    });
  });

  test("NAK-4: anderer LangChain-Provider (localai) schickt kein priority", async () => {
    process.env.LOCAL_AI_BASE_PATH = "http://localai.invalid/v1";
    try {
      const { model, create } = langChainModel("localai");
      await model.invoke(text(LIMIT + 1));
      expect(create.mock.calls[0][0]).not.toHaveProperty("priority");
    } finally {
      delete process.env.LOCAL_AI_BASE_PATH;
    }
  });
});

describe("AK-4: LangChain-Weg über summarize.js", () => {
  /** summarizeContent mit gemocktem Client; liefert alle gesendeten Bodies. */
  async function summarize(
    provider,
    content,
    { numTokens, reply = "Zusammenfassung." } = {}
  ) {
    const original = Provider.LangChainChatModel;
    const creates = [];
    jest.spyOn(Provider, "LangChainChatModel").mockImplementation((...args) => {
      const model = original.apply(Provider, args);
      const create = mockCreate(reply);
      model.client = { chat: { completions: { create } } };
      creates.push(create);
      return model;
    });
    // Kein Laden des Tokenizers über das Netz (map_reduce zählt Token)
    jest
      .spyOn(ChatOpenAI.prototype, "getNumTokens")
      .mockImplementation(async (text) =>
        numTokens ? numTokens(text) : Math.ceil(String(text).length / 4)
      );
    const result = await summarizeContent({
      provider,
      model: "Chat1",
      content,
    });
    expect(result).toBe("Zusammenfassung.");
    return creates.flatMap((create) => create.mock.calls.map(([b]) => b));
  }

  test("generic-openai, große Eingabe in einem Aufruf: priority", async () => {
    process.env[PRIORITY_ENV] = "10";
    // Token-Zählung meldet „passt“: map_reduce schickt alles in einem Aufruf
    const bodies = await summarize("generic-openai", LARGE_PARAGRAPHS, {
      numTokens: () => 0,
    });
    expect(bodies).toHaveLength(1);
    expect(bodies[0].max_tokens).toBe(1024);
    expect(bodies[0].priority).toBe(10);
  });

  test("generic-openai, kleine Eingabe und max_tokens 1024: kein priority", async () => {
    process.env[PRIORITY_ENV] = "10";
    const bodies = await summarize("generic-openai", "Ein kurzer Text.");
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).not.toHaveProperty("priority");
  });

  test("L1: generic-openai, map_reduce mit max_tokens 1024: nur der große Teilaufruf mit priority", async () => {
    process.env[PRIORITY_ENV] = "10";
    // 27.000 Zeichen ergeben drei Stücke von höchstens 10.000 Zeichen: die
    // drei Teilaufrufe bleiben klein. Jede Teilzusammenfassung hat die halbe
    // Grenze an Zeichen (bei 50.000 also 25.000), deshalb ist der
    // abschließende Aufruf mit allen dreien größer als die Grenze.
    // max_tokens 1024 gibt nirgends den Ausschlag.
    const bodies = await summarize(
      "generic-openai",
      "Absatz.\n\n".repeat(3000),
      {
        // Der ganze Text passt nicht in einen Aufruf, die Teilzusammenfassungen schon
        numTokens: (t) => (String(t).includes("Absatz.") ? 1_000_000 : 0),
        reply: (body) =>
          JSON.stringify(body.messages).includes("Absatz.")
            ? text(Math.ceil(LIMIT / 2))
            : "Zusammenfassung.",
      }
    );
    const chars = (body) =>
      body.messages.reduce((sum, { content }) => sum + content.length, 0);
    expect(bodies).toHaveLength(4);
    for (const body of bodies) expect(body.max_tokens).toBe(1024);
    const small = bodies.slice(0, 3);
    const large = bodies[3];
    for (const body of small) {
      expect(chars(body)).toBeLessThanOrEqual(LIMIT);
      expect(body).not.toHaveProperty("priority");
    }
    expect(chars(large)).toBeGreaterThan(LIMIT);
    expect(large.priority).toBe(10);
    expect(Object.keys(large).at(-1)).toBe("priority");
  });

  test("AK-4b: litellm, kleine Eingabe ohne max_tokens: kein priority", async () => {
    process.env[PRIORITY_ENV] = "10";
    const bodies = await summarize("litellm", "Ein kurzer Text.");
    expect(bodies).toHaveLength(1);
    expect(bodies[0].max_tokens).toBeUndefined();
    expect(bodies[0]).not.toHaveProperty("priority");
  });

  test("AK-4b: litellm, große Eingabe in einem Aufruf: priority", async () => {
    process.env[PRIORITY_ENV] = "10";
    const bodies = await summarize("litellm", LARGE_PARAGRAPHS, {
      numTokens: () => 0,
    });
    expect(bodies).toHaveLength(1);
    expect(bodies[0].max_tokens).toBeUndefined();
    expect(bodies[0].priority).toBe(10);
  });

  test("NAK-1: ohne Variable kein priority", async () => {
    const bodies = await summarize("generic-openai", LARGE_PARAGRAPHS, {
      numTokens: () => 0,
    });
    expect(bodies[0]).not.toHaveProperty("priority");
  });
});

describe("NAK-1: ohne gültigen Wert kein priority (Agenten und LangChain)", () => {
  test.each([
    ["ohne Variable", undefined],
    ["leer", ""],
    ["0", "0"],
    ["abc", "abc"],
    ["1.5", "1.5"],
    ["10x", "10x"],
    ["1001", "1001"],
    ["-1001", "-1001"],
  ])("%s", async (_l, value) => {
    if (value !== undefined) process.env[PRIORITY_ENV] = value;
    // generic-openai: Eingabe groß genug für priority, dazu
    // GENERIC_OPEN_AI_MAX_TOKENS 8192. Erwartet ist der Body wie vor der Änderung.
    process.env.GENERIC_OPEN_AI_MAX_TOKENS = "8192";
    const generic = await agentBodies(makeGeneric, LARGE);
    expectSentBody(generic.chat, {
      model: "Chat1",
      temperature: 0,
      messages: LARGE,
      max_tokens: 8192,
    });
    expectSentBody(generic.stream, {
      model: "Chat1",
      stream: true,
      messages: LARGE,
    });
    const lite = await agentBodies(makeLite, LARGE);
    expectSentBody(lite.chat, { model: "Chat1", messages: LARGE });
    expectSentBody(lite.stream, {
      model: "Chat1",
      stream: true,
      messages: LARGE,
    });
    process.env.GENERIC_OPEN_AI_MAX_TOKENS = "1024";
    for (const provider of ["generic-openai", "litellm"]) {
      const { model, create } = langChainModel(provider);
      await model.invoke(text(LIMIT + 1));
      expect(create).toHaveBeenCalledTimes(1);
      expectSentBody(
        create.mock.calls[0][0],
        langChainBodyBefore(provider, text(LIMIT + 1))
      );
    }
  });
});

test("NAK-5: Agenten-Nachrichten bleiben unverändert", async () => {
  process.env[PRIORITY_ENV] = "10";
  for (const make of [makeGeneric, makeLite]) {
    const { provider, create } = withClient(make());
    const sent = [];
    const original = provider.cleanMsgs.bind(provider);
    provider.cleanMsgs = (messages) => {
      const cleaned = original(messages);
      sent.push({ ref: cleaned, copy: JSON.parse(JSON.stringify(cleaned)) });
      return cleaned;
    };
    await provider.complete(LARGE, []);
    const body = create.mock.calls[0][0];
    expect(body.priority).toBe(10);
    expect(body.messages).toBe(sent[0].ref);
    expect(body.messages).toEqual(sent[0].copy);
  }
});
