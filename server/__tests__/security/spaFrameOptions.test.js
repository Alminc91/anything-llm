/* eslint-env jest, node */
// UP-01a, AK-32 (Anteil Upstream 2b45f643a): Die von MetaGenerator erzeugten
// Seiten der Oberfläche (jede Client-Route wie /login, /settings/…) tragen
// X-Frame-Options: DENY wie die Dateien aus express.static. Vorher fehlte
// der Kopf dort, und die Oberfläche ließ sich in fremde Seiten einbetten.
//
// Der Fork zeigt keine eigene Seite in einem iframe (frontend/src ohne
// iframe; die Vorschau im Design Center ist eine React-Komponente), und das
// Widget hängt sich per Skript in die Kundenseite ein (anythingllm-embed,
// src/main.jsx: Host-Element in document.body, Anfragen per fetch an
// /api/embed). Deshalb DENY wie bei Upstream.
//
// Die Datei heißt nicht publicInfo.test.js (AK-32), weil die übrigen Teile
// von AK-32 (F3, F4) in der anderen Spur liegen und dort eine Datei dieses
// Namens anlegen.
//
// Geprüft wird über HTTP: MetaGenerator.generate hängt wie in server/index.js
// an einer Express-Route. Ersetzt sind nur die Systemeinstellungen.
jest.mock("../../models/systemSettings", () => ({
  SystemSettings: {
    getValueOrFallback: jest.fn(async (_, fallback) => fallback),
  },
}));

const express = require("express");
const { MetaGenerator } = require("../../utils/boot/MetaGenerator");

let server = null;
let baseUrl = null;

beforeAll(async () => {
  jest.spyOn(console, "log").mockImplementation(() => {});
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

test.each(["/", "/login", "/settings/embed-chat-widgets", "/workspace/vhs"])(
  "SPA-Seite %s trägt X-Frame-Options: DENY",
  async (route) => {
    const response = await fetch(`${baseUrl}${route}`);
    expect(response.status).toBe(200);
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    // Die Seite selbst bleibt dieselbe
    const html = await response.text();
    expect(html).toContain('<div id="root" class="h-screen"></div>');
    expect(html).toContain('src="/index.js"');
  }
);
