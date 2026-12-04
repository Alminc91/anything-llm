/* eslint-env jest, node */
// Priorität großer Anfragen per GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY im
// Body der LLM-Provider (Spezifikation issues/priority-chatbot-vllm.md,
// Fassung 3): GenericOpenAiLLM und LiteLLM, je getChatCompletion und
// streamGetChatCompletion (AK-1 bis AK-3, AK-4b, AK-7, NAK-1, NAK-4, NAK-5).
// Nach D11 zählt nur die Eingabe, max_tokens gibt nie den Ausschlag.
// Der openai-Client wird gemockt; geprüft wird exakt der Body, der an
// `chat.completions.create` übergeben wird.

// Kein Netzwerkzugriff auf die Remote-Model-Map (wird vom openAi-Provider geladen).
jest.mock("../../../utils/AiProviders/modelMap", () => ({
  MODEL_MAP: { get: () => 128_000 },
}));

const {
  expectSentBody,
  INPUT_LIMIT: LIMIT,
  formatChars,
} = require("../../helpers/largeRequestPriorityBody");

const PRIORITY_ENV = "GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY";
const ENV_KEYS = [
  PRIORITY_ENV,
  "GENERIC_OPEN_AI_BASE_PATH",
  "GENERIC_OPEN_AI_MODEL_PREF",
  "GENERIC_OPEN_AI_MAX_TOKENS",
  "GENERIC_OPEN_AI_API_KEY",
  "GENERIC_OPEN_AI_ENABLE_THINKING",
  "LITE_LLM_BASE_PATH",
  "LITE_LLM_MODEL_PREF",
  "LITE_LLM_API_KEY",
  "OPEN_AI_KEY",
  "LMSTUDIO_BASE_PATH",
  "LMSTUDIO_MODEL_PREF",
  "LMSTUDIO_AUTH_TOKEN",
];
const savedEnv = {};

const fakeEmbedder = { embedTextInput: jest.fn(), embedChunks: jest.fn() };

const SMALL = [{ role: "user", content: "Wann beginnt der Kurs?" }];

// Fließtext statt eines wiederholten Zeichens: die Token-Schätzung im
// Stream-Pfad braucht für lange Folgen eines Zeichens sonst Minuten.
const SENTENCE = "Der Yogakurs beginnt am Montag um 18 Uhr im Raum 3. ";
/** Text mit genau `chars` Zeichen. */
function text(chars) {
  return SENTENCE.repeat(Math.ceil(chars / SENTENCE.length)).slice(0, chars);
}

/** Nachrichten mit genau `chars` Zeichen Inhalt (System plus Nutzer). */
function messagesWithChars(chars) {
  return [
    { role: "system", content: text(chars - 10) },
    { role: "user", content: text(10) },
  ];
}

function mockCreate() {
  return jest.fn((body) => {
    if (body.stream)
      return Promise.resolve({ [Symbol.asyncIterator]: async function* () {} });
    return Promise.resolve({
      choices: [{ message: { content: "Am Montag." } }],
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
    });
  });
}

function makeGeneric() {
  const {
    GenericOpenAiLLM,
  } = require("../../../utils/AiProviders/genericOpenAi");
  const llm = new GenericOpenAiLLM(fakeEmbedder);
  const create = mockCreate();
  llm.openai = { chat: { completions: { create } } };
  return { llm, create };
}

function makeLiteLLM() {
  const { LiteLLM } = require("../../../utils/AiProviders/liteLLM");
  const llm = new LiteLLM(fakeEmbedder);
  const create = mockCreate();
  llm.openai = { chat: { completions: { create } } };
  return { llm, create };
}

/** Beide Aufrufe eines Providers, liefert beide Bodies. */
async function sentBodies(make, messages, options = { temperature: 0.3 }) {
  const { llm, create } = make();
  await llm.getChatCompletion(messages, { ...options });
  await llm.streamGetChatCompletion(messages, { ...options });
  expect(create).toHaveBeenCalledTimes(2);
  return { sync: create.mock.calls[0][0], stream: create.mock.calls[1][0] };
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
  process.env.GENERIC_OPEN_AI_MODEL_PREF = "Chat1";
  process.env.GENERIC_OPEN_AI_MAX_TOKENS = "1024";
  process.env.GENERIC_OPEN_AI_API_KEY = "test-key";
  process.env.LITE_LLM_BASE_PATH = "http://litellm.invalid";
  process.env.LITE_LLM_MODEL_PREF = "Chat1";
  process.env.LITE_LLM_API_KEY = "test-key";
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  console.warn.mockRestore();
});

