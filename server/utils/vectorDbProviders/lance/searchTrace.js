/**
 * KIE-471/480 — Search-Trace: vollständige Hybrid-/Reranker-Metriken pro
 * Suche als JSONL (ein JSON-Objekt pro Zeile) unter
 *   ${STORAGE_DIR}/search-traces/traces-YYYY-MM-DD.jsonl
 *
 * Erfasst pro Suche: Modus, beide Retrieval-Arme (Latenz, Trefferzahl,
 * Top-Dokumente mit Scores), RRF-Fusion (α, Kandidaten, Arm-Herkunft),
 * Reranker (Provider/Modell, Latenz, Degradation, Score je Dokument) und
 * die Rang-Verschiebung jedes finalen Dokuments (RRF-Rang → Final-Rang)
 * sowie die Auswahlstufe hinter dem Reranker (`selection`: ein-/ausgewechselte
 * Dokumente mit Score und Nähe).
 *
 * Datenschutz (bewusste Entscheidung, 2026-07-08): Dokumente erscheinen nur
 * als id + title (Kurs-Slugs) + Scores — KEINE Chunk-Volltexte. Der
 * Query-Text wird nur bei Stufe "full" mitgeschrieben; bei "on" nur
 * Hash + Länge. Steuerung über SystemSetting `search_trace` (off|on|full),
 * Default off.
 *
 * Fehler-Kontrakt: Tracing ist reine Diagnostik — jede Funktion hier ist
 * non-throwing und darf die Suche niemals verlangsamen (Write ist
 * fire-and-forget) oder brechen.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { SystemSettings } = require("../../../models/systemSettings");

const CAPTURE_TOP_N = 20; // Deckel je Liste, hält die Zeilen kompakt

/** @returns {Promise<"off"|"on"|"full">} */
async function resolveTraceLevel() {
  try {
    const value = await SystemSettings.getValueOrFallback(
      { label: "search_trace" },
      "off"
    );
    return ["on", "full"].includes(value) ? value : "off";
  } catch {
    return "off";
  }
}

const round = (n, digits = 6) =>
  typeof n === "number" && Number.isFinite(n)
    ? Number(n.toFixed(digits))
    : null;

/** Kompakte Dokument-Referenz: nur id + title (keine Volltexte). */
function docRef(row) {
  return {
    id: row?.id ?? null,
    title: row?.title ?? null,
  };
}

/** Top-Ausschnitt einer Arm-Ergebnisliste mit Score-Extraktor. */
function captureRows(rows = [], scoreKey, scoreFn, cap = CAPTURE_TOP_N) {
  return rows.slice(0, cap).map((row, i) => ({
    rank: i + 1,
    ...docRef(row),
    [scoreKey]: round(scoreFn(row)),
  }));
}

/**
 * Trace-Block der Auswahlstufe (contextSelection.js): aktiv ja/nein, Grund,
 * Kursfrage, Menge geändert, Reihenfolge geändert, Regel und je ein- bzw.
 * ausgewechseltem Dokument id, title, Rang vor der Stufe (rerankRank,
 * 0-basiert in der Reranker-Folge), Score, Nähe (Tage bis Start,
 * laufend = 0, Warteliste mit künftigem Beginn Tage bis Start, begonnene
 * Warteliste null), Zustand, Art und Grund. `person` (Regel 2b, Kursleitung
 * in der Anfrage) nur als Zahlen und Wahrheitswerte: `matched` (Schlüssel
 * erkannt), `courses` (Kurse mit Schlüssel), `applied` (ein Führender trug
 * ihn); nie der Nachname, denn er stammt aus der Anfrage, die bei Stufe
 * "on" nur als Hash in der Spur steht (NAK-3). `categoryCap` (Experiment
 * „Benchmark Kategorieregel“) nur, wenn COURSE_SELECTION_MAX_CATEGORY gilt:
 * Grenze, ersetzte und mangels Ersatz behaltene Kategorieseiten.
 * @param {object|null} selection - Ergebnis von resolveCourseSelection
 * @param {object|null} result - Ergebnis von selectContexts (null = nicht gelaufen)
 * @param {number} poolTopK - Größe des Pools, den die Auswahlstufe sieht; im
 *   gemeinsamen Lauf der Infoplätze gibt der Reranker mehr zurück (topK 50)
 * @returns {object}
 */
