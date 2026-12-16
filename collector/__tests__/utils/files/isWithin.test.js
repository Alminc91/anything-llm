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

  describe("Windows (echte Funktion mit path.win32)", () => {
    // Die echte utils/files wird in einer eigenen Modul-Registry geladen, in
    // der "path" die Windows-Regeln hat (Trenner "\", Laufwerke). So prüfen
    // die Fälle isWithin selbst und nicht eine Kopie der Rechnung.
    let isWithinWin32;
    let pathSep;

    beforeAll(() => {
      jest.isolateModules(() => {
        jest.doMock("path", () => jest.requireActual("path").win32);
        pathSep = require("path").sep;
        ({ isWithin: isWithinWin32 } = require("../../../utils/files"));
      });
      jest.dontMock("path");
    });

    test("utils/files ist mit den Windows-Regeln von path geladen", () => {
      expect(pathSep).toBe("\\");
      expect(isWithinWin32).not.toBe(isWithin);
    });

    test("Kindpfade auf demselben Laufwerk liegen innerhalb", () => {
      expect(isWithinWin32("C:\\docs", "C:\\docs\\a.json")).toBe(true);
      expect(isWithinWin32("C:\\docs", "C:\\docs\\a\\..\\b.json")).toBe(true);
      expect(isWithinWin32("C:/docs", "C:\\docs\\a/b.json")).toBe(true);
    });

    test("anderes Laufwerk wird abgewiesen", () => {
      expect(isWithinWin32("C:\\docs", "D:\\secrets")).toBe(false);
      expect(isWithinWin32("C:\\docs", "D:\\docs\\a.json")).toBe(false);
    });

    test("Ausbruch mit Rückwärtsschrägstrich wird abgewiesen", () => {
      expect(isWithinWin32("C:\\docs", "C:\\docs\\..\\secrets")).toBe(false);
      expect(isWithinWin32("C:\\docs", "C:\\docs\\..\\..\\Windows")).toBe(
        false
      );
      expect(isWithinWin32("C:\\docs", "C:\\docs-backup\\a.json")).toBe(false);
    });

    test("derselbe Ordner liegt nicht innerhalb", () => {
      expect(isWithinWin32("C:\\docs\\", "C:\\docs")).toBe(false);
      expect(isWithinWin32("C:\\docs", "C:\\docs\\")).toBe(false);
      expect(isWithinWin32("C:\\docs", "C:/docs")).toBe(false);
    });
  });
});
