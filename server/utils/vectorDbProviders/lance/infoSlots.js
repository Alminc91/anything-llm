/**
 * Infoplätze (KIE-606, issues/KIE-606-infoplaetze.md): Enthält die Auswahl
 * der normalen Suche weniger als INFO_SLOTS echte Infoseiten (Kontakt, AGB,
 * Anmeldung …), kommen bis dahin welche dazu, gefunden mit der Originalfrage
 * des Besuchers. Anlass: Der Query Rewriter hängt an „Öffnungszeiten“ das
 * Thema der Vorfrage an, und die Auswahlstufe lässt bei Kursfragen höchstens
 * ein Nicht-Kurs-Dokument zu; die Kontaktseite kam so nicht an.
 *
 * Reine Funktionen ohne I/O. Zeilen haben die Form der sourceDocuments aus
 * lance/index.js: `score` ist der Score des Rerankers und fehlt, wenn dieser
 * keinen geliefert hat.
 */
const {
  parseIsoDay,
  isOverviewPage,
  isKnowledgeText,
} = require("./contextSelection");

/** Größe des Pools, aus dem der Zusatz kommt (so gemessen). */
const INFO_POOL = 50;
/** Zeitgrenze der eigenen Suche, gerechnet ab ihrem Start. */
const INFO_SEARCH_TIMEOUT_MS = 3000;

// Namensregeln für Übersichten, Lehrkräfte-Seiten und eigene Wissenstexte:
// contextSelection.js (isOverviewPage, isKnowledgeText), gemeinsam mit dem
// Ersatz der Kategorieregel.
const COURSE_NUMBER_LINE = /^Kursnummer:/m;

/**
 * Echte Infoseite: kein Kurs, keine Übersicht, kein eigener Wissenstext.
 * @param {{title?: string, text?: string, start_date?: string|null}} row
 * @returns {boolean}
 */
function isInfoPage(row) {
  return (
    parseIsoDay(row?.start_date) === null &&
    !COURSE_NUMBER_LINE.test(String(row?.text ?? "")) &&
    !isOverviewPage(row) &&
    !isKnowledgeText(row)
  );
}

/**
 * Zahl der Infoseiten, die der Auswahl bis `slots` fehlen.
 * @param {object[]} chosen - Endergebnis der normalen Suche
 * @param {number} slots
 * @returns {number}
 */
function missingInfoPages(chosen = [], slots) {
  return Math.max(0, slots - chosen.filter(isInfoPage).length);
}

/**
 * Zusatz aus dem Pool, in Reranker-Folge. Ein schon gewählter Abschnitt
 * (gleiche id) kommt nicht noch einmal.
 * @param {Object} params
 * @param {object[]} params.chosen - Endergebnis der normalen Suche
 * @param {object[]} params.pool - Pool zur Originalfrage, Reranker-Folge
 * @param {{infoSlots: number, infoMinScore: number}} params.settings
 * @returns {{row: object, rerankRank: number}[]} rerankRank 0-basiert
 */
function selectInfoSlots({ chosen = [], pool = [], settings }) {
  const missing = missingInfoPages(chosen, settings.infoSlots);
  const taken = new Set(chosen.map((row) => row.id));
  const added = [];
  for (const [rerankRank, row] of pool.entries()) {
    if (added.length >= missing) break;
    if (
      !Number.isFinite(row.score) ||
      row.score < settings.infoMinScore ||
      taken.has(row.id) ||
      !isInfoPage(row)
    )
      continue;
    taken.add(row.id);
    added.push({ row, rerankRank });
  }
  return added;
}

/**
 * Grund, aus dem die Infoplätze für diese Suche ruhen; null = aktiv. Gemessen
 * ist die Regel nur hinter Reranker und Auswahlstufe.
 * @param {{mode: string, selection: object|null}} params - selection aus
 *   resolveCourseSelection
 * @returns {"mode"|"no_selection"|"off"|null}
 */
function infoSlotsOff({ mode, selection }) {
  if (mode !== "hybrid_rerank") return "mode";
  if (selection?.enabled !== true) return "no_selection";
  return selection.settings.infoSlots > 0 ? null : "off";
}

module.exports = {
  INFO_POOL,
  INFO_SEARCH_TIMEOUT_MS,
  isInfoPage,
  missingInfoPages,
  selectInfoSlots,
  infoSlotsOff,
};
