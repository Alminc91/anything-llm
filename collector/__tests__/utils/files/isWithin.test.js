/* eslint-env jest, node */
// UP-01a AK-29 — isWithin im Collector (Upstream 0002d229d): dieselbe
// Prüfung wie im Server. Die Pfade werden selbst aufgelöst; derselbe Ordner
// (auch mit Schrägstrich am Ende oder relativ angegeben) zählt nicht als
// „innerhalb“, ein absoluter Rest (anderes Laufwerk unter Windows) auch nicht.
process.env.STORAGE_DIR = process.env.STORAGE_DIR || "test-storage";

// Der Collector hat im Test kein eigenes node_modules: die Mime-Erkennung
// (Paket "mime") wird für isWithin nicht gebraucht.
jest.mock("../../../utils/files/mime", () => ({
  MimeDetector: class {},
}));

const path = require("path");
const { isWithin } = require("../../../utils/files");

describe("isWithin (Collector)", () => {
  test("Kind- und Enkelpfade liegen innerhalb", () => {
    expect(isWithin("/documents", "/documents/file.json")).toBe(true);
    expect(isWithin("/documents", "/documents/a/b/file.json")).toBe(true);
    expect(isWithin("/documents/", "/documents/file.json")).toBe(true);
    expect(isWithin("/documents", "/documents/a/../b/file.json")).toBe(true);
    expect(isWithin("storage/documents", "storage/documents/x.json")).toBe(
      true
    );
  });

  test("derselbe Ordner liegt nicht innerhalb, auch mit Schrägstrich am Ende oder relativ", () => {
    expect(isWithin("/documents", "/documents")).toBe(false);
    expect(isWithin("/documents/", "/documents")).toBe(false);
    expect(isWithin("/documents", "/documents/")).toBe(false);
    expect(isWithin("/documents/.", "/documents")).toBe(false);
    expect(isWithin("storage", "./storage")).toBe(false);
  });

  test("Ausbrüche über .. oder Nachbarordner werden abgewiesen", () => {
    expect(isWithin("/documents", "/documents/../secrets")).toBe(false);
    expect(isWithin("/documents", "/documents/../../etc/passwd")).toBe(false);
    expect(isWithin("/documents", "/")).toBe(false);
    expect(isWithin("/documents", "/documents-backup/file.json")).toBe(false);
    expect(isWithin("relative/dir", "/etc/passwd")).toBe(false);
  });

  test("Windows: anderes Laufwerk und Rückwärtsschrägstriche (Algorithmus mit path.win32)", () => {
    // Dieselbe Rechnung wie isWithin, nur mit den Windows-Regeln von path:
    // unter Linux lässt sich path.sep nicht umstellen.
    const win32 = path.win32;
    const isWithinWin32 = (outer, inner) => {
      const rel = win32.relative(win32.resolve(outer), win32.resolve(inner));
      if (rel === "") return false;
      return (
        !rel.startsWith(`..${win32.sep}`) &&
        rel !== ".." &&
        !win32.isAbsolute(rel)
      );
    };
    expect(isWithinWin32("C:\\docs", "C:\\docs\\a.json")).toBe(true);
    expect(isWithinWin32("C:\\docs", "C:\\docs\\..\\secrets")).toBe(false);
    expect(isWithinWin32("C:\\docs", "D:\\secrets")).toBe(false);
    expect(isWithinWin32("C:\\docs\\", "C:\\docs")).toBe(false);
  });
});
