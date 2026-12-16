/* eslint-env jest, node */
// UP-01a: Domain-Allowlist der Chat-Widgets im öffentlichen Chat-Endpunkt
// POST /embed/:embedId/stream-chat (Kette validEmbedConfig, setConnectionMeta,
// canRespond).
//
// require_allowlist (AK-14, Hard Constraint 4): Der Schalter
// EMBED_REQUIRE_ALLOWLIST sperrt Widgets ohne Allowlist. Ohne Schalter
// antworten sie wie bisher jeder Seite. Der Schalter wird im Fork nirgends
// gesetzt; er übersteht das Neuschreiben der .env (dumpENV).
//
// array_und_string (AK-13): Die Entwickler-API (POST /v1/embed/new und
// POST /v1/embed/:embedUuid) nimmt allowlist_domains als Array, wie in der
// API-Doku beschrieben, und als kommagetrennte Zeichenkette wie das
// Formular. Bisher löschte ein Array die gespeicherte Allowlist.
//
// origin_vergleich (AK-12, D4): Einträge der Allowlist werden als Origin des
// Browsers verglichen (Schema, Host, Port; klein, ohne Pfad). Einträge mit
// Pfad, Schrägstrich am Ende, Großbuchstaben oder Leerzeichen davor passen
// jetzt; fremde Hosts mit gleichem Anfang und Origin "null" weiter nicht.
// Ergänzt den Upstream-Test server/__tests__/models/embedConfig.test.js.
//
// Echte Route, echte Modelle, echte SQLite-Datei
// (helpers/sqliteTestDatabase.js); ersetzt ist nur die Chat-Antwort selbst.
jest.mock(
  "../../utils/prisma",
  () => require("../helpers/sqliteTestDatabase").testPrisma
);
jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn(), flush: jest.fn() },
}));
jest.mock("../../utils/vectorStore/resetAllVectorStores", () => ({
  resetAllVectorStores: jest.fn(),
}));
jest.mock("../../utils/chats/embed", () => ({
  streamChatWithForEmbed: jest.fn(async (response) => {
    response.write("data: antwort\n\n");
  }),
}));
jest.mock("../../utils/TextToSpeech", () => ({
  getTTSProvider: jest.fn(),
  isTTSConfigured: jest.fn(),
}));
jest.mock("../../utils/SpeechToText", () => ({
  getSTTProvider: jest.fn(),
  isSTTConfigured: jest.fn(),
}));

const fs = require("fs");
const dotenv = require("dotenv");
const {
  createTestDatabase,
  removeTestDatabases,
  createWorkspace,
  createEmbed,
} = require("../helpers/sqliteTestDatabase");
const { collectRoutes, invoke } = require("../endpoints/support/routeHarness");
const { streamChatWithForEmbed } = require("../../utils/chats/embed");
const { embeddedEndpoints } = require("../../endpoints/embed");
const { apiEmbedEndpoints } = require("../../endpoints/api/embed");
const { EmbedConfig } = require("../../models/embedConfig");
const { dumpENV } = require("../../utils/helpers/updateENV");

// Der erste Test jeder Datei erzeugt die Vorlage mit `prisma migrate deploy`.
jest.setTimeout(60000);

const streamChat =
  collectRoutes(embeddedEndpoints)["POST /embed/:embedId/stream-chat"];
const apiRoutes = collectRoutes(apiEmbedEndpoints);
const SESSION = "6f1c2a1e-3b4d-4c5e-8f60-718293a4b5c6";
const API_KEY = "entwickler-schluessel";
const ORIGIN = "https://www.vhs-beispiel.de";
const SWITCH = "EMBED_REQUIRE_ALLOWLIST";

const originalEnv = process.env;

/**
 * Frage an das Widget über die echte Route, mit Origin-Kopfzeile wie aus dem
 * Browser der Seite. passed: Die Anfrage kam bis zur Chat-Antwort.
 */
