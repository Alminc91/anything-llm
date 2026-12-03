/* eslint-env jest, node */
// Priorität großer Anfragen per GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY
// (Spezifikation issues/priority-chatbot-vllm.md, Fassung 2c): der gemeinsame
// Helfer für alle sechs Stellen. Geprüft werden Regel „groß“ (HC3), Wert der
// Variablen (HC1, HC2, AK-7, NAK-1), Warnung (NAK-2), unveränderte Nachrichten
// (NAK-5) und die Beispielzeile in beiden .env.example.

const ENV = "GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY";
// Eingabegrenze der Regel „groß“: die Tests leiten ihre Werte daraus ab.
const {
  LARGE_REQUEST_MAX_INPUT_CHARS: LIMIT,
} = require("../../../utils/helpers/largeRequestPriority");
let saved;

function loadHelper() {
  return require("../../../utils/helpers/largeRequestPriority");
}

function setEnv(value) {
  if (value === undefined) delete process.env[ENV];
  else process.env[ENV] = value;
}

/** Nachrichten mit genau `chars` Zeichen Inhalt (verteilt auf zwei Nachrichten). */
function messagesWithChars(chars) {
  const system = Math.floor(chars / 2);
  return [
    { role: "system", content: "s".repeat(system) },
    { role: "user", content: "u".repeat(chars - system) },
  ];
}

const SMALL = [{ role: "user", content: "Wann beginnt der Kurs?" }];

beforeAll(() => {
  saved = process.env[ENV];
});

afterAll(() => {
  setEnv(saved);
});

beforeEach(() => {
  delete process.env[ENV];
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  console.warn.mockRestore();
});

describe("Konstanten der Regel „groß“ (HC3)", () => {
  test("Grenzen als benannte Konstanten", () => {
    const helper = loadHelper();
    // D10b (03.12.2026): 48.000 Zeichen (vorher 60.000, dann 50.000),
    // Kurstext gemessen etwa 15,2k Token.
    expect(helper.LARGE_REQUEST_MAX_INPUT_CHARS).toBe(48_000);
    expect(helper.LARGE_REQUEST_MAX_TOKENS).toBe(1500);
    expect(helper.LARGE_REQUEST_PRIORITY_ENV).toBe(ENV);
  });
});

describe("isLargeRequest: Regel „groß“ (HC3)", () => {
  // Grenzfall aus AK-1 mit festen Zahlen; alle anderen Tests leiten ihre
  // Werte aus LARGE_REQUEST_MAX_INPUT_CHARS ab.
  test("AK-1: genau 48.000 Zeichen nicht groß, 48.001 groß", () => {
    const { isLargeRequest } = loadHelper();
    expect(isLargeRequest(messagesWithChars(48_000), 1024)).toBe(false);
    expect(isLargeRequest(messagesWithChars(48_001), 1024)).toBe(true);
  });

  test("AK-2: max_tokens 1500 nicht groß, 1501 groß", () => {
    const { isLargeRequest } = loadHelper();
    expect(isLargeRequest(SMALL, 1500)).toBe(false);
    expect(isLargeRequest(SMALL, 1501)).toBe(true);
  });

  // D6 (Fassung 2c): ohne max_tokens entscheidet nur die Eingabe.
  test.each([
    ["undefined", undefined],
    ["null", null],
  ])("D6: kein max_tokens (%s): nur die Eingabe zählt", (_label, maxTokens) => {
    const { isLargeRequest } = loadHelper();
    expect(isLargeRequest(SMALL, maxTokens)).toBe(false);
    expect(isLargeRequest(messagesWithChars(LIMIT), maxTokens)).toBe(false);
    expect(isLargeRequest(messagesWithChars(LIMIT + 1), maxTokens)).toBe(true);
  });

  test("D6: Aufruf ohne zweites Argument wie kein max_tokens", () => {
    const { isLargeRequest } = loadHelper();
    expect(isLargeRequest(SMALL)).toBe(false);
    expect(isLargeRequest(messagesWithChars(LIMIT + 1))).toBe(true);
  });

  // Nicht endliche Werte erscheinen im JSON-Body als null, also wie kein
  // max_tokens: nur die Eingabe entscheidet, die Prüfung entfällt nie.
  test.each([
    ["NaN", NaN],
    ["Infinity", Infinity],
    ["-Infinity", -Infinity],
    ["String abc", "abc"],
  ])(
    "nicht endliches max_tokens (%s): nur die Eingabe zählt",
    (_l, maxTokens) => {
      const { isLargeRequest } = loadHelper();
      expect(isLargeRequest(SMALL, maxTokens)).toBe(false);
      expect(isLargeRequest(messagesWithChars(LIMIT), maxTokens)).toBe(false);
      expect(isLargeRequest(messagesWithChars(LIMIT + 1), maxTokens)).toBe(
        true
      );
    }
  );

  test("max_tokens als Zahl im String zählt wie die Zahl", () => {
    const { isLargeRequest } = loadHelper();
    expect(isLargeRequest(SMALL, "1501")).toBe(true);
    expect(isLargeRequest(SMALL, "1500")).toBe(false);
  });

  test("AK-3: Textteile eines Arrays zählen, Bildteile nicht", () => {
    const { isLargeRequest, messageContentChars } = loadHelper();
    const image = {
      type: "image_url",
      image_url: { url: `data:image/png;base64,${"A".repeat(200_000)}` },
    };
    const systemChars = Math.floor(LIMIT / 2);
    const withParts = (textChars) => [
      { role: "system", content: "s".repeat(systemChars) },
      {
        role: "user",
        content: [{ type: "text", text: "t".repeat(textChars) }, image],
      },
    ];
    const textChars = LIMIT - systemChars;
    expect(messageContentChars(withParts(textChars))).toBe(LIMIT);
    expect(isLargeRequest(withParts(textChars), 1024)).toBe(false);
    expect(isLargeRequest(withParts(textChars + 1), 1024)).toBe(true);
  });

  test("mehrere Textteile werden addiert", () => {
    const { messageContentChars } = loadHelper();
    expect(
      messageContentChars([
        {
          role: "user",
          content: [
            { type: "text", text: "abc" },
            { type: "text", text: "de" },
          ],
        },
        { role: "assistant", content: "fgh" },
      ])
    ).toBe(8);
  });

  test("ohne Nachrichten oder mit leeren Inhalten: 0 Zeichen", () => {
    const { messageContentChars } = loadHelper();
    expect(messageContentChars(undefined)).toBe(0);
    expect(messageContentChars(null)).toBe(0);
    expect(messageContentChars([])).toBe(0);
    expect(
      messageContentChars([
        { role: "assistant", content: null },
        { role: "user" },
        null,
        { role: "user", content: [null, { type: "text" }] },
      ])
    ).toBe(0);
  });
});

