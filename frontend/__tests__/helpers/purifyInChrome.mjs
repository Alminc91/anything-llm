// Echtes DOMPurify für die Node-Tests des Frontends, ohne neue Abhängigkeit
// (UP-01a, AK-1 und AK-2): Das installierte Google Chrome lädt headless
// dieselben Module wie der Build, also src/utils/chat/purify.js mit seiner
// Einstellung bzw. das Standard-DOMPurify aus "dompurify", und bereinigt
// die HTML-Stücke, die eine Komponente im Test an DOMPurify.sanitize
// übergeben hat. Danach liest der Browser das fertige HTML, wie es per
// dangerouslySetInnerHTML im Dokument stünde, in ein <template> (nichts wird
// geladen oder ausgeführt) und meldet jedes Element mit seinen Attributen.
//
// Ablauf im Test: Vite ersetzt purify.js und "dompurify" durch
// sanitizeRecorder().module(…). Dessen sanitize() merkt sich die Eingabe und
// gibt einen Platzhalter zurück; das HTML, das React setzt, enthält dann den
// Platzhalter statt des bereinigten HTML. inspectInChrome() setzt die
// Ergebnisse von DOMPurify ein. Ruft eine Komponente sanitize nicht auf,
// bleibt ihr HTML unbereinigt, und die Prüfung sieht es so, wie der Browser
// es darstellen würde.
//
// Ohne Chrome (CHROME_BIN, google-chrome oder chromium) überspringen sich
// die Tests (chromeSkip). Ein Aufruf dauert etwa zwei Sekunden; Profil und
// Seite liegen in einem eigenen Ordner unter TMPDIR und werden danach
// entfernt.
import { Buffer } from "node:buffer";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL } from "node:url";

const FRONTEND_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../.."
);
/** Die Einstellung des Chats (ADD_ATTR target, rel). */
export const PURIFY_MODULE = path.join(
  FRONTEND_ROOT,
  "src/utils/chat/purify.js"
);
const DOMPURIFY_ESM = path.join(
  FRONTEND_ROOT,
  "node_modules/dompurify/dist/purify.es.mjs"
);

const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
];
export const chromeBin =
  CHROME_CANDIDATES.find((file) => file && existsSync(file)) ?? null;
export const chromeSkip = !existsSync(DOMPURIFY_ESM)
  ? "Frontend-Pakete nicht installiert"
  : chromeBin
    ? false
    : "Google Chrome nicht gefunden (CHROME_BIN)";

const token = (index) => `@@purify-${index}@@`;

/**
 * Merkt sich die Aufrufe von sanitize. Der Test legt das Objekt unter
 * globalThis.__purifyRecorder ab, damit die Ersatzmodule es finden.
 * @returns {{calls: Array<{instance: string, html: string}>, module: (instance: "chat"|"default") => string, record: Function, reset: Function}}
 */
export function sanitizeRecorder() {
  const calls = [];
  return {
    calls,
    /** Quelltext des Ersatzmoduls für Vite (load). */
    module: (instance) => `
      const sanitize = (html) =>
        globalThis.__purifyRecorder.record(${JSON.stringify(instance)}, html);
      export default { setConfig() {}, sanitize };
    `,
    record(instance, html) {
      calls.push({ instance, html: String(html) });
      return token(calls.length - 1);
    },
    reset() {
      calls.length = 0;
    },
  };
}

/**
 * Bereinigt die aufgezeichneten Aufrufe mit echtem DOMPurify, setzt sie in
 * das gerenderte HTML ein und liest es im Browser.
 * @param {string[]} renders - HTML, wie React es gesetzt hat (mit Platzhaltern)
 * @param {Array<{instance: string, html: string}>} calls - sanitizeRecorder().calls
 * @returns {Array<{html: string, text: string, elements: Array<{tag: string, attributes: Object<string,string>, text: string}>}>}
 */
export function inspectInChrome(renders, calls) {
  const dir = mkdtempSync(path.join(os.tmpdir(), "purify-chrome-"));
  try {
    const data = JSON.stringify({ renders, calls }).replace(/</g, "\\u003c");
    const importMap = JSON.stringify({
      imports: { dompurify: pathToFileURL(DOMPURIFY_ESM).href },
    });
    const page = `<!doctype html>
<html><head><meta charset="utf-8">
<script type="importmap">${importMap}</script>
<script id="data" type="application/json">${data}</script>
<script type="module">
import chatPurify from ${JSON.stringify(pathToFileURL(PURIFY_MODULE).href)};
import defaultPurify from "dompurify";
try {
  const { renders, calls } = JSON.parse(document.getElementById("data").textContent);
  const instances = { chat: chatPurify, default: defaultPurify };
  const sanitized = calls.map(({ instance, html }) => instances[instance].sanitize(html));
  const result = renders.map((html) => {
    const final = html.replace(/@@purify-(\\d+)@@/g, (_, index) => sanitized[Number(index)]);
    const template = document.createElement("template");
    template.innerHTML = final;
    const elements = [...template.content.querySelectorAll("*")].map((element) => ({
      tag: element.localName,
      attributes: Object.fromEntries([...element.attributes].map((a) => [a.name, a.value])),
      text: element.textContent,
    }));
    return { html: final, text: template.content.textContent, elements };
  });
  const bytes = new TextEncoder().encode(JSON.stringify(result));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  document.body.textContent = "OUT:" + btoa(binary);
} catch (error) {
  document.body.textContent = "ERR:" + error;
}
</script></head><body>leer</body></html>`;
    const pageFile = path.join(dir, "page.html");
    writeFileSync(pageFile, page);
    const { stdout, stderr, status, error } = spawnSync(
      chromeBin,
      [
        "--headless=new",
        "--disable-gpu",
        "--disable-extensions",
        "--no-first-run",
        "--no-default-browser-check",
        // Module von file:// laden (purify.js, dompurify)
        "--allow-file-access-from-files",
        `--user-data-dir=${path.join(dir, "profile")}`,
        "--dump-dom",
        pathToFileURL(pageFile).href,
      ],
      {
        // Chrome legt seinen Socket unter TMPDIR an; ein langer Pfad (wie
        // .test-storage/tmp im Worktree) überschreitet die Grenze für
        // Socket-Pfade. Relativ zum eigenen Ordner bleibt er kurz.
        cwd: dir,
        env: { ...process.env, TMPDIR: "." },
        encoding: "utf8",
        timeout: 60_000,
        maxBuffer: 64 * 1024 * 1024,
      }
    );
    if (error) throw error;
    const out = stdout.match(/<body>OUT:([A-Za-z0-9+/=]*)<\/body>/);
    if (!out)
      throw new Error(
        `Chrome (Status ${status}) lieferte kein Ergebnis: ${
          stdout.match(/<body>([\s\S]*?)<\/body>/)?.[1] ?? stdout.slice(-500)
        }\n${stderr.slice(-1000)}`
      );
    return JSON.parse(Buffer.from(out[1], "base64").toString("utf8"));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