function selectionBlock(selection, result, poolTopK) {
  try {
    if (!selection?.enabled)
      return {
        active: false,
        reason: selection?.reason || "off",
        poolTopK,
      };
    if (!result) return { active: false, reason: "rerank_error", poolTopK };
    const swap = (s) => ({
      ...docRef(s.row),
      rerankRank: Number.isInteger(s.rerankRank) ? s.rerankRank : null,
      score: round(s.score),
      naehe: Number.isFinite(s.naehe) ? s.naehe : null,
      state: s.state,
      kind: s.kind,
      reason: s.reason,
    });
    return {
      active: result.active,
      reason: result.reason,
      courseQuery: result.courseQuery,
      changed: result.changed,
      reordered: result.reordered,
      rule: result.rule,
      today: selection.today ?? null,
      poolTopK,
      swappedIn: result.swappedIn.slice(0, CAPTURE_TOP_N).map(swap),
      swappedOut: result.swappedOut.slice(0, CAPTURE_TOP_N).map(swap),
      person: {
        matched: (result.person?.keys?.length ?? 0) > 0,
        courses: Number.isInteger(result.person?.courses)
          ? result.person.courses
          : 0,
        applied: result.person?.applied === true,
      },
      // Benchmark Kategorieregel: nur mit gesetzter Regel 6
      ...(result.categoryCap
        ? {
            categoryCap: {
              max: result.categoryCap.max,
              replaced: result.categoryCap.replaced,
              kept: result.categoryCap.kept,
            },
          }
        : {}),
    };
  } catch {
    return { active: false, reason: "trace_error", poolTopK };
  }
}

/**
 * Trace-Block der Infoplätze (infoSlots.js): aktiv ja/nein, Grund ohne
 * Zusatz, eigene Suche ja/nein mit Dauer und je Zusatz id, title, Score und
 * Rang im Pool der Originalfrage (rerankRank, 0-basiert). Die Originalfrage
 * steht nie in der Spur, auch nicht bei Stufe "full".
 * @param {{active?:boolean, reason?:string|null, ownSearch?:boolean,
 *   ms?:number|null, added?:{row:object, rerankRank:number}[]}} info
 * @returns {object}
 */
function infoSlotsBlock({
  active = false,
  reason = null,
  ownSearch = false,
  ms = null,
  added = [],
}) {
  return {
    active,
    reason,
    ownSearch,
    ms,
    added: added.map(({ row, rerankRank }) => ({
      ...docRef(row),
      score: round(row.score),
      rerankRank,
    })),
  };
}

/**
 * Startet einen Trace für eine Suche.
 * @param {Object} params
 * @param {string} params.namespace
 * @param {string} params.mode - default|rerank|hybrid|hybrid_rerank
 * @param {string} params.query
 * @param {"on"|"full"} params.level
 * @returns {object} Mutierbares Trace-Objekt (von den Suchpfaden befüllt).
 */
function beginTrace({ namespace, mode, query, level }) {
  return {
    ts: new Date().toISOString(),
    namespace,
    mode,
    queryChars: typeof query === "string" ? query.length : 0,
    queryHash: crypto
      .createHash("sha1")
      .update(String(query || ""))
      .digest("hex")
      .slice(0, 12),
    ...(level === "full" ? { query: String(query || "") } : {}),
    relaxStage: 0,
    whereClause: null,
    totalMs: null,
  };
}

/**
 * Schreibt den Trace als JSONL-Zeile — fire-and-forget, non-throwing.
 * @param {object} trace
 */
function writeTrace(trace) {
  try {
    const base = process.env.STORAGE_DIR
      ? path.resolve(process.env.STORAGE_DIR)
      : path.resolve(__dirname, "../../../storage");
    const dir = path.resolve(base, "search-traces");
    const file = path.resolve(dir, `traces-${trace.ts.slice(0, 10)}.jsonl`);
    fs.promises
      .mkdir(dir, { recursive: true })
      .then(() => fs.promises.appendFile(file, JSON.stringify(trace) + "\n"))
      .catch(() => {});
  } catch {
    /* Diagnostik darf nie stören */
  }
}

module.exports = {
  resolveTraceLevel,
  beginTrace,
  writeTrace,
  captureRows,
  docRef,
  round,
  selectionBlock,
  infoSlotsBlock,
  CAPTURE_TOP_N,
};