describe("largeRequestPriority(messages, max_tokens)", () => {
  test.each([
    ["10", 10],
    ["5", 5],
    ["-1000", -1000],
    ["1000", 1000],
    [" 3 ", 3],
    ["\t7\n", 7],
  ])("AK-7: Wert %j ergibt priority %d bei großer Anfrage", (value, number) => {
    setEnv(value);
    const { largeRequestPriority } = loadHelper();
    const extra = largeRequestPriority(SMALL, 2048);
    expect(extra).toEqual({ priority: number });
    expect(typeof extra.priority).toBe("number");
  });

  test("kleine Anfrage: leeres Objekt, auch mit gültiger Variable", () => {
    setEnv("10");
    const { largeRequestPriority } = loadHelper();
    expect(largeRequestPriority(SMALL, 1024)).toEqual({});
    expect(largeRequestPriority(messagesWithChars(LIMIT), 1500)).toEqual({});
  });

  test("große Anfrage durch Eingabe oder durch max_tokens", () => {
    setEnv("10");
    const { largeRequestPriority } = loadHelper();
    expect(largeRequestPriority(messagesWithChars(LIMIT + 1), 1024)).toEqual({
      priority: 10,
    });
    expect(largeRequestPriority(SMALL, 1501)).toEqual({ priority: 10 });
  });

  test("D6: ohne max_tokens nur bei großer Eingabe priority", () => {
    setEnv("10");
    const { largeRequestPriority } = loadHelper();
    expect(largeRequestPriority(SMALL)).toEqual({});
    expect(largeRequestPriority(SMALL, null)).toEqual({});
    expect(largeRequestPriority(messagesWithChars(LIMIT))).toEqual({});
    expect(largeRequestPriority(messagesWithChars(LIMIT + 1))).toEqual({
      priority: 10,
    });
    expect(largeRequestPriority(SMALL, Infinity)).toEqual({});
    expect(
      largeRequestPriority(messagesWithChars(LIMIT + 1), Infinity)
    ).toEqual({
      priority: 10,
    });
  });

  test.each([
    ["ohne Variable", undefined],
    ["leer", ""],
    ["nur Leerzeichen", "   "],
    ["0", "0"],
    ["abc", "abc"],
    ["1.5", "1.5"],
    ["10x", "10x"],
    ["1001", "1001"],
    ["-1001", "-1001"],
    ["Exponent", "1e2"],
    ["Hex", "0x10"],
    ["JSON", '{"priority":10}'],
  ])("NAK-1: %s ergibt nie priority, auch bei großer Anfrage", (_l, value) => {
    setEnv(value);
    const { largeRequestPriority } = loadHelper();
    expect(largeRequestPriority(messagesWithChars(LIMIT + 1), 8192)).toEqual(
      {}
    );
    expect(largeRequestPriority(messagesWithChars(LIMIT + 1))).toEqual({});
  });

  test("Variable wird je Anfrage gelesen (Änderung wirkt ohne Neuladen)", () => {
    const { largeRequestPriority } = loadHelper();
    setEnv("10");
    expect(largeRequestPriority(SMALL, 2048)).toEqual({ priority: 10 });
    setEnv("");
    expect(largeRequestPriority(SMALL, 2048)).toEqual({});
  });

  test("NAK-5: Nachrichten bleiben unverändert (Referenz und Inhalt)", () => {
    setEnv("10");
    const { largeRequestPriority } = loadHelper();
    const messages = [
      { role: "system", content: "s".repeat(LIMIT + 1) },
      {
        role: "user",
        content: [
          { type: "text", text: "Was zeigt das Bild?" },
          { type: "image_url", image_url: { url: "data:image/png;base64,AA" } },
        ],
      },
    ];
    const before = JSON.parse(JSON.stringify(messages));
    const firstMessage = messages[0];
    const parts = messages[1].content;
    Object.freeze(messages);
    messages.forEach((m) => Object.freeze(m));
    largeRequestPriority(messages, 1024);
    expect(messages).toEqual(before);
    expect(messages[0]).toBe(firstMessage);
    expect(messages[1].content).toBe(parts);
  });
});

