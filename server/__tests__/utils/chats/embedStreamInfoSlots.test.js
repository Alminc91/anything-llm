/* eslint-env jest, node */
// Infoplätze (KIE-606) im Widget-Chat: streamChatWithForEmbed hängt das Feld
// infoSources der Suche hinter die heutige Auswahl (nach fillSourceWindow,
// echt) und speichert es mit infoSlot: true. Der Rückgriff späterer
// Antworten überspringt diese Quellen. Test-Gerüst wie
// courseInventoryChatPaths.test.js, die Suche ist eine Attrappe.
const fs = require("fs");
const path = require("path");

jest.mock("../../../utils/prisma", () => ({
  system_settings: { findFirst: jest.fn().mockResolvedValue(null) },
}));
jest.mock("../../../models/embedChats", () => ({
  EmbedChats: { new: jest.fn(), forEmbedByUser: jest.fn() },
}));
jest.mock("../../../models/workspace", () => ({
  Workspace: {
    _resolveVectorSearchMode: jest.fn().mockResolvedValue("hybrid_rerank"),
  },
}));
jest.mock("../../../utils/helpers", () => ({
  getVectorDbClass: jest.fn(),
  getLLMProvider: jest.fn(),
}));
jest.mock("../../../utils/chats/index", () => ({
  chatPrompt: jest.fn().mockResolvedValue("System"),
  sourceIdentifier: jest.fn((doc) => `title:${doc?.title}`),
}));
jest.mock("../../../utils/chats/courseInventory", () => ({
  courseInventoryGuard: jest.fn(),
}));
jest.mock("../../../utils/DocumentManager", () => ({
  DocumentManager: class {
    pinnedDocs() {
      return Promise.resolve([]);
    }
  },
}));
jest.mock("../../../utils/helpers/chat/queryRewriter", () => ({
  rewriteQueryForSearch: jest.fn(async () => "Öffnungszeiten für Yoga-Kurse"),
}));
jest.mock("../../../utils/chats/metadataFilterResolver", () => ({
  startMetadataFilterResolution: jest.fn(() => null),
}));

const helpers = require("../../../utils/helpers");
const { EmbedChats } = require("../../../models/embedChats");
const {
  courseInventoryGuard,
} = require("../../../utils/chats/courseInventory");
const { streamChatWithForEmbed } = require("../../../utils/chats/embed");

const HOST = "https://www.vhs-beispiel.de";
const source = (id, extra = {}) => ({
  id,
  title: `${id}.html`,
  text: `Text ${id}`,
  score: 0.5,
  ...extra,
});
const info = (id) => source(id, { infoSlot: true });
const course = (id) =>
  source(id, {
    title: `${id}.txt`,
    url: `${HOST}/kurssuche/kurs/${id}/26-${id}`,
    text: [
      `Titel: Kurs ${id}`,
      `Kursnummer: 26-${id}`,
      `Kurs-Link: ${HOST}/kurssuche/kurs/${id}/26-${id}`,
      "",
      "Kursbeschreibung: Yoga.",
    ].join("\n"),
  });
const row = (id, sources) => ({
  id,
  prompt: `Frage ${id}`,
  response: JSON.stringify({ text: "Antwort.", sources }),
});

let connector;
let performSimilaritySearch;
const ask = async ({
  sources,
  infoSources,
  history = [],
  cards = "off",
  chatMode = "chat",
}) => {
  EmbedChats.new.mockClear();
  connector.compressMessages.mockClear();
  EmbedChats.forEmbedByUser.mockResolvedValue(history.map((h) => ({ ...h })));
  performSimilaritySearch.mockResolvedValue({
    contextTexts: sources.map((s) => s.text),
    sources,
    message: false,
    ...(infoSources ? { infoSources } : {}),
  });
  const written = [];
  await streamChatWithForEmbed(
    { locals: {}, write: (c) => written.push(c), on() {}, removeListener() {} },
    {
      id: 3,
      chat_mode: chatMode,
      message_limit: 20,
      visual_config: JSON.stringify({ courseCards: cards }),
      workspace: { id: 1, slug: "ws", topN: 4, messagesLimit: null },
    },
    "Öffnungszeiten",
    "sess",
    { conversationId: "conv", displayMode: "bubble" }
  );
  // Bei der Abweisung im Modus query wird weder gefragt noch gespeichert
  const response = EmbedChats.new.mock.calls[0]?.[0].response;
  return {
    contextTexts: connector.compressMessages.mock.calls[0]?.[0].contextTexts,
    stored: response?.sources,
    courseSources: response?.courseSources,
    written: written.join(""),
  };
};
const texts = (...ids) => ids.map((id) => `Text ${id}`);
const ids = (sources) => sources.map((s) => s.id);

beforeEach(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  performSimilaritySearch = jest.fn();
  EmbedChats.new.mockResolvedValue({ chat: { id: 42 }, message: null });
  courseInventoryGuard.mockResolvedValue(null);
  connector = {
    defaultTemp: 0.7,
    promptWindowLimit: () => 4096,
    compressMessages: jest
      .fn()
      .mockResolvedValue([{ role: "user", content: "x" }]),
    getChatCompletion: jest
      .fn()
      .mockResolvedValue({ textResponse: "[[KARTEN: 0]]\nJa.", metrics: {} }),
    streamingEnabled: () => false,
  };
  helpers.getLLMProvider.mockReturnValue(connector);
  helpers.getVectorDbClass.mockReturnValue({
    hasNamespace: async () => true,
    namespaceCount: async () => 5,
    performSimilaritySearch,
  });
});
afterEach(() => console.log.mockRestore());

