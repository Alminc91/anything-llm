/* eslint-env jest, node */
// UP-01a, AK-25: Zugangsprüfung vor den Verlaufs-Routen des Widgets.
//
// Die öffentlichen Routen, die Chats einer Widget-Sitzung lesen oder ändern,
// prüfen wie der Chat-Endpunkt (canRespond): Widget aktiv, Origin in der
// Allowlist (und EMBED_REQUIRE_ALLOWLIST), dazu die Sitzungs-ID aus dem Pfad
// als UUID. Von der eingetragenen Domain mit gültiger Sitzung bleibt alles
// wie bisher.
// - GET und DELETE /embed/:embedId/:sessionId (Verlauf, „Neuer Chat“)
// - F2, fork-eigene Routen: GET /embed/:embedId/:sessionId/conversations
//   („Frühere Chats“, KIE-503) und POST /embed/:embedId/:sessionId/feedback
//   (Bewertung, KIE-504). Die Sprach-Routen des Widgets gehören nicht dazu.
//
// Echte Routen, echte Modelle, echte SQLite-Datei
// (helpers/sqliteTestDatabase.js).
jest.mock(
  "../../utils/prisma",
  () => require("../helpers/sqliteTestDatabase").testPrisma
);
jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn(), flush: jest.fn() },
}));
jest.mock("../../utils/chats/embed", () => ({
  streamChatWithForEmbed: jest.fn(),
}));
jest.mock("../../utils/TextToSpeech", () => ({
  getTTSProvider: jest.fn(),
  isTTSConfigured: jest.fn(),
}));
jest.mock("../../utils/SpeechToText", () => ({
  getSTTProvider: jest.fn(),
  isSTTConfigured: jest.fn(),
}));

const {
  createTestDatabase,
  removeTestDatabases,
  createWorkspace,
  createEmbed,
  seedEmbedChats,
} = require("../helpers/sqliteTestDatabase");
const { collectRoutes, invoke } = require("../endpoints/support/routeHarness");
const { embeddedEndpoints } = require("../../endpoints/embed");
const { EmbedChats } = require("../../models/embedChats");
const { MessageLedger } = require("../../models/messageLedger");

// Der erste Test jeder Datei erzeugt die Vorlage mit `prisma migrate deploy`.
jest.setTimeout(60000);

const routes = collectRoutes(embeddedEndpoints);
const SESSION = "6f1c2a1e-3b4d-4c5e-8f60-718293a4b5c6";
const ORIGIN = "https://www.vhs-beispiel.de";
const FOREIGN = "https://fremde-seite.de";
const SWITCH = "EMBED_REQUIRE_ALLOWLIST";

const originalEnv = process.env;

/** Aufruf einer Widget-Route mit Origin-Kopfzeile wie aus dem Browser. */
function call(route, { origin = ORIGIN, params, body, query } = {}) {
  const setOrigin = (request, _response, next) => {
    if (origin !== null) request.headers.origin = origin;
    next();
  };
  return invoke([setOrigin, ...routes[route]], { params, body, query });
}

const READ = "GET /embed/:embedId/:sessionId";
const RESET = "DELETE /embed/:embedId/:sessionId";
const CONVERSATIONS = "GET /embed/:embedId/:sessionId/conversations";
const FEEDBACK = "POST /embed/:embedId/:sessionId/feedback";

