// UP-01a, AK-27 und NAK-8 (e3f95ac35): Fehlgeschlagene Anmeldungen antworten
// seit dem Upstream-Fix mit Status 401 statt 200. Die Login-Seite
// (components/Modals/Password/MultiUserAuth.jsx, SingleUserAuth.jsx) zeigt
// die Meldung aus System.requestToken an; sie muss die Meldung des Servers
// auch bei 401 bekommen, nicht den Ersatztext „Could not validate login.“.
//
// System.requestToken wird über Vite geladen wie im Build
// (helpers/renderSettingsPage.mjs, load); fetch liefert echte Response-Objekte
// mit den Antworten der Route POST /request-token
// (server/__tests__/security/loginEnumeration.test.js).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import {
  createRenderer,
  hasFrontendDeps,
} from "./helpers/renderSettingsPage.mjs";

const skip = hasFrontendDeps
  ? false
  : "frontend/node_modules nicht installiert";

const FAILED = {
  user: null,
  valid: false,
  token: null,
  message: "[001] Invalid login credentials.",
};
const SUSPENDED = { ...FAILED, message: "[004] Account suspended by admin." };

let renderer;
let System;
const originalFetch = globalThis.fetch;

before(async () => {
  if (!hasFrontendDeps) return;
  renderer = await createRenderer();
  ({ default: System } = await renderer.load("/src/models/system.js"));
});
after(async () => {
  globalThis.fetch = originalFetch;
  await renderer?.close();
});

function answer(body, status) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, body: init.body });
    return new globalThis.Response(
      typeof body === "string" ? body : JSON.stringify(body),
      { status, headers: { "Content-Type": "application/json" } }
    );
  };
  return calls;
}

test(
  "status_401: die Meldung des Servers kommt bei der Login-Seite an",
  { skip },
  async () => {
    for (const body of [FAILED, SUSPENDED]) {
      const calls = answer(body, 401);
      const result = await System.requestToken({
        username: "kunde",
        password: "falsch",
      });
      assert.deepEqual(result, body);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].method, "POST");
      assert.match(calls[0].url, /\/request-token$/);
    }
  }
);

test("Anmeldung mit Status 200: Ergebnis wie bisher", { skip }, async () => {
  const ok = {
    valid: true,
    user: { id: 1, username: "kunde" },
    token: "jwt",
    message: null,
  };
  answer(ok, 200);
  assert.deepEqual(await System.requestToken({}), ok);
});

test(
  "Antwort ohne JSON (etwa eine Fehlerseite des Proxys): Ersatztext wie bisher",
  { skip },
  async () => {
    answer("<html>Bad Gateway</html>", 502);
    assert.deepEqual(await System.requestToken({}), {
      valid: false,
      message: "Could not validate login.",
    });
  }
);

test(
  "Netzwerkfehler: valid false mit der Fehlermeldung wie bisher",
  { skip },
  async () => {
    globalThis.fetch = async () => {
      throw new TypeError("Failed to fetch");
    };
    assert.deepEqual(await System.requestToken({}), {
      valid: false,
      message: "Failed to fetch",
    });
  }
);
