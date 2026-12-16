/* eslint-env jest, node */
// UP-01a: Die Anmeldung verrät nicht, ob ein Benutzername existiert.
//
// AK-16 (033930f18): Unbekannter Benutzer und falsches Passwort bekommen
// dieselbe Antwort (Status und Meldung), und in beiden Fällen läuft ein
// bcrypt-Vergleich, damit die Antwortzeit nichts verrät. Dasselbe gilt für
// die Kontowiederherstellung.
//
// AK-27 (e3f95ac35): Fehlgeschlagene Anmeldungen im Mehrbenutzermodus
// antworten mit Status 401 statt 200, wie schon im Einbenutzermodus. Die
// Login-Seite zeigt die Meldung weiter an
// (frontend/__tests__/loginFailedStatus.test.mjs).
//
// Geprüft wird gegen die echten Routen (siehe endpoints/support/routeHarness).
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
jest.mock("../../utils/EncryptionManager", () => ({
  EncryptionManager: class {
    decrypt() {
      return null;
    }
    encrypt() {
      return "verschluesselt";
    }
  },
}));

// Schon vor dem Laden: Die Endpunkte melden sich beim require.
jest.spyOn(console, "error").mockImplementation(() => {});
jest.spyOn(console, "warn").mockImplementation(() => {});
jest.spyOn(console, "log").mockImplementation(() => {});

const bcrypt = require("bcryptjs");
const { v4 } = require("uuid");
const prisma = require("../../utils/prisma");
const { systemEndpoints } = require("../../endpoints/system");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
} = require("../endpoints/support/routeHarness");

const routes = collectRoutes(systemEndpoints);
const requestToken = routes["POST /request-token"];
const recoverAccount = routes["POST /system/recover-account"];

const PASSWORD = "Richtiges-Passwort-1";

function seedUser(username, fields = {}) {
  return prisma.__seed("users", {
    username,
    password: bcrypt.hashSync(PASSWORD, 4),
    role: "default",
    suspended: 0,
    seen_recovery_codes: true,
    ...fields,
  });
}

let compareSpy;

afterAll(() => {
  console.error.mockRestore();
  console.warn.mockRestore();
  console.log.mockRestore();
});

beforeEach(() => {
  jest.clearAllMocks();
  prisma.__reset();
  setMultiUserMode(prisma, true);
  compareSpy?.mockRestore();
  compareSpy = jest.spyOn(bcrypt, "compareSync");
});

afterEach(() => {
  compareSpy.mockRestore();
  compareSpy = null;
});

describe("gleiche_antwort (AK-16)", () => {
  test("unbekannter Benutzer und falsches Passwort: gleiche Antwort, je ein Hash-Vergleich", async () => {
    seedUser("bekannt");

    const unknown = await invoke(requestToken, {
      body: { username: "unbekannt", password: "falsch" },
    });
    const unknownCompares = compareSpy.mock.calls.length;
    compareSpy.mockClear();

    const wrongPassword = await invoke(requestToken, {
      body: { username: "bekannt", password: "falsch" },
    });
    const wrongPasswordCompares = compareSpy.mock.calls.length;

    expect(unknown.statusCode).toBe(wrongPassword.statusCode);
    expect(unknown.body).toEqual(wrongPassword.body);
    expect(unknown.body).toMatchObject({
      user: null,
      valid: false,
      token: null,
      message: "[001] Invalid login credentials.",
    });
    expect(wrongPasswordCompares).toBe(1);
    expect(unknownCompares).toBe(wrongPasswordCompares);
  });

  test("richtiges Passwort: Anmeldung wie bisher", async () => {
    const user = seedUser("bekannt");

    const result = await invoke(requestToken, {
      body: { username: "bekannt", password: PASSWORD },
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toMatchObject({
      valid: true,
      message: null,
      user: { id: user.id, username: "bekannt" },
    });
    expect(typeof result.body.token).toBe("string");
  });

  test("Wiederherstellung: unbekannter Benutzer vergleicht so oft wie ein falscher Code", async () => {
    const user = seedUser("bekannt");
    for (let i = 0; i < 4; i++)
      prisma.__seed("recovery_codes", {
        user_id: user.id,
        code_hash: bcrypt.hashSync(v4(), 4),
      });
    const wrongCodes = [v4(), v4()];

    const known = await invoke(recoverAccount, {
      body: { username: "bekannt", recoveryCodes: wrongCodes },
    });
    const knownCompares = compareSpy.mock.calls.length;
    compareSpy.mockClear();

    const unknown = await invoke(recoverAccount, {
      body: { username: "unbekannt", recoveryCodes: wrongCodes },
    });
    const unknownCompares = compareSpy.mock.calls.length;

    expect(unknown.statusCode).toBe(known.statusCode);
    expect(unknown.body).toEqual(known.body);
    expect(unknown.body).toEqual({
      success: false,
      message: "Invalid recovery codes.",
    });
    expect(knownCompares).toBe(4);
    expect(unknownCompares).toBe(knownCompares);
  });

  test("Wiederherstellung: Benutzer ohne Codes vergleicht ebenso", async () => {
    seedUser("ohne-codes");

    const result = await invoke(recoverAccount, {
      body: { username: "ohne-codes", recoveryCodes: [v4(), v4()] },
    });

    expect(result.statusCode).toBe(400);
    expect(result.body.message).toBe("Invalid recovery codes.");
    expect(compareSpy).toHaveBeenCalledTimes(4);
  });
});

describe("status_401 (AK-27)", () => {
  const FAILED = {
    user: null,
    valid: false,
    token: null,
    message: "[001] Invalid login credentials.",
  };

  test("unbekannter Benutzer: 401 mit der einheitlichen Meldung", async () => {
    const result = await invoke(requestToken, {
      body: { username: "unbekannt", password: "falsch" },
    });
    expect(result.statusCode).toBe(401);
    expect(result.body).toEqual(FAILED);
  });

  test("falsches Passwort: 401 mit der einheitlichen Meldung", async () => {
    seedUser("bekannt");
    const result = await invoke(requestToken, {
      body: { username: "bekannt", password: "falsch" },
    });
    expect(result.statusCode).toBe(401);
    expect(result.body).toEqual(FAILED);
  });

  test("gesperrtes Konto mit richtigem Passwort: 401, kein Token", async () => {
    seedUser("gesperrt", { suspended: 1 });
    const result = await invoke(requestToken, {
      body: { username: "gesperrt", password: PASSWORD },
    });
    expect(result.statusCode).toBe(401);
    expect(result.body).toEqual({
      ...FAILED,
      message: "[004] Account suspended by admin.",
    });
  });

  test("richtige Zugangsdaten: 200 wie bisher", async () => {
    seedUser("bekannt");
    const result = await invoke(requestToken, {
      body: { username: "bekannt", password: PASSWORD },
    });
    expect(result.statusCode).toBe(200);
    expect(result.body.valid).toBe(true);
  });
});
