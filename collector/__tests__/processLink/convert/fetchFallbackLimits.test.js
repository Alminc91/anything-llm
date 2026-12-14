/* eslint-env jest, node */
// UP-01a AK-29 — Fetch-Rückfall des Scrapers mit Grenzen für Inhaltstyp,
// Größe und Zeit (Upstream bcc3601d9).
//
// Scheitert Puppeteer, liest getPageContent die Seite per fetch. Bisher ohne
// Zeitgrenze, ohne Größengrenze und ohne Prüfung des Inhaltstyps. Jetzt: 30 s,
// 10 MB, nur Text-Typen (ohne Skript-Typen).
//
// Die Fälle sind die Upstream-Tests aus generic.test.js, angepasst an den
// Fork: Der Rückfall liefert hier den Rohtext für jedes captureAs (kein
// htmlToMarkdown), und der Collector hat im Test kein eigenes node_modules
// (Puppeteer, langchain, slugify, uuid, Hilfsmodule ersetzt). Dazu kommen die
// größten Kursseiten aus support/fixtures: Sie müssen weiter durchgehen.
//
// Die Antwort-Attrappe hat body (neuer Weg) und text() (alter Weg), damit der
// Test am alten Stand an den Grenzen scheitert und nicht an der Attrappe.
const fs = require("fs");
const path = require("path");

jest.mock(
  "langchain/document_loaders/web/puppeteer",
  () => {
    class PuppeteerWebBaseLoader {
      constructor(webPath, options) {
        this.webPath = webPath;
        this.options = options;
      }
      static async imports() {
        throw new Error("Could not find Chrome");
      }
      async load() {
        return [{ pageContent: await this.scrape() }];
      }
    }
    return { PuppeteerWebBaseLoader };
  },
  { virtual: true }
);
jest.mock("slugify", () => ({ default: (value) => String(value) }), {
  virtual: true,
});
jest.mock(
  "uuid",
  () => ({ v4: () => "00000000-0000-4000-8000-000000000000" }),
  { virtual: true }
);
jest.mock("../../../processLink/helpers", () => ({
  returnResult: ({
    success,
    reason,
    documents,
    content,
    saveAsDocument = true,
  } = {}) =>
    saveAsDocument ? { success, reason, documents } : { success, content },
  determineContentType: async () => ({
    contentType: "text/html",
    processVia: "web",
  }),
  processAsFile: async () => ({ success: false }),
}));
jest.mock("../../../utils/extensions/YoutubeTranscript", () => ({
  loadYouTubeTranscript: async () => ({ success: false }),
}));
jest.mock("../../../utils/files", () => ({
  writeToServerDocuments: ({ data }) => data,
}));
jest.mock("../../../utils/tokenizer", () => ({
  tokenizeString: () => 0,
}));
jest.mock("../../../utils/runtimeSettings", () =>
  jest.fn().mockImplementation(() => ({ get: () => [] }))
);

const { scrapeGenericUrl } = require("../../../processLink/convert/generic");

const LINK = "https://www.vhs-beispiel.de/kurse/26B0001";
const PAGE =
  "<html><head><title>T</title></head><body>" +
  '<div id="target"><h1>Kurs</h1><p>Mit <a href="anmeldung.html">Anmeldung</a></p></div>' +
  "</body></html>";
const MAX_PAGE_BYTES = 10 * 1024 * 1024;
const FAILED = { success: false, content: null };
const FIXTURES = path.join(__dirname, "support", "fixtures", "delmenhorst");

const scrape = (captureAs, extra = {}) =>
  scrapeGenericUrl({ link: LINK, captureAs, saveAsDocument: false, ...extra });

/**
 * Antwort-Attrappe für das GET des Rückfalls.
 * body: Zeichenkette, ReadableStream oder Funktion (init) => ReadableStream.
 */
function mockGet({ contentType = "text/html", contentLength, body = PAGE }) {
  const headers = {
    "content-type": contentType,
    "content-length": contentLength,
  };
  return jest.spyOn(global, "fetch").mockImplementation(async (url, init) => {
    if (init?.method !== "GET") throw new Error("nur GET erwartet");
    const stream =
      typeof body === "function"
        ? body(init)
        : body instanceof ReadableStream
          ? body
          : new Response(body).body;
    return {
      ok: true,
      status: 200,
      url,
      headers: { get: (name) => headers[name.toLowerCase()] ?? null },
      body: stream,
      text: () => new Response(stream).text(),
    };
  });
}