describe("GenericOpenAiLLM", () => {
  describe(`AK-1: große Eingabe (über ${formatChars(LIMIT)} Zeichen) bei max_tokens 1024`, () => {
    test(`${formatChars(LIMIT + 1)} Zeichen: priority 10 als Zahl in beiden Aufrufen`, async () => {
      process.env[PRIORITY_ENV] = "10";
      const messages = messagesWithChars(LIMIT + 1);
      const { sync, stream } = await sentBodies(makeGeneric, messages, {
        temperature: 0.3,
        max_tokens: 1024,
      });
      for (const body of [sync, stream]) {
        expect(body.priority).toBe(10);
        expect(body.max_tokens).toBe(1024);
        expect(body.messages).toBe(messages);
      }
      // Übrige Felder unverändert und in der bisherigen Reihenfolge, priority am Ende
      expect(Object.keys(sync)).toEqual([
        "model",
        "messages",
        "temperature",
        "max_tokens",
        "priority",
      ]);
      expect(Object.keys(stream)).toEqual([
        "model",
        "stream",
        "messages",
        "temperature",
        "max_tokens",
        "priority",
      ]);
    });

    test(`genau ${formatChars(LIMIT)} Zeichen: kein priority-Schlüssel`, async () => {
      process.env[PRIORITY_ENV] = "10";
      const messages = messagesWithChars(LIMIT);
      const { sync, stream } = await sentBodies(makeGeneric, messages, {
        temperature: 0.3,
        max_tokens: 1024,
      });
      expect(sync).not.toHaveProperty("priority");
      expect(stream).not.toHaveProperty("priority");
    });
  });

  describe("D11: max_tokens gibt nie den Ausschlag", () => {
    test.each([1501, 8192])(
      "max_tokens %d vom Aufrufer, kurze Eingabe: kein priority, Body wie bisher",
      async (maxTokens) => {
        process.env[PRIORITY_ENV] = "10";
        const { sync, stream } = await sentBodies(makeGeneric, SMALL, {
          temperature: 0.3,
          max_tokens: maxTokens,
        });
        expectSentBody(sync, {
          model: "Chat1",
          messages: SMALL,
          temperature: 0.3,
          max_tokens: maxTokens,
        });
        expectSentBody(stream, {
          model: "Chat1",
          stream: true,
          messages: SMALL,
          temperature: 0.3,
          max_tokens: maxTokens,
        });
      }
    );

    test.each(["1501", "8192"])(
      "GENERIC_OPEN_AI_MAX_TOKENS=%s (Instanz-Standard), kurze Eingabe: kein priority",
      async (envMax) => {
        process.env[PRIORITY_ENV] = "10";
        process.env.GENERIC_OPEN_AI_MAX_TOKENS = envMax;
        const { sync, stream } = await sentBodies(makeGeneric, SMALL);
        for (const body of [sync, stream]) {
          expect(body.max_tokens).toBe(Number(envMax));
          expect(body).not.toHaveProperty("priority");
        }
      }
    );

    test.each([256, 1024, 8192])(
      `große Eingabe (${formatChars(LIMIT + 1)} Zeichen) mit max_tokens %d: priority`,
      async (maxTokens) => {
        process.env[PRIORITY_ENV] = "10";
        const messages = messagesWithChars(LIMIT + 1);
        const { sync, stream } = await sentBodies(makeGeneric, messages, {
          temperature: 0.3,
          max_tokens: maxTokens,
        });
        for (const body of [sync, stream]) {
          expect(body.max_tokens).toBe(maxTokens);
          expect(body.priority).toBe(10);
        }
      }
    );

    test(`Instanz-Standard 8192, genau ${formatChars(LIMIT)} Zeichen: kein priority`, async () => {
      process.env[PRIORITY_ENV] = "10";
      process.env.GENERIC_OPEN_AI_MAX_TOKENS = "8192";
      const { sync, stream } = await sentBodies(
        makeGeneric,
        messagesWithChars(LIMIT)
      );
      expect(sync).not.toHaveProperty("priority");
      expect(stream).not.toHaveProperty("priority");
    });
  });

  test("AK-3: Textteile zählen, Bildteile nicht", async () => {
    process.env[PRIORITY_ENV] = "10";
    const image = {
      type: "image_url",
      image_url: { url: `data:image/png;base64,${"A".repeat(100_000)}` },
    };
    const withText = (chars) => [
      {
        role: "user",
        content: [{ type: "text", text: text(chars) }, image],
      },
    ];
    const small = await sentBodies(makeGeneric, withText(LIMIT));
    expect(small.sync).not.toHaveProperty("priority");
    expect(small.stream).not.toHaveProperty("priority");
    const large = await sentBodies(makeGeneric, withText(LIMIT + 1));
    expect(large.sync.priority).toBe(10);
    expect(large.stream.priority).toBe(10);
  });

  test.each([
    ["5", 5],
    ["-1000", -1000],
    ["1000", 1000],
    [" 3 ", 3],
  ])("AK-7: Wert %j geht unverändert als Zahl durch", async (value, number) => {
    process.env[PRIORITY_ENV] = value;
    const { sync, stream } = await sentBodies(
      makeGeneric,
      messagesWithChars(LIMIT + 1),
      { temperature: 0.3, max_tokens: 4096 }
    );
    expect(sync.priority).toBe(number);
    expect(stream.priority).toBe(number);
  });

  test("HC8: Thinking-Schalter und Anfrage-Optionen bleiben unverändert", async () => {
    process.env[PRIORITY_ENV] = "10";
    process.env.GENERIC_OPEN_AI_ENABLE_THINKING = "false";
    const options = {
      temperature: 0.3,
      max_tokens: 4096,
      top_p: 0.8,
      chat_template_kwargs: { reasoning_budget: 512 },
    };
    const messages = messagesWithChars(LIMIT + 1);
    const { sync } = await sentBodies(makeGeneric, messages, options);
    expectSentBody(sync, {
      model: "Chat1",
      messages,
      temperature: 0.3,
      max_tokens: 4096,
      top_p: 0.8,
      chat_template_kwargs: { reasoning_budget: 512, enable_thinking: false },
      priority: 10,
    });
  });
});

