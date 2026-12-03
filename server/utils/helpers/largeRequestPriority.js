/**
 * Kufer-Fork: Priorität großer Anfragen an OpenAI-kompatible Server per
 * Umgebungsvariable `GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY`
 * (Spezifikation issues/priority-chatbot-vllm.md, Fassung 2c).
 *
 * vLLM mit `--scheduling-policy priority` bearbeitet Anfragen mit kleinerer
 * `priority` zuerst (Standard 0). Das KI-RZ bittet, große Anfragen mit
 * `priority: 10` zu schicken, damit kurze Chat-Anfragen mit wartendem Nutzer
 * Vorrang behalten. Kleine Anfragen schicken kein Feld.
 *
 * Eine Anfrage ist groß, wenn
 *  (a) die Zeichen aller Nachrichteninhalte zusammen mehr als
 *      `LARGE_REQUEST_MAX_INPUT_CHARS` sind (Strings und Textteile von
 *      Inhalten als Array; Bildteile zählen nicht), oder
 *  (b) das tatsächlich gesendete `max_tokens` größer als
 *      `LARGE_REQUEST_MAX_TOKENS` ist.
 * Schickt die Anfrage kein `max_tokens`, entscheidet nur (a) (D6). Ein nicht
 * endliches `max_tokens` (NaN, Infinity) steht im JSON-Body als `null` und
 * zählt deshalb ebenso als nicht gesendet: auch dann entscheidet (a).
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
// Eingabegrenze für etwa 16k Token (D10, D10b): Messung auf entwicklung am
// 03.12.2026, deutsche Kurstexte haben 3,15 bis 3,40 Zeichen je Gemma-Token.
// 16k Token sind also etwa 50.000 bis 54.000 Zeichen; der Faustwert des
// KI-RZ (60.000 Zeichen, D3) läge bei etwa 19k Token. Nachmessung am
// 03.12.2026: Kurstext mit 50.000 Zeichen = 16.309 Gemma-Token, 49.000 =
// 15.985. 48.000 lässt Abstand, damit die Regel ab 16k Token für jede
// Textart mit mindestens 3,0 Zeichen je Token greift.
const LARGE_REQUEST_MAX_INPUT_CHARS = 48_000;
// Ausgabegrenze des KI-RZ: max_tokens über etwa 1500 gilt als groß.
const LARGE_REQUEST_MAX_TOKENS = 1500;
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
 * Regel „groß“ an den tatsächlich gesendeten Werten.
 * @param {Array} messages - Nachrichten, wie sie im Body stehen
 * @param {number|null|undefined} [maxTokens] - `max_tokens`, wie es im Body
 *   steht; `undefined`, `null` oder nicht endlich = nicht gesendet, dann
 *   entscheidet nur die Eingabe (D6)
 * @returns {boolean}
 */
function isLargeRequest(messages, maxTokens) {
  const outputLimit =
    maxTokens === undefined || maxTokens === null ? NaN : Number(maxTokens);
  if (Number.isFinite(outputLimit) && outputLimit > LARGE_REQUEST_MAX_TOKENS)
    return true;
  return messageContentChars(messages) > LARGE_REQUEST_MAX_INPUT_CHARS;
}

/**
 * Zusatzfelder für den Provider-Body: `{ priority }` bei großer Anfrage und
 * gültiger Variable, sonst ein leeres Objekt (kein Schlüssel). Zum Einfügen
 * ans Ende des Bodys: `{ ...body, ...largeRequestPriority(messages, max_tokens) }`.
 * @param {Array} messages - Nachrichten, wie sie im Body stehen (nur gelesen)
 * @param {number|null|undefined} [maxTokens] - gesendetes `max_tokens`;
 *   weglassen, wenn die Anfrage keines schickt
 * @returns {{priority: number}|{}}
 */
function largeRequestPriority(messages, maxTokens) {
  const priority = envLargeRequestPriority();
  if (priority === undefined) return {};
  return isLargeRequest(messages, maxTokens) ? { priority } : {};
}

module.exports = {
  LARGE_REQUEST_PRIORITY_ENV,
  LARGE_REQUEST_MAX_INPUT_CHARS,
  LARGE_REQUEST_MAX_TOKENS,
  largeRequestPriority,
  isLargeRequest,
  messageContentChars,
};
