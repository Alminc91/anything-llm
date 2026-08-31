/* eslint-env jest, node */
// UP-01a, AK-33 (F5, sinngemäß aus Upstream cc33b05c8): Ein Passwort aus
// lauter Sternchen wird nicht gespeichert.
//
// Die Oberfläche zeigt gespeicherte Geheimnisse als Sternchen an. updateENV
// verwirft deshalb jeden Wert, der wie diese Maske aussieht. Beim
// Instanz-Passwort (Einbenutzerbetrieb) hieß das bisher: Das Passwort blieb
// unverändert, JWT_SECRET wurde trotzdem neu gesetzt (alle Sitzungen
// abgemeldet), und die Antwort meldete Erfolg. Außerdem verwarf updateENV
// jeden Wert, der irgendwo sechs Sternchen enthielt, auch ein echtes
// Passwort wie "Passwort******2026". Seit dem Fix:
//   - /system/update-password weist ein Passwort aus lauter Sternchen ab,
//     bevor sich etwas ändert;
//   - updateENV verwirft nur noch Werte, die ganz aus Sternchen bestehen;
//   - Konten im Mehrbenutzerbetrieb (anlegen, bearbeiten, eigenes Konto,
//     Mehrbenutzermodus einschalten, Passwort zurücksetzen) nehmen kein
//     Passwort aus lauter Sternchen an (User.create, User.update).
// Passwörter mit Sternchen und anderen Zeichen bleiben gültig, auch für die
// Anmeldung mit einem schon gespeicherten Passwort.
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
const { adminEndpoints } = require("../../endpoints/admin");
const { updateENV } = require("../../utils/helpers/updateENV");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
  createUser,
} = require("../endpoints/support/routeHarness");

const systemRoutes = collectRoutes(systemEndpoints);
const adminRoutes = collectRoutes(adminEndpoints);
const updatePassword = systemRoutes["POST /system/update-password"];
const enableMultiUser = systemRoutes["POST /system/enable-multi-user"];
const updateOwnAccount = systemRoutes["POST /system/user"];
const resetPassword = systemRoutes["POST /system/reset-password"];
const requestToken = systemRoutes["POST /request-token"];
const newUser = adminRoutes["POST /admin/users/new"];
const updateUser = adminRoutes["POST /admin/user/:id"];

const MASK_ERROR = "Password cannot consist of only asterisks (*).";
const ONLY_ASTERISKS = ["********", "*".repeat(20), "*"];
// Echte Passwörter mit Sternchen: kurz, mit mehr als sechs Sternchen am
// Stück (verwarf updateENV bisher) und nur aus erlaubten Zeichen
// (Instanz-Passwort: a-z, A-Z, 0-9 und _-!@$%^&*();).
const WITH_ASTERISKS = ["Pa*ss*wort1", "Passwort******2026", "*******x"];

const JWT_SECRET = process.env.JWT_SECRET;
const ENV_KEYS = ["AUTH_TOKEN", "JWT_SECRET", "GENERIC_OPEN_AI_API_KEY"];
let savedEnv;

afterAll(() => {
  console.error.mockRestore();
  console.warn.mockRestore();
  console.log.mockRestore();
});

beforeEach(() => {
  jest.clearAllMocks();
  prisma.__reset();
  savedEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
  delete process.env.AUTH_TOKEN;
  process.env.JWT_SECRET = JWT_SECRET;
});

