// UP-01a, Fixliste 8.4-rc2 K3: Meldung nach dem Export der Workspace-Chats.
//
// i18next ersetzt nur Platzhalter in doppelter Klammer ({{format}}). Der
// fork-eigene Text recorded.export-success stand in de und en mit einfacher
// Klammer da, die Meldung lautete deshalb wörtlich „Chats erfolgreich als
// {format} exportiert.“ statt „… als CSV exportiert.“. Die übrigen Sprachen
// haben dort null und fallen auf den deutschen Text zurück.
//
// Geprüft wird mit den Sprachdateien der Oberfläche (locales/resources.js)
// und i18next mit denselben Einstellungen wie src/i18n.js, ohne Erkennung
// der Browsersprache.
import test from "node:test";
import assert from "node:assert/strict";
import { hasFrontendDeps } from "./helpers/renderSettingsPage.mjs";
import { defaultNS, resources } from "../src/locales/resources.js";

const skip = hasFrontendDeps
  ? false
  : "frontend/node_modules nicht installiert";

/** i18next wie in src/i18n.js, mit fester Sprache. */
async function translator(lng) {
  const { default: i18next } = await import("i18next");
  const i18n = i18next.createInstance();
  await i18n.init({
    lng,
    fallbackLng: "de",
    defaultNS,
    resources,
    lowerCaseLng: true,
    interpolation: { escapeValue: false },
  });
  return i18n.t.bind(i18n);
}

test("de und en: Platzhalter in doppelter Klammer", () => {
  for (const lng of ["de", "en"]) {
    const text = resources[lng][defaultNS].recorded["export-success"];
    assert.match(text, /\{\{format\}\}/, lng);
    assert.doesNotMatch(text, /(^|[^{])\{format\}/, lng);
  }
});

test("Meldung nennt das gewählte Format", { skip }, async () => {
  const expected = {
    de: "Chats erfolgreich als CSV exportiert.",
    en: "Chats successfully exported as CSV.",
    // null in der Sprachdatei: deutscher Text
    fr: "Chats erfolgreich als CSV exportiert.",
  };
  for (const [lng, text] of Object.entries(expected)) {
    const t = await translator(lng);
    // wie pages/GeneralSettings/Chats (format: Name der Exportart)
    assert.equal(t("recorded.export-success", { format: "CSV" }), text, lng);
  }
});
