/* eslint-env jest, node */
// UP-01a — Bindung der Workspace-Routen an Workspace und Besitzer.
//
// - AK-8 (Upstream 7908c1037, GHSA-2qmm-82f7-8qj5): Bewertung nur auf eigene
//   Chats.
// - AK-9 (Upstream 4f3f77119, GHSA-jwqg-jfg3-x5vv): Sprachausgabe nur für
//   eigene Chats, auch nicht aus dem Zwischenspeicher. F1: dieselbe Prüfung
//   für die fork-eigene Route tts-stream, die das Sitzungstoken auch als
//   URL-Parameter annimmt (Audio-Element im Browser).
// - NAK-5: Instanzen ohne Mehrbenutzermodus (Chats mit user_id null) werden
//   von keiner der neuen Prüfungen abgewiesen.
//
// Geprüft wird gegen die echten Routen mit ihrer ganzen Middleware-Kette
// (siehe endpoints/support/routeHarness.js); ersetzt sind nur die Datenbank
// und der Sprachdienst.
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
jest.mock("../../utils/TextToSpeech", () => ({
  getTTSProvider: jest.fn(),
  isTTSConfigured: jest.fn(() => true),
}));

const prisma = require("../../utils/prisma");
const { getTTSProvider } = require("../../utils/TextToSpeech");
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
  tts: routes["GET /workspace/:slug/tts/:chatId"],
  ttsStream: routes["GET /workspace/:slug/tts-stream/:chatId"],
};

const AUDIO = Buffer.from("audio-der-antwort");
const STREAMED_AUDIO = Buffer.from("gestreamtes-audio");
const ttsProvider = {
  ttsBuffer: jest.fn(async () => AUDIO),
  ttsStream: jest.fn(async (_text, response) => {
    response.write(STREAMED_AUDIO.toString());
  }),
};

// Der Zwischenspeicher der Sprachausgabe lebt so lange wie die registrierten
// Routen, also über alle Tests der Datei: jeder Test bekommt einen eigenen
// Workspace-Slug.
let workspaceCounter = 0;
let workspace;
beforeEach(() => {
  prisma.__reset();
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  ttsProvider.ttsBuffer.mockClear();
  ttsProvider.ttsStream.mockClear();
  getTTSProvider.mockReturnValue(ttsProvider);
  workspaceCounter += 1;
  workspace = prisma.__seed("workspaces", {
    name: "Kurse",
    slug: `kurse-${workspaceCounter}`,
  });
});
afterEach(() => jest.restoreAllMocks());

/**
 * Ruft eine Route auf, die mit writeHead/end(Buffer) antwortet, und hält das
 * gesendete Audio fest (audio: Buffer oder null).
 */
async function invokeAudio(chain, request) {
  const result = await invoke(chain, {
    ...request,
    prepare: (response, outcome) => {
      outcome.audio = null;
      response.headersSent = false;
      response.writeHead = (code, headers = {}) => {
        outcome.statusCode = code;
        Object.assign(outcome.headers, headers);
        response.headersSent = true;
        return response;
      };
      response.end = (payload) => {
        if (payload !== undefined) outcome.audio = Buffer.from(payload);
        else if (outcome.chunks.length > 0)
          outcome.audio = Buffer.from(outcome.chunks.join(""));
        outcome.sent += 1;
        return response;
      };
    },
  });
  return result;
}

const requestTts = (chat, token) =>
  invokeAudio(ROUTE.tts, {
    params: { slug: workspace.slug, chatId: String(chat.id) },
    token,
  });

/** tts-stream mit Token im Header oder, wie das Audio-Element, als ?token= */
const requestTtsStream = (chat, token, { viaQuery = false } = {}) =>
  invokeAudio(ROUTE.ttsStream, {
    params: { slug: workspace.slug, chatId: String(chat.id) },
    ...(viaQuery ? { query: token ? { token } : {} } : { token }),
  });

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

