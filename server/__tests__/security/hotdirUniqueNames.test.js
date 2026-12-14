/* eslint-env jest, node */
// UP-01a AK-34, NAK-9 — Uploads landen im gemeinsamen Collector-Hotdir unter
// eindeutigen Namen (Upstream e495cd26d, GHSA-mjm6-6m2m-gjqj): zwei
// gleichnamige Uploads überschreiben sich nicht mehr, bevor der Collector sie
// liest. Der Collector erhält den Hotdir-Namen und getrennt den Originalnamen,
// aus dem er wie bisher Titel und Dokumentnamen bildet (siehe
// collector/__tests__/processSingleFile/hotdirNames.test.js).
//
// Die Uploads gehen als echte multipart-Anfragen durch die echten Routen und
// das echte multer an einen Express-Server auf 127.0.0.1. Ersetzt sind die
// Datenbank (Prisma-Ersatz) und der Collector (CollectorApi), damit die
// Dateien im Hotdir liegen bleiben und verglichen werden können.
//
// Das Hotdir liegt in der Anwendung neben dem Speicherordner
// (STORAGE_DIR/../../collector/hotdir). Damit der Test nur unter
// .test-storage schreibt, zeigt STORAGE_DIR hier auf
// <.test-storage>/server/storage, das Hotdir also auf
// <.test-storage>/collector/hotdir.
const path = require("path");
const TEST_STORAGE_ROOT = process.env.STORAGE_DIR;
process.env.STORAGE_DIR = path.join(TEST_STORAGE_ROOT, "server", "storage");

jest.mock("../../utils/prisma", () =>
  require("../endpoints/support/routeHarness").createFakePrisma()
);
jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn() },
}));
jest.mock("../../models/eventLogs", () => ({
  EventLogs: { logEvent: jest.fn() },
}));
jest.mock("../../utils/AiProviders/modelMap", () => ({
  MODEL_MAP: { get: () => null },
}));
const mockCollector = {
  processDocument: jest.fn(),
  parseDocument: jest.fn(),
  processRawText: jest.fn(),
};
jest.mock("../../utils/collectorApi", () => ({
  CollectorApi: class {
    async online() {
      return true;
    }
    log() {}
    processDocument(...args) {
      return mockCollector.processDocument(...args);
    }
    parseDocument(...args) {
      return mockCollector.parseDocument(...args);
    }
    processRawText(...args) {
      return mockCollector.processRawText(...args);
    }
  },
}));

const fs = require("fs");
const express = require("express");
const bodyParser = require("body-parser");
const prisma = require("../../utils/prisma");
const { hotdirPath } = require("../../utils/files");
const { apiDocumentEndpoints } = require("../../endpoints/api/document");
const { workspaceEndpoints } = require("../../endpoints/workspaces");

const API_KEY = "up01a-api-key";
const ORIGINAL = "kursprogramm.txt";
const HOTDIR_NAME = /^[0-9a-f]{8}-kursprogramm\.txt$/;
// Was der Collector bei unverändertem Originalnamen zurückgibt.
const COLLECTED = {
  location: "custom-documents/kursprogramm.txt-uuid.json",
  name: "kursprogramm.txt-uuid.json",
  title: ORIGINAL,
};

let server;
let baseUrl;
beforeAll(async () => {
  const app = express();
  app.use(bodyParser.json());
  const api = express.Router();
  apiDocumentEndpoints(api);
  app.use("/api", api);
  workspaceEndpoints(app);
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  process.env.STORAGE_DIR = TEST_STORAGE_ROOT;
});

const hotdirFiles = () =>
  fs.existsSync(hotdirPath)
    ? fs.readdirSync(hotdirPath).filter((name) => name.includes(ORIGINAL))
    : [];