test("die Originalfrage geht als infoQuery an die Suche, gesucht wird mit der umgeschriebenen", async () => {
  await ask({ sources: [source("a")] });
  expect(performSimilaritySearch).toHaveBeenCalledTimes(1);
  expect(performSimilaritySearch.mock.calls[0][0]).toMatchObject({
    input: "Öffnungszeiten für Yoga-Kurse",
    infoQuery: "Öffnungszeiten",
  });
});

test("AK-11: Zusatz steht hinten in Kontext und gespeicherten Quellen, mit Kennzeichen", async () => {
  const { contextTexts, stored, written } = await ask({
    sources: ["a", "b", "c", "d"].map((id) => source(id)),
    infoSources: [info("kontakt"), info("agb")],
  });
  expect(contextTexts).toEqual(texts("a", "b", "c", "d", "kontakt", "agb"));
  expect(ids(stored)).toEqual(["a", "b", "c", "d", "kontakt", "agb"]);
  expect(stored.map((s) => s.infoSlot === true)).toEqual([
    false,
    false,
    false,
    false,
    true,
    true,
  ]);
  expect(written).not.toContain("infoSlot");
});

test("AK-3: Rückgriff füllt wie ohne Zusatz auf, der Zusatz steht dahinter", async () => {
  const history = [row(1, [source("alt1"), source("alt2"), source("alt3")])];
  const sources = [source("a"), source("b")];
  const without = await ask({ sources, history });
  const withInfo = await ask({
    sources,
    history,
    infoSources: [info("kontakt")],
  });
  expect(without.contextTexts).toEqual(texts("a", "b", "alt1", "alt2"));
  expect(withInfo.contextTexts).toEqual([
    ...without.contextTexts,
    "Text kontakt",
  ]);
  expect(ids(withInfo.stored)).toEqual(["a", "b", "kontakt"]);
});

test.each([
  ["ohne Kursbestand", null],
  ["mit Kursbestand", { hidesSource: (s) => s.id === "alt1" }],
])(
  "AK-11: gespeicherter Zusatz kommt nicht in den Rückgriff (%s)",
  async (_name, guard) => {
    courseInventoryGuard.mockResolvedValue(
      guard && {
        hidesSource: guard.hidesSource,
        filterPinned: (docs) => docs,
        hidesDocument: () => false,
        report: () => {},
      }
    );
    const old = [source("alt1"), source("alt2")];
    const plain = await ask({ sources: [source("a")], history: [row(1, old)] });
    const after = await ask({
      sources: [source("a")],
      history: [row(1, [...old, info("kontakt")])],
    });
    expect(after.contextTexts).toEqual(plain.contextTexts);
    expect(after.contextTexts).toEqual(
      guard ? texts("a", "alt2") : texts("a", "alt1", "alt2")
    );
  }
);

test("NAK-3: Abschnitt aus dem Rückgriff nicht noch einmal als Zusatz", async () => {
  const { contextTexts, stored } = await ask({
    sources: [source("a")],
    history: [row(1, [source("kontakt")])],
    infoSources: [info("kontakt"), info("agb")],
  });
  expect(contextTexts).toEqual(texts("a", "kontakt", "agb"));
  expect(ids(stored)).toEqual(["a", "agb"]);
});

describe("Modus query, normale Suche und Rückgriff leer", () => {
  const REFUSAL = "There is no relevant information in this workspace";

  test("ein Infoplatz: das Modell antwortet daraus, kein Abweisungstext", async () => {
    const { contextTexts, stored, written } = await ask({
      sources: [],
      infoSources: [info("kontakt")],
      chatMode: "query",
    });
    expect(connector.getChatCompletion).toHaveBeenCalledTimes(1);
    expect(contextTexts).toEqual(texts("kontakt"));
    expect(ids(stored)).toEqual(["kontakt"]);
    expect(written).toContain("Ja.");
    expect(written).not.toContain(REFUSAL);
  });

  test("ohne Infoplatz: Abweisungstext wie bisher, das Modell wird nicht gefragt", async () => {
    const { stored, written } = await ask({ sources: [], chatMode: "query" });
    expect(connector.getChatCompletion).not.toHaveBeenCalled();
    expect(stored).toBeUndefined();
    expect(written).toContain(REFUSAL);
  });
});

test("Kurskarten gleich, ob mit oder ohne Zusatz", async () => {
  const sources = [course("k1"), course("k2")];
  const without = await ask({ sources, cards: "auto" });
  // auch eine Seite, die wie ein Kurs aussieht, wird über den Zusatz keine Karte
  const withInfo = await ask({
    sources,
    cards: "auto",
    infoSources: [{ ...course("k3"), infoSlot: true }, info("agb")],
  });
  expect(without.courseSources).toHaveLength(2);
  expect(withInfo.courseSources).toEqual(without.courseSources);
  expect(withInfo.contextTexts.slice(0, 2)).toEqual(without.contextTexts);
  expect(withInfo.contextTexts).toHaveLength(4);
});

test("HC6: nur embed.js übergibt infoQuery", () => {
  const SERVER = path.resolve(__dirname, "../../..");
  const files = ["utils", "endpoints", "models"].flatMap((dir) =>
    fs
      .readdirSync(path.join(SERVER, dir), { recursive: true })
      .map((file) => path.join(dir, String(file)))
      .filter((file) => file.endsWith(".js"))
  );
  expect(
    files
      .filter((file) =>
        /\binfoQuery\b/.test(fs.readFileSync(path.join(SERVER, file), "utf8"))
      )
      .sort()
  ).toEqual(["utils/chats/embed.js", "utils/vectorDbProviders/lance/index.js"]);
});