describe("tts_besitzer (AK-9)", () => {
  test("Nutzer 2 erhält für den Chat von Nutzer 1 kein Audio: 404", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspace.id]);
    const other = createUser(prisma, "default", [workspace.id]);
    const chat = seedChat(owner.id);

    const result = await requestTts(chat, other.token);

    expect(result.statusCode).toBe(404);
    expect(result.audio).toBeNull();
    expect(ttsProvider.ttsBuffer).not.toHaveBeenCalled();
  });

  test("auch nicht aus dem Zwischenspeicher, nachdem Nutzer 1 sein Audio abgerufen hat", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspace.id]);
    const other = createUser(prisma, "default", [workspace.id]);
    const chat = seedChat(owner.id);

    const own = await requestTts(chat, owner.token);
    expect(own.statusCode).toBe(200);
    expect(own.audio).toEqual(AUDIO);

    const foreign = await requestTts(chat, other.token);
    expect(foreign.statusCode).toBe(404);
    expect(foreign.audio).toBeNull();
  });

  test("nicht vorhandener Chat: 404 statt Serverfehler", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspace.id]);

    const result = await requestTts({ id: 999 }, owner.token);

    expect(result.statusCode).toBe(404);
    expect(result.audio).toBeNull();
  });

  test("Nutzer 1 erhält das Audio seines Chats unverändert", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspace.id]);
    const chat = seedChat(owner.id);

    const result = await requestTts(chat, owner.token);

    expect(result.statusCode).toBe(200);
    expect(result.headers["Content-Type"]).toBe("audio/mpeg");
    expect(result.audio).toEqual(AUDIO);
    expect(ttsProvider.ttsBuffer).toHaveBeenCalledWith("Ja, dienstags.");
  });

  test("tts-stream (F1): Nutzer 2 erhält für den Chat von Nutzer 1 kein Audio, weder mit Token im Header noch als URL-Parameter", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspace.id]);
    const other = createUser(prisma, "default", [workspace.id]);
    const chat = seedChat(owner.id);

    for (const viaQuery of [false, true]) {
      const result = await requestTtsStream(chat, other.token, { viaQuery });
      expect(result.statusCode).toBe(404);
      expect(result.audio).toBeNull();
    }
    expect(ttsProvider.ttsStream).not.toHaveBeenCalled();
    expect(ttsProvider.ttsBuffer).not.toHaveBeenCalled();
  });

  test("tts-stream (F1): nicht vorhandener Chat: 404 statt Serverfehler", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspace.id]);

    const result = await requestTtsStream({ id: 999 }, owner.token);

    expect(result.statusCode).toBe(404);
    expect(result.audio).toBeNull();
  });

  test("tts-stream (F1): Nutzer 1 erhält den Audio-Strom seines Chats unverändert, auch mit Token als URL-Parameter", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspace.id]);
    const chat = seedChat(owner.id);

    for (const viaQuery of [false, true]) {
      const result = await requestTtsStream(chat, owner.token, { viaQuery });
      expect(result.statusCode).toBe(200);
      expect(result.headers["Content-Type"]).toBe("audio/mpeg");
      expect(result.audio).toEqual(STREAMED_AUDIO);
    }
    expect(ttsProvider.ttsStream).toHaveBeenCalledWith(
      "Ja, dienstags.",
      expect.anything()
    );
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

  test("Sprachausgabe ohne Mehrbenutzermodus (user_id null) liefert Audio", async () => {
    setMultiUserMode(prisma, false);
    const chat = seedChat(null);

    const result = await requestTts(chat, null);

    expect(result.statusCode).toBe(200);
    expect(result.audio).toEqual(AUDIO);
  });

  test("tts-stream ohne Mehrbenutzermodus (user_id null) liefert den Audio-Strom", async () => {
    setMultiUserMode(prisma, false);
    const chat = seedChat(null);

    const result = await requestTtsStream(chat, null);

    expect(result.statusCode).toBe(200);
    expect(result.audio).toEqual(STREAMED_AUDIO);
  });
});
