/* eslint-env jest, node */
// UP-01a AK-34: Anhänge der Chat-API (POST /v1/workspace/:slug/chat mit
// attachments, Typ application/anythingllm-document) landen im gemeinsamen
// Collector-Hotdir unter eindeutigen Namen. Zwei gleichnamige Anhänge, in
// einer Anfrage oder in zwei gleichzeitigen, überschreiben sich nicht mehr,
// bevor der Collector sie liest. Der Collector erhält den Hotdir-Namen und
// getrennt den Originalnamen (originalFilename), aus dem er wie bisher Titel
// und Dokumentnamen bildet.
//
// Geprüft wird ApiChatHandler.chatSync, den die Route aufruft, mit der echten
// Verarbeitung der Anhänge und den echten Pfadprüfungen aus utils/files.
// Ersetzt sind Datenbank, LLM, Vektordatenbank und der Collector. Das Hotdir
// liegt in der Anwendung neben dem Speicherordner
// (STORAGE_DIR/../../collector/hotdir); STORAGE_DIR zeigt hier in einen
// eigenen Ordner unter dem Temp-Verzeichnis, der am Ende gelöscht wird.
const fs = require("fs");
const os = require("os");
const path = require("path");

const workdir = fs.mkdtempSync(path.join(os.tmpdir(), "api-chat-anhang-"));
process.env.STORAGE_DIR = path.join(workdir, "server", "storage");