beforeEach(() => {
  prisma.__reset();
  prisma.__seed("api_keys", { secret: API_KEY, createdBy: null });
  prisma.__seed("workspaces", { name: "Kurse", slug: "kurse" });
  fs.mkdirSync(hotdirPath, { recursive: true });
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  // Der Collector ist ersetzt und lässt die Datei im Hotdir liegen: So sieht
  // der Test, was zwei gleichzeitige Uploads dort hinterlassen.
  mockCollector.processDocument.mockReset();
  mockCollector.processDocument.mockResolvedValue({
    success: true,
    reason: null,
    documents: [COLLECTED],
  });
  mockCollector.parseDocument.mockReset();
  mockCollector.parseDocument.mockResolvedValue({
    success: true,
    reason: null,
    documents: [{ id: "doc-1", title: ORIGINAL, location: "x.json" }],
  });
  mockCollector.processRawText.mockReset();
  mockCollector.processRawText.mockResolvedValue({
    success: true,
    reason: null,
    documents: [COLLECTED],
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  for (const name of hotdirFiles()) fs.unlinkSync(path.join(hotdirPath, name));
});

function upload(route, content, { metadata = null, auth = true } = {}) {
  const form = new FormData();
  if (metadata) form.append("metadata", JSON.stringify(metadata));
  form.append("file", new Blob([content], { type: "text/plain" }), ORIGINAL);
  return fetch(`${baseUrl}${route}`, {
    method: "POST",
    headers: auth ? { Authorization: `Bearer ${API_KEY}` } : {},
    body: form,
  });
}

describe("eindeutige Hotdir-Namen (AK-34)", () => {
  test("Entwickler-API: zwei gleichnamige Uploads überschreiben sich im Hotdir nicht", async () => {
    const first = await upload("/api/v1/document/upload", "Inhalt A");
    const second = await upload("/api/v1/document/upload", "Inhalt B");
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const files = hotdirFiles();
    expect(files).toHaveLength(2);
    for (const name of files) expect(name).toMatch(HOTDIR_NAME);
    const contents = files
      .map((name) => fs.readFileSync(path.join(hotdirPath, name), "utf8"))
      .sort();
    expect(contents).toEqual(["Inhalt A", "Inhalt B"]);
  });

  test("Entwickler-API: der Collector erhält Hotdir-Namen, Metadaten und den Originalnamen", async () => {
    const metadata = { title: "Kursprogramm (Pipeline)" };
    const response = await upload("/api/v1/document/upload", "Inhalt", {
      metadata,
    });
    expect(response.status).toBe(200);

    const [hotdirName] = hotdirFiles();
    expect(hotdirName).toMatch(HOTDIR_NAME);
    expect(mockCollector.processDocument).toHaveBeenCalledWith(
      hotdirName,
      metadata,
      { originalFilename: ORIGINAL }
    );
    // Die Antwort an die Entwickler-API trägt die Dokumente des Collectors
    // unverändert weiter (Name, Titel, docpath wie bisher).
    expect((await response.json()).documents).toEqual([COLLECTED]);
  });

  test("Entwickler-API mit Zielordner: Hotdir-Name und Originalname getrennt", async () => {
    mockCollector.processDocument.mockResolvedValue({
      success: true,
      reason: null,
      documents: [],
    });
    const response = await upload(
      "/api/v1/document/upload/zusatzwissen",
      "Inhalt"
    );
    expect(response.status).toBe(200);

    const [hotdirName] = hotdirFiles();
    expect(hotdirName).toMatch(HOTDIR_NAME);
    expect(mockCollector.processDocument).toHaveBeenCalledWith(
      hotdirName,
      {},
      { originalFilename: ORIGINAL }
    );
  });

  test("Oberfläche (Dokument hochladen): Hotdir-Name und Originalname getrennt", async () => {
    const response = await upload("/workspace/kurse/upload", "Inhalt", {
      auth: false,
    });
    expect(response.status).toBe(200);

    const [hotdirName] = hotdirFiles();
    expect(hotdirName).toMatch(HOTDIR_NAME);
    expect(mockCollector.processDocument).toHaveBeenCalledWith(
      hotdirName,
      {},
      { originalFilename: ORIGINAL }
    );
  });

  test("Oberfläche (Anhang im Chat): Hotdir-Name und Originalname getrennt, Anhang heißt wie die Datei", async () => {
    const response = await upload("/workspace/kurse/parse", "Inhalt", {
      auth: false,
    });
    expect(response.status).toBe(200);

    const [hotdirName] = hotdirFiles();
    expect(hotdirName).toMatch(HOTDIR_NAME);
    expect(mockCollector.parseDocument).toHaveBeenCalledWith(hotdirName, {
      originalFilename: ORIGINAL,
    });
    const [file] = prisma.__rows("workspace_parsed_files");
    expect(file.filename).toBe(`${ORIGINAL}-doc-1.json`);
  });

  test("Rohtext über die Entwickler-API: unverändert, ohne Datei im Hotdir", async () => {
    const response = await fetch(`${baseUrl}/api/v1/document/raw-text`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        textContent: "Yoga am Dienstag",
        metadata: { title: "Yoga (Kurs 123)" },
      }),
    });
    expect(response.status).toBe(200);
    expect(mockCollector.processRawText).toHaveBeenCalledWith(
      "Yoga am Dienstag",
      { title: "Yoga (Kurs 123)" }
    );
    expect((await response.json()).documents).toEqual([COLLECTED]);
    expect(hotdirFiles()).toHaveLength(0);
  });
});
