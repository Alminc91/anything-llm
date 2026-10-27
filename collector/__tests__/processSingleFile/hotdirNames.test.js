/* eslint-env jest, node */
// UP-01a NAK-9, AK-34 — Uploads liegen im Hotdir unter eindeutigen Namen
// (Upstream e495cd26d, GHSA-mjm6-6m2m-gjqj); Name, Titel und docpath der
// gespeicherten Dokumente bleiben dabei wie bisher.
//
// Verglichen wird dieselbe Datei auf beiden Wegen:
// - bisher: Datei liegt im Hotdir unter ihrem Originalnamen,
// - neu: Datei liegt im Hotdir als "<8 Zeichen>-<Originalname>", der
//   Originalname kommt als options.originalFilename mit.
// Name, Titel und docpath (location) dürfen sich nur in der schon bisher
// zufälligen UUID unterscheiden.
//
// Der Collector hat im Test kein eigenes node_modules: uuid, slugify, der
// Tokenizer und die Mime-Erkennung sind ersetzt. Der Konverter (asTxt) und
// das Schreiben nach STORAGE_DIR/documents sind echt.
process.env.STORAGE_DIR = process.env.STORAGE_DIR || "test-storage";

let mockUuidCounter = 0;
jest.mock(
  "uuid",
  () => ({
    v4: () => {
      mockUuidCounter += 1;
      return `00000000-0000-4000-8000-${String(mockUuidCounter).padStart(12, "0")}`;
    },
  }),
  { virtual: true }
);
jest.mock(
  "slugify",
  () => ({
    default: (value) =>
      String(value)
        .replace(/[^A-Za-z0-9._-]+/g, "-")
        .replace(/^-+|-+$/g, ""),
  }),
  { virtual: true }
);
jest.mock("../../utils/tokenizer", () => ({
  tokenizeString: (text) => String(text).length,
}));
jest.mock("../../utils/files/mime", () => ({
  MimeDetector: class {},
}));

const fs = require("fs");
const path = require("path");
const { WATCH_DIRECTORY } = require("../../utils/constants");
const { documentsFolder, directUploadsFolder } = require("../../utils/files");
const { processSingleFile } = require("../../processSingleFile");

const ORIGINAL = "Kursprogramm Frühjahr 2027.txt";
const CONTENT = "Yoga am Dienstag, 18 Uhr.";
const written = [];

function putInHotdir(name) {
  const file = path.join(WATCH_DIRECTORY, name);
  fs.mkdirSync(WATCH_DIRECTORY, { recursive: true });
  fs.writeFileSync(file, CONTENT);
  written.push(file);
}

/** Pfad der gespeicherten Dokumentdatei (wird nach dem Test entfernt). */
function storedPath(document) {
  return document.isDirectUpload
    ? path.join(directUploadsFolder, path.basename(document.location))
    : path.join(documentsFolder, document.location);
}

/** Merkt sich die geschriebenen Dokumente sofort, auch wenn der Test scheitert. */
async function processAndTrack(...args) {
  const result = await processSingleFile(...args);
  for (const document of result.documents ?? [])
    if (document?.location) written.push(storedPath(document));
  return result;
}

const stored = (document) =>
  JSON.parse(fs.readFileSync(storedPath(document), "utf8"));

/** Name, Titel und docpath ohne die zufällige Dokument-UUID. */
function identity(document) {
  const withoutId = (value) => value.split(document.id).join("<uuid>");
  return {
    name: withoutId(path.basename(document.location)),
    title: document.title,
    docpath: withoutId(document.location),
  };
}

afterEach(() => {
  for (const file of written.splice(0))
    if (fs.existsSync(file)) fs.unlinkSync(file);
});

describe("Dokumentnamen (NAK-9)", () => {
  beforeEach(() => {
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => jest.restoreAllMocks());

  test("gleiche Datei: Name, Titel und docpath wie beim Upload unter dem Originalnamen", async () => {
    putInHotdir(ORIGINAL);
    const before = await processAndTrack(ORIGINAL, {}, {});
    expect(before.success).toBe(true);

    const hotdirName = `1a2b3c4d-${ORIGINAL}`;
    putInHotdir(hotdirName);
    const after = await processAndTrack(
      hotdirName,
      { originalFilename: ORIGINAL },
      {}
    );
    expect(after.success).toBe(true);

    expect(identity(after.documents[0])).toEqual(identity(before.documents[0]));
    expect(identity(after.documents[0])).toEqual({
      name: "Kursprogramm-Fr-hjahr-2027.txt-<uuid>.json",
      title: ORIGINAL,
      docpath: "custom-documents/Kursprogramm-Fr-hjahr-2027.txt-<uuid>.json",
    });
    // Die gespeicherte Datei trägt denselben Titel.
    expect(stored(after.documents[0]).title).toBe(ORIGINAL);
    // Die Hotdir-Datei ist nach dem Verarbeiten weg (wie bisher).
    expect(fs.existsSync(path.join(WATCH_DIRECTORY, hotdirName))).toBe(false);
  });

  test("Titel aus den Metadaten der Entwickler-API bleibt vorrangig", async () => {
    const hotdirName = `5e6f7a8b-${ORIGINAL}`;
    putInHotdir(hotdirName);

    const result = await processAndTrack(
      hotdirName,
      { originalFilename: ORIGINAL },
      { title: "Kursprogramm (Pipeline)" }
    );

    expect(result.documents[0].title).toBe("Kursprogramm (Pipeline)");
    expect(identity(result.documents[0]).name).toBe(
      "Kursprogramm-Fr-hjahr-2027.txt-<uuid>.json"
    );
  });

  test("Anhang im Chat (parseOnly): Name und Titel nach dem Originalnamen", async () => {
    const hotdirName = `9c0d1e2f-${ORIGINAL}`;
    putInHotdir(hotdirName);

    const result = await processAndTrack(hotdirName, {
      originalFilename: ORIGINAL,
      parseOnly: true,
    });

    expect(result.documents[0].isDirectUpload).toBe(true);
    expect(identity(result.documents[0])).toEqual({
      name: "Kursprogramm-Fr-hjahr-2027.txt-<uuid>.json",
      title: ORIGINAL,
      docpath: "direct-uploads/Kursprogramm-Fr-hjahr-2027.txt-<uuid>.json",
    });
    expect(stored(result.documents[0]).title).toBe(ORIGINAL);
  });

  test("Originalname mit Pfadanteilen wird auf den Dateinamen gekürzt", async () => {
    const hotdirName = `3a4b5c6d-kurs.txt`;
    putInHotdir(hotdirName);

    const result = await processAndTrack(hotdirName, {
      originalFilename: "../../secret/kurs.txt",
    });

    expect(result.documents[0].title).toBe("kurs.txt");
    expect(result.documents[0].location).toMatch(
      /^custom-documents\/kurs\.txt-[0-9a-f-]+\.json$/
    );
  });
});
