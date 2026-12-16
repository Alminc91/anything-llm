/* eslint-env jest, node */
// UP-01a: Kontowiederherstellung mit Wiederherstellungscodes.
//
// AK-15 (61766d06b, GHSA-vv8w-wg6r-hq56): Für ein Reset-Token braucht es zwei
// verschiedene gültige Codes. Derselbe Code zählt nur einmal, auch wenn er
// einmal mit Leerzeichen gesendet wird.
//
// AK-27 (d71370aff): Ein gesperrter Nutzer bekommt kein Reset-Token, und ein
// vor der Sperre ausgestelltes Token lässt sich nicht mehr einlösen.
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
  createUser,
} = require("../endpoints/support/routeHarness");

const routes = collectRoutes(systemEndpoints);
const recoverAccount = routes["POST /system/recover-account"];
const resetPassword = routes["POST /system/reset-password"];

/** Vier Wiederherstellungscodes wie generateRecoveryCodes, schneller gehasht. */
function seedRecoveryCodes(userId) {
  const codes = [v4(), v4(), v4(), v4()];
  for (const code of codes)
    prisma.__seed("recovery_codes", {
      user_id: userId,
      code_hash: bcrypt.hashSync(code, 4),
    });
  return codes;
}

function usernameOf(userId) {
  return prisma.__rows("users").find((u) => u.id === userId).username;
}

afterAll(() => {
  console.error.mockRestore();
  console.warn.mockRestore();
  console.log.mockRestore();
});

beforeEach(() => {
  jest.clearAllMocks();
  prisma.__reset();
  setMultiUserMode(prisma, true);
});

describe("code_einmal (AK-15)", () => {
  test("derselbe Code mit Leerzeichen zählt nicht doppelt", async () => {
    const kunde = createUser(prisma, "default");
    const [code] = seedRecoveryCodes(kunde.id);

    const result = await invoke(recoverAccount, {
      body: {
        username: usernameOf(kunde.id),
        recoveryCodes: [code, ` ${code} `],
      },
    });

    expect(result.statusCode).toBe(400);
    expect(result.body).toEqual({
      success: false,
      message: "Invalid recovery codes.",
    });
    expect(prisma.__rows("password_reset_tokens")).toHaveLength(0);
  });

  test("derselbe Code zweimal zählt nicht doppelt", async () => {
    const kunde = createUser(prisma, "default");
    const [code] = seedRecoveryCodes(kunde.id);

    const result = await invoke(recoverAccount, {
      body: { username: usernameOf(kunde.id), recoveryCodes: [code, code] },
    });

    expect(result.statusCode).toBe(400);
    expect(result.body.message).toBe("Invalid recovery codes.");
    expect(prisma.__rows("password_reset_tokens")).toHaveLength(0);
  });

  test("zwei verschiedene gültige Codes: Reset-Token wie bisher", async () => {
    const kunde = createUser(prisma, "default");
    const [first, , third] = seedRecoveryCodes(kunde.id);

    const result = await invoke(recoverAccount, {
      body: {
        username: usernameOf(kunde.id),
        recoveryCodes: [` ${first}`, third],
      },
    });

    expect(result.statusCode).toBe(200);
    expect(result.body.success).toBe(true);
    const [token] = prisma.__rows("password_reset_tokens");
    expect(token).toMatchObject({ user_id: kunde.id });
    expect(result.body.resetToken).toBe(token.token);
  });

  test("ein Code, der kein gültiger Wert ist, bricht nicht ab", async () => {
    const kunde = createUser(prisma, "default");
    const [first, second] = seedRecoveryCodes(kunde.id);

    const result = await invoke(recoverAccount, {
      body: {
        username: usernameOf(kunde.id),
        recoveryCodes: [first, 42, second],
      },
    });

    expect(result.statusCode).toBe(200);
    expect(result.body.success).toBe(true);
  });
});

describe("gesperrt (AK-27)", () => {
  function passwordHashOf(userId) {
    return prisma.__rows("users").find((u) => u.id === userId).password;
  }

  function seedResetToken(userId) {
    return prisma.__seed("password_reset_tokens", {
      user_id: userId,
      token: v4(),
      expiresAt: new Date(Date.now() + 600_000),
    }).token;
  }

  test("gesperrter Nutzer mit gültigen Codes: kein Reset-Token", async () => {
    const kunde = createUser(prisma, "default");
    const [first, second] = seedRecoveryCodes(kunde.id);
    prisma.__rows("users").find((u) => u.id === kunde.id).suspended = 1;

    const result = await invoke(recoverAccount, {
      body: {
        username: usernameOf(kunde.id),
        recoveryCodes: [first, second],
      },
    });

    expect(result.statusCode).toBe(400);
    expect(result.body).toEqual({
      success: false,
      message: "Invalid recovery codes.",
    });
    expect(prisma.__rows("password_reset_tokens")).toHaveLength(0);
  });

  test("Token von vor der Sperre: Passwort bleibt unverändert", async () => {
    const kunde = createUser(prisma, "default");
    seedRecoveryCodes(kunde.id);
    const token = seedResetToken(kunde.id);
    prisma.__rows("users").find((u) => u.id === kunde.id).suspended = 1;
    const before = passwordHashOf(kunde.id);

    const result = await invoke(resetPassword, {
      body: {
        token,
        newPassword: "Neues-Passwort-1",
        confirmPassword: "Neues-Passwort-1",
      },
    });

    expect(result.statusCode).toBe(400);
    expect(result.body.success).toBe(false);
    expect(passwordHashOf(kunde.id)).toBe(before);
    expect(prisma.__rows("recovery_codes")).toHaveLength(4);
  });

  test("nicht gesperrt: Token setzt das Passwort wie bisher", async () => {
    const kunde = createUser(prisma, "default");
    seedRecoveryCodes(kunde.id);
    const token = seedResetToken(kunde.id);

    const result = await invoke(resetPassword, {
      body: {
        token,
        newPassword: "Neues-Passwort-1",
        confirmPassword: "Neues-Passwort-1",
      },
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({
      success: true,
      message: "Password reset successful",
    });
    expect(
      bcrypt.compareSync("Neues-Passwort-1", passwordHashOf(kunde.id))
    ).toBe(true);
    expect(prisma.__rows("password_reset_tokens")).toHaveLength(0);
    expect(prisma.__rows("recovery_codes")).toHaveLength(0);
  });
});