async function ask(embed, origin = ORIGIN) {
  streamChatWithForEmbed.mockClear();
  const setOrigin = (request, _response, next) => {
    if (origin !== null) request.headers.origin = origin;
    next();
  };
  const result = await invoke([setOrigin, ...streamChat], {
    params: { embedId: embed.uuid },
    body: { sessionId: SESSION, message: "Wann beginnt der Kurs?" },
    prepare: (response) => {
      response.flushHeaders = () => {};
    },
  });
  return { ...result, passed: streamChatWithForEmbed.mock.calls.length > 0 };
}

let db;
let workspace;
beforeEach(async () => {
  process.env = { ...originalEnv };
  delete process.env[SWITCH];
  db = await createTestDatabase();
  workspace = await createWorkspace(db.client);
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(async () => {
  process.env = originalEnv;
  jest.restoreAllMocks();
  await db.close();
});
afterAll(() => removeTestDatabases());

describe("require_allowlist (AK-14)", () => {
  test("Schalter gesetzt: Widget ohne Allowlist lehnt mit 401 ab", async () => {
    process.env[SWITCH] = "true";
    const embed = await createEmbed(db.client, workspace);

    const result = await ask(embed);

    expect(result.passed).toBe(false);
    expect(result.statusCode).toBe(401);
    expect(result.body).toMatchObject({
      type: "abort",
      close: true,
      error: "Invalid request.",
    });
  });

  test("Schalter nicht gesetzt: Widget ohne Allowlist wie bisher", async () => {
    const embed = await createEmbed(db.client, workspace);

    for (const origin of [ORIGIN, "https://fremde-seite.de", null]) {
      const result = await ask(embed, origin);
      expect(result).toMatchObject({ passed: true, statusCode: 200 });
      expect(result.body).toBe("data: antwort\n\n");
    }
  });

  test("Schalter gesetzt: Widget mit Allowlist wie bisher", async () => {
    process.env[SWITCH] = "true";
    const embed = await createEmbed(db.client, workspace, {
      allowlist_domains: JSON.stringify([ORIGIN]),
    });

    expect(await ask(embed)).toMatchObject({ passed: true, statusCode: 200 });
    expect(await ask(embed, "https://fremde-seite.de")).toMatchObject({
      passed: false,
      statusCode: 401,
    });
  });

  test("dumpENV: der Schalter übersteht das Neuschreiben der .env", () => {
    const writeSpy = jest
      .spyOn(fs, "writeFileSync")
      .mockImplementation(() => {});
    process.env = { LLM_PROVIDER: "generic-openai", [SWITCH]: "true" };

    expect(dumpENV()).toBe(true);

    const content = writeSpy.mock.calls[0][1];
    expect(dotenv.parse(content)[SWITCH]).toBe("true");
  });

  test("Anlegen ohne Allowlist: Hinweis im Log nur ohne Schalter", async () => {
    const { embed } = await EmbedConfig.new({ workspace_id: workspace.id });
    expect(embed.allowlist_domains).toBeNull();
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining(`Set ${SWITCH}="true"`)
    );

    console.warn.mockClear();
    process.env[SWITCH] = "true";
    await EmbedConfig.new({ workspace_id: workspace.id });
    await EmbedConfig.new({
      workspace_id: workspace.id,
      allowlist_domains: "vhs-beispiel.de",
    });
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe("array_und_string (AK-13)", () => {
  const STORED = JSON.stringify([
    "https://vhs-beispiel.de",
    "https://shop.vhs-beispiel.de",
  ]);

  beforeEach(async () => {
    await db.client.api_keys.create({ data: { secret: API_KEY } });
  });

  async function stored(uuid) {
    return (await db.client.embed_configs.findFirst({ where: { uuid } }))
      .allowlist_domains;
  }

  test("Anlegen: Array und Zeichenkette ergeben dieselbe Liste", async () => {
    const created = [];
    for (const allowlist_domains of [
      ["vhs-beispiel.de", "https://shop.vhs-beispiel.de"],
      "vhs-beispiel.de,https://shop.vhs-beispiel.de",
    ]) {
      const result = await invoke(apiRoutes["POST /v1/embed/new"], {
        token: API_KEY,
        body: { workspace_slug: workspace.slug, allowlist_domains },
      });
      expect(result.statusCode).toBe(200);
      expect(result.body.error).toBeNull();
      created.push(await stored(result.body.embed.uuid));
    }
    expect(created).toEqual([STORED, STORED]);
  });

  test("Ändern mit Array: die Allowlist bleibt gesetzt und wirkt", async () => {
    const embed = await createEmbed(db.client, workspace, {
      allowlist_domains: JSON.stringify(["https://alt.vhs-beispiel.de"]),
    });

    const result = await invoke(apiRoutes["POST /v1/embed/:embedUuid"], {
      token: API_KEY,
      params: { embedUuid: embed.uuid },
      body: { allowlist_domains: ["www.vhs-beispiel.de"] },
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ success: true, error: null });
    expect(await stored(embed.uuid)).toBe(
      JSON.stringify(["https://www.vhs-beispiel.de"])
    );
    expect(await ask(embed, ORIGIN)).toMatchObject({ passed: true });
    expect(await ask(embed, "https://fremde-seite.de")).toMatchObject({
      passed: false,
      statusCode: 401,
    });
  });

  test("Ändern mit Zeichenkette: wie bisher", async () => {
    const embed = await createEmbed(db.client, workspace);

    await invoke(apiRoutes["POST /v1/embed/:embedUuid"], {
      token: API_KEY,
      params: { embedUuid: embed.uuid },
      body: {
        allowlist_domains: "vhs-beispiel.de,https://shop.vhs-beispiel.de",
      },
    });

    expect(await stored(embed.uuid)).toBe(STORED);
  });

  test("Einträge, die keine Zeichenkette sind, fallen weg, der Rest bleibt", async () => {
    const embed = await createEmbed(db.client, workspace);

    await invoke(apiRoutes["POST /v1/embed/:embedUuid"], {
      token: API_KEY,
      params: { embedUuid: embed.uuid },
      body: { allowlist_domains: ["vhs-beispiel.de", 5, null, { a: 1 }] },
    });

    expect(await stored(embed.uuid)).toBe(
      JSON.stringify(["https://vhs-beispiel.de"])
    );
  });
});

describe("origin_vergleich (AK-12)", () => {
  const TYPED = [
    "https://www.kunde.de/",
    "HTTPS://Shop.Kunde.de/kurse",
    " https://b.kunde.de",
  ];
  const ALLOWED = [
    "https://www.kunde.de",
    "https://shop.kunde.de",
    "https://b.kunde.de",
  ];
  const DENIED = ["https://www.kunde.de.evil.net", "null", null];

  async function expectOrigins(embed) {
    for (const origin of ALLOWED)
      expect([origin, await ask(embed, origin)]).toEqual([
        origin,
        expect.objectContaining({ passed: true, statusCode: 200 }),
      ]);
    for (const origin of DENIED) {
      const result = await ask(embed, origin);
      expect([origin, result.passed, result.statusCode]).toEqual([
        origin,
        false,
        401,
      ]);
      expect(result.body.error).toBe("Invalid request.");
    }
  }

  test("gespeicherte Einträge wie eingetippt", async () => {
    const embed = await createEmbed(db.client, workspace, {
      allowlist_domains: JSON.stringify(TYPED),
    });
    await expectOrigins(embed);
  });

  test("über das Formular gespeichert (kommagetrennt)", async () => {
    const embed = await createEmbed(db.client, workspace);
    const result = await EmbedConfig.update(embed.id, {
      allowlist_domains: TYPED.join(","),
    });
    expect(result).toEqual({ success: true, error: null });

    await expectOrigins(embed);
  });
});
