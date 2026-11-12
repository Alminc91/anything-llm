/* eslint-env jest, node */
// UP-01a, AK-30: Schlüssel der Browser-Erweiterung (brx-…).
//
// Ein Schlüssel gilt nur, solange sein Besitzer existiert und nicht gesperrt
// ist (a20744909, GHSA-7754-8jcc-2rg3), und nur, solange er admin oder
// manager ist: Nur diese Rollen legen Schlüssel an (101fc04ed). Die
// Schlüsselliste liefert vom Besitzer nur id, username und role, keinen
// Passwort-Hash (fac28d042).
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

const prisma = require("../../utils/prisma");
const {
  browserExtensionEndpoints,
} = require("../../endpoints/browserExtension");
const { adminEndpoints } = require("../../endpoints/admin");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
  createUser,
} = require("../endpoints/support/routeHarness");

const extensionRoutes = collectRoutes(browserExtensionEndpoints);
const listWorkspaces = extensionRoutes["GET /browser-extension/workspaces"];
const adminRoutes = collectRoutes(adminEndpoints);
const deleteUser = adminRoutes["DELETE /admin/user/:id"];

// Der Prisma-Ersatz kennt die Relation browser_extension_api_keys.user nicht;
// diese Tabelle bekommt deshalb ein eigenes, kleines Modell mit
// include: { user: true } und include: { user: { select } }.
function pickUser(row, option) {
  const user = prisma.__rows("users").find((u) => u.id === row.user_id);
  if (!user) return null;
  if (option === true) return { ...user };
  return Object.fromEntries(
    Object.keys(option.select).map((key) => [key, user[key] ?? null])
  );
}

function shape(row, include) {
  const result = { ...row };
  if (include?.user) result.user = pickUser(row, include.user);
  return result;
}

function matchesWhere(row, where = {}) {
  return Object.entries(where).every(([key, value]) => row[key] === value);
}

function installBrowserKeyTable() {
  const rows = () => prisma.__rows("browser_extension_api_keys");
  prisma.browser_extension_api_keys = {
    findUnique: async ({ where, include }) => {
      const row = rows().find((r) => matchesWhere(r, where));
      return row ? shape(row, include) : null;
    },
    findFirst: async ({ where, include } = {}) => {
      const row = rows().find((r) => matchesWhere(r, where));
      return row ? shape(row, include) : null;
    },
    findMany: async ({ where = {}, include } = {}) =>
      rows()
        .filter((r) => matchesWhere(r, where))
        .map((r) => shape(r, include)),
    create: async ({ data }) => ({
      ...prisma.__seed("browser_extension_api_keys", data),
    }),
    delete: async ({ where }) => {
      const row = rows().find((r) => matchesWhere(r, where));
      rows().splice(rows().indexOf(row), 1);
      return { ...row };
    },
    deleteMany: async ({ where = {} } = {}) => {
      const doomed = rows().filter((r) => matchesWhere(r, where));
      for (const row of doomed) rows().splice(rows().indexOf(row), 1);
      return { count: doomed.length };
    },
  };
}

function seedKey(userId, key = `brx-${userId}-schluessel`) {
  prisma.__seed("browser_extension_api_keys", { key, user_id: userId });
  return key;
}

function setUser(id, fields) {
  Object.assign(
    prisma.__rows("users").find((u) => u.id === id),
    fields
  );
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
  installBrowserKeyTable();
  setMultiUserMode(prisma, true);
  prisma.__seed("workspaces", { name: "Kurse", slug: "kurse" });
});

