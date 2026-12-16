/* eslint-env jest, node */
// UP-01a AK-29 — hubId beim Laden importierter Plugins prüfen (Upstream
// b6e1386a6, GHSA-mc74-6fj4-gwxx).
//
// Über POST /experimental/agent-plugins/:hubId/config ließ sich das Feld
// hubId in plugin.json überschreiben. Der Konstruktor von ImportedPlugin
// löste handler.js danach ohne Prüfung auf und lud per require eine beliebige
// Datei außerhalb des Plugin-Ordners. Geprüft werden die echte Route
// (Einbenutzerbetrieb ohne Passwort, Datenbank als Prisma-Ersatz) und das
// Laden wie im Agenten über loadPluginByHubId; die Dateien liegen unter
// STORAGE_DIR.
jest.mock("../../utils/prisma", () =>
  require("../endpoints/support/routeHarness").createFakePrisma()
);

const fs = require("fs");
const path = require("path");
const express = require("express");
const bodyParser = require("body-parser");
const prisma = require("../../utils/prisma");
const ImportedPlugin = require("../../utils/agents/imported");
const {
  importedAgentPluginEndpoints,
} = require("../../endpoints/experimental/imported-agent-plugins");

const pluginsPath = path.resolve(
  process.env.STORAGE_DIR,
  "plugins",
  "agent-skills"
);
const HUB_ID = "up01a-plugin";
const PLUGIN_DIR = path.join(pluginsPath, HUB_ID);
const CONFIG_FILE = path.join(PLUGIN_DIR, "plugin.json");
// pluginsPath/../../up01a-fremd liegt direkt in STORAGE_DIR.
const FOREIGN_DIR = path.join(process.env.STORAGE_DIR, "up01a-fremd");
const FOREIGN_HUB_ID = "../../up01a-fremd";

const CONFIG = {
  name: "Kurssuche",
  hubId: HUB_ID,
  active: true,
  description: "Testplugin",
  entrypoint: { file: "handler.js", params: {} },
};

let server;
let baseUrl;
beforeAll(async () => {
  const app = express();
  app.use(bodyParser.json());
  importedAgentPluginEndpoints(app);
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

beforeEach(() => {
  prisma.__reset();
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  delete global.__up01aFremdGeladen;
  writeFile(CONFIG_FILE, JSON.stringify(CONFIG));
  writeFile(
    path.join(PLUGIN_DIR, "handler.js"),
    "module.exports = { runtime: { handler: async () => 'ok' } };"
  );
  writeFile(
    path.join(FOREIGN_DIR, "handler.js"),
    "global.__up01aFremdGeladen = true; module.exports = { runtime: {} };"
  );
});
afterEach(() => {
  jest.restoreAllMocks();
  delete global.__up01aFremdGeladen;
  for (const file of [
    CONFIG_FILE,
    path.join(PLUGIN_DIR, "handler.js"),
    path.join(FOREIGN_DIR, "handler.js"),
  ])
    if (fs.existsSync(file)) fs.unlinkSync(file);
  for (const dir of [PLUGIN_DIR, FOREIGN_DIR])
    if (fs.existsSync(dir)) fs.rmdirSync(dir);
});

describe("hubId aus der Konfiguration", () => {
  test("POST …/config überschreibt hubId nicht, andere Felder schon", async () => {
    const res = await fetch(
      `${baseUrl}/experimental/agent-plugins/${HUB_ID}/config`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          updates: { hubId: FOREIGN_HUB_ID, description: "Neu" },
        }),
      }
    );

    expect(res.status).toBe(200);
    const stored = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
    expect(stored.hubId).toBe(HUB_ID);
    expect(stored.description).toBe("Neu");
  });

  test("ein hubId mit ../ in plugin.json lädt keine Datei außerhalb des Plugin-Ordners", () => {
    writeFile(
      CONFIG_FILE,
      JSON.stringify({ ...CONFIG, hubId: FOREIGN_HUB_ID })
    );

    expect(() => ImportedPlugin.loadPluginByHubId(HUB_ID)).toThrow();
    expect(global.__up01aFremdGeladen).toBeUndefined();
  });

  test("Konstruktor mit hubId ../ wirft, bevor require läuft", () => {
    expect(
      () => new ImportedPlugin({ ...CONFIG, hubId: FOREIGN_HUB_ID })
    ).toThrow();
    expect(global.__up01aFremdGeladen).toBeUndefined();
  });
});

describe("Plugin im eigenen Ordner", () => {
  test("lädt wie bisher", () => {
    const plugin = ImportedPlugin.loadPluginByHubId(HUB_ID);

    expect(plugin).toBeInstanceOf(ImportedPlugin);
    expect(plugin.name).toBe(HUB_ID);
    expect(plugin.handlerLocation).toBe(path.join(PLUGIN_DIR, "handler.js"));
  });
});