describe("NAK-2: ungültiger Wert warnt höchstens einmal je Prozess", () => {
  const warnings = () =>
    console.warn.mock.calls.filter((args) => args.join(" ").includes(ENV));

  test("eine Warnung über viele Aufrufe und Werte, ohne den Wert, kein Fehler", () => {
    jest.isolateModules(() => {
      const { largeRequestPriority } = loadHelper();
      setEnv("geheim-1001x");
      for (let i = 0; i < 5; i++)
        expect(() => largeRequestPriority(SMALL)).not.toThrow();
      setEnv("abc");
      largeRequestPriority(SMALL);
      setEnv("2000");
      largeRequestPriority(SMALL);
      expect(warnings()).toHaveLength(1);
      const text = console.warn.mock.calls.flat().join(" ");
      expect(text).not.toContain("geheim");
      expect(text).not.toContain("1001x");
    });
  });

  test.each([
    ["ohne Variable", undefined],
    ["leer", ""],
    ["0", "0"],
    ["gültig", "10"],
  ])("%s: keine Warnung", (_l, value) => {
    jest.isolateModules(() => {
      setEnv(value);
      const { largeRequestPriority } = loadHelper();
      largeRequestPriority(SMALL);
      largeRequestPriority(messagesWithChars(LIMIT + 1), 1024);
      expect(warnings()).toHaveLength(0);
    });
  });

  test("Warnung auch, wenn die Anfrage klein ist (Fehlkonfiguration sichtbar)", () => {
    jest.isolateModules(() => {
      setEnv("abc");
      const { largeRequestPriority } = loadHelper();
      expect(largeRequestPriority(SMALL, 1024)).toEqual({});
      expect(warnings()).toHaveLength(1);
    });
  });
});

// Beispielzeile in docker/.env.example und server/.env.example: auskommentiert,
// ohne „# “ liest dotenv genau 10 (Erklärung in Kommentarzeilen darüber).
describe("Beispielzeile in beiden .env.example", () => {
  const fs = require("fs");
  const path = require("path");
  const dotenv = require("dotenv");
  const EXAMPLES = [
    ["docker/.env.example", path.resolve(__dirname, "../../../../docker")],
    ["server/.env.example", path.resolve(__dirname, "../../..")],
  ];

  /** Zeilen nach GENERIC_OPEN_AI_ENABLE_THINKING bis zur Variablenzeile. */
  function priorityBlock(dir) {
    const lines = fs
      .readFileSync(path.join(dir, ".env.example"), "utf8")
      .split("\n");
    const start = lines.findIndex((line) =>
      line.startsWith("# GENERIC_OPEN_AI_ENABLE_THINKING=")
    );
    const end = lines.findIndex((line) => line.startsWith(`# ${ENV}=`));
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    return lines.slice(start + 1, end + 1);
  }

  test.each(EXAMPLES)("%s: ohne '# ' liest dotenv genau 10", (_l, dir) => {
    const block = priorityBlock(dir);
    const variableLine = block[block.length - 1];
    expect(dotenv.parse(variableLine.replace(/^# /, ""))).toEqual({
      [ENV]: "10",
    });
    for (const line of block.slice(0, -1)) expect(line).toMatch(/^# /);
    expect(dotenv.parse(block.join("\n"))).toEqual({});
    // Textregel: keine Gedankenstriche
    expect(block.join("\n")).not.toMatch(/[\u2013\u2014]/);
    // Die Erklärung nennt die Grenze des Helfers.
    expect(block.join(" ")).toContain(`more than ${LIMIT} characters of text`);
  });

  test("beide Dateien haben denselben Block", () => {
    expect(priorityBlock(EXAMPLES[0][1])).toEqual(
      priorityBlock(EXAMPLES[1][1])
    );
  });
});
