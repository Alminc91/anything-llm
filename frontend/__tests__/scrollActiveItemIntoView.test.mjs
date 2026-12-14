// UP-01a, Fixliste 8.4-rc2 K2: hooks/useScrollActiveItemIntoView rollt den
// aktiven Menüpunkt in den sichtbaren Bereich, auch wenn der Punkt gar nicht
// gezeichnet wird.
//
// Der Menüpunkt „Sicherheit“ der Einstellungs-Sidebar ist im
// Mehrbenutzermodus ausgeblendet (hidden={user?.role}), gilt auf
// /settings/security aber als aktiv. MenuOption ruft den Hook vor dem
// Ausblenden auf; der Link mit der Referenz entsteht nicht, ref.current
// bleibt null. Bis zum Fix rief der Hook ref.current.scrollIntoView ohne
// Prüfung auf, und die Seite zeigte statt „Mehrbenutzermodus ist aktiviert“
// die Fehlerseite („Cannot read properties of null (reading
// 'scrollIntoView')“). Upstream prüft die Referenz mit ?. wie hier.
//
// MenuOption hängt in einem Dokument ohne Browser (helpers/testDom.mjs,
// mount); Effekte laufen wie im Browser.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import {
  createRenderer,
  hasFrontendDeps,
} from "./helpers/renderSettingsPage.mjs";
import { elements } from "./helpers/testDom.mjs";

const MENU_OPTION = "/src/components/SettingsSidebar/MenuOption/index.jsx";
const SECURITY = "/settings/security";

const skip = hasFrontendDeps
  ? false
  : "frontend/node_modules nicht installiert";

let renderer;
before(async () => {
  if (!hasFrontendDeps) return;
  renderer = await createRenderer();
});
after(async () => {
  await renderer?.close();
});

/**
 * Hängt den Menüpunkt „Sicherheit“ ein, wie ihn die Einstellungs-Sidebar
 * anlegt, und zeichnet jeden Aufruf von scrollIntoView auf.
 */
async function mountSecurityOption(t, { hidden }) {
  if (!globalThis.document) {
    const first = await renderer.mount(MENU_OPTION, {
      location: "/",
      props: { btnText: "Start", href: "/start", flex: true, roles: [] },
    });
    await first.unmount();
  }
  const proto = Object.getPrototypeOf(globalThis.document.createElement("a"));
  const original = proto.scrollIntoView;
  const scrolled = [];
  proto.scrollIntoView = function (options) {
    scrolled.push({ element: this, options });
  };
  t.after(() => {
    proto.scrollIntoView = original;
  });

  const mounted = await renderer.mount(MENU_OPTION, {
    location: SECURITY,
    props: {
      btnText: "Sicherheit",
      href: SECURITY,
      user: { id: 1, role: "admin" },
      flex: true,
      roles: ["admin", "manager"],
      hidden,
    },
  });
  t.after(() => mounted.unmount());
  return { mounted, scrolled };
}

test(
  "ausgeblendeter aktiver Menüpunkt: kein Fehler, nichts gerollt",
  { skip },
  async (t) => {
    // Bis zum Fix wirft schon das Einhängen (Effekt des Hooks).
    const { mounted, scrolled } = await mountSecurityOption(t, {
      hidden: "admin",
    });
    assert.deepEqual(
      elements(mounted.container, (element) => element.tagName === "A"),
      [],
      "der Menüpunkt ist ausgeblendet"
    );
    assert.deepEqual(scrolled, []);
  }
);

test(
  "sichtbarer aktiver Menüpunkt: wird wie bisher in die Mitte gerollt",
  { skip },
  async (t) => {
    const { mounted, scrolled } = await mountSecurityOption(t, {
      hidden: false,
    });
    const [link] = elements(
      mounted.container,
      (element) => element.tagName === "A"
    );
    assert.ok(link, "der Menüpunkt fehlt");
    assert.equal(link.getAttribute("href"), SECURITY);
    assert.equal(scrolled.length, 1);
    assert.equal(scrolled[0].element, link);
    assert.deepEqual(scrolled[0].options, {
      behavior: "instant",
      block: "center",
    });
  }
);
