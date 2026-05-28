/* eslint-env jest, node */
// UP-01a, AK-32: Auskünfte ohne Anmeldung.
//
// dumpENV() schreibt server/.env neu, sobald Einstellungen gespeichert
// werden. Ein Schalter, der nicht in der Liste der geschützten Schlüssel
// steht, fehlt danach in der Datei und ist nach dem nächsten Neustart aus.
// Geprüft wird der geschriebene Inhalt; fs.writeFileSync ist gemockt, es
// entsteht keine Datei. process.env ist je Test ein kleines, festes Objekt.
// - DISABLE_SWAGGER_DOCS (c0e941488): schaltet /api/docs ab.
jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn() },
}));
jest.mock("../../utils/vectorStore/resetAllVectorStores", () => ({
  resetAllVectorStores: jest.fn(),
}));

const fs = require("fs");
const dotenv = require("dotenv");
const { dumpENV } = require("../../utils/helpers/updateENV");

const originalEnv = process.env;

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

  test.each(["DISABLE_SWAGGER_DOCS"])(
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
