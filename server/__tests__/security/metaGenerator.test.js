/* eslint-env jest, node */
// UP-01a, AK-17 (Upstream 6dff9d71a, GHSA-rh3m-xv7m-9jhf): Seitentitel und
// Favicon aus den Systemeinstellungen (meta_page_title, meta_page_favicon)
// landen escaped in der vom Server erzeugten index.html. Vorher schloss ein
// Titel wie `</title><script>…` das Element bzw. ein Anführungszeichen das
// Attribut, und das Skript lief auf jeder Seite der Instanz, auch beim Login
// des Admins.
//
// Geprüft wird die ausgelieferte Seite: MetaGenerator.generate hängt wie in
// server/index.js an einer Express-Route, die Antwort kommt über HTTP, und
// cheerio (parse5, liest HTML wie ein Browser) liest sie. Ersetzt sind nur
// die Systemeinstellungen.
jest.mock("../../models/systemSettings", () => ({
  SystemSettings: { getValueOrFallback: jest.fn() },
}));

const express = require("express");
const cheerio = require("cheerio");
const { SystemSettings } = require("../../models/systemSettings");
const { MetaGenerator } = require("../../utils/boot/MetaGenerator");

const DEFAULT_TITLE = "AnythingLLM | Your personal LLM trained on anything";
let server = null;
let baseUrl = null;
let settings = {};

beforeAll(async () => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  SystemSettings.getValueOrFallback.mockImplementation(
    async ({ label }, fallback) => settings[label] ?? fallback
  );
  const app = express();
  const IndexPage = new MetaGenerator();
  app.use("/", (_, response) => {
    IndexPage.generate(response);
  });
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  console.log.mockRestore();
});

/** Lädt die Startseite mit den angegebenen Einstellungen. */
async function page(values) {
  settings = values;
  new MetaGenerator().clearConfig();
  const response = await fetch(`${baseUrl}/login`);
  expect(response.status).toBe(200);
  return cheerio.load(await response.text());
}

/** Alle Attribute, deren Name mit "on" beginnt (Ereignis-Handler). */
function handlers($) {
  const found = [];
  $("*").each((_, element) => {
    for (const name of Object.keys(element.attribs ?? {}))
      if (/^on/i.test(name)) found.push(`<${element.name} ${name}>`);
  });
  return found;
}

describe("MetaGenerator: Titel und Favicon aus den Systemeinstellungen", () => {
  test("titel_escaped", async () => {
    const title =
      '</title><script>alert(1)</script>"><script>alert(2)</script><img src=x onerror=alert(3)>';
    const $ = await page({ meta_page_title: title });

    // Nur das Skript der Oberfläche, keins aus dem Titel
    expect($("script").length).toBe(1);
    expect($("script").attr("src")).toBe("/index.js");
    expect($("img").length).toBe(0);
    expect(handlers($)).toEqual([]);

    // Der Titel steht unverändert als Text bzw. Attributwert da
    expect($("title").length).toBe(1);
    expect($("title").text()).toBe(title);
    expect($('meta[name="title"]').attr("content")).toBe(title);
    expect($('meta[property="og:title"]').attr("content")).toBe(title);
    expect($('meta[property="twitter:title"]').attr("content")).toBe(title);
  });

  test("favicon_escaped: Adresse unverändert, nur als Attributwert", async () => {
    const favicon =
      "https://cdn.vhs-musterstadt.de/icon.png?groesse=32&farbe=blau";
    const $ = await page({
      meta_page_title: "VHS Musterstadt",
      meta_page_favicon: favicon,
    });
    expect($('link[rel="icon"]').attr("href")).toBe(favicon);
    expect($('link[rel="apple-touch-icon"]').attr("href")).toBe(favicon);
    expect($("title").text()).toBe("VHS Musterstadt");
    expect(handlers($)).toEqual([]);
  });

  test("ohne Einstellungen: Standardtitel und Standard-Favicon wie bisher", async () => {
    const $ = await page({});
    expect($("title").text()).toBe(DEFAULT_TITLE);
    expect($('meta[name="title"]').attr("content")).toBe(DEFAULT_TITLE);
    expect($('link[rel="icon"]').attr("href")).toBe("/favicon.png");
    expect($('meta[property="og:image"]').attr("content")).toBe(
      "https://raw.githubusercontent.com/Mintplex-Labs/anything-llm/master/images/promo.png"
    );
    expect($("script").length).toBe(1);
  });
});