beforeEach(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("Rückfall per fetch: Inhaltstyp", () => {
  it.each([
    "text/html",
    "text/plain",
    "text/plain; charset=utf-8",
    "TEXT/HTML",
    "text/markdown",
    "text/csv",
    "application/json",
    "application/xml",
    "application/rss+xml",
    "application/xhtml+xml",
    "application/ld+json",
    null,
  ])("liest eine Antwort vom Typ %p", async (contentType) => {
    mockGet({ contentType });
    expect((await scrape("html")).content).toBe(PAGE);
  });

  it.each([
    "image/png",
    "application/pdf",
    "application/zip",
    "application/octet-stream",
    "application/javascript",
    "application/x-javascript",
    "application/ecmascript",
    "text/javascript",
    "text/javascript; charset=utf-8",
    "TEXT/JAVASCRIPT",
    "text/x-javascript",
    "text/ecmascript",
  ])("weist eine Antwort vom Typ %p ab", async (contentType) => {
    mockGet({ contentType });
    expect(await scrape("html")).toEqual(FAILED);
  });

  it("liest Text-Typen, deren Name nur wie ein Skript-Typ beginnt", async () => {
    mockGet({ contentType: "text/javascript-notes" });
    expect((await scrape("html")).content).toBe(PAGE);
  });
});

describe("Rückfall per fetch: Größe", () => {
  it("weist eine angegebene Content-Length über 10 MB ab, ohne den Body zu lesen", async () => {
    let pulled = false;
    const body = new ReadableStream(
      {
        pull(controller) {
          pulled = true;
          controller.enqueue(new TextEncoder().encode(PAGE));
          controller.close();
        },
      },
      { highWaterMark: 0 }
    );
    mockGet({ contentLength: String(MAX_PAGE_BYTES + 1), body });
    expect(await scrape("html")).toEqual(FAILED);
    expect(pulled).toBe(false);
  });

  it("liest eine Seite von genau 10 MB", async () => {
    const body = "a".repeat(MAX_PAGE_BYTES);
    mockGet({ contentType: "text/plain", body });
    expect((await scrape("html")).content).toBe(body);
  });

  it("bricht einen Body ohne Längenangabe ein Byte über 10 MB ab", async () => {
    mockGet({
      contentType: "text/plain",
      body: "a".repeat(MAX_PAGE_BYTES + 1),
    });
    expect(await scrape("html")).toEqual(FAILED);
  });

  it("hört bei einem endlosen Body hinter der Grenze auf zu lesen", async () => {
    const chunk = new Uint8Array(1024 * 1024).fill(97);
    let sent = 0;
    let cancelled = false;
    const body = new ReadableStream({
      pull(controller) {
        // Sicherung für den alten Stand, der alles liest: nach 14 MB Schluss.
        if (sent >= MAX_PAGE_BYTES + 4 * chunk.length) {
          controller.close();
          return;
        }
        sent += chunk.length;
        controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    });
    mockGet({ body });
    expect(await scrape("html")).toEqual(FAILED);
    expect(sent).toBeLessThanOrEqual(MAX_PAGE_BYTES + 2 * chunk.length);
    expect(cancelled).toBe(true);
  });
});

describe("Rückfall per fetch: Zeit", () => {
  it("bindet das GET an eine Zeitgrenze von 30 s und bricht eine hängende Antwort ab", async () => {
    const requested = [];
    const realTimeout = AbortSignal.timeout.bind(AbortSignal);
    // Statt 30 s im Test 20 ms; geprüft wird, dass 30 s angefordert werden.
    jest.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
      requested.push(ms);
      return realTimeout(20);
    });
    let abortedBySignal = false;
    mockGet({
      body: (init) =>
        new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode("<html>"));
            if (init?.signal) {
              init.signal.addEventListener(
                "abort",
                () => {
                  abortedBySignal = true;
                  controller.error(
                    new DOMException("timed out", "TimeoutError")
                  );
                },
                { once: true }
              );
            } else {
              // Alter Stand ohne Signal: nicht ewig hängen lassen.
              setTimeout(
                () => controller.error(new Error("ohne Zeitgrenze")),
                200
              );
            }
          },
        }),
    });

    expect(await scrape("html")).toEqual(FAILED);
    expect(requested).toContain(30_000);
    expect(abortedBySignal).toBe(true);
  });

  it("scheitert, wenn der Body mittendrin abbricht", async () => {
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("<html>"));
        controller.error(new DOMException("timed out", "TimeoutError"));
      },
    });
    mockGet({ body });
    expect(await scrape("html")).toEqual(FAILED);
  });
});

describe("Rückfall per fetch: Bestand des Forks", () => {
  it("setzt UTF-8-Zeichen über Chunk-Grenzen richtig zusammen", async () => {
    const bytes = new TextEncoder().encode("<p>Größe: 北京 café</p>");
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, 5));
        controller.enqueue(bytes.slice(5));
        controller.close();
      },
    });
    mockGet({ body });
    expect((await scrape("html")).content).toBe("<p>Größe: 北京 café</p>");
  });

  it("schickt weiter den Kufer-User-Agent und gültige eigene Header", async () => {
    const fetchMock = mockGet({});
    await scrape("html", {
      scraperHeaders: { Authorization: " Bearer abc ", "X-Leer": "  " },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(LINK);
    expect(init.headers["User-Agent"]).toMatch(/^KuferBot\/1\.0/);
    expect(init.headers["Content-Type"]).toBe("text/plain");
    expect(init.headers).toMatchObject({ Authorization: "Bearer abc" });
    expect(init.headers).not.toHaveProperty("X-Leer");
  });

  const fixtures = fs
    .readdirSync(FIXTURES)
    .filter((name) => name.endsWith(".html"))
    .sort();

  it("hat Kursseiten zum Prüfen", () => {
    expect(fixtures.length).toBeGreaterThanOrEqual(5);
  });

  it.each(fixtures)(
    "Kursseite %s geht unverändert durch (html und text)",
    async (name) => {
      const raw = fs.readFileSync(path.join(FIXTURES, name));
      const html = raw.toString("utf8");
      for (const captureAs of ["html", "text", undefined]) {
        mockGet({
          contentType: "text/html; charset=utf-8",
          contentLength: String(raw.length),
          body: html,
        });
        expect((await scrape(captureAs)).content).toBe(html);
      }
    }
  );
});
