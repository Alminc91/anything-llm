/* eslint-env jest, node */
// UP-01a, AK-31 und NAK-10 (Upstream 08ff2c733, GHSA-8wh8-3v68-whwj): Der
// Systemprompt eines Widget-Chats wird ohne Nutzeridentität aus der Anfrage
// gebaut. Vorher reichte embed.js das Feld username aus dem Body an
// chatPrompt weiter; schickte ein Besucher username als Objekt mit id, löste
// chatPrompt die Nutzervariablen ({user.name}, {user.bio}, {user.id}) mit
// den Daten dieses Kontos auf, und der Besucher konnte sie abfragen.
//
// Der Fork hat keine Memories; von Upstream kommt nur der Teil, der embed.js
// null statt username übergeben lässt.
//
// Vergleichstest: Für eine Anfrage ohne username und mit username als
// Zeichenkette (so schickt es das Widget) ist der Systemprompt genau der, den
// der Fork vorher gebaut hat: chatPrompt mit userId undefined (eine
// Zeichenkette hat keine id), danach embedSystemPrompt in derselben
// Reihenfolge (Prefix-Cache). Workspace- und eigene Variablen werden weiter
// aufgelöst, die Nutzervariablen bleiben Platzhalter.
//
// Durch die echte Kette streamChatWithForEmbed mit echtem chatPrompt und
// echten SystemPromptVariables; ersetzt sind Datenbank, Vektorsuche und LLM
// (Gerüst wie utils/chats/embedStreamEarlierQuestions.test.js).
jest.mock("../../utils/prisma", () => ({
  embed_chats: { findMany: jest.fn().mockResolvedValue([]) },
  system_settings: { findFirst: jest.fn().mockResolvedValue(null) },
  system_prompt_variables: { findMany: jest.fn() },
  users: { findUnique: jest.fn() },
  workspaces: { findUnique: jest.fn() },
}));
jest.mock("../../models/workspace", () => ({
  Workspace: {
    _resolveVectorSearchMode: jest.fn().mockResolvedValue("default"),
  },
}));
jest.mock("../../utils/helpers", () => ({
  getVectorDbClass: jest.fn(),
  getLLMProvider: jest.fn(),
}));
jest.mock("../../utils/chats/courseInventory", () => ({
  courseInventoryGuard: jest.fn().mockResolvedValue(null),
}));
jest.mock("../../utils/DocumentManager", () => ({
  DocumentManager: class {
    pinnedDocs() {
      return Promise.resolve([]);
    }
  },
}));
jest.mock("../../utils/chats/metadataFilterResolver", () => ({
  startMetadataFilterResolution: jest.fn(() => null),
}));
jest.mock("../../utils/helpers/chat", () => ({
  fillSourceWindow: jest.fn(({ searchResults = [] }) => ({
    sources: searchResults,
    contextTexts: searchResults.map((s) => s.text),
  })),
}));

const prisma = require("../../utils/prisma");
const helpers = require("../../utils/helpers");
const { EmbedChats } = require("../../models/embedChats");
const {
  streamChatWithForEmbed,
  embedSystemPrompt,
} = require("../../utils/chats/embed");

const WORKSPACE_PROMPT =
  "Sie sind der Assistent von {workspace.name} (Workspace {workspace.id}) in {kursort}. " +
  "Nutzer: {user.name}, {user.bio}, {user.id}.";
// So hat der Fork den Prompt für Widget-Besucher bisher aufgelöst
const EXPANDED_PROMPT =
  "Sie sind der Assistent von VHS Musterstadt (Workspace 9) in Rathausplatz 1, Musterstadt. " +
  "Nutzer: [User name], [User bio], [User id].";
const ADMIN = {
  id: 1,
  username: "admin-kufer",
  bio: "Interne Notiz: Zugang über VPN 10.0.0.5",
};