describe("gesperrt_oder_geloescht (a20744909)", () => {
  test("aktiver Besitzer: Schlüssel gilt wie bisher", async () => {
    const manager = createUser(prisma, "manager");
    const key = seedKey(manager.id);

    const result = await invoke(listWorkspaces, { token: key });

    expect(result.statusCode).toBe(200);
    expect(result.body.workspaces.map((w) => w.slug)).toEqual(["kurse"]);
  });

  test("gesperrter Besitzer: 401, keine Workspaces", async () => {
    const manager = createUser(prisma, "manager");
    const key = seedKey(manager.id);
    setUser(manager.id, { suspended: 1 });

    const result = await invoke(listWorkspaces, { token: key });

    expect(result.statusCode).toBe(401);
    expect(result.body).toEqual({ error: "User is suspended from system" });
  });

  test("Besitzer existiert nicht mehr: 403, keine Workspaces", async () => {
    const key = seedKey(999);

    const result = await invoke(listWorkspaces, { token: key });

    expect(result.statusCode).toBe(403);
    expect(result.body).toEqual({ error: "User not found." });
  });

  test("Löschen eines Nutzers entfernt seine Schlüssel", async () => {
    // In der echten Datenbank löscht auch onDelete: Cascade die Schlüssel;
    // die Route entfernt sie seit a20744909 zusätzlich selbst.
    const admin = createUser(prisma, "admin");
    const manager = createUser(prisma, "manager");
    seedKey(manager.id);
    const adminKey = seedKey(admin.id);

    const result = await invoke(deleteUser, {
      params: { id: String(manager.id) },
      token: admin.token,
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ success: true, error: null });
    expect(
      prisma.__rows("browser_extension_api_keys").map((row) => row.key)
    ).toEqual([adminKey]);
  });

  test("ohne Mehrbenutzermodus: Schlüssel gilt wie bisher", async () => {
    setMultiUserMode(prisma, false);
    prisma.__seed("browser_extension_api_keys", {
      key: "brx-einzel",
      user_id: null,
    });

    const result = await invoke(listWorkspaces, { token: "brx-einzel" });

    expect(result.statusCode).toBe(200);
    expect(result.body.workspaces.map((w) => w.slug)).toEqual(["kurse"]);
  });
});

describe("herabgestuft (101fc04ed)", () => {
  const checkKey = extensionRoutes["GET /browser-extension/check"];

  test("Besitzer zu default herabgestuft: 403 auf jeder Schlüssel-Route", async () => {
    const manager = createUser(prisma, "manager", [1]);
    const key = seedKey(manager.id);
    setUser(manager.id, { role: "default" });

    for (const route of [listWorkspaces, checkKey]) {
      const result = await invoke(route, { token: key });
      expect(result.statusCode).toBe(403);
      expect(result.body).toEqual({
        error: "User does not have permission to use this API key.",
      });
    }
  });

  test("admin und manager behalten ihren Schlüssel", async () => {
    for (const role of ["admin", "manager"]) {
      const owner = createUser(prisma, role);
      const key = seedKey(owner.id);

      const result = await invoke(checkKey, { token: key });

      expect(result.statusCode).toBe(200);
      expect(result.body).toMatchObject({ connected: true });
    }
  });
});

describe("schluesselliste (fac28d042)", () => {
  const listKeys = extensionRoutes["GET /browser-extension/api-keys"];

  function withSecrets(userId) {
    setUser(userId, {
      password: "$2b$10$geheimer.hash",
      web_push_subscription_config: '{"endpoint":"https://push.example"}',
      seen_recovery_codes: true,
    });
  }

  test("admin: alle Schlüssel, vom Besitzer nur id, username, role", async () => {
    const admin = createUser(prisma, "admin");
    const manager = createUser(prisma, "manager");
    withSecrets(admin.id);
    withSecrets(manager.id);
    seedKey(admin.id);
    seedKey(manager.id);

    const result = await invoke(listKeys, { token: admin.token });

    expect(result.statusCode).toBe(200);
    expect(result.body.success).toBe(true);
    expect(result.body.apiKeys.map((key) => key.user)).toEqual([
      { id: admin.id, username: `admin-${admin.id}`, role: "admin" },
      { id: manager.id, username: `manager-${manager.id}`, role: "manager" },
    ]);
    expect(JSON.stringify(result.body)).not.toContain("geheimer.hash");
    expect(JSON.stringify(result.body)).not.toContain("push.example");
  });

  test("manager: nur eigene Schlüssel, ebenfalls ohne Hash", async () => {
    const admin = createUser(prisma, "admin");
    const manager = createUser(prisma, "manager");
    withSecrets(manager.id);
    seedKey(admin.id);
    const own = seedKey(manager.id);

    const result = await invoke(listKeys, { token: manager.token });

    expect(result.statusCode).toBe(200);
    expect(result.body.apiKeys.map((key) => key.key)).toEqual([own]);
    expect(result.body.apiKeys[0].user).toEqual({
      id: manager.id,
      username: `manager-${manager.id}`,
      role: "manager",
    });
  });
});
