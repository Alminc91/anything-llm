/* eslint-env jest, node */
// UP-01a AK-29 — Pfadprüfung für Agent-Flows (Upstream 3444b9b0a).
//
// loadFlow und deleteFlow bauten den Pfad mit path.join(flowsDir, uuid +
// ".json") ohne Prüfung. Eine uuid mit ../ (in der URL als %2F) las oder
// löschte so .json-Dateien außerhalb des Flow-Ordners. Die Anfragen gehen als
// echte HTTP-Anfragen durch die echten Routen (Einbenutzerbetrieb ohne
// Passwort, Datenbank als Prisma-Ersatz); die Dateien liegen unter
// STORAGE_DIR/plugins/agent-flows bzw. direkt in STORAGE_DIR.
jest.mock("../../utils/prisma", () =>
  require("../endpoints/support/routeHarness").createFakePrisma()
);
jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn() },
}));

const fs = require("fs");
const path = require("path");
const express = require("express");
const bodyParser = require("body-parser");
const prisma = require("../../utils/prisma");
const { AgentFlows } = require("../../utils/agentFlows");
const { agentFlowEndpoints } = require("../../endpoints/agentFlows");

const OUTSIDE_NAME = "up01a-flow-aussen";
// flowsDir ist STORAGE_DIR/plugins/agent-flows: ../../ zeigt auf STORAGE_DIR.
const OUTSIDE_FILE = path.join(process.env.STORAGE_DIR, `${OUTSIDE_NAME}.json`);
const TRAVERSAL = encodeURIComponent(`../../${OUTSIDE_NAME}`);
const SECRET = { name: "Geheim", description: "außerhalb", steps: [] };

let server;
let baseUrl;
beforeAll(async () => {
  const app = express();
  app.use(bodyParser.json());
  agentFlowEndpoints(app);
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

const createdFlows = [];
beforeEach(() => {
  prisma.__reset();
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  fs.writeFileSync(OUTSIDE_FILE, JSON.stringify(SECRET));
});
afterEach(() => {
  jest.restoreAllMocks();
  if (fs.existsSync(OUTSIDE_FILE)) fs.unlinkSync(OUTSIDE_FILE);
  for (const name of createdFlows.splice(0)) {
    const file = path.join(AgentFlows.flowsDir, `${name}.json`);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
});

describe("uuid mit ../ (Flow-Pfad außerhalb des Flow-Ordners)", () => {
  test("GET liest die Datei außerhalb nicht (404)", async () => {
    const res = await fetch(`${baseUrl}/agent-flows/${TRAVERSAL}`);
    const body = await res.json();

    expect(res.status).toBe(404);
    expect(JSON.stringify(body)).not.toContain("Geheim");
  });

  test("DELETE löscht die Datei außerhalb nicht", async () => {
    const res = await fetch(`${baseUrl}/agent-flows/${TRAVERSAL}`, {
      method: "DELETE",
    });

    expect(res.status).toBe(500);
    expect(fs.existsSync(OUTSIDE_FILE)).toBe(true);
  });

  test("Umschalten (toggle) findet die Datei außerhalb nicht und legt keine Kopie an", async () => {
    createdFlows.push(OUTSIDE_NAME);
    const res = await fetch(`${baseUrl}/agent-flows/${TRAVERSAL}/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: false }),
    });

    expect(res.status).toBe(404);
    expect(
      fs.existsSync(path.join(AgentFlows.flowsDir, `${OUTSIDE_NAME}.json`))
    ).toBe(false);
  });

  test("Speichern mit uuid ../ schreibt nicht außerhalb", async () => {
    const name = "up01a-flow-neu";
    createdFlows.push(name);
    const outside = path.join(process.env.STORAGE_DIR, `${name}.json`);
    const res = await fetch(`${baseUrl}/agent-flows/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Neu",
        config: { steps: [] },
        uuid: `../../${name}`,
      }),
    });

    expect(res.status).toBe(200);
    expect(fs.existsSync(outside)).toBe(false);
  });
});

describe("Flows im Flow-Ordner bleiben nutzbar", () => {
  test("Speichern, Laden, Umschalten und Löschen mit normaler uuid", async () => {
    const save = await fetch(`${baseUrl}/agent-flows/save`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Kurssuche",
        config: { description: "Test", steps: [] },
      }),
    });
    const { flow } = await save.json();
    expect(flow).toMatchObject({ success: true });
    createdFlows.push(flow.uuid);

    const get = await fetch(`${baseUrl}/agent-flows/${flow.uuid}`);
    expect(get.status).toBe(200);
    expect((await get.json()).flow).toMatchObject({
      name: "Kurssuche",
      uuid: flow.uuid,
    });

    const toggle = await fetch(`${baseUrl}/agent-flows/${flow.uuid}/toggle`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: false }),
    });
    expect(toggle.status).toBe(200);

    const del = await fetch(`${baseUrl}/agent-flows/${flow.uuid}`, {
      method: "DELETE",
    });
    expect(del.status).toBe(200);
    expect(
      fs.existsSync(path.join(AgentFlows.flowsDir, `${flow.uuid}.json`))
    ).toBe(false);
  });
});
