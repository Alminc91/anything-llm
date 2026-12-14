// UP-01a, AK-1 und NAK-6 (Upstream 9e2d144dc): Die gestreamte Antwort im
// Workspace-Chat (PromptReply) läuft durch DOMPurify mit der Einstellung des
// Chats (src/utils/chat/purify.js), wie die fertige Antwort im Verlauf
// (HistoricalMessage). Vorher setzte PromptReply das HTML von renderMarkdown
// ungefiltert ein: Mit der Einstellung „HTML darstellen“ (Appearance
// renderHTML) kam rohes HTML aus der Antwort samt Ereignis-Attributen und
// javascript:-Links ins Dokument, ebenso ein Ereignis-Attribut aus dem
// Alternativtext eines Markdown-Bildes.
//
// React DOM hängt PromptReply in ein Dokument ohne Browser
// (helpers/testDom.mjs) und bekommt die Antwort Stück für Stück wie beim
// Streamen. Was PromptReply an DOMPurify übergibt, bereinigt echtes
// DOMPurify im headless Chrome (helpers/purifyInChrome.mjs); dort wird auch
// das HTML jedes Zwischenstands gelesen.
//
// NAK-6: Der Stream-Vorverarbeiter des Forks (streamSafePreprocess in
// markdown.js) zeigt den Linktext fett, solange die Adresse noch streamt.
// Das bleibt nach DOMPurify so; fertige Links behalten target und rel.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createDocument, elements } from "./helpers/testDom.mjs";
import {
  PURIFY_MODULE,
  chromeSkip,
  inspectInChrome,
  sanitizeRecorder,
} from "./helpers/purifyInChrome.mjs";

const FRONTEND_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const PROMPT_REPLY =
  "/src/components/WorkspaceChat/ChatContainer/ChatHistory/PromptReply/index.jsx";

const hasDeps = [
  "vite",
  "react",
  "react-dom",
  "markdown-it",
  "dompurify",
].every((name) => existsSync(path.join(FRONTEND_ROOT, "node_modules", name)));
const skip = hasDeps ? chromeSkip : "Frontend-Pakete nicht installiert";

const SITE = "https://www.vhs-musterstadt.de";
// Eine Antwort mit rohem HTML (nur mit renderHTML), einem Bild mit
// Anführungszeichen im Alternativtext, einem javascript:-Link in Markdown
// und einem normalen Link, der zuletzt streamt.
const REPLY = [
  "Gern helfe ich. <img src=x onerror=alert(1)>",
  "",
  '<a href="javascript:alert(2)">Klick</a> und [Kurs](javascript:alert(3))',
  "",
  `![Bild" onerror="alert(4)](${SITE}/bild.png)`,
  "",
  `Zur Anmeldung: [Kursseite](${SITE}/kurs/4711)`,
].join("\n");
// Schnitte wie beim Streamen; der vorletzte endet mitten in der Adresse
const CUTS = [
  REPLY.indexOf("<img") + 4,
  REPLY.indexOf("alert(1)>") + 9,
  REPLY.indexOf("[Kurs]("),
  REPLY.indexOf("![Bild"),
  REPLY.indexOf("/kurs/4711"),
  REPLY.length,
];

const recorder = sanitizeRecorder();
let server = null;
let React = null;
let createRoot = null;
let PromptReply = null;
let document = null;

