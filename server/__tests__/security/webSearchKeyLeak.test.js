/* eslint-env jest, node */
// UP-01a AK-34 — Keine Schlüsselteile in Fehlermeldungen der Websuche
// (Upstream f1c3f53c9).
//
// Bei einem Fehlerstatus des Suchanbieters bauten die Suchmaschinen die
// ersten und letzten fünf Zeichen des API-Schlüssels in die Fehlermeldung
// ein. Die Meldung ging als Werkzeug-Ergebnis an das Sprachmodell (und damit
// möglicherweise in die Antwort) und ins Log. Bei SearXNG stand die
// eingetragene Adresse im Werkzeug-Ergebnis.
//
// Geprüft werden alle Suchanbieter des Forks mit Schlüssel über den Handler
// des Werkzeugs, wie im Agenten. Ersetzt sind nur fetch (Antwort 401) und die
// Einstellung agent_search_provider.
const { SystemSettings } = require("../../models/systemSettings");
const {
  webBrowsing,
} = require("../../utils/agents/aibitat/plugins/web-browsing");

// Anfang und Ende jedes Schlüssels sind eindeutig, damit ein Treffer nur aus
// dem Schlüssel stammen kann.
const KEY_HEAD = "Qk7Lp";
const KEY_TAIL = "Zr9Tw";
const SECRET = `${KEY_HEAD}-geheimer-mittelteil-${KEY_TAIL}`;

const PROVIDERS = [
  ["google-search-engine", ["AGENT_GSE_KEY", "AGENT_GSE_CTX"]],
  ["serpapi", ["AGENT_SERPAPI_API_KEY"]],
  ["searchapi", ["AGENT_SEARCHAPI_API_KEY"]],
  ["serper-dot-dev", ["AGENT_SERPER_DEV_KEY"]],
  ["bing-search", ["AGENT_BING_SEARCH_API_KEY"]],
  ["serply-engine", ["AGENT_SERPLY_API_KEY"]],
  ["tavily-search", ["AGENT_TAVILY_API_KEY"]],
  ["exa-search", ["AGENT_EXA_API_KEY"]],
];
const ENV_KEYS = [
  ...PROVIDERS.flatMap(([, keys]) => keys),
  "AGENT_SERPAPI_ENGINE",
  "AGENT_SEARCHAPI_ENGINE",
  "AGENT_SEARXNG_API_URL",
];

function loadTool() {
  let tool = null;
  const aibitat = {
    handlerProps: { log: jest.fn() },
    introspect: jest.fn(),
    function(definition) {
      tool = definition;
    },
  };
  webBrowsing.plugin().setup(aibitat);
  return { tool, aibitat };
}

/** Everything the search hands to the model, the chat window or the log. */
function allOutput(result, aibitat) {
  return [
    result,
    ...aibitat.handlerProps.log.mock.calls.flat(),
    ...aibitat.introspect.mock.calls.flat(),
  ]
    .map((part) => String(part))
    .join("\n");
}

let savedEnv;
beforeEach(() => {
  savedEnv = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(global, "fetch").mockResolvedValue({
    ok: false,
    status: 401,
    statusText: "Unauthorized",
    json: async () => ({}),
    text: async () => "",
  });
});
afterEach(() => {
  jest.restoreAllMocks();
  for (const [key, value] of Object.entries(savedEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("Schlüssel bei Fehlerstatus des Anbieters", () => {
  test.each(PROVIDERS)(
    "%s: kein Schlüsselteil im Ergebnis, im Chatfenster oder im Log",
    async (provider, envKeys) => {
      for (const key of envKeys) process.env[key] = SECRET;
      jest.spyOn(SystemSettings, "get").mockResolvedValue({ value: provider });
      const { tool, aibitat } = loadTool();

      const result = await tool.handler({ query: "Yoga Kurse" });
      const output = allOutput(result, aibitat);

      expect(global.fetch).toHaveBeenCalled();
      // Der Fehler wird weiter gemeldet …
      expect(output).toContain("401");
      // … aber ohne Anfang oder Ende des Schlüssels.
      expect(output).not.toContain(KEY_HEAD);
      expect(output).not.toContain(KEY_TAIL);
    }
  );
});

describe("SearXNG", () => {
  test("die eingetragene Adresse steht nicht im Werkzeug-Ergebnis", async () => {
    process.env.AGENT_SEARXNG_API_URL =
      "https://nutzer:Kennwort123@searx.intern.example/search";
    jest
      .spyOn(SystemSettings, "get")
      .mockResolvedValue({ value: "searxng-engine" });
    const { tool } = loadTool();

    const result = await tool.handler({ query: "Yoga Kurse" });

    expect(result).toContain("401");
    expect(result).toContain("Yoga Kurse");
    expect(result).not.toContain("Kennwort123");
    expect(result).not.toContain("searx.intern.example");
  });
});
