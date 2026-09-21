/* eslint-env jest, node */
// UP-01a AK-18 — Ein Dokumentpfad (docpath) bleibt im Dokumentenordner
// (Upstream 37b332097, GHSA-3f4c-xj8r-h4cr).
//
// fileData prüfte nur den normalisierten Pfad (ein führendes ../ wird
// abgeschnitten); gespeichert und später aufgelöst wird aber der rohe Pfad.
// Geprüft wird an echten Dateien unter STORAGE_DIR:
// - fileData liefert für einen rohen Pfad außerhalb von documents null,
// - der DocumentManager überspringt angeheftete Dokumente außerhalb,
// - der Live-Sync (updateSourceDocument) schreibt nicht außerhalb.
jest.mock("node:worker_threads", () => ({
  parentPort: { postMessage: jest.fn() },
}));

const fs = require("fs");
const path = require("path");
const { parentPort } = require("node:worker_threads");
const { Document } = require("../../models/documents");
const { fileData, documentsPath } = require("../../utils/files");
const { DocumentManager } = require("../../utils/DocumentManager");
const { updateSourceDocument } = require("../../jobs/helpers");

const storageDir = path.resolve(documentsPath, "..");
const created = [];
function writeJson(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(content));
  created.push(file);
}

const DOC = { pageContent: "Kursinhalt", token_count_estimate: 3 };
const SECRET = { pageContent: "Geheim außerhalb", token_count_estimate: 3 };

beforeEach(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
  parentPort.postMessage.mockClear();
  // Liegt innerhalb von documents: der normalisierte Pfad von
  // "../custom-documents/up01a-innen.json" zeigt hierher.
  writeJson(path.join(documentsPath, "custom-documents/up01a-innen.json"), DOC);
  // Liegt außerhalb von documents, direkt in STORAGE_DIR.
  writeJson(path.join(storageDir, "up01a-aussen.json"), SECRET);
});
afterEach(() => {
  jest.restoreAllMocks();
  for (const file of created.splice(0))
    if (fs.existsSync(file)) fs.unlinkSync(file);
});

describe("ausserhalb (AK-18)", () => {
  test("fileData: roher Pfad mit ../ liefert null, auch wenn der normalisierte Pfad existiert", async () => {
    expect(await fileData("../custom-documents/up01a-innen.json")).toBeNull();
    expect(await fileData("../../anythingllm.db")).toBeNull();
    expect(await fileData("../up01a-aussen.json")).toBeNull();
  });

  test("fileData: Pfade innerhalb von documents bleiben lesbar", async () => {
    expect(await fileData("custom-documents/up01a-innen.json")).toEqual(DOC);
    expect(
      await fileData("custom-documents/../custom-documents/up01a-innen.json")
    ).toEqual(DOC);
  });

  test("DocumentManager überspringt angeheftete Dokumente außerhalb von documents", async () => {
    jest
      .spyOn(Document, "where")
      .mockResolvedValue([
        { docpath: "../up01a-aussen.json" },
        { docpath: "custom-documents/up01a-innen.json" },
      ]);
    const manager = new DocumentManager({ workspace: { id: 1 } });

    const pinned = await manager.pinnedDocs();

    expect(pinned).toEqual([DOC]);
  });

  test("Live-Sync schreibt nicht außerhalb von documents", () => {
    const outside = path.join(storageDir, "up01a-geschrieben.json");
    created.push(outside);

    const written = updateSourceDocument("../up01a-geschrieben.json", SECRET);

    expect(written).toBe(false);
    expect(fs.existsSync(outside)).toBe(false);
  });

  test("Live-Sync schreibt innerhalb von documents wie bisher", () => {
    const inside = path.join(documentsPath, "custom-documents/up01a-sync.json");
    created.push(inside);

    updateSourceDocument("custom-documents/up01a-sync.json", DOC);

    expect(JSON.parse(fs.readFileSync(inside, "utf8"))).toEqual(DOC);
  });
});