jest.mock("../../utils/prisma", () => ({}));
jest.mock("../../models/workspaceChats", () => ({
  WorkspaceChats: {
    new: jest.fn().mockResolvedValue({ chat: { id: 42 } }),
    markThreadHistoryInvalidV2: jest.fn(),
  },
}));
jest.mock("../../models/workspace", () => ({
  Workspace: {
    _resolveVectorSearchMode: jest.fn().mockResolvedValue("default"),
  },
}));
jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn() },
}));
jest.mock("../../utils/helpers", () => ({
  getVectorDbClass: jest.fn(),
  getLLMProvider: jest.fn(),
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
jest.mock("../../utils/DocumentManager", () => ({
  DocumentManager: class {
    pinnedDocs() {
      return Promise.resolve([]);
    }
  },
}));
jest.mock("../../utils/chats/courseInventory", () => ({
  courseInventoryGuard: jest.fn().mockResolvedValue(null),
}));
jest.mock("../../utils/chats/embedCategoryChains", () => ({
  buildChainedContext: jest.fn(async (contextTexts) => ({ contextTexts })),
}));
jest.mock("../../utils/helpers/chat/queryRewriter", () => ({
  rewriteQueryForSearch: jest.fn(async ({ userQuery }) => userQuery),
}));
jest.mock("../../utils/helpers/chat", () => ({
  fillSourceWindow: jest.fn(() => ({ contextTexts: [], sources: [] })),
}));
const mockParseDocument = jest.fn();
jest.mock("../../utils/collectorApi", () => ({
  CollectorApi: class {
    async online() {
      return true;
    }
    parseDocument(...args) {
      return mockParseDocument(...args);
    }
  },
}));

const helpers = require("../../utils/helpers");
const { hotdirPath } = require("../../utils/files");
const { ApiChatHandler } = require("../../utils/chats/apiChatHandler");

const HOTDIR_NAME = /^[0-9a-f]{8}-kurs\.txt$/;
const base64 = (text) => Buffer.from(text, "utf8").toString("base64");
const anhang = (text, { dataUri = false } = {}) => ({
  name: "kurs.txt",
  mime: "application/anythingllm-document",
  contentString: dataUri
    ? `data:text/plain;base64,${base64(text)}`
    : base64(text),
});

/** Was der ersetzte Collector im Hotdir gelesen hat, je Aufruf. */
let gelesen;

/**
 * Ersetzter Collector: liest die Datei unter dem übergebenen Namen aus dem
 * Hotdir und liefert ihren Inhalt als Dokument zurück. Mit warteAuf wartet er,
 * bis so viele Aufrufe angekommen sind (gleichzeitige Anfragen), und liest erst
 * dann.
 */
function collectorLiestHotdir({ warteAuf = 1 } = {}) {
  let freigeben;
  const alleDa = new Promise((resolve) => (freigeben = resolve));
  let angekommen = 0;
  mockParseDocument.mockImplementation(async (hotdirName, options) => {
    angekommen += 1;
    if (angekommen >= warteAuf) freigeben();
    await alleDa;
    const pageContent = fs.readFileSync(
      path.join(hotdirPath, hotdirName),
      "utf8"
    );
    gelesen.push({ hotdirName, options, pageContent });
    return {
      success: true,
      reason: null,
      documents: [
        { pageContent, title: options?.originalFilename ?? hotdirName },
      ],
    };
  });
}

let connector;
const workspace = { id: 1, slug: "ws", chatMode: "chat", openAiTemp: 0.7 };

beforeAll(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});

afterAll(() => {
  console.log.mockRestore();
  console.warn.mockRestore();
  fs.rmSync(workdir, { recursive: true, force: true });
});

beforeEach(() => {
  jest.clearAllMocks();
  gelesen = [];
  connector = {
    defaultTemp: 0.7,
    promptWindowLimit: jest.fn().mockReturnValue(4096),
    compressMessages: jest.fn().mockResolvedValue([]),
    getChatCompletion: jest
      .fn()
      .mockResolvedValue({ textResponse: "Antwort", metrics: {} }),
  };
  helpers.getLLMProvider.mockReturnValue(connector);
  helpers.getVectorDbClass.mockReturnValue({
    hasNamespace: jest.fn().mockResolvedValue(true),
    namespaceCount: jest.fn().mockResolvedValue(0),
    performSimilaritySearch: jest.fn(),
  });
  helpers.checkWorkspaceMessagesLimit.mockResolvedValue({
    limitReached: false,
  });
  helpers.getMessageLimitInfo.mockResolvedValue({
    contingent: "1/Unlimited",
    messagesLimit: null,
  });
});

describe("Anhänge der Chat-API im Hotdir (AK-34)", () => {
  test("zwei gleichnamige Anhänge einer Anfrage: verschiedene Hotdir-Namen, Originalname an den Collector", async () => {
    collectorLiestHotdir();
    const result = await ApiChatHandler.chatSync({
      workspace,
      message: "Was steht in den Anhängen?",
      attachments: [anhang("Inhalt A"), anhang("Inhalt B", { dataUri: true })],
    });

    expect(mockParseDocument).toHaveBeenCalledTimes(2);
    const [[nameA, optionsA], [nameB, optionsB]] = mockParseDocument.mock.calls;
    expect(nameA).toMatch(HOTDIR_NAME);
    expect(nameB).toMatch(HOTDIR_NAME);
    expect(nameA).not.toBe(nameB);
    expect(optionsA).toEqual({ originalFilename: "kurs.txt" });
    expect(optionsB).toEqual({ originalFilename: "kurs.txt" });

    // Jeder Aufruf hat seine eigene Datei gelesen; beide Inhalte kommen in
    // den Kontext und als Quelle mit dem Anhangnamen in die Antwort.
    expect(gelesen.map((entry) => entry.pageContent)).toEqual([
      "Inhalt A",
      "Inhalt B",
    ]);
    expect(connector.compressMessages.mock.calls[0][0].contextTexts).toEqual(
      expect.arrayContaining(["Inhalt A", "Inhalt B"])
    );
    expect(result.type).toBe("textResponse");
    expect(result.sources.map((source) => source.title)).toEqual([
      "kurs.txt",
      "kurs.txt",
    ]);
  });

  test("zwei gleichzeitige Anfragen mit gleichnamigem Anhang: jede liest ihren eigenen Inhalt", async () => {
    // Der Collector liest erst, wenn beide Anhänge im Hotdir liegen. Mit
    // gemeinsamem Namen hätte der zweite den ersten schon überschrieben.
    collectorLiestHotdir({ warteAuf: 2 });
    const [erste, zweite] = await Promise.all([
      ApiChatHandler.chatSync({
        workspace,
        message: "Frage 1",
        sessionId: "sitzung-1",
        attachments: [anhang("Inhalt der ersten Anfrage")],
      }),
      ApiChatHandler.chatSync({
        workspace,
        message: "Frage 2",
        sessionId: "sitzung-2",
        attachments: [anhang("Inhalt der zweiten Anfrage")],
      }),
    ]);

    const names = mockParseDocument.mock.calls.map(([name]) => name);
    expect(names).toHaveLength(2);
    expect(names[0]).toMatch(HOTDIR_NAME);
    expect(names[1]).toMatch(HOTDIR_NAME);
    expect(names[0]).not.toBe(names[1]);
    expect(erste.sources).toHaveLength(1);
    expect(zweite.sources).toHaveLength(1);
    expect(erste.sources[0].text).toMatch(/^Inhalt der ersten Anfrage/);
    expect(zweite.sources[0].text).toMatch(/^Inhalt der zweiten Anfrage/);
  });
});
