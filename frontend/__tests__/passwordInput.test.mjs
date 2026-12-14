// UP-01a, AK-33 (F5, sinngemäß aus Upstream cc33b05c8): Passwortfelder mit
// Auge zum Gedrückthalten.
//
// Die Komponente components/lib/PasswordInput zeigt das Passwort nur, solange
// das Auge gedrückt gehalten wird (Maus oder Finger), danach ist es wieder
// verdeckt. Sie steht in den Dialogen des Forks:
//   - Anmeldung im Ein- und Mehrbenutzerbetrieb, neues Passwort nach der
//     Wiederherstellung (components/Modals/Password);
//   - Konto-Dialog (components/UserMenu/AccountModal);
//   - Benutzer anlegen und bearbeiten (pages/Admin/Users);
//   - Sicherheitsseite: Admin-Passwort beim Einschalten des
//     Mehrbenutzermodus und Instanz-Passwort (pages/GeneralSettings/Security);
//   - Ersteinrichtung: Instanz-Passwort („Nur ich“) und Admin-Passwort
//     („Mein Team“) (pages/OnboardingFlow/Steps/UserSetup), wie bei Upstream.
// Bis zum Fix standen Konto, Benutzerverwaltung und Sicherheitsseite als
// Klartextfelder da (type="text"), die Sicherheitsseite zeigte außerdem eine
// Maske aus acht Sternchen als Wert des Instanz-Passworts. Felder für ein
// neues Passwort tragen autocomplete="new-password", damit der Browser dort
// keine gespeicherten Anmeldedaten einsetzt.
//
// Die Dialoge hängen in einem Dokument ohne Browser (helpers/testDom.mjs,
// mount). Gedrückt und losgelassen wird über die Handler des Auges. Ob der
// Browser das Feld dabei sichtbar umschaltet, zeigt nur der Browser-Test.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import {
  createRenderer,
  hasFrontendDeps,
} from "./helpers/renderSettingsPage.mjs";
import { elements, handlersOf } from "./helpers/testDom.mjs";

const COMPONENT = "/src/components/lib/PasswordInput/index.jsx";
const SINGLE_USER_LOGIN = "/src/components/Modals/Password/SingleUserAuth.jsx";
const MULTI_USER_LOGIN = "/src/components/Modals/Password/MultiUserAuth.jsx";
const ACCOUNT_MODAL = "/__tests__/helpers/AccountModalProbe.jsx";
const NEW_USER_MODAL = "/src/pages/Admin/Users/NewUserModal/index.jsx";
const EDIT_USER_MODAL =
  "/src/pages/Admin/Users/UserRow/EditUserModal/index.jsx";
const SECURITY_PAGE = "/src/pages/GeneralSettings/Security/index.jsx";
const ONBOARDING_USER_SETUP =
  "/src/pages/OnboardingFlow/Steps/UserSetup/index.jsx";

const HOLD_LABEL = {
  de: "Gedrückt halten, um das Passwort anzuzeigen",
  en: "Hold to show password",
};

const skip = hasFrontendDeps
  ? false
  : "frontend/node_modules nicht installiert";

let renderer;
let requiresAuth = false;
const fetchCalls = [];
const originalFetch = globalThis.fetch;
const originalFrame = globalThis.requestAnimationFrame;

