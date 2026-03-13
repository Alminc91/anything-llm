/* eslint-env jest, node */
// UP-01a — Bindung der Workspace-Routen an Workspace und Besitzer.
//
// - AK-8 (Upstream 7908c1037, GHSA-2qmm-82f7-8qj5): Bewertung nur auf eigene
//   Chats.
// - NAK-5: Instanzen ohne Mehrbenutzermodus (Chats mit user_id null) werden
//   von keiner der neuen Prüfungen abgewiesen.
//
// Geprüft wird gegen die echten Routen mit ihrer ganzen Middleware-Kette
// (siehe endpoints/support/routeHarness.js); ersetzt ist nur die Datenbank.
jest.mock("../../utils/prisma", () =>
  require("../endpoints/support/routeHarness").createFakePrisma()
);
jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn() },
}));
jest.mock("../../models/eventLogs", () => ({
  EventLogs: { logEvent: jest.fn() },
}));
jest.mock("../../utils/AiProviders/modelMap", () => ({
  MODEL_MAP: { get: () => null },
}));

const prisma = require("../../utils/prisma");
const { workspaceEndpoints } = require("../../endpoints/workspaces");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
  createUser,
} = require("../endpoints/support/routeHarness");

const routes = collectRoutes(workspaceEndpoints);
const ROUTE = {
  feedback: routes["POST /workspace/:slug/chat-feedback/:chatId"],
};

let workspace;
beforeEach(() => {
  prisma.__reset();
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  workspace = prisma.__seed("workspaces", { name: "Kurse", slug: "kurse" });
});
afterEach(() => jest.restoreAllMocks());

function seedChat(userId) {
  return prisma.__seed("workspace_chats", {
    workspaceId: workspace.id,
    user_id: userId,
    prompt: "Gibt es Yogakurse?",
    response: JSON.stringify({ text: "Ja, dienstags.", sources: [] }),
    include: true,
    feedbackScore: null,
    createdAt: new Date(),
  });
}

const feedbackOf = (chat) =>
  prisma.__rows("workspace_chats").find((row) => row.id === chat.id)
    .feedbackScore;

const sendFeedback = (chat, token, feedback = 1) =>
  invoke(ROUTE.feedback, {
    params: { slug: workspace.slug, chatId: String(chat.id) },
    body: { feedback },
    token,
  });

describe("feedback_besitzer (AK-8)", () => {
  test("Nutzer 2 bewertet den Chat von Nutzer 1 nicht: 404, Bewertung unverändert", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspace.id]);
    const other = createUser(prisma, "default", [workspace.id]);
    const chat = seedChat(owner.id);

    const result = await sendFeedback(chat, other.token);

    expect(result.statusCode).toBe(404);
    expect(feedbackOf(chat)).toBeNull();
  });

  test("Nutzer 2 löscht die Bewertung von Nutzer 1 nicht", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspace.id]);
    const other = createUser(prisma, "default", [workspace.id]);
    const chat = seedChat(owner.id);
    expect((await sendFeedback(chat, owner.token, 1)).statusCode).toBe(200);

    const result = await sendFeedback(chat, other.token, null);

    expect(result.statusCode).toBe(404);
    expect(feedbackOf(chat)).toBe(true);
  });

  test("Nutzer 1 bewertet seinen eigenen Chat: 200, gespeichert", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspace.id]);
    const chat = seedChat(owner.id);

    const result = await sendFeedback(chat, owner.token, 1);
    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ success: true });
    expect(feedbackOf(chat)).toBe(true);

    expect((await sendFeedback(chat, owner.token, 0)).statusCode).toBe(200);
    expect(feedbackOf(chat)).toBe(false);
  });
});

describe("ohne_mehrbenutzer (NAK-5)", () => {
  test("Bewertung ohne Mehrbenutzermodus (user_id null) wird gespeichert", async () => {
    setMultiUserMode(prisma, false);
    const chat = seedChat(null);

    const result = await sendFeedback(chat, null, 1);

    expect(result.statusCode).toBe(200);
    expect(feedbackOf(chat)).toBe(true);
  });
});
