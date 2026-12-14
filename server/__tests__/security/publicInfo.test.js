/* eslint-env jest, node */
// UP-01a, AK-32: Auskünfte ohne Anmeldung.
//
// dumpENV() schreibt server/.env neu, sobald Einstellungen gespeichert
// werden. Ein Schalter, der nicht in der Liste der geschützten Schlüssel
// steht, fehlt danach in der Datei und ist nach dem nächsten Neustart aus.
// Geprüft wird der geschriebene Inhalt; fs.writeFileSync ist gemockt, es
// entsteht keine Datei. process.env ist je Test ein kleines, festes Objekt.
// - DISABLE_SWAGGER_DOCS (c0e941488): schaltet /api/docs ab.
// - DISABLE_METRICS_ENDPOINT (c09740cab): GET /utils/metrics antwortet mit
//   404 statt Version, Modus, Vektor-DB und Plattenbelegung.
//
// metrics_ohne_anmeldung (F3): Ohne Anmeldung liefert GET /utils/metrics nur
// { online: true }. Angemeldet ist, wen validatedRequest durchlässt; im
// Einzelbenutzerbetrieb ohne Passwort also jeder, wie bei allen Routen.
// Angemeldete Nutzer bekommen dieselbe Antwort wie bisher (die Oberfläche
// zeigt daraus die Version in der Einstellungs-Sidebar und schickt dafür
// ihr Token mit, frontend/__tests__/publicInfoHeaders.test.mjs).
//
// setup_complete_ohne_anmeldung (F4): GET /setup-complete nennt ohne
// Anmeldung nur, was Anmeldeseite und Passwortabfrage brauchen. Keine
// Adressen von LLM, Embedding, Reranker, TTS, STT oder Vektor-DB, kein
// Speicherpfad, keine Modellnamen. Angemeldet wie bisher alles.
//
// Die Routen laufen mit ihrer ganzen Kette (endpoints/support/routeHarness).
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

// Zuerst validatedRequest, wie in einem Prozess, der es vor endpoints/utils
// lädt: validatedRequest > EncryptionManager > updateENV >
// resetAllVectorStores > models/documents > endpoints/utils. Dabei ist
// validatedRequest noch halb geladen; endpoints/utils darf die Prüfung erst
// beim Aufruf holen.
require("../../utils/middleware/validatedRequest");
const fs = require("fs");
const dotenv = require("dotenv");
const prisma = require("../../utils/prisma");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
  createUser,
} = require("../endpoints/support/routeHarness");
const { makeJWT } = require("../../utils/http");
const { EncryptionManager } = require("../../utils/EncryptionManager");
const { dumpENV } = require("../../utils/helpers/updateENV");
const { utilEndpoints } = require("../../endpoints/utils");
const { systemEndpoints } = require("../../endpoints/system");
const { SystemSettings } = require("../../models/systemSettings");

const metrics = collectRoutes(utilEndpoints)["GET /utils/metrics"];
const setupComplete = collectRoutes(systemEndpoints)["GET /setup-complete"];

const originalEnv = process.env;

beforeEach(() => {
  process.env = { ...originalEnv };
  delete process.env.DISABLE_METRICS_ENDPOINT;
  delete process.env.AUTH_TOKEN;
  prisma.__reset();
  setMultiUserMode(prisma, true);
});

afterEach(() => {
  process.env = originalEnv;
});

describe("dumpENV: Schalter bleiben in der .env", () => {
  let writeSpy;

  beforeEach(() => {
    writeSpy = jest.spyOn(fs, "writeFileSync").mockImplementation(() => {});
  });

  afterEach(() => {
    writeSpy.mockRestore();
  });

  /** Ruft dumpENV() mit genau diesen Variablen auf und liefert den .env-Text. */
  function dumpWith(env) {
    process.env = { ...env };
    expect(dumpENV()).toBe(true);
    expect(writeSpy).toHaveBeenCalledTimes(1);
    return writeSpy.mock.calls[0][1];
  }

  test.each(["DISABLE_SWAGGER_DOCS", "DISABLE_METRICS_ENDPOINT"])(
    "%s übersteht das Neuschreiben",
    (key) => {
      const content = dumpWith({
        LLM_PROVIDER: "generic-openai",
        [key]: "true",
      });
      // Nach dem Neustart liest dotenv denselben Wert wieder ein.
      expect(dotenv.parse(content)[key]).toBe("true");
      expect(dotenv.parse(content).LLM_PROVIDER).toBe("generic-openai");
    }
  );
});