before(async () => {
  if (!hasFrontendDeps) return;
  renderer = await createRenderer();
  globalThis.window.location = { reload() {} };
  // Die Komponente setzt den Cursor im nächsten Frame zurück.
  globalThis.requestAnimationFrame = (callback) => {
    callback();
    return 0;
  };
  globalThis.fetch = async (url, init = {}) => {
    const path = String(url);
    fetchCalls.push({ path, method: init.method ?? "GET" });
    let body = {};
    if (path.endsWith("/system/multi-user-mode"))
      body = { multiUserMode: false };
    else if (path.endsWith("/setup-complete"))
      body = { results: { RequiresAuth: requiresAuth } };
    else if (path.endsWith("/system/custom-app-name"))
      body = { customAppName: "" };
    else if (path.endsWith("/system/recover-account"))
      body = { success: true, resetToken: "reset-token-1" };
    return new globalThis.Response(JSON.stringify(body), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
});
after(async () => {
  globalThis.fetch = originalFetch;
  globalThis.requestAnimationFrame = originalFrame;
  await renderer?.close();
});

/**
 * Attribut ohne Rücksicht auf Groß- und Kleinschreibung, wie im Browser:
 * React DOM setzt etwa „minLength“ und „autoComplete“ unter diesem Namen,
 * das Dokument ohne Browser speichert ihn unverändert.
 */
function attr(element, name) {
  for (const [key, value] of element.attributes)
    if (key.toLowerCase() === name) return value;
  return null;
}

const inputsNamed = (root, name) =>
  elements(
    root,
    (element) =>
      element.tagName === "INPUT" && element.getAttribute("name") === name
  );

/** Das Auge neben einem Passwortfeld (Schaltfläche im selben Rahmen). */
function eyeOf(input) {
  return elements(
    input.parentNode,
    (element) => element.tagName === "BUTTON"
  )[0];
}

const noClasses = () => ({
  add() {},
  remove() {},
  toggle() {},
  contains: () => false,
});

/**
 * Das Dokument ohne Browser (helpers/testDom.mjs) entsteht beim ersten
 * mount(). Ergänzt wird, was die Dialoge darüber hinaus anfassen: das
 * Element mit der id "root" (Portal des Konto-Dialogs), classList an
 * <html> und <body> (useTheme) und die Suche und Beobachter, mit denen der
 * Tooltip am Auge (react-tooltip) seine Anker findet. Einen Tooltip zeigt
 * das Dokument nicht an.
 */
async function prepareDocument(t) {
  if (!globalThis.document) {
    const first = await renderer.mount(
      "/src/components/lib/CTAButton/index.jsx",
      {
        location: "/",
      }
    );
    await first.unmount();
  }
  const { document } = globalThis;
  if (!document.getElementById("root")) {
    const root = document.createElement("div");
    root.setAttribute("id", "root");
    document.body.appendChild(root);
  }
  document.querySelector ??= () => null;
  document.querySelectorAll ??= () => [];
  document.documentElement.classList ??= noClasses();
  document.body.classList ??= noClasses();
  // Theme und Seitenleiste melden Änderungen als Ereignis am Fenster.
  globalThis.window.dispatchEvent ??= () => true;
  if (!globalThis.CustomEvent) {
    globalThis.CustomEvent = class {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail ?? null;
      }
    };
    t.after(() => delete globalThis.CustomEvent);
  }
  for (const name of ["MutationObserver", "ResizeObserver"]) {
    if (globalThis[name]) continue;
    globalThis[name] = class {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    };
    t.after(() => delete globalThis[name]);
  }
}

/** Hängt ein; Dialoge mit Portal erscheinen im Element mit der id "root". */
async function mountWithRoot(t, modulePath, options) {
  await prepareDocument(t);
  const mounted = await renderer.mount(modulePath, options);
  t.after(() => mounted.unmount());
  return mounted;
}

/**
 * Ein Passwortfeld mit Auge: verdeckt, Auge als eigene Schaltfläche ohne
 * Tab-Halt mit Beschriftung; gedrückt sichtbar, losgelassen wieder verdeckt
 * (Maus und Finger).
 */
async function assertHoldToReveal(act, input) {
  assert.ok(input, "Passwortfeld fehlt");
  assert.equal(input.getAttribute("type"), "password");
  const eye = eyeOf(input);
  assert.ok(eye, "kein Auge neben dem Passwortfeld");
  assert.equal(eye.getAttribute("type"), "button");
  assert.equal(eye.getAttribute("tabindex"), "-1");
  assert.equal(eye.getAttribute("aria-label"), HOLD_LABEL.de);
  assert.equal(eye.getAttribute("data-tooltip-content"), HOLD_LABEL.de);

  const press = { preventDefault() {} };
  await act(() => handlersOf(eye).onMouseDown(press));
  assert.equal(input.getAttribute("type"), "text", "gedrückt: sichtbar");
  await act(() => handlersOf(eye).onMouseUp({}));
  assert.equal(input.getAttribute("type"), "password", "losgelassen");

  await act(() => handlersOf(eye).onMouseDown(press));
  await act(() => handlersOf(eye).onMouseLeave({}));
  assert.equal(input.getAttribute("type"), "password", "Maus verlassen");

  await act(() => handlersOf(eye).onTouchStart({}));
  assert.equal(input.getAttribute("type"), "text", "Finger: sichtbar");
  await act(() => handlersOf(eye).onTouchEnd({}));
  assert.equal(input.getAttribute("type"), "password", "Finger weg");
}

test("Übersetzung: de und en", { skip }, async () => {
  const { default: de } = await renderer.load("/src/locales/de/common.js");
  const { default: en } = await renderer.load("/src/locales/en/common.js");
  assert.equal(de.common["hold-to-show-password"], HOLD_LABEL.de);
  assert.equal(en.common["hold-to-show-password"], HOLD_LABEL.en);
});

test(
  "komponente: Passwort nur während des Haltens sichtbar",
  { skip },
  async (t) => {
    const mounted = await mountWithRoot(t, COMPONENT, {
      location: "/",
      props: {
        name: "password",
        className: "feld-klasse",
        placeholder: "Ihr Passwort",
        required: true,
        minLength: 8,
        autoComplete: "off",
      },
    });
    const [input] = inputsNamed(mounted.container, "password");
    // Alle übrigen Eigenschaften gehen an das Feld, Platz für das Auge rechts.
    assert.equal(input.getAttribute("placeholder"), "Ihr Passwort");
    assert.equal(attr(input, "minlength"), "8");
    assert.equal(attr(input, "autocomplete"), "off");
    assert.ok(input.hasAttribute("required"));
    assert.match(input.getAttribute("class"), /\bfeld-klasse\b/);
    assert.match(input.getAttribute("class"), /\bpr-10\b/);

    let prevented = false;
    const eye = eyeOf(input);
    await mounted.act(() =>
      handlersOf(eye).onMouseDown({
        preventDefault() {
          prevented = true;
        },
      })
    );
    // Der Fokus bleibt im Feld (kein Wechsel auf das Auge).
    assert.equal(prevented, true);
    await mounted.act(() => handlersOf(eye).onMouseUp({}));

    await assertHoldToReveal(mounted.act, input);
  }
);

test(
  "komponente: Cursor bleibt beim Umschalten an seiner Stelle",
  { skip },
  async (t) => {
    const mounted = await mountWithRoot(t, COMPONENT, {
      location: "/",
      props: { name: "password" },
    });
    const [input] = inputsNamed(mounted.container, "password");
    const ranges = [];
    input.setSelectionRange = (start, end) => ranges.push([start, end]);
    input.focus();
    input.selectionStart = 2;
    input.selectionEnd = 5;

    const eye = eyeOf(input);
    await mounted.act(() =>
      handlersOf(eye).onMouseDown({ preventDefault() {} })
    );
    await mounted.act(() => handlersOf(eye).onMouseUp({}));
    assert.deepEqual(ranges, [
      [2, 5],
      [2, 5],
    ]);

    // Ohne Fokus im Feld setzt die Komponente keinen Cursor.
    input.blur();
    await mounted.act(() => handlersOf(eye).onTouchStart({}));
    assert.equal(ranges.length, 2);
  }
);

test("Anmeldung Einbenutzerbetrieb", { skip }, async (t) => {
  const mounted = await mountWithRoot(t, SINGLE_USER_LOGIN, {
    location: "/login",
    role: null,
  });
  const [input] = inputsNamed(mounted.container, "password");
  await assertHoldToReveal(mounted.act, input);
  assert.equal(attr(input, "autocomplete"), "off");
});

test("Anmeldung Mehrbenutzerbetrieb", { skip }, async (t) => {
  const mounted = await mountWithRoot(t, MULTI_USER_LOGIN, {
    location: "/login",
    role: null,
  });
  const [username] = inputsNamed(mounted.container, "username");
  assert.equal(username.getAttribute("type"), "text");
  assert.equal(eyeOf(username), undefined, "Benutzername ohne Auge");
  const [input] = inputsNamed(mounted.container, "password");
  await assertHoldToReveal(mounted.act, input);
  assert.equal(attr(input, "autocomplete"), "off");
});

test(
  "Mehrbenutzerbetrieb: neues Passwort nach der Wiederherstellung",
  { skip },
  async (t) => {
    const mounted = await mountWithRoot(t, MULTI_USER_LOGIN, {
      location: "/login",
      role: null,
    });
    // „Passwort vergessen? Zurücksetzen“: die einzige Schaltfläche ohne
    // Beschriftung für Hilfsmittel, die nicht abschickt.
    const [forgot] = elements(
      mounted.container,
      (element) =>
        element.tagName === "BUTTON" &&
        element.getAttribute("type") === "button" &&
        !element.hasAttribute("aria-label")
    );
    await mounted.act(() => handlersOf(forgot).onClick({}));
    const [recoveryForm] = elements(
      mounted.container,
      (element) => element.tagName === "FORM"
    );
    await mounted.act(() =>
      handlersOf(recoveryForm).onSubmit({ preventDefault() {} })
    );
    await mounted.act();
    assert.ok(
      fetchCalls.some(({ path }) => path.endsWith("/system/recover-account"))
    );

    for (const name of ["newPassword", "confirmPassword"]) {
      const [input] = inputsNamed(mounted.container, name);
      await assertHoldToReveal(mounted.act, input);
    }
  }
);

test("Konto-Dialog: neues Passwort", { skip }, async (t) => {
  const mounted = await mountWithRoot(t, ACCOUNT_MODAL, {
    location: "/",
    role: "default",
    props: {
      user: { id: 3, username: "kunde", bio: "" },
      hideModal() {},
    },
  });
  const [input] = inputsNamed(mounted.document, "password");
  await assertHoldToReveal(mounted.act, input);
  assert.equal(attr(input, "autocomplete"), "new-password");
  assert.equal(attr(input, "minlength"), "8");
  assert.equal(input.getAttribute("placeholder"), "kunde's new password");
});

test("Benutzer anlegen: Passwort", { skip }, async (t) => {
  const mounted = await mountWithRoot(t, NEW_USER_MODAL, {
    location: "/settings/users",
    props: { closeModal() {} },
  });
  const [input] = inputsNamed(mounted.container, "password");
  await assertHoldToReveal(mounted.act, input);
  assert.equal(attr(input, "autocomplete"), "new-password");
  assert.equal(attr(input, "minlength"), "8");
  assert.ok(input.hasAttribute("required"));
});

test(
  "Benutzer bearbeiten: neues Passwort und Bestätigung",
  { skip },
  async (t) => {
    const user = {
      id: 7,
      username: "kunde",
      role: "default",
      bio: "",
      dailyMessageLimit: null,
    };
    const mounted = await mountWithRoot(t, EDIT_USER_MODAL, {
      location: "/settings/users",
      props: { currentUser: { id: 1, role: "admin" }, user, closeModal() {} },
    });
    for (const name of ["password", "confirmPassword"]) {
      const [input] = inputsNamed(mounted.container, name);
      await assertHoldToReveal(mounted.act, input);
      assert.equal(attr(input, "autocomplete"), "new-password");
      assert.equal(attr(input, "minlength"), "8");
    }
  }
);

test(
  "Sicherheitsseite: Instanz-Passwort ohne Sternchen-Maske",
  { skip },
  async (t) => {
    requiresAuth = true;
    t.after(() => {
      requiresAuth = false;
    });
    const mounted = await mountWithRoot(t, SECURITY_PAGE, {
      location: "/settings/security",
      role: null,
    });
    await mounted.act();
    const [input] = inputsNamed(mounted.container, "password").filter(
      (element) =>
        element.getAttribute("placeholder") === "Your Instance Password"
    );
    await assertHoldToReveal(mounted.act, input);
    assert.equal(attr(input, "autocomplete"), "new-password");
    // Kein vorbelegter Wert: Die Maske „********“ ging bisher beim Speichern
    // als neues Passwort an den Server.
    assert.notEqual(input.value, "********");
    assert.notEqual(input.defaultValue, "********");
    assert.notEqual(input.getAttribute("value"), "********");
  }
);

test(
  "Sicherheitsseite: Admin-Passwort beim Einschalten des Mehrbenutzermodus",
  { skip },
  async (t) => {
    const mounted = await mountWithRoot(t, SECURITY_PAGE, {
      location: "/settings/security",
      role: null,
    });
    await mounted.act();
    const [multiUserToggle] = elements(
      mounted.container,
      (element) =>
        element.tagName === "INPUT" &&
        element.getAttribute("type") === "checkbox"
    );
    await mounted.act(() =>
      handlersOf(multiUserToggle).onChange({ target: { checked: true } })
    );
    const [input] = inputsNamed(mounted.container, "password").filter(
      (element) => element.getAttribute("placeholder") === "Your admin password"
    );
    await assertHoldToReveal(mounted.act, input);
    assert.equal(attr(input, "autocomplete"), "new-password");
  }
);

/** Die Schaltfläche, deren Text genau `label` ist. */
function buttonLabelled(root, label) {
  const [button] = elements(
    root,
    (element) =>
      element.tagName === "BUTTON" && element.textContent.trim() === label
  );
  assert.ok(button, `Schaltfläche „${label}“ fehlt`);
  return button;
}

const ONBOARDING_PROPS = {
  setHeader() {},
  setForwardBtn() {},
  setBackBtn() {},
};

test(
  "Ersteinrichtung „Nur ich“: Instanz-Passwort mit Auge",
  { skip },
  async (t) => {
    const mounted = await mountWithRoot(t, ONBOARDING_USER_SETUP, {
      location: "/onboarding/user-setup",
      role: null,
      props: ONBOARDING_PROPS,
    });
    await mounted.act(() =>
      handlersOf(buttonLabelled(mounted.container, "Nur ich")).onClick({})
    );
    await mounted.act(() =>
      handlersOf(buttonLabelled(mounted.container, "Ja")).onClick({})
    );
    const [input] = inputsNamed(mounted.container, "password");
    await assertHoldToReveal(mounted.act, input);
    assert.equal(input.getAttribute("placeholder"), "Your admin password");
    assert.equal(attr(input, "minlength"), "6");
    assert.equal(attr(input, "autocomplete"), "off");
    assert.ok(input.hasAttribute("required"));
  }
);

test(
  "Ersteinrichtung „Mein Team“: Admin-Passwort mit Auge",
  { skip },
  async (t) => {
    const mounted = await mountWithRoot(t, ONBOARDING_USER_SETUP, {
      location: "/onboarding/user-setup",
      role: null,
      props: ONBOARDING_PROPS,
    });
    await mounted.act(() =>
      handlersOf(buttonLabelled(mounted.container, "Mein Team")).onClick({})
    );
    const [username] = inputsNamed(mounted.container, "username");
    assert.equal(username.getAttribute("type"), "text");
    assert.equal(eyeOf(username), undefined, "Benutzername ohne Auge");
    const [input] = inputsNamed(mounted.container, "password");
    await assertHoldToReveal(mounted.act, input);
    assert.equal(input.getAttribute("placeholder"), "Your admin password");
    assert.equal(attr(input, "minlength"), "8");
    assert.equal(attr(input, "autocomplete"), "off");
    assert.ok(input.hasAttribute("required"));
  }
);