let db;
let workspace;
let embed;
beforeEach(async () => {
  MessageLedger._resetCache();
  EmbedChats._resetFeedbackLimits();
  process.env = { ...originalEnv };
  delete process.env[SWITCH];
  db = await createTestDatabase();
  workspace = await createWorkspace(db.client);
  embed = await createEmbed(db.client, workspace, {
    allowlist_domains: JSON.stringify([ORIGIN]),
  });
  await seedEmbedChats(db.client, [
    {
      embed_id: embed.id,
      session_id: SESSION,
      prompt: "Wann beginnt der Yogakurs?",
      response: JSON.stringify({ text: "Am Montag um 18 Uhr." }),
    },
  ]);
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(async () => {
  process.env = originalEnv;
  jest.restoreAllMocks();
  await db.close();
});
afterAll(() => removeTestDatabases());

async function visibleChats() {
  return await db.client.embed_chats.count({
    where: { embed_id: embed.id, include: true },
  });
}

async function disable() {
  await db.client.embed_configs.update({
    where: { id: embed.id },
    data: { enabled: false },
  });
}

describe("Verlauf und Löschen (GET/DELETE /embed/:embedId/:sessionId)", () => {
  const params = () => ({ embedId: embed.uuid, sessionId: SESSION });

  test("eingetragene Domain, gültige Sitzung: Verlauf wie bisher", async () => {
    const result = await call(READ, { params: params() });

    expect(result.statusCode).toBe(200);
    expect(result.body.history.map((message) => message.content)).toEqual([
      "Wann beginnt der Yogakurs?",
      "Am Montag um 18 Uhr.",
    ]);
  });

  test("eingetragene Domain, gültige Sitzung: Löschen wie bisher", async () => {
    const result = await call(RESET, { params: params() });

    expect(result.statusCode).toBe(200);
    expect(await visibleChats()).toBe(0);
  });

  test("deaktiviertes Widget: 503, kein Verlauf, nichts gelöscht", async () => {
    await disable();

    const read = await call(READ, { params: params() });
    const reset = await call(RESET, { params: params() });

    for (const result of [read, reset]) {
      expect(result.statusCode).toBe(503);
      expect(result.body).not.toHaveProperty("history");
      expect(result.body.error).toMatch(/disabled by the administrator/);
    }
    expect(await visibleChats()).toBe(1);
  });

  test("fremde Origin oder keine: 401, kein Verlauf, nichts gelöscht", async () => {
    for (const origin of [FOREIGN, "null", null]) {
      const read = await call(READ, { origin, params: params() });
      const reset = await call(RESET, { origin, params: params() });
      for (const result of [read, reset]) {
        expect([origin, result.statusCode]).toEqual([origin, 401]);
        expect(result.body).toMatchObject({ error: "Invalid request." });
      }
    }
    expect(await visibleChats()).toBe(1);
  });

  test("Sitzungs-ID keine UUID: 404", async () => {
    for (const sessionId of ["sitzung", `${SESSION}x`, "' OR 1=1 --"]) {
      const read = await call(READ, {
        params: { embedId: embed.uuid, sessionId },
      });
      const reset = await call(RESET, {
        params: { embedId: embed.uuid, sessionId },
      });
      for (const result of [read, reset]) {
        expect([sessionId, result.statusCode]).toEqual([sessionId, 404]);
        expect(result.body).toEqual({ error: "Invalid session ID." });
      }
    }
  });

  test("EMBED_REQUIRE_ALLOWLIST gesetzt: Widget ohne Allowlist 401", async () => {
    process.env[SWITCH] = "true";
    await db.client.embed_configs.update({
      where: { id: embed.id },
      data: { allowlist_domains: null },
    });

    const read = await call(READ, { params: params() });
    expect(read.statusCode).toBe(401);
    expect(read.body).not.toHaveProperty("history");

    delete process.env[SWITCH];
    expect((await call(READ, { params: params() })).statusCode).toBe(200);
  });
});

describe("F2: Konversationsliste und Bewertung", () => {
  const params = (sessionId = SESSION) => ({ embedId: embed.uuid, sessionId });

  function firstChat() {
    return db.client.embed_chats.findFirst({ where: { embed_id: embed.id } });
  }

  async function chatId() {
    return (await firstChat()).id;
  }

  async function feedbackScore() {
    return (await firstChat()).feedbackScore;
  }

  function rate(options = {}) {
    return chatId().then((id) =>
      call(FEEDBACK, {
        params: params(),
        body: { chatId: id, feedback: true },
        ...options,
      })
    );
  }

  test("eingetragene Domain, gültige Sitzung: Liste wie bisher", async () => {
    const result = await call(CONVERSATIONS, { params: params() });

    expect(result.statusCode).toBe(200);
    expect(result.body.conversations).toHaveLength(1);
    expect(result.body.conversations[0]).toMatchObject({
      conversationId: SESSION,
      title: "Wann beginnt der Yogakurs?",
    });
  });

  test("eingetragene Domain, gültige Sitzung: Bewertung wie bisher", async () => {
    const result = await rate();

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ success: true });
    expect(await feedbackScore()).toBe(true);
  });

  test("deaktiviertes Widget: 503, keine Liste, keine Bewertung", async () => {
    await disable();

    const list = await call(CONVERSATIONS, { params: params() });
    const feedback = await rate();

    for (const result of [list, feedback]) {
      expect(result.statusCode).toBe(503);
      expect(result.body.error).toMatch(/disabled by the administrator/);
    }
    expect(list.body).not.toHaveProperty("conversations");
    expect(await feedbackScore()).toBeNull();
  });

  test("fremde Origin oder keine: 401, keine Liste, keine Bewertung", async () => {
    for (const origin of [FOREIGN, "null", null]) {
      const list = await call(CONVERSATIONS, { origin, params: params() });
      const feedback = await rate({ origin });
      for (const result of [list, feedback]) {
        expect([origin, result.statusCode]).toEqual([origin, 401]);
        expect(result.body).toMatchObject({ error: "Invalid request." });
      }
    }
    expect(await feedbackScore()).toBeNull();
  });

  test("Sitzungs-ID keine UUID: 404", async () => {
    const id = await chatId();
    for (const sessionId of ["sitzung", `${SESSION}x`]) {
      const list = await call(CONVERSATIONS, { params: params(sessionId) });
      const feedback = await call(FEEDBACK, {
        params: params(sessionId),
        body: { chatId: id, feedback: true },
      });
      for (const result of [list, feedback]) {
        expect([sessionId, result.statusCode]).toEqual([sessionId, 404]);
        expect(result.body).toEqual({ error: "Invalid session ID." });
      }
    }
  });
});
