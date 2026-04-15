// UP-01a, AK-2 (Upstream f5fa03f47): Der Markdown-Renderer des Chats
// (src/utils/chat/markdown.js) setzt Link-Ziel, Bild-Quelle und
// Bild-Alternativtext escaped in die HTML-Attribute. Vorher schloss ein
// Anführungszeichen im Alternativtext eines Bildes das Attribut, und der
// Rest wurde zu neuen Attributen (etwa onerror). Die Beschriftung eines
// Diagramms (Chartable) läuft seitdem durch DOMPurify.
//
// attribute: Vite lädt markdown.js wie im Build, die Attribute des
// erzeugten HTML werden gelesen (doppelte Anführungszeichen, Entitäten wie
// im Browser). chart_beschriftung: React rendert Chartable serverseitig,
// echtes DOMPurify im headless Chrome bereinigt, was Chartable an
// DOMPurify übergibt, und liest das HTML (helpers/purifyInChrome.mjs).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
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
const CHARTABLE =
  "/src/components/WorkspaceChat/ChatContainer/ChatHistory/Chartable/index.jsx";

const hasDeps = ["vite", "react", "react-dom", "markdown-it", "he"].every(
  (name) => existsSync(path.join(FRONTEND_ROOT, "node_modules", name))
);
const skip = hasDeps ? false : "Frontend-Pakete nicht installiert";
const chartSkip = skip || chromeSkip;

const SITE = "https://www.vhs-musterstadt.de";
const recorder = sanitizeRecorder();
let server = null;
let renderMarkdown = null;
let he = null;

before(async () => {
  if (skip) return;
  // Mit „HTML darstellen“ (Appearance renderHTML): rohes HTML in einer
  // Diagramm-Beschriftung bleibt HTML
  const storage = new Map([
    ["anythingllm_appearance_settings", JSON.stringify({ renderHTML: true })],
  ]);
  globalThis.localStorage = {
    getItem: (key) => (storage.has(key) ? storage.get(key) : null),
    setItem: (key, value) => storage.set(key, String(value)),
    removeItem: (key) => storage.delete(key),
  };
  globalThis.window = {
    localStorage: globalThis.localStorage,
    navigator: { userAgent: "Mozilla/5.0 (X11; Linux x86_64)" },
    addEventListener() {},
    removeEventListener() {},
  };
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
    // Sonst lädt Node diese Pakete selbst, an den Ersatzmodulen vorbei
    ssr: { noExternal: ["dompurify", "recharts-to-png"] },
    plugins: [
      {
        name: "test-purify-recorder",
        enforce: "pre",
        resolveId(source) {
          if (source === "dompurify") return "\0test-dompurify";
          // Bild-Export der Diagramme (html2canvas braucht ein Dokument)
          if (source === "recharts-to-png") return "\0test-recharts-to-png";
          return null;
        },
        load(id) {
          if (id === PURIFY_MODULE) return recorder.module("chat");
          if (id === "\0test-dompurify") return recorder.module("default");
          if (id === "\0test-recharts-to-png")
            return "export const useGenerateImage = () => [async () => null, { ref: () => {} }];";
          return null;
        },
      },
    ],
  });
  ({ default: renderMarkdown } = await server.ssrLoadModule(
    "/src/utils/chat/markdown.js"
  ));
  ({ default: he } = await import("he"));
});

after(async () => {
  await server?.close();
});

/**
 * Die Attribute jedes <tag> im HTML, wie der Browser sie liest: Werte in
 * doppelten Anführungszeichen, Entitäten aufgelöst.
 * @returns {Array<Array<[string, string]>>}
 */
function attributesOf(html, tag) {
  return [...html.matchAll(new RegExp(`<${tag}\\s([^>]*?)\\s*/?>`, "g"))].map(
    ([, attributes]) =>
      [...attributes.matchAll(/([^\s="]+)(?:="([^"]*)")?/g)].map(
        ([, name, value = ""]) => [name, he.decode(value)]
      )
  );
}

test("attribute", { skip }, () => {
  // Bild: Anführungszeichen im Alternativtext und in der Quelle
  const image = renderMarkdown(`![Bild" onerror="alert(1)](${SITE}/a"b.png)`);
  assert.deepEqual(attributesOf(image, "img"), [
    [
      // markdown-it kodiert das Zeichen in Adressen als %22
      ["src", `${SITE}/a%22b.png`],
      ["alt", 'Bild" onerror="alert(1)'],
      ["class", "w-full h-auto"],
    ],
  ]);
  // he.encode schreibt das Zeichen als &#x22; (gleichbedeutend mit &quot;)
  assert.ok(image.includes('alt="Bild&#x22; onerror=&#x22;alert(1)"'), image);

  // Link: Anführungszeichen und & im Ziel
  const link = renderMarkdown(`[Kurs](${SITE}/a"b?c=1&d=2)`);
  assert.deepEqual(attributesOf(link, "a"), [
    [
      ["href", `${SITE}/a%22b?c=1&d=2`],
      ["target", "_blank"],
      ["rel", "noopener noreferrer"],
    ],
  ]);
  assert.ok(link.includes(`href="${SITE}/a%22b?c=1&#x26;d=2"`), link);

  // Gewöhnliche Links und Bilder bleiben, wie sie waren
  assert.equal(
    renderMarkdown(`[Kursseite](${SITE}/kurs/4711)`).trim(),
    `<p><a href="${SITE}/kurs/4711" target="_blank" rel="noopener noreferrer">Kursseite</a></p>`
  );
  assert.equal(
    renderMarkdown(`![Logo](${SITE}/logo.png)`).trim(),
    `<p><div class="w-full max-w-[800px]"><img src="${SITE}/logo.png" alt="Logo" class="w-full h-auto" /></div></p>`
  );
});

test("chart_beschriftung", { skip: chartSkip }, async () => {
  const React = (await import("react")).default;
  const { renderToString } = await import("react-dom/server");
  const { Chartable } = await server.ssrLoadModule(CHARTABLE);
  const caption = `Quelle: <img src=x onerror=alert(1)> und <a href="javascript:alert(2)">Klick</a>, [Kursseite](${SITE}/kurs/4711)`;
  const workspace = { slug: "vhs", pfpUrl: `${SITE}/logo.png` };
  const content = { type: "unbekannt", dataset: [], caption };

  recorder.reset();
  // Mit chatId (Verlauf) und ohne (gerade erzeugt): zwei Zweige in Chartable
  const renders = [{ chatId: 7, content }, { content }].map((props) =>
    renderToString(React.createElement(Chartable, { props, workspace }))
  );
  const results = inspectInChrome(renders, recorder.calls);
  for (const [index, { elements, html }] of results.entries()) {
    for (const { tag, attributes } of elements)
      for (const [name, value] of Object.entries(attributes)) {
        assert.ok(
          !/^on/i.test(name),
          `Zweig ${index}: <${tag}> trägt ${name}="${value}"\n${html}`
        );
        if (name === "href")
          assert.ok(
            !/^\s*javascript:/i.test(value),
            `Zweig ${index}: <${tag} href="${value}">\n${html}`
          );
      }
    // Die Beschriftung selbst bleibt sichtbar
    assert.ok(
      elements.some(({ tag, text }) => tag === "a" && text === "Kursseite"),
      `Zweig ${index}: Link der Beschriftung fehlt\n${html}`
    );
    assert.ok(
      elements.some(
        ({ tag, attributes }) => tag === "img" && attributes.src === "x"
      ),
      `Zweig ${index}: Bild der Beschriftung fehlt\n${html}`
    );
  }
});