afterEach(() => {
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

function row(id) {
  return prisma.__rows("users").find((u) => u.id === id);
}

// /system/update-password wartet updateENV im Fork nicht ab
// (`await updateENV(...)?.error`; der Upstream-Fix 52ee9c9e2 ist nicht Teil
// dieses Pakets). Der neue Wert steht deshalb erst nach einer Runde der
// Ereignisschleife in process.env.
const settle = () => new Promise((resolve) => setImmediate(resolve));

describe("einzelbenutzer: Instanz-Passwort (/system/update-password)", () => {
  beforeEach(() => setMultiUserMode(prisma, false));

  test.each(ONLY_ASTERISKS)(
    "%s: abgewiesen, Passwort und Sitzungen unverändert",
    async (password) => {
      const result = await invoke(updatePassword, {
        body: { usePassword: true, newPassword: password },
      });
      await settle();

      expect(result.statusCode).toBe(200);
      expect(result.body).toEqual({ success: false, error: MASK_ERROR });
      expect(process.env.AUTH_TOKEN).toBeUndefined();
      expect(process.env.JWT_SECRET).toBe(JWT_SECRET);
    }
  );

  test("normales Passwort: gespeichert, Sitzungen neu", async () => {
    const result = await invoke(updatePassword, {
      body: { usePassword: true, newPassword: "Neues-Passwort-1" },
    });
    await settle();

    expect(result.body).toEqual({ success: true });
    expect(process.env.AUTH_TOKEN).toBe("Neues-Passwort-1");
    expect(process.env.JWT_SECRET).not.toBe(JWT_SECRET);
  });

  test.each(WITH_ASTERISKS)(
    "Sternchen und andere Zeichen (%s): gespeichert",
    async (password) => {
      const result = await invoke(updatePassword, {
        body: { usePassword: true, newPassword: password },
      });
      await settle();

      expect(result.body).toEqual({ success: true });
      expect(process.env.AUTH_TOKEN).toBe(password);
      expect(process.env.JWT_SECRET).not.toBe(JWT_SECRET);
    }
  );

  test("Passwortschutz ausschalten: wie bisher", async () => {
    process.env.AUTH_TOKEN = "";
    const result = await invoke(updatePassword, {
      body: { usePassword: false, newPassword: "********" },
    });
    await settle();

    expect(result.body).toEqual({ success: true, error: null });
    expect(process.env.AUTH_TOKEN).toBe("");
    expect(process.env.JWT_SECRET).toBe("");
  });
});

describe("updateENV: Maske der Oberfläche", () => {
  test("Wert aus lauter Sternchen (unverändertes Maskenfeld): verworfen", async () => {
    process.env.GENERIC_OPEN_AI_API_KEY = "bisheriger-schluessel";
    const { newValues } = await updateENV({
      GenericOpenAiKey: "*".repeat(20),
    });

    expect(newValues).toEqual({});
    expect(process.env.GENERIC_OPEN_AI_API_KEY).toBe("bisheriger-schluessel");
  });

  test("Wert mit Sternchen und anderen Zeichen: gespeichert", async () => {
    process.env.GENERIC_OPEN_AI_API_KEY = "bisheriger-schluessel";
    const { newValues } = await updateENV({
      GenericOpenAiKey: "neu******schluessel",
    });

    expect(newValues).toEqual({ GenericOpenAiKey: "neu******schluessel" });
    expect(process.env.GENERIC_OPEN_AI_API_KEY).toBe("neu******schluessel");
  });
});

describe("mehrbenutzer: Konten", () => {
  const ORIGINAL_HASH = "$2b$10$urspruenglicher.hash";
  let admin, kunde;

  beforeEach(() => {
    setMultiUserMode(prisma, true);
    admin = createUser(prisma, "admin");
    kunde = createUser(prisma, "default");
    row(admin.id).password = ORIGINAL_HASH;
    row(kunde.id).password = ORIGINAL_HASH;
  });

  test.each(ONLY_ASTERISKS)(
    "Benutzer anlegen mit %s: abgewiesen, kein Konto",
    async (password) => {
      const result = await invoke(newUser, {
        body: { username: "neuer-nutzer", password, role: "default" },
        token: admin.token,
      });

      expect(result.body).toEqual({ user: null, error: MASK_ERROR });
      expect(
        prisma.__rows("users").find((u) => u.username === "neuer-nutzer")
      ).toBeUndefined();
    }
  );

  test.each(WITH_ASTERISKS)(
    "Benutzer anlegen mit %s: angelegt, Anmeldung möglich",
    async (password) => {
      const result = await invoke(newUser, {
        body: { username: "neuer-nutzer", password, role: "default" },
        token: admin.token,
      });

      expect(result.body.error).toBeNull();
      expect(result.body.user).toMatchObject({ username: "neuer-nutzer" });
      // Ohne diese Markierung erzeugt die Anmeldung zuerst Wiederherstellungscodes.
      prisma
        .__rows("users")
        .find((u) => u.username === "neuer-nutzer").seen_recovery_codes = true;
      const login = await invoke(requestToken, {
        body: { username: "neuer-nutzer", password },
      });
      expect(login.body.valid).toBe(true);
    }
  );

  test("Benutzer bearbeiten mit Sternchen-Passwort: abgewiesen, Passwort unverändert", async () => {
    const result = await invoke(updateUser, {
      params: { id: String(kunde.id) },
      body: { password: "********" },
      token: admin.token,
    });

    expect(result.body).toEqual({ success: false, error: MASK_ERROR });
    expect(row(kunde.id).password).toBe(ORIGINAL_HASH);
  });

  test("Benutzer bearbeiten mit Sternchen und anderen Zeichen: gespeichert", async () => {
    const result = await invoke(updateUser, {
      params: { id: String(kunde.id) },
      body: { password: "Neu*****Passwort" },
      token: admin.token,
    });

    expect(result.body).toEqual({ success: true, error: null });
    expect(bcrypt.compareSync("Neu*****Passwort", row(kunde.id).password)).toBe(
      true
    );
  });

  test("eigenes Konto mit Sternchen-Passwort: abgewiesen, Passwort unverändert", async () => {
    const result = await invoke(updateOwnAccount, {
      body: { username: row(kunde.id).username, password: "**********" },
      token: kunde.token,
    });

    expect(result.body).toEqual({ success: false, error: MASK_ERROR });
    expect(row(kunde.id).password).toBe(ORIGINAL_HASH);
  });

  test("Passwort zurücksetzen mit Sternchen-Passwort: abgewiesen", async () => {
    const token = prisma.__seed("password_reset_tokens", {
      user_id: kunde.id,
      token: v4(),
      expiresAt: new Date(Date.now() + 600_000),
    }).token;

    const result = await invoke(resetPassword, {
      body: { token, newPassword: "********", confirmPassword: "********" },
    });

    expect(result.statusCode).toBe(400);
    expect(result.body.success).toBe(false);
    expect(row(kunde.id).password).toBe(ORIGINAL_HASH);
    expect(prisma.__rows("password_reset_tokens")).toHaveLength(1);
  });

  test("gespeichertes Passwort mit Sternchen: Anmeldung wie bisher", async () => {
    row(kunde.id).password = bcrypt.hashSync("Alt******Passwort", 4);
    row(kunde.id).seen_recovery_codes = true;

    const login = await invoke(requestToken, {
      body: { username: row(kunde.id).username, password: "Alt******Passwort" },
    });

    expect(login.statusCode).toBe(200);
    expect(login.body.valid).toBe(true);
  });
});

describe("mehrbenutzer einschalten (/system/enable-multi-user)", () => {
  beforeEach(() => setMultiUserMode(prisma, false));

  test("Admin-Passwort aus lauter Sternchen: abgewiesen, Modus bleibt aus", async () => {
    const result = await invoke(enableMultiUser, {
      body: { username: "chef", password: "********" },
    });

    expect(result.statusCode).toBe(400);
    expect(result.body).toEqual({ success: false, error: MASK_ERROR });
    expect(prisma.__rows("users")).toHaveLength(0);
    expect(
      prisma
        .__rows("system_settings")
        .find((s) => s.label === "multi_user_mode").value
    ).toBe("false");
  });
});
