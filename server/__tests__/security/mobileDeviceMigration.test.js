/* eslint-env jest, node */
// UP-01a, AK-34 (9d714f95c, GHSA-h349-hp2v-8rhw): Mobilgeräte beim Wechsel
// in den Mehrbenutzermodus.
//
// Im Einzelbenutzerbetrieb gekoppelte Mobilgeräte haben keinen Nutzer
// (userId NULL). Bleibt das nach dem Wechsel so, laufen ihre Anfragen ohne
// Nutzerkontext und damit ohne Rollenbeschränkung durch die Mobile-Endpunkte.
// Beim Einschalten des Mehrbenutzermodus gehören sie deshalb dem neuen Admin.
//
// Geprüft wird gegen die echte Route (siehe endpoints/support/routeHarness).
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
  },
}));
// Der Wechsel schreibt JWT_SECRET in die .env: im Test nicht.
jest.mock("../../utils/helpers/updateENV", () => ({
  ...jest.requireActual("../../utils/helpers/updateENV"),
  updateENV: jest.fn(async () => ({ newValues: {}, error: false })),
  dumpENV: jest.fn(),
}));

// Schon vor dem Laden: Die Endpunkte melden sich beim require.
jest.spyOn(console, "error").mockImplementation(() => {});
jest.spyOn(console, "warn").mockImplementation(() => {});
jest.spyOn(console, "log").mockImplementation(() => {});

const prisma = require("../../utils/prisma");
const { systemEndpoints } = require("../../endpoints/system");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
} = require("../endpoints/support/routeHarness");

const enableMultiUser =
  collectRoutes(systemEndpoints)["POST /system/enable-multi-user"];

// Der Prisma-Ersatz hat kein updateMany; die Migrationen brauchen es.
function installUpdateMany(table) {
  prisma[table].updateMany = async ({ where = {}, data }) => {
    const rows = prisma
      .__rows(table)
      .filter((row) =>
        Object.entries(where).every(([key, value]) => row[key] === value)
      );
    for (const row of rows) Object.assign(row, data);
    return { count: rows.length };
  };
}

afterAll(() => {
  console.error.mockRestore();
  console.warn.mockRestore();
  console.log.mockRestore();
});

beforeEach(() => {
  jest.clearAllMocks();
  prisma.__reset();
  installUpdateMany("desktop_mobile_devices");
  installUpdateMany("browser_extension_api_keys");
  setMultiUserMode(prisma, false);
});

test("die Route ist registriert", () => {
  expect(Array.isArray(enableMultiUser)).toBe(true);
});

describe("mobilgeraete_zum_admin (AK-34)", () => {
  test("Geräte ohne Nutzer gehören nach dem Wechsel dem neuen Admin", async () => {
    prisma.__seed("desktop_mobile_devices", {
      deviceOs: "ios",
      deviceName: "iPhone Empfang",
      token: "geraet-1",
      approved: true,
      userId: null,
    });
    prisma.__seed("desktop_mobile_devices", {
      deviceOs: "android",
      deviceName: "Tablet Büro",
      token: "geraet-2",
      approved: false,
      userId: null,
    });

    const result = await invoke(enableMultiUser, {
      body: { username: "kufer-admin", password: "Sicheres-Passwort-1" },
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ success: true, error: null });
    const [admin] = prisma.__rows("users");
    expect(admin).toMatchObject({ username: "kufer-admin", role: "admin" });
    expect(
      prisma.__rows("desktop_mobile_devices").map((device) => device.userId)
    ).toEqual([admin.id, admin.id]);
  });

  test("ohne Geräte läuft der Wechsel wie bisher", async () => {
    const result = await invoke(enableMultiUser, {
      body: { username: "kufer-admin", password: "Sicheres-Passwort-1" },
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ success: true, error: null });
    expect(prisma.__rows("desktop_mobile_devices")).toHaveLength(0);
    expect(
      prisma
        .__rows("system_settings")
        .find((row) => row.label === "multi_user_mode")?.value
    ).toBe("true");
  });
});