describe("LiteLLM (AK-4b)", () => {
  // LiteLLM schickt kein max_tokens; die Regel zählt ohnehin nur die Eingabe.
  test("kleine Eingabe ohne max_tokens: kein priority, Body wie bisher", async () => {
    process.env[PRIORITY_ENV] = "10";
    const { sync, stream } = await sentBodies(makeLiteLLM, SMALL);
    expectSentBody(sync, { model: "Chat1", messages: SMALL, temperature: 0.3 });
    expectSentBody(stream, {
      model: "Chat1",
      stream: true,
      messages: SMALL,
      temperature: 0.3,
    });
  });

  test(`genau ${formatChars(LIMIT)} Zeichen: kein priority`, async () => {
    process.env[PRIORITY_ENV] = "10";
    const { sync, stream } = await sentBodies(
      makeLiteLLM,
      messagesWithChars(LIMIT)
    );
    expect(sync).not.toHaveProperty("priority");
    expect(stream).not.toHaveProperty("priority");
  });

  test("große Eingabe: priority in beiden Aufrufen", async () => {
    process.env[PRIORITY_ENV] = "7";
    const messages = messagesWithChars(LIMIT + 1);
    const { sync, stream } = await sentBodies(makeLiteLLM, messages);
    expectSentBody(sync, {
      model: "Chat1",
      messages,
      temperature: 0.3,
      priority: 7,
    });
    expectSentBody(stream, {
      model: "Chat1",
      stream: true,
      messages,
      temperature: 0.3,
      priority: 7,
    });
  });

  test("ohne Variable: Body wie bisher", async () => {
    const { sync, stream } = await sentBodies(makeLiteLLM, SMALL);
    expectSentBody(sync, { model: "Chat1", messages: SMALL, temperature: 0.3 });
    expectSentBody(stream, {
      model: "Chat1",
      stream: true,
      messages: SMALL,
      temperature: 0.3,
    });
  });
});