before(async () => {
  if (skip) return;
  const storage = new Map([
    ["anythingllm_appearance_settings", JSON.stringify({ renderHTML: true })],
  ]);
  globalThis.localStorage = {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  };
  document = createDocument();
  globalThis.document = document;
  globalThis.window = {
    localStorage: globalThis.localStorage,
    navigator: { userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
    addEventListener() {},
    removeEventListener() {},
    document,
    HTMLIFrameElement: class {},
    top: null,
  };
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.__purifyRecorder = recorder;

  const { createServer } = await import("vite");
  server = await createServer({
    root: FRONTEND_ROOT,
    logLevel: "error",
    appType: "custom",
    server: {
      middlewareMode: true,
      hmr: { server: http.createServer() },
      watch: null,
    },
    optimizeDeps: { disabled: true },
    // Sonst lädt Node "dompurify" selbst, am Ersatzmodul vorbei
    ssr: { noExternal: ["dompurify"] },
    plugins: [
      {
        name: "test-purify-recorder",
        enforce: "pre",
        resolveId(source) {
          if (source === "dompurify") return "\0test-dompurify";
          return null;
        },
        load(id) {
          if (id === PURIFY_MODULE) return recorder.module("chat");
          if (id === "\0test-dompurify") return recorder.module("default");
          return null;
        },
      },
    ],
  });
  React = (await import("react")).default;
  ({ createRoot } = await import("react-dom/client"));
  ({ default: PromptReply } = await server.ssrLoadModule(PROMPT_REPLY));
});

after(async () => {
  await server?.close();
});

/**
 * Streamt die Antwort in PromptReply und liefert das HTML der Antwort nach
 * jedem Schritt, so wie DOMPurify und der Browser es sehen.
 * PromptReply zeigt den Text, den der vorige Schritt im Effekt gemerkt hat;
 * ein letzter Schritt mit demselben Text zeigt deshalb die ganze Antwort.
 */
async function streamReply(cuts) {
  recorder.reset();
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  const h = React.createElement;
  const renders = [];
  const shown = [];
  const steps = [...cuts, cuts.at(-1)];
  for (const [index, cut] of steps.entries()) {
    await React.act(async () => {
      root.render(
        h(PromptReply, {
          uuid: "antwort-1",
          reply: REPLY.slice(0, cut),
          pending: false,
          error: false,
          // Mit Bild: UserIcon (PfpContext) bleibt außen vor
          workspace: { slug: "vhs", pfpUrl: `${SITE}/logo.png` },
          // Neues Array je Schritt: memo rendert neu
          sources: [],
        })
      );
    });
    const [span] = elements(
      container,
      (element) => element.getAttribute("class") === "break-words"
    );
    assert.ok(span, `Schritt ${index}: kein <span class="break-words">`);
    renders.push(span.innerHTML ?? "");
    shown.push(index === 0 ? "" : REPLY.slice(0, steps[index - 1]));
  }
  await React.act(async () => root.unmount());
  document.body.removeChild(container);
  return { results: inspectInChrome(renders, recorder.calls), shown };
}

// javascript: auch mit Steuerzeichen oder Leerraum davor, die der Browser
// überspringt
const isScriptUrl = (value) => {
  let start = 0;
  while (start < value.length && value.charCodeAt(start) <= 0x20) start += 1;
  return /^javascript:/i.test(value.slice(start));
};

test("stream_gefiltert", { skip }, async () => {
  const { results, shown } = await streamReply(CUTS);
  for (const [index, { elements: nodes, html }] of results.entries()) {
    const step = `Schritt ${index} (${JSON.stringify(shown[index].slice(-30))})`;
    for (const { tag, attributes } of nodes) {
      for (const [name, value] of Object.entries(attributes)) {
        assert.ok(
          !/^on/i.test(name),
          `${step}: <${tag}> trägt ${name}="${value}"\n${html}`
        );
        if (["href", "src", "xlink:href", "action"].includes(name))
          assert.ok(
            !isScriptUrl(value),
            `${step}: <${tag} ${name}="${value}">\n${html}`
          );
      }
    }
  }

  const final = results.at(-1);
  // Rohes HTML bleibt (renderHTML), nur ohne Handler und Skript-Adresse
  const images = final.elements.filter(({ tag }) => tag === "img");
  assert.deepEqual(
    images.map(({ attributes }) => attributes.src),
    ["x", `${SITE}/bild.png`]
  );
  const links = final.elements.filter(({ tag }) => tag === "a");
  assert.deepEqual(
    links.map(({ text, attributes }) => [text, attributes.href ?? null]),
    [
      ["Klick", null],
      ["Kursseite", `${SITE}/kurs/4711`],
    ]
  );
  // Ein javascript:-Link in Markdown bleibt Text (markdown-it)
  assert.match(final.text, /\[Kurs\]\(javascript:alert\(3\)\)/);
  // Normale Links behalten target und rel
  const course = links.at(-1).attributes;
  assert.equal(course.target, "_blank");
  assert.equal(course.rel, "noopener noreferrer");
});

test(
  "stream_vorverarbeiter: Linktext fett, solange die Adresse streamt (NAK-6)",
  { skip },
  async () => {
    const cut = REPLY.indexOf("/kurs/4711");
    const { results } = await streamReply([cut, cut + 3]);
    // Schritt 1 zeigt den Text bis mitten in die Adresse
    const { elements: nodes } = results[1];
    const strong = nodes.filter(({ tag }) => tag === "strong");
    assert.deepEqual(
      strong.map(({ text, attributes }) => [text, attributes.class]),
      [["Kursseite", "text-white"]]
    );
    assert.ok(
      !nodes.some(({ tag, text }) => tag === "a" && text === "Kursseite"),
      "noch kein Link, solange die Adresse streamt"
    );
  }
);
