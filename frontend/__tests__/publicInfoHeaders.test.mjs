// UP-01a, AK-32 und NAK-8: Auskünfte ohne Anmeldung.
//
// F3: GET /utils/metrics liefert ohne Anmeldung nur { online: true }. Die
// Oberfläche zeigt die Version in der Einstellungs-Sidebar weiter, weil
// System.fetchAppVersion das Token des angemeldeten Nutzers mitschickt
// (server/__tests__/security/publicInfo.test.js).
//
// F4: GET /setup-complete nennt ohne Anmeldung nur, was die Anmeldung
// braucht. System.keys schickt das Token mit, damit angemeldete Nutzer alle
// Einstellungen bekommen; ohne Token kommen die Angaben für die
// Anmeldeseite an.
//
// System wird über Vite geladen wie im Build (helpers/renderSettingsPage.mjs,
// load); fetch liefert echte Response-Objekte.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import {
  createRenderer,
  hasFrontendDeps,
} from "./helpers/renderSettingsPage.mjs";

const skip = hasFrontendDeps
  ? false
  : "frontend/node_modules nicht installiert";

const AUTH_TOKEN = "anythingllm_authToken";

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

/** fetch, das jede Anfrage mitschreibt und mit body antwortet. */
function answer(body) {
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), headers: init.headers ?? {} });
    return new globalThis.Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return calls;
}

test(
  "F3: fetchAppVersion schickt das Token mit, die Version kommt an",
  { skip },
  async () => {
    globalThis.localStorage.removeItem("anythingllm_deployment_version");
    globalThis.localStorage.setItem(AUTH_TOKEN, "sitzungs-token");
    const calls = answer({ online: true, appVersion: "1.11.0" });

    assert.equal(await System.fetchAppVersion(), "1.11.0");
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/utils\/metrics$/);
    assert.equal(calls[0].headers.Authorization, "Bearer sitzungs-token");
  }
);

test(
  "F3: ohne Version in der Antwort (nicht angemeldet) keine Anzeige",
  { skip },
  async () => {
    globalThis.localStorage.removeItem("anythingllm_deployment_version");
    globalThis.localStorage.removeItem(AUTH_TOKEN);
    answer({ online: true });

    assert.equal(await System.fetchAppVersion(), null);
  }
);

test(
  "F4: keys schickt das Token mit, die Einstellungen kommen an",
  { skip },
  async () => {
    globalThis.localStorage.setItem(AUTH_TOKEN, "sitzungs-token");
    const calls = answer({
      results: { MultiUserMode: true, LLMProvider: "generic-openai" },
    });

    assert.deepEqual(await System.keys(), {
      MultiUserMode: true,
      LLMProvider: "generic-openai",
    });
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/setup-complete$/);
    assert.equal(calls[0].headers.Authorization, "Bearer sitzungs-token");
  }
);

test(
  "F4: keys ohne Token liefert die Angaben für die Anmeldung",
  { skip },
  async () => {
    globalThis.localStorage.removeItem(AUTH_TOKEN);
    const calls = answer({
      results: { MultiUserMode: true, RequiresAuth: false },
    });

    assert.deepEqual(await System.keys(), {
      MultiUserMode: true,
      RequiresAuth: false,
    });
    assert.equal(calls[0].headers.Authorization, null);
  }
);
