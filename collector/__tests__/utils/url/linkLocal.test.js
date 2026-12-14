/* eslint-env jest, node */
// UP-01a AK-29 — 169.x in der Sperrliste der Collector-URL-Prüfung
// (Upstream ef06f33c6).
//
// validURL sperrte IP-Adressen aus 192.x, 172.x, 10.x und 127.x (außer
// 127.0.0.1), aber nicht 169.254.x.x (Link-Local, Metadaten-Dienst von
// Cloud-Servern). Die Prüfung greift nur bei IP-Adressen in der URL und ist
// laut Code-Kommentar kein Schutz gegen gezieltes SSRF; COLLECTOR_ALLOW_ANY_IP
// hebt sie auf.
//
// Geprüft wird der Eingang processLink (Webseite als Dokument einlesen): Eine
// gesperrte Adresse wird abgelehnt, bevor der Scraper startet. Der Scraper
// selbst ist ersetzt (der Collector hat im Test kein node_modules).
process.env.STORAGE_DIR = process.env.STORAGE_DIR || "test-storage";

jest.mock("../../../utils/runtimeSettings", () => {
  const mockInstance = { get: jest.fn(), set: jest.fn() };
  return jest.fn().mockImplementation(() => mockInstance);
});
jest.mock("../../../processLink/convert/generic", () => ({
  scrapeGenericUrl: jest.fn(async () => ({ success: true, content: "ok" })),
}));

const RuntimeSettings = require("../../../utils/runtimeSettings");
const { scrapeGenericUrl } = require("../../../processLink/convert/generic");
const { processLink } = require("../../../processLink");
const { validURL } = require("../../../utils/url");

const runtimeSettings = new RuntimeSettings();
function allowAnyIp(value) {
  runtimeSettings.get.mockImplementation((key) => {
    if (key === "allowAnyIp") return value;
    if (key === "seenAnyIpWarning") return true;
    return false;
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  allowAnyIp(false);
});

describe("169.254.x.x (Link-Local)", () => {
  test.each([
    "http://169.254.169.254/latest/meta-data/",
    "http://169.254.0.1",
    "https://169.254.10.20:8443/pfad",
  ])(
    "processLink(%s) wird abgelehnt, der Scraper startet nicht",
    async (url) => {
      const result = await processLink(url);

      expect(result).toEqual({ success: false, reason: "Not a valid URL." });
      expect(scrapeGenericUrl).not.toHaveBeenCalled();
      expect(validURL(url)).toBe(false);
    }
  );

  test("mit COLLECTOR_ALLOW_ANY_IP weiter erlaubt", async () => {
    allowAnyIp(true);

    expect(validURL("http://169.254.169.254/latest/meta-data/")).toBe(true);
  });
});

describe("bisherige Regeln unverändert", () => {
  test.each([
    ["https://www.vhs-beispiel.de/kurse", true],
    ["http://127.0.0.1:3001", true],
    ["http://0.0.0.0", true],
    ["http://8.8.8.8", true],
    ["http://192.168.1.1", false],
    ["http://10.0.0.1", false],
    ["http://172.16.0.1", false],
    ["http://127.0.0.2", false],
  ])("%s → %s", async (url, allowed) => {
    expect(validURL(url)).toBe(allowed);
    const result = await processLink(url);
    expect(result.success).toBe(allowed);
  });
});