function makeEmbed(courseCards) {
  return {
    id: 3,
    chat_mode: "chat",
    message_limit: 2,
    visual_config: JSON.stringify({ courseCards }),
    workspace: {
      id: 9,
      slug: "chatbot",
      name: "VHS Musterstadt",
      openAiPrompt: WORKSPACE_PROMPT,
      messagesLimit: null,
      topN: 4,
      queryRewriteMode: "off",
    },
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest
    .spyOn(EmbedChats, "new")
    .mockResolvedValue({ chat: { id: 42 }, message: null });
  prisma.system_prompt_variables.findMany.mockResolvedValue([
    {
      id: 1,
      key: "kursort",
      value: "Rathausplatz 1, Musterstadt",
      description: null,
      type: "static",
      userId: null,
    },
  ]);
  prisma.users.findUnique.mockImplementation(async ({ where, select }) =>
    where.id === ADMIN.id
      ? Object.fromEntries(Object.keys(select).map((k) => [k, ADMIN[k]]))
      : null
  );
  prisma.workspaces.findUnique.mockImplementation(async ({ where }) =>
    where.id === 9 ? { name: "VHS Musterstadt" } : null
  );
  helpers.getVectorDbClass.mockReturnValue({
    hasNamespace: jest.fn().mockResolvedValue(true),
    namespaceCount: jest.fn().mockResolvedValue(10),
    performSimilaritySearch: jest.fn().mockResolvedValue({
      contextTexts: [],
      sources: [],
      message: null,
    }),
  });
});
afterEach(() => jest.restoreAllMocks());

/** Systemprompt, den das Antwortmodell für eine Widget-Frage bekommt. */
async function systemPromptFor({ username, courseCards = "off" } = {}) {
  const response = {
    locals: {},
    write: jest.fn(),
    on: jest.fn(),
    removeListener: jest.fn(),
  };
  const connector = {
    defaultTemp: 0.7,
    promptWindowLimit: jest.fn().mockReturnValue(4096),
    compressMessages: jest.fn().mockResolvedValue([]),
    streamingEnabled: jest.fn().mockReturnValue(true),
    getChatCompletion: jest.fn(),
    streamGetChatCompletion: jest.fn().mockResolvedValue({ metrics: {} }),
    handleStream: jest.fn().mockResolvedValue("Gern helfe ich."),
  };
  helpers.getLLMProvider.mockReturnValue(connector);
  await streamChatWithForEmbed(
    response,
    makeEmbed(courseCards),
    "Wo finden die Kurse statt?",
    "6f1c2a9e-0b7d-4e3a-8c55-1a2b3c4d5e6f",
    { conversationId: null, displayMode: "bubble", username }
  );
  expect(connector.compressMessages).toHaveBeenCalledTimes(1);
  return connector.compressMessages.mock.calls[0][0].systemPrompt;
}

describe("Embed-Systemprompt ohne Nutzeridentität aus der Anfrage", () => {
  test.each([
    ["ohne username", undefined],
    ["username als Zeichenkette", "Max Mustermann"],
  ])(
    "vergleich: %s ergibt den bisherigen Systemprompt",
    async (_, username) => {
      for (const courseCards of ["off", "auto"]) {
        const cardsOn = courseCards === "auto";
        expect(await systemPromptFor({ username, courseCards })).toBe(
          embedSystemPrompt(EXPANDED_PROMPT, { cardsOn })
        );
      }
    }
  );

  test("username_objekt: username mit id löst keine Nutzervariablen auf", async () => {
    for (const username of [{ id: 1 }, { id: "1" }, { id: 1, username: "x" }]) {
      const systemPrompt = await systemPromptFor({ username });
      expect(systemPrompt).toBe(
        embedSystemPrompt(EXPANDED_PROMPT, { cardsOn: false })
      );
      expect(systemPrompt).not.toContain(ADMIN.username);
      expect(systemPrompt).not.toContain(ADMIN.bio);
    }
    expect(prisma.users.findUnique).not.toHaveBeenCalled();
  });
});
