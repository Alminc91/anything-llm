/**
 * Kufer-Fork: Priorität großer Anfragen an OpenAI-kompatible Server per
 * Umgebungsvariable `GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY`
 * (Spezifikation issues/priority-chatbot-vllm.md, Fassung 3).
 *
 * vLLM mit `--scheduling-policy priority` bearbeitet Anfragen mit kleinerer
 * `priority` zuerst (Standard 0). Das KI-RZ bittet, große Anfragen mit
 * `priority: 10` zu schicken, damit kurze Chat-Anfragen mit wartendem Nutzer
 * Vorrang behalten. Kleine Anfragen schicken kein Feld.
 *
 * Eine Anfrage ist groß, wenn die Zeichen aller Nachrichteninhalte zusammen
 * mehr als `LARGE_REQUEST_MAX_INPUT_CHARS` sind (Strings und Textteile von
 * Inhalten als Array; Bildteile zählen nicht).
 *
 * `max_tokens` zählt bewusst nicht (D11): vLLM reserviert für `max_tokens`
 * nichts, andere Anfragen bremst vor allem das Einlesen langer Eingaben
 * (Prefill). Außerdem setzt AnythingLLM `max_tokens` für alle Anfragen
 * gleich; der Wert sagt also nichts über die einzelne Anfrage.
 *
 * Erlaubt ist eine ganze Zahl von -1000 bis 1000 (Leerzeichen am Rand egal).
 * Ohne Variable, leer, `0` oder ungültig schickt keine Anfrage `priority`;
 * der Body bleibt wie bisher. Ein ungültiger Wert wird höchstens einmal je
 * Prozess gewarnt; der Wert selbst steht nicht im Log.
 *
 * Genutzt von den Providern `generic-openai` und `litellm` an allen Stellen,
 * die ein Chat-Modell aufrufen (LLM-Provider, Agenten-Provider, LangChain).
 * Die Nachrichten werden nur gelesen, nie verändert. Die Variable wird je
 * Anfrage gelesen. Bewusst ohne Abhängigkeiten.
 */

const LARGE_REQUEST_PRIORITY_ENV = "GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY";
// Eingabegrenze für etwa 16k bis 17k Token (D10, D10c): Messung auf
// entwicklung am 03.12.2026, deutsche Kurstexte haben 3,15 bis 3,40 Zeichen
// je Gemma-Token; der Faustwert des KI-RZ (60.000 Zeichen, D3) läge bei etwa
// 19k Token. Nachmessung am 03.12.2026: Kurstext mit 50.000 Zeichen =
// 16.309 Gemma-Token, 49.000 = 15.985.
const LARGE_REQUEST_MAX_INPUT_CHARS = 50_000;
const PRIORITY_MIN = -1000;
const PRIORITY_MAX = 1000;

let warnedInvalidValue = false;

/**
 * Liest und prüft `GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY` (je Anfrage).
 * @returns {number|undefined} gültiger Wert ungleich 0; `undefined` = nicht
 *   gesetzt, leer, 0 oder ungültig (keine Priorität)
 */
function envLargeRequestPriority() {
  const value = (process.env[LARGE_REQUEST_PRIORITY_ENV] ?? "").trim();
  if (value === "") return undefined;

  // NaN (kein ganzzahliger Text) fällt durch beide Vergleiche.
  const priority = /^-?\d+$/.test(value) ? Number(value) : NaN;
  if (priority >= PRIORITY_MIN && priority <= PRIORITY_MAX)
    return priority === 0 ? undefined : priority;

  if (!warnedInvalidValue) {
    warnedInvalidValue = true;
    console.warn(
      `[LargeRequestPriority] ${LARGE_REQUEST_PRIORITY_ENV} has an invalid value and is ignored. Allowed values: an integer from ${PRIORITY_MIN} to ${PRIORITY_MAX}. Until then no request sends priority.`
    );
  }
  return undefined;
}

/**
 * Zeichen aller Nachrichteninhalte: Strings und Textteile (`type: "text"`)
 * von Inhalten als Array. Bildteile und andere Teile zählen nicht.
 * Liest die Nachrichten nur.
 * @param {Array<{content?: string|Array<{type?: string, text?: string}>}>} messages
 * @returns {number}
 */
function messageContentChars(messages) {
  if (!Array.isArray(messages)) return 0;
  let chars = 0;
  for (const message of messages) {
    const content = message?.content;
    if (typeof content === "string") {
      chars += content.length;
    } else if (Array.isArray(content)) {
      for (const part of content)
        if (part?.type === "text" && typeof part.text === "string")
          chars += part.text.length;
    }
  }
  return chars;
}

/**
 * Regel „groß“ an den tatsächlich gesendeten Nachrichten (nur Eingabe, D11).
 * @param {Array} messages - Nachrichten, wie sie im Body stehen
 * @returns {boolean}
 */
function isLargeRequest(messages) {
  return messageContentChars(messages) > LARGE_REQUEST_MAX_INPUT_CHARS;
}

/**
 * Zusatzfelder für den Provider-Body: `{ priority }` bei großer Anfrage und
 * gültiger Variable, sonst ein leeres Objekt (kein Schlüssel). Zum Einfügen
 * ans Ende des Bodys: `{ ...body, ...largeRequestPriority(messages) }`.
 * @param {Array} messages - Nachrichten, wie sie im Body stehen (nur gelesen)
 * @returns {{priority: number}|{}}
 */
function largeRequestPriority(messages) {
  const priority = envLargeRequestPriority();
  if (priority === undefined) return {};
  return isLargeRequest(messages) ? { priority } : {};
}

module.exports = {
  LARGE_REQUEST_PRIORITY_ENV,
  LARGE_REQUEST_MAX_INPUT_CHARS,
  largeRequestPriority,
  isLargeRequest,
  messageContentChars,
};
