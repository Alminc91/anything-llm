/* eslint-env jest, node */
// UP-01a AK-29 — Zip Slip beim Import eines Community-Hub-Plugins (Upstream
// 6a492f038, GHSA-rh66-4w74-cf4m).
//
// importCommunityItemFromUrl entpackte das geladene ZIP ohne eigene Prüfung
// der Einträge. adm-zip bereinigt Eintragsnamen mit ../ beim Entpacken zwar
// selbst, die Anwendung verließ sich aber allein darauf. Nach dem Fix lehnt
// der Import ein Archiv mit einem Eintrag außerhalb des Plugin-Ordners ganz
// ab und entpackt nichts davon.
//
// Das ZIP kommt wie im Betrieb über HTTP (Server auf 127.0.0.1); die Dateien
// landen unter STORAGE_DIR/plugins/agent-skills.
const fs = require("fs");
const http = require("http");
const path = require("path");
const AdmZip = require("adm-zip");
const ImportedPlugin = require("../../utils/agents/imported");

const pluginsPath = path.resolve(
  process.env.STORAGE_DIR,
  "plugins",
  "agent-skills"
);

// adm-zip normalisiert Namen beim Hinzufügen; der Eintrag mit ../ entsteht
// deshalb über einen gleich langen Platzhalter, der danach im Archiv (lokaler
// Kopf und Verzeichnis) ersetzt wird.
function buildZip(entries) {
  const zip = new AdmZip();
  const replacements = [];
  entries.forEach(({ name, content }, index) => {
    if (name.includes("..") || name.startsWith("/")) {
      const placeholder = `${String(index).padStart(2, "0")}`.padEnd(
        name.length,
        "x"
      );
      replacements.push([placeholder, name]);
      zip.addFile(placeholder, Buffer.from(content));
    } else {
      zip.addFile(name, Buffer.from(content));
    }
  });
  let raw = zip.toBuffer().toString("latin1");
  for (const [placeholder, name] of replacements)
    raw = raw.split(placeholder).join(name);
  return Buffer.from(raw, "latin1");
}

let server;
let baseUrl;
const served = {};
beforeAll(async () => {
  server = http.createServer((req, res) => {
    const body = served[req.url];
    if (!body) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, { "Content-Type": "application/zip" });
    res.end(body);
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

const created = [];
beforeEach(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  jest.restoreAllMocks();
  for (const hubId of created.splice(0))
    if (fs.existsSync(path.join(pluginsPath, hubId)))
      ImportedPlugin.deletePlugin(hubId);
});

function item(hubId) {
  created.push(hubId);
  return { id: hubId, manifest: { files: [{ name: "plugin.json" }] } };
}

const PLUGIN_JSON = JSON.stringify({ name: "Test", active: true });

describe("ZIP-Einträge außerhalb des Plugin-Ordners", () => {
  test.each([
    ["../up01a-zipslip-aussen.js"],
    ["sub/../../up01a-zipslip-aussen.js"],
  ])("Eintrag %s: Import abgelehnt, nichts entpackt", async (evilName) => {
    const hubId = "up01a-zipslip";
    served["/boese.zip"] = buildZip([
      { name: "plugin.json", content: PLUGIN_JSON },
      { name: "handler.js", content: "module.exports = {};" },
      { name: evilName, content: "module.exports = 'boese';" },
    ]);

    const result = await ImportedPlugin.importCommunityItemFromUrl(
      `${baseUrl}/boese.zip`,
      item(hubId)
    );

    expect(result.success).toBe(false);
    expect(result.error).toMatch(/outside plugin folder/);
    // Nichts außerhalb und auch nichts im Plugin-Ordner entpackt.
    expect(
      fs.existsSync(path.join(pluginsPath, "up01a-zipslip-aussen.js"))
    ).toBe(false);
    expect(fs.existsSync(path.join(pluginsPath, hubId, "handler.js"))).toBe(
      false
    );
    expect(
      fs.existsSync(path.join(pluginsPath, hubId, "up01a-zipslip-aussen.js"))
    ).toBe(false);
    // Das geladene ZIP wird wie bisher entfernt.
    expect(fs.existsSync(path.join(pluginsPath, `${hubId}.zip`))).toBe(false);
  });
});

describe("Archiv ohne solche Einträge", () => {
  test("wird wie bisher entpackt; plugin.json inaktiv und mit hubId", async () => {
    const hubId = "up01a-zipslip-sauber";
    served["/sauber.zip"] = buildZip([
      { name: "plugin.json", content: PLUGIN_JSON },
      { name: "handler.js", content: "module.exports = {};" },
      { name: "lib/hilfe.js", content: "module.exports = 1;" },
    ]);

    const result = await ImportedPlugin.importCommunityItemFromUrl(
      `${baseUrl}/sauber.zip`,
      item(hubId)
    );

    expect(result).toEqual({ success: true, error: null });
    const folder = path.join(pluginsPath, hubId);
    expect(fs.existsSync(path.join(folder, "handler.js"))).toBe(true);
    expect(fs.existsSync(path.join(folder, "lib", "hilfe.js"))).toBe(true);
    const config = JSON.parse(
      fs.readFileSync(path.join(folder, "plugin.json"), "utf8")
    );
    expect(config).toMatchObject({ active: false, hubId });
  });
});
