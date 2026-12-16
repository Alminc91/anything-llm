/* eslint-env jest, node */
// UP-01a AK-11 — Geparste Chat-Anhänge (workspace_parsed_files) dürfen nur im
// eigenen Workspace und nur vom eigenen Nutzer gelöscht oder eingebettet
// werden (Upstream f2030343d, GHSA-p5rf-8p88-979c). Ein abgewiesener
// Einbettversuch löscht den fremden Anhang auch nicht mehr (Upstream
// 34a42a33e, GHSA-r872-gr59-vf5w).
//
// Geprüft wird gegen die echten Routen mit ihrer ganzen Middleware-Kette
// (siehe endpoints/support/routeHarness.js). Die Anhänge liegen als echte
// Dateien unter STORAGE_DIR/direct-uploads; ersetzt ist nur das Einbetten
// selbst (Document.addDocuments), das ohne Vektordatenbank nicht läuft.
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

const fs = require("fs");
const path = require("path");
const prisma = require("../../utils/prisma");
const { Document } = require("../../models/documents");
const { directUploadsPath, documentsPath } = require("../../utils/files");
const {
  workspaceParsedFilesEndpoints,
} = require("../../endpoints/workspacesParsedFiles");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
  createUser,
} = require("../endpoints/support/routeHarness");

const routes = collectRoutes(workspaceParsedFilesEndpoints);
const DELETE_ROUTE = routes["DELETE /workspace/:slug/delete-parsed-files"];
const EMBED_ROUTE = routes["POST /workspace/:slug/embed-parsed-file/:fileId"];

const createdFiles = [];

/** Legt einen geparsten Anhang samt Datei in direct-uploads an. */
function seedParsedFile({ workspaceId, userId }) {
  const name = `up01a-anhang-${workspaceId}-${userId ?? "null"}-${createdFiles.length}.json`;
  fs.mkdirSync(directUploadsPath, { recursive: true });
  const location = path.join(directUploadsPath, name);
  fs.writeFileSync(location, JSON.stringify({ pageContent: "Inhalt" }));
  createdFiles.push(
    location,
    path.join(documentsPath, "custom-documents", name)
  );
  return prisma.__seed("workspace_parsed_files", {
    filename: name,
    workspaceId,
    userId,
    threadId: null,
    metadata: JSON.stringify({ location: name, title: name }),
    tokenCountEstimate: 10,
  });
}

const fileExists = (id) =>
  prisma.__rows("workspace_parsed_files").some((row) => row.id === id);
const uploadExists = (file) =>
  fs.existsSync(path.join(directUploadsPath, file.filename));

let workspaceA;
let workspaceB;
beforeEach(() => {
  prisma.__reset();
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(Document, "addDocuments").mockResolvedValue({
    failedToEmbed: [],
    errors: [],
    embedded: ["custom-documents/eingebettet.json"],
  });
  jest.spyOn(Document, "get").mockResolvedValue({ id: 1, filename: "x" });
  workspaceA = prisma.__seed("workspaces", { name: "A", slug: "a" });
  workspaceB = prisma.__seed("workspaces", { name: "B", slug: "b" });
});
afterEach(() => {
  jest.restoreAllMocks();
  for (const file of createdFiles.splice(0))
    if (fs.existsSync(file)) fs.unlinkSync(file);
});