describe("NAK-1: ohne gültigen Wert ist der Body wie vor der Änderung", () => {
  test.each([
    ["ohne Variable", undefined],
    ["leer", ""],
    ["0", "0"],
    ["abc", "abc"],
    ["1.5", "1.5"],
    ["10x", "10x"],
    ["1001", "1001"],
    ["-1001", "-1001"],
  ])("%s: Body bei großer Anfrage wie vor der Änderung", async (_l, value) => {
    if (value !== undefined) process.env[PRIORITY_ENV] = value;
    // Die Eingabe wäre groß genug für priority.
    const messages = messagesWithChars(LIMIT + 1);
    const generic = await sentBodies(makeGeneric, messages, {
      temperature: 0.3,
      max_tokens: 8192,
    });
    expectSentBody(generic.sync, {
      model: "Chat1",
      messages,
      temperature: 0.3,
      max_tokens: 8192,
    });
    expectSentBody(generic.stream, {
      model: "Chat1",
      stream: true,
      messages,
      temperature: 0.3,
      max_tokens: 8192,
    });
    const lite = await sentBodies(makeLiteLLM, messages);
    expectSentBody(lite.sync, { model: "Chat1", messages, temperature: 0.3 });
    expectSentBody(lite.stream, {
      model: "Chat1",
      stream: true,
      messages,
      temperature: 0.3,
    });
  });

  test("NAK-2: ungültiger Wert, Anfrage läuft ohne Fehler durch", async () => {
    process.env[PRIORITY_ENV] = "abc";
    const { llm } = makeGeneric();
    await expect(
      llm.getChatCompletion(SMALL, { temperature: 0.3, max_tokens: 8192 })
    ).resolves.toMatchObject({ textResponse: "Am Montag." });
  });
});

describe("NAK-4: andere Provider schicken auch bei großer Anfrage kein priority", () => {
  beforeEach(() => {
    process.env[PRIORITY_ENV] = "10";
  });

  test("OpenAiLLM (Responses-API)", async () => {
    process.env.OPEN_AI_KEY = "sk-test";
    const { OpenAiLLM } = require("../../../utils/AiProviders/openAi");
    const llm = new OpenAiLLM(fakeEmbedder, "gpt-4o");
    llm.isValidChatCompletionModel = async () => true;
    const create = jest.fn((body) =>
      Promise.resolve(
        body.stream
          ? { [Symbol.asyncIterator]: async function* () {} }
          : {
              output_text: "ok",
              usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 },
            }
      )
    );
    llm.openai = { responses: { create } };
    const messages = messagesWithChars(LIMIT + 1);
    await llm.getChatCompletion(messages, { temperature: 0.2 });
    await llm.streamGetChatCompletion(messages, { temperature: 0.2 });
    expect(create).toHaveBeenCalledTimes(2);
    for (const [body] of create.mock.calls)
      expect(body).not.toHaveProperty("priority");
  });

  test("LMStudioLLM", async () => {
    process.env.LMSTUDIO_BASE_PATH = "http://lmstudio.invalid:1234/v1";
    process.env.LMSTUDIO_MODEL_PREF = "lokal";
    const { LMStudioLLM } = require("../../../utils/AiProviders/lmStudio");
    // Kein Abruf der Modellliste über das Netz
    const cache = jest
      .spyOn(LMStudioLLM, "cacheContextWindows")
      .mockResolvedValue();
    const llm = new LMStudioLLM(fakeEmbedder);
    cache.mockRestore();
    const create = mockCreate();
    llm.lmstudio = { chat: { completions: { create } } };
    const messages = messagesWithChars(LIMIT + 1);
    await llm.getChatCompletion(messages, { temperature: 0.2 });
    await llm.streamGetChatCompletion(messages, { temperature: 0.2 });
    expect(create).toHaveBeenCalledTimes(2);
    for (const [body] of create.mock.calls)
      expect(body).not.toHaveProperty("priority");
  });
});

test("NAK-5: Nachrichten unverändert (gleiche Referenz, gleicher Inhalt)", async () => {
  process.env[PRIORITY_ENV] = "10";
  const messages = [
    { role: "system", content: text(LIMIT + 1) },
    {
      role: "user",
      content: [
        { type: "text", text: "Was zeigt das Bild?" },
        { type: "image_url", image_url: { url: "data:image/png;base64,AA" } },
      ],
    },
  ];
  const before = JSON.parse(JSON.stringify(messages));
  for (const make of [makeGeneric, makeLiteLLM]) {
    const { sync, stream } = await sentBodies(make, messages);
    expect(sync.priority).toBe(10);
    expect(sync.messages).toBe(messages);
    expect(stream.messages).toBe(messages);
  }
  expect(messages).toEqual(before);
});