describe("GET /utils/metrics: Schalter DISABLE_METRICS_ENDPOINT", () => {
  test("gesetzt: 404 ohne Auskunft", async () => {
    process.env.DISABLE_METRICS_ENDPOINT = "true";

    const result = await invoke(metrics);

    expect(result.statusCode).toBe(404);
    expect(result.body).toBeUndefined();
  });

  test("nicht gesetzt oder anders gesetzt: Antwort wie bisher", async () => {
    const user = createUser(prisma, "admin");
    for (const value of [undefined, "false"]) {
      if (value !== undefined) process.env.DISABLE_METRICS_ENDPOINT = value;
      const result = await invoke(metrics, { token: user.token });

      expect(result.statusCode).toBe(200);
      expect(result.body).toMatchObject({ online: true, mode: "multi-user" });
    }
  });
});

describe("metrics_ohne_anmeldung (F3)", () => {
  const FULL = [
    "online",
    "version",
    "mode",
    "vectorDB",
    "storage",
    "appVersion",
  ];
  // Token im Einzelbenutzerbetrieb mit Passwort, gebaut wie von
  // POST /request-token: p ist das verschlüsselte Passwort.
  const singleUserToken = (password) =>
    makeJWT({ p: new EncryptionManager().encrypt(password) });

  test("Mehrbenutzer ohne Token: nur online", async () => {
    const result = await invoke(metrics);

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ online: true });
  });

  test("Mehrbenutzer mit ungültigem Token oder gesperrtem Nutzer: nur online", async () => {
    const suspended = createUser(prisma, "admin");
    prisma.__rows("users").find((row) => row.id === suspended.id).suspended = 1;

    for (const token of ["kein-jwt", suspended.token]) {
      const result = await invoke(metrics, { token });
      expect(result.body).toEqual({ online: true });
    }
  });

  test.each(["default", "manager", "admin"])(
    "Mehrbenutzer, angemeldet als %s: Antwort wie bisher",
    async (role) => {
      const user = createUser(prisma, role);

      const result = await invoke(metrics, { token: user.token });

      expect(result.statusCode).toBe(200);
      expect(Object.keys(result.body).sort()).toEqual([...FULL].sort());
      expect(result.body).toMatchObject({ online: true, mode: "multi-user" });
    }
  );

  test("Einzelbenutzer ohne Passwort: Antwort wie bisher", async () => {
    setMultiUserMode(prisma, false);

    const result = await invoke(metrics);

    expect(Object.keys(result.body).sort()).toEqual([...FULL].sort());
    expect(result.body.mode).toBe("single-user");
  });

  test("Einzelbenutzer mit Passwort: ohne Token nur online, mit Token wie bisher", async () => {
    setMultiUserMode(prisma, false);
    process.env.AUTH_TOKEN = "instanz-passwort";

    expect((await invoke(metrics)).body).toEqual({ online: true });
    const wrong = await invoke(metrics, { token: singleUserToken("falsch") });
    expect(wrong.body).toEqual({ online: true });
    const result = await invoke(metrics, {
      token: singleUserToken("instanz-passwort"),
    });
    expect(Object.keys(result.body).sort()).toEqual([...FULL].sort());
  });

  test("Schalter DISABLE_METRICS_ENDPOINT geht vor: 404 auch angemeldet", async () => {
    process.env.DISABLE_METRICS_ENDPOINT = "true";
    const user = createUser(prisma, "admin");

    expect((await invoke(metrics, { token: user.token })).statusCode).toBe(404);
  });
});