describe("fremde_datei (AK-11)", () => {
  test("Löschen über den eigenen Workspace trifft keine Datei eines anderen Nutzers aus einem anderen Workspace", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspaceA.id]);
    const attacker = createUser(prisma, "default", [workspaceB.id]);
    const file = seedParsedFile({
      workspaceId: workspaceA.id,
      userId: owner.id,
    });

    const result = await invoke(DELETE_ROUTE, {
      params: { slug: workspaceB.slug },
      body: { fileIds: [file.id] },
      token: attacker.token,
    });

    expect(result.statusCode).toBe(403);
    expect(fileExists(file.id)).toBe(true);
  });

  test("Löschen im selben Workspace trifft keine Datei eines anderen Nutzers", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspaceA.id]);
    const colleague = createUser(prisma, "default", [workspaceA.id]);
    const file = seedParsedFile({
      workspaceId: workspaceA.id,
      userId: owner.id,
    });

    const result = await invoke(DELETE_ROUTE, {
      params: { slug: workspaceA.slug },
      body: { fileIds: [file.id] },
      token: colleague.token,
    });

    expect(result.statusCode).toBe(403);
    expect(fileExists(file.id)).toBe(true);
  });

  test("eigene Datei im eigenen Workspace wird weiterhin gelöscht", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspaceA.id]);
    const file = seedParsedFile({
      workspaceId: workspaceA.id,
      userId: owner.id,
    });

    const result = await invoke(DELETE_ROUTE, {
      params: { slug: workspaceA.slug },
      body: { fileIds: [String(file.id)] },
      token: owner.token,
    });

    expect(result.statusCode).toBe(200);
    expect(fileExists(file.id)).toBe(false);
  });

  test("Manager bettet über Workspace B keine Datei eines Nutzers aus Workspace A ein", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspaceA.id]);
    const manager = createUser(prisma, "manager");
    const file = seedParsedFile({
      workspaceId: workspaceA.id,
      userId: owner.id,
    });

    const result = await invoke(EMBED_ROUTE, {
      params: { slug: workspaceB.slug, fileId: String(file.id) },
      token: manager.token,
    });

    expect(result.statusCode).toBe(500);
    expect(result.body).toEqual({ success: false, error: "File not found" });
    expect(Document.addDocuments).not.toHaveBeenCalled();
    // Der Anhang wurde nicht nach custom-documents verschoben ...
    expect(uploadExists(file)).toBe(true);
    // ... und der abgewiesene Versuch löscht ihn auch nicht (GHSA-r872-gr59-vf5w).
    expect(fileExists(file.id)).toBe(true);
  });

  test("Manager bettet im selben Workspace keinen Anhang eines anderen Nutzers ein und löscht ihn nicht", async () => {
    setMultiUserMode(prisma, true);
    const owner = createUser(prisma, "default", [workspaceB.id]);
    const manager = createUser(prisma, "manager");
    const file = seedParsedFile({
      workspaceId: workspaceB.id,
      userId: owner.id,
    });

    const result = await invoke(EMBED_ROUTE, {
      params: { slug: workspaceB.slug, fileId: String(file.id) },
      token: manager.token,
    });

    expect(result.statusCode).toBe(500);
    expect(Document.addDocuments).not.toHaveBeenCalled();
    expect(uploadExists(file)).toBe(true);
    expect(fileExists(file.id)).toBe(true);
  });

  test("Manager bettet seine eigene Datei im eigenen Workspace weiterhin ein", async () => {
    setMultiUserMode(prisma, true);
    const manager = createUser(prisma, "manager");
    const file = seedParsedFile({
      workspaceId: workspaceB.id,
      userId: manager.id,
    });

    const result = await invoke(EMBED_ROUTE, {
      params: { slug: workspaceB.slug, fileId: String(file.id) },
      token: manager.token,
    });

    expect(result.statusCode).toBe(200);
    expect(result.body.success).toBe(true);
    expect(Document.addDocuments).toHaveBeenCalledTimes(1);
    expect(fileExists(file.id)).toBe(false);
  });
});

describe("ohne_mehrbenutzer (NAK-5)", () => {
  test("ohne Mehrbenutzermodus: Löschen nur im Workspace der Datei", async () => {
    setMultiUserMode(prisma, false);
    const file = seedParsedFile({ workspaceId: workspaceA.id, userId: null });

    const fremd = await invoke(DELETE_ROUTE, {
      params: { slug: workspaceB.slug },
      body: { fileIds: [file.id] },
    });
    expect(fremd.statusCode).toBe(403);
    expect(fileExists(file.id)).toBe(true);

    const eigen = await invoke(DELETE_ROUTE, {
      params: { slug: workspaceA.slug },
      body: { fileIds: [file.id] },
    });
    expect(eigen.statusCode).toBe(200);
    expect(fileExists(file.id)).toBe(false);
  });

  test("ohne Mehrbenutzermodus: Einbetten im Workspace der Datei geht weiter", async () => {
    setMultiUserMode(prisma, false);
    const file = seedParsedFile({ workspaceId: workspaceA.id, userId: null });

    const result = await invoke(EMBED_ROUTE, {
      params: { slug: workspaceA.slug, fileId: String(file.id) },
    });

    expect(result.statusCode).toBe(200);
    expect(Document.addDocuments).toHaveBeenCalledTimes(1);
  });
});
