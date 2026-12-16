/* eslint-env jest, node */
// UP-01a, AK-23 (56d4d8319): Die Nutzer-ID wird nur einmal aufgelöst.
//
// POST /admin/user/:id prüfte die Rechte am Nutzer aus Number(id), schrieb aber
// über User.update(id), das parseInt(id) nutzt. Mit der ID "1e1" lief die
// Prüfung an Nutzer 10 (default), geändert wurde Nutzer 1 (admin): Ein
// manager konnte so Passwort oder Sperre eines Admins ändern. Dasselbe
// Muster hatte POST /v1/admin/users/:id der Entwickler-API.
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
  },
}));

const bcrypt = require("bcryptjs");
const prisma = require("../../utils/prisma");
const { adminEndpoints } = require("../../endpoints/admin");
const { apiAdminEndpoints } = require("../../endpoints/api/admin");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
  createUser,
} = require("../endpoints/support/routeHarness");

const updateUser = collectRoutes(adminEndpoints)["POST /admin/user/:id"];
const apiUpdateUser =
  collectRoutes(apiAdminEndpoints)["POST /v1/admin/users/:id"];

const ORIGINAL_HASH = "$2b$10$urspruenglicher.hash";
const NEW_PASSWORD = "Uebernahme-Passwort-1";

let admin, manager;

function row(id) {
  return prisma.__rows("users").find((u) => u.id === id);
}

beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
});

afterAll(() => {
  console.error.mockRestore();
  console.log.mockRestore();
});

beforeEach(() => {
  jest.clearAllMocks();
  prisma.__reset();
  setMultiUserMode(prisma, true);
  admin = createUser(prisma, "admin"); // id 1
  manager = createUser(prisma, "manager"); // id 2
  prisma.__seed("users", {
    id: 10,
    username: "kunde-zehn",
    password: ORIGINAL_HASH,
    role: "default",
    suspended: 0,
  });
  row(admin.id).password = ORIGINAL_HASH;
});

describe("id_einmal_aufgeloest (AK-23)", () => {
  test("manager mit ID 1e1 und neuem Passwort: Admin unverändert", async () => {
    expect(admin.id).toBe(1);

    const result = await invoke(updateUser, {
      params: { id: "1e1" },
      body: { password: NEW_PASSWORD },
      token: manager.token,
    });

    expect(result.statusCode).toBe(200);
    expect(row(1).password).toBe(ORIGINAL_HASH);
    expect(row(1).suspended).toBe(0);
    // Nach den bisherigen Regeln darf der manager Nutzer 10 (default) ändern.
    expect(result.body).toEqual({ success: true, error: null });
    expect(bcrypt.compareSync(NEW_PASSWORD, row(10).password)).toBe(true);
  });

  test("manager mit ID 1e1 und suspended: Admin bleibt entsperrt", async () => {
    const result = await invoke(updateUser, {
      params: { id: "1e1" },
      body: { suspended: 1 },
      token: manager.token,
    });

    expect(result.statusCode).toBe(200);
    expect(row(1).suspended).toBe(0);
    expect(row(10).suspended).toBe(1);
  });

  test("manager direkt auf den Admin: abgewiesen wie bisher", async () => {
    const result = await invoke(updateUser, {
      params: { id: "1" },
      body: { suspended: 1 },
      token: manager.token,
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({
      success: false,
      error: "Cannot perform that action on user.",
    });
    expect(row(1).suspended).toBe(0);
  });

  test("unbekannte ID: Fehlermeldung statt Absturz, niemand geändert", async () => {
    const result = await invoke(updateUser, {
      params: { id: "77" },
      body: { suspended: 1 },
      token: manager.token,
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ success: false, error: "User not found." });
    expect(prisma.__rows("users").every((u) => u.suspended === 0)).toBe(true);
  });

  test("Entwickler-API mit ID 1e1: ändert Nutzer 10, nicht Nutzer 1", async () => {
    prisma.__seed("api_keys", { secret: "api-schluessel", createdBy: 1 });

    const result = await invoke(apiUpdateUser, {
      params: { id: "1e1" },
      body: { suspended: 1 },
      token: "api-schluessel",
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ success: true, error: null });
    expect(row(1).suspended).toBe(0);
    expect(row(10).suspended).toBe(1);
  });

  test("Entwickler-API mit unbekannter ID: Fehlermeldung", async () => {
    prisma.__seed("api_keys", { secret: "api-schluessel", createdBy: 1 });

    const result = await invoke(apiUpdateUser, {
      params: { id: "77" },
      body: { suspended: 1 },
      token: "api-schluessel",
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ success: false, error: "User not found." });
  });
});