describe("setup_complete_ohne_anmeldung (F4)", () => {
  // Was ohne Anmeldung bleibt: Anmeldeseite (PrivateRoute, Passwortabfrage,
  // useSimpleSSO) und DisableViewChatHistory, das die Oberfläche einen Tag
  // zwischenspeichert (System.canViewChatHistory).
  const BEFORE_LOGIN = [
    "DisableViewChatHistory",
    "MultiUserMode",
    "RequiresAuth",
    "SimpleSSOEnabled",
    "SimpleSSONoLogin",
    "SimpleSSONoLoginRedirect",
  ];
  // Werte, die ohne Anmeldung nirgends in der Antwort stehen dürfen
  const INTERNAL = {
    STORAGE_DIR: "/srv/kunde/speicher",
    LLM_PROVIDER: "generic-openai",
    GENERIC_OPEN_AI_BASE_PATH: "http://llm.intern:8000/v1",
    GENERIC_OPEN_AI_MODEL_PREF: "sprachmodell-intern",
    EMBEDDING_ENGINE: "generic-openai",
    EMBEDDING_BASE_PATH: "http://embedding.intern/v1",
    EMBEDDING_MODEL_PREF: "embedding-intern",
    RERANKER_PROVIDER: "generic-openai",
    RERANKER_BASE_PATH: "http://reranker.intern/v1",
    RERANKER_MODEL_PREF: "reranker-intern",
    TTS_PROVIDER: "generic-openai",
    TTS_OPEN_AI_COMPATIBLE_ENDPOINT: "http://tts.intern/v1",
    TTS_OPEN_AI_COMPATIBLE_MODEL: "tts-intern",
    STT_PROVIDER: "generic-openai",
    STT_OPEN_AI_COMPATIBLE_ENDPOINT: "http://stt.intern/v1",
    STT_OPEN_AI_COMPATIBLE_MODEL: "stt-intern",
    VECTOR_DB: "qdrant",
    QDRANT_ENDPOINT: "http://vektor.intern:6333",
  };
  const singleUserToken = (password) =>
    makeJWT({ p: new EncryptionManager().encrypt(password) });

  beforeEach(() => {
    Object.assign(process.env, INTERNAL);
    delete process.env.SIMPLE_SSO_ENABLED;
    delete process.env.SIMPLE_SSO_NO_LOGIN;
    delete process.env.DISABLE_VIEW_CHAT_HISTORY;
  });

  function expectBeforeLoginOnly(results) {
    expect(Object.keys(results).sort()).toEqual(BEFORE_LOGIN);
    const text = JSON.stringify(results);
    for (const value of Object.values(INTERNAL))
      expect(text).not.toContain(value);
    expect(text).not.toContain("intern");
  }

  test("Mehrbenutzer ohne Token: nur Angaben für die Anmeldung", async () => {
    const result = await invoke(setupComplete);

    expect(result.statusCode).toBe(200);
    expectBeforeLoginOnly(result.body.results);
    expect(result.body.results).toMatchObject({
      MultiUserMode: true,
      RequiresAuth: false,
      SimpleSSOEnabled: false,
      SimpleSSONoLogin: false,
      DisableViewChatHistory: false,
    });
  });

  test("Mehrbenutzer mit ungültigem Token oder gesperrtem Nutzer: nur Angaben für die Anmeldung", async () => {
    const suspended = createUser(prisma, "admin");
    prisma.__rows("users").find((row) => row.id === suspended.id).suspended = 1;

    for (const token of ["kein-jwt", suspended.token]) {
      const result = await invoke(setupComplete, { token });
      expectBeforeLoginOnly(result.body.results);
    }
  });

  test.each(["default", "manager", "admin"])(
    "Mehrbenutzer, angemeldet als %s: Antwort wie bisher",
    async (role) => {
      const user = createUser(prisma, role);

      const result = await invoke(setupComplete, { token: user.token });

      expect(result.statusCode).toBe(200);
      expect(result.body.results).toEqual(
        await SystemSettings.currentSettings()
      );
      expect(result.body.results).toMatchObject({
        StorageDir: INTERNAL.STORAGE_DIR,
        GenericOpenAiBasePath: INTERNAL.GENERIC_OPEN_AI_BASE_PATH,
        EmbeddingBasePath: INTERNAL.EMBEDDING_BASE_PATH,
        RerankerBasePath: INTERNAL.RERANKER_BASE_PATH,
        QdrantEndpoint: INTERNAL.QDRANT_ENDPOINT,
      });
    }
  );

  test("Einzelbenutzer ohne Passwort: Antwort wie bisher", async () => {
    setMultiUserMode(prisma, false);

    const result = await invoke(setupComplete);

    expect(result.body.results).toEqual(await SystemSettings.currentSettings());
  });

  test("Einzelbenutzer mit Passwort: ohne gültiges Token nur Angaben für die Anmeldung, mit Token wie bisher", async () => {
    setMultiUserMode(prisma, false);
    process.env.AUTH_TOKEN = "instanz-passwort";

    for (const token of [undefined, singleUserToken("falsch")]) {
      const result = await invoke(setupComplete, { token });
      expectBeforeLoginOnly(result.body.results);
      expect(result.body.results).toMatchObject({
        MultiUserMode: false,
        RequiresAuth: true,
      });
    }

    const result = await invoke(setupComplete, {
      token: singleUserToken("instanz-passwort"),
    });
    expect(result.body.results).toEqual(await SystemSettings.currentSettings());
  });

  test("Simple SSO und Verlaufsschalter kommen ohne Anmeldung wie bisher an", async () => {
    process.env.SIMPLE_SSO_ENABLED = "1";
    process.env.SIMPLE_SSO_NO_LOGIN = "1";
    process.env.DISABLE_VIEW_CHAT_HISTORY = "1";

    const result = await invoke(setupComplete);

    expectBeforeLoginOnly(result.body.results);
    const full = await SystemSettings.currentSettings();
    for (const key of BEFORE_LOGIN)
      expect(result.body.results[key]).toEqual(full[key]);
    expect(result.body.results).toMatchObject({
      SimpleSSOEnabled: true,
      SimpleSSONoLogin: true,
      DisableViewChatHistory: true,
    });
  });
});
