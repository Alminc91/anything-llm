/* eslint-env jest, node */
// UP-01a, AK-32: Auskünfte ohne Anmeldung.
//
// dumpENV() schreibt server/.env neu, sobald Einstellungen gespeichert
// werden. Ein Schalter, der nicht in der Liste der geschützten Schlüssel
// steht, fehlt danach in der Datei und ist nach dem nächsten Neustart aus.
// Geprüft wird der geschriebene Inhalt; fs.writeFileSync ist gemockt, es
// entsteht keine Datei. process.env ist je Test ein kleines, festes Objekt.
// - DISABLE_SWAGGER_DOCS (c0e941488): schaltet /api/docs ab.
// - DISABLE_METRICS_ENDPOINT (c09740cab): GET /utils/metrics antwortet mit
//   404 statt Version, Modus, Vektor-DB und Plattenbelegung.
//
// Die Routen laufen mit ihrer ganzen Kette (endpoints/support/routeHarness).
jest.mock("../../utils/prisma", () =>
  require("../endpoints/support/routeHarness").createFakePrisma()
);
jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn() },
}));
jest.mock("../../utils/vectorStore/resetAllVectorStores", () => ({
  resetAllVectorStores: jest.fn(),
}));

const fs = require("fs");
const dotenv = require("dotenv");
const prisma = require("../../utils/prisma");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
} = require("../endpoints/support/routeHarness");
const { dumpENV } = require("../../utils/helpers/updateENV");
const { utilEndpoints } = require("../../endpoints/utils");

const metrics = collectRoutes(utilEndpoints)["GET /utils/metrics"];

const originalEnv = process.env;

beforeEach(() => {
  process.env = { ...originalEnv };
  delete process.env.DISABLE_METRICS_ENDPOINT;
  prisma.__reset();
  setMultiUserMode(prisma, true);
});

afterEach(() => {
  process.env = originalEnv;
});

describe("dumpENV: Schalter bleiben in der .env", () => {
  let writeSpy;

  beforeEach(() => {
    writeSpy = jest.spyOn(fs, "writeFileSync").mockImplementation(() => {});
  });

  afterEach(() => {
    writeSpy.mockRestore();
  });

  /** Ruft dumpENV() mit genau diesen Variablen auf und liefert den .env-Text. */
  function dumpWith(env) {
    process.env = { ...env };
    expect(dumpENV()).toBe(true);
    expect(writeSpy).toHaveBeenCalledTimes(1);
    return writeSpy.mock.calls[0][1];
  }

  test.each(["DISABLE_SWAGGER_DOCS", "DISABLE_METRICS_ENDPOINT"])(
    "%s übersteht das Neuschreiben",
    (key) => {
      const content = dumpWith({
        LLM_PROVIDER: "generic-openai",
        [key]: "true",
      });
      // Nach dem Neustart liest dotenv denselben Wert wieder ein.
      expect(dotenv.parse(content)[key]).toBe("true");
      expect(dotenv.parse(content).LLM_PROVIDER).toBe("generic-openai");
    }
  );
});

describe("GET /utils/metrics: Schalter DISABLE_METRICS_ENDPOINT", () => {
  test("gesetzt: 404 ohne Auskunft", async () => {
    process.env.DISABLE_METRICS_ENDPOINT = "true";

    const result = await invoke(metrics);

    expect(result.statusCode).toBe(404);
    expect(result.body).toBeUndefined();
  });

  test("nicht gesetzt oder anders gesetzt: Antwort wie bisher", async () => {
    for (const value of [undefined, "false"]) {
      if (value !== undefined) process.env.DISABLE_METRICS_ENDPOINT = value;
      const result = await invoke(metrics);

      expect(result.statusCode).toBe(200);
      expect(result.body).toMatchObject({ online: true, mode: "multi-user" });
    }
  });
});
