/* eslint-env jest, node */
// Wächtertest für GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY (Spezifikation
// issues/priority-chatbot-vllm.md, Fixliste R1, N2, Entscheidung D9): Jeder
// Aufruf `chat.completions.create(` in den vier Provider-Dateien von
// generic-openai und litellm muss im eigenen Objektliteral
// `...largeRequestPriority(` enthalten, und LangChainChatModel muss für beide
// Provider LargeRequestPriorityChatOpenAI liefern. Ein neuer Aufruf ohne Regel
// (etwa nach einem Upstream-Merge) fällt hier auf, auch wenn die übrigen
// Tests nur die bekannten Aufrufe prüfen.

jest.mock("../../../models/systemPromptVariables");
jest.mock("../../../models/systemSettings");

const fs = require("fs");
const path = require("path");
const Provider = require("../../../utils/agents/aibitat/providers/ai-provider");

const UTILS = path.resolve(__dirname, "../../../utils");
const PROVIDER_FILES = [
  "AiProviders/genericOpenAi/index.js",
  "AiProviders/liteLLM/index.js",
  "agents/aibitat/providers/genericOpenAi.js",
  "agents/aibitat/providers/litellm.js",
];

const CREATE_CALL = /chat\.completions\s*\.create\s*\(/g;
const PRIORITY_SPREAD = /^\.\.\.\s*largeRequestPriority\s*\(/;

/**
 * Liest ab `start` (öffnende Klammer) bis zur passenden schließenden Klammer.
 * Strings und Kommentare zählen nicht mit. Liefert, ob auf der obersten Ebene
 * des Literals `...largeRequestPriority(` steht.
 * @param {string} source
 * @param {number} start - Index von `{`
 * @returns {{end: number, hasSpread: boolean}}
 */
function scanObjectLiteral(source, start) {
  let depth = 0;
  let hasSpread = false;
  for (let i = start; i < source.length; i++) {
    const char = source[i];
    const next = source[i + 1];
    if (char === "/" && next === "/") {
      i = source.indexOf("\n", i);
      if (i === -1) break;
      continue;
    }
    if (char === "/" && next === "*") {
      i = source.indexOf("*/", i + 2) + 1;
      if (i === 0) break;
      continue;
    }
    if (char === '"' || char === "'" || char === "`") {
      // Vereinfachung: Platzhalter in Template-Strings enthalten hier keine
      // weiteren Strings.
      for (i++; i < source.length && source[i] !== char; i++)
        if (source[i] === "\\") i++;
      continue;
    }
    if ("{[(".includes(char)) depth++;
    else if ("}])".includes(char)) {
      depth--;
      if (depth === 0) return { end: i, hasSpread };
    } else if (depth === 1 && PRIORITY_SPREAD.test(source.slice(i, i + 80)))
      hasSpread = true;
  }
  throw new Error(`Objektliteral ab Index ${start} nicht geschlossen`);
}

/**
 * Alle Aufrufe `chat.completions.create(` einer Quelle mit Zeilennummer und
 * Befund.
 * @param {string} source
 * @returns {Array<{line: number, literal: boolean, hasSpread: boolean}>}
 */
function createCalls(source) {
  const calls = [];
  for (const match of source.matchAll(CREATE_CALL)) {
    const line = source.slice(0, match.index).split("\n").length;
    let i = match.index + match[0].length;
    while (/\s/.test(source[i])) i++;
    if (source[i] !== "{") {
      calls.push({ line, literal: false, hasSpread: false });
      continue;
    }
    const { hasSpread } = scanObjectLiteral(source, i);
    calls.push({ line, literal: true, hasSpread });
  }
  return calls;
}

describe("Wächter: jeder Aufruf chat.completions.create( trägt die Regel", () => {
  test.each(PROVIDER_FILES)("%s", (file) => {
    const source = fs.readFileSync(path.join(UTILS, file), "utf8");
    const calls = createCalls(source);
    // Ohne Fund wäre der Wächter wirkungslos (etwa nach einer Umbenennung).
    expect(calls.length).toBeGreaterThan(0);
    const missing = calls
      .filter((call) => !call.literal || !call.hasSpread)
      .map((call) =>
        call.literal
          ? `Zeile ${call.line}: kein ...largeRequestPriority( im Objektliteral`
          : `Zeile ${call.line}: Body ist kein Objektliteral, Regel nicht prüfbar`
      );
    expect(missing).toEqual([]);
  });

  test("Selbstprüfung: Aufruf ohne Regel, mit Regel nur im Kommentar oder verschachtelt fällt auf", () => {
    const source = [
      "a.chat.completions.create({ model, messages });",
      "b.chat.completions",
      "  .create({",
      "    model,",
      "    // ...largeRequestPriority(messages)",
      '    note: "...largeRequestPriority(messages)",',
      "    extra: { ...largeRequestPriority(messages) },",
      "  });",
      "c.chat.completions.create(body);",
      "d.chat.completions.create({ model, ...largeRequestPriority(messages) });",
    ].join("\n");
    expect(createCalls(source)).toEqual([
      { line: 1, literal: true, hasSpread: false },
      { line: 2, literal: true, hasSpread: false },
      { line: 9, literal: false, hasSpread: false },
      { line: 10, literal: true, hasSpread: true },
    ]);
  });
});

describe("Wächter: LangChainChatModel nutzt LargeRequestPriorityChatOpenAI", () => {
  const ENV = {
    GENERIC_OPEN_AI_BASE_PATH: "http://litellm.invalid/v1",
    GENERIC_OPEN_AI_API_KEY: "test-key",
    LITE_LLM_BASE_PATH: "http://litellm.invalid",
    LITE_LLM_API_KEY: "test-key",
  };
  const saved = {};

  beforeAll(() => {
    for (const [key, value] of Object.entries(ENV)) {
      saved[key] = process.env[key];
      process.env[key] = value;
    }
  });

  afterAll(() => {
    for (const key of Object.keys(ENV)) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });

  test.each(["generic-openai", "litellm"])("%s", (provider) => {
    const model = Provider.LangChainChatModel(provider, {
      temperature: 0,
      model: "Chat1",
    });
    expect(model.constructor.name).toBe("LargeRequestPriorityChatOpenAI");
    expect(
      Object.prototype.hasOwnProperty.call(
        Object.getPrototypeOf(model),
        "completionWithRetry"
      )
    ).toBe(true);
  });
});
