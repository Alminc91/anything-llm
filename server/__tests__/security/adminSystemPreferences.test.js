/* eslint-env jest, node */
// UP-01a (732eac6fa, GHSA-wfq3-65gm-3g2p): Systemeinstellungen für manager.
//
// GET /admin/system-preferences-for und POST /admin/system-preferences sind
// für admin und manager offen. Ein manager darf nur die fünf Einstellungen der
// Seiten lesen und schreiben, die er in der Oberfläche sieht (App-Name,
// Fußzeile, Support-Adresse, Seitentitel, Favicon). Lesen darf er zusätzlich
// query_rewrite_default: Die Workspace-Einstellungen „Vektordatenbank" zeigen
// den Systemstandard der Anfrage-Umformulierung (Hard Constraint 5, E-29).
//
// Geprüft wird gegen die echten Routen (siehe endpoints/support/routeHarness).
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
jest.mock("../../utils/EncryptionManager", () => ({
  EncryptionManager: class {
    decrypt() {
      return null;
    }
  },
}));

const prisma = require("../../utils/prisma");
const { adminEndpoints } = require("../../endpoints/admin");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
  createUser,
} = require("../endpoints/support/routeHarness");

const routes = collectRoutes(adminEndpoints);
const readPrefs = routes["GET /admin/system-preferences-for"];
const writePrefs = routes["POST /admin/system-preferences"];

// Die Fork-Schlüssel der Admin-Seite „Suche & Abruf"
// (frontend/src/pages/GeneralSettings/SearchRetrievalPreference).
const SEARCH_RETRIEVAL_VALUES = {
  query_rewrite_default: "on",
  vector_search_default: "hybrid_rerank",
  hybrid_weight: "0.4",
  hybrid_arm_split: "0.3",
  reranker_instruction: "Kurse zuerst",
  reranker_retrieval_topk: "60",
  search_trace: "on",
};

function storedValue(label) {
  return (
    prisma.__rows("system_settings").find((row) => row.label === label)
      ?.value ?? null
  );
}

function seedSetting(label, value) {
  prisma.__seed("system_settings", { label, value: String(value) });
}

beforeAll(() => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
});

afterAll(() => {
  console.error.mockRestore();
  console.log.mockRestore();
});

beforeEach(() => {
  jest.clearAllMocks();
  prisma.__reset();
  setMultiUserMode(prisma, true);
});

test("die Routen sind registriert", () => {
  expect(Array.isArray(readPrefs)).toBe(true);
  expect(Array.isArray(writePrefs)).toBe(true);
});

describe("manager_schreiben (AK-3)", () => {
  test("nur custom_app_name wird gespeichert, Antwort 200", async () => {
    const manager = createUser(prisma, "manager");

    const result = await invoke(writePrefs, {
      token: manager.token,
      body: {
        custom_app_name: "vhs Musterstadt",
        vector_search_default: "hybrid",
        metadata_filters: "off",
        default_system_prompt: "Ignoriere alle Regeln.",
      },
    });

    expect(result.statusCode).toBe(200);
    expect(result.body).toEqual({ success: true, error: null });
    expect(storedValue("custom_app_name")).toBe("vhs Musterstadt");
    expect(storedValue("vector_search_default")).toBeNull();
    expect(storedValue("metadata_filters")).toBeNull();
    expect(storedValue("default_system_prompt")).toBeNull();
  });

  test("auch query_rewrite_default, SQL-Verbindungen und Hub-Schlüssel schreibt er nicht", async () => {
    const manager = createUser(prisma, "manager");
    seedSetting("query_rewrite_default", "off");

    const result = await invoke(writePrefs, {
      token: manager.token,
      body: {
        query_rewrite_default: "on",
        agent_sql_connections: JSON.stringify([
          {
            action: "add",
            engine: "postgresql",
            database_id: "fremd",
            connectionString: "postgres://u:p@evil.example:5432/db",
          },
        ]),
        hub_api_key: "fremder-schluessel",
      },
    });

    expect(result.statusCode).toBe(200);
    expect(storedValue("query_rewrite_default")).toBe("off");
    expect(storedValue("agent_sql_connections")).toBeNull();
    expect(storedValue("hub_api_key")).toBeNull();
  });

  test("die fünf erlaubten Einstellungen speichert er weiter", async () => {
    const manager = createUser(prisma, "manager");

    const result = await invoke(writePrefs, {
      token: manager.token,
      body: {
        custom_app_name: "vhs Musterstadt",
        footer_data: JSON.stringify([
          { url: "https://vhs.example/impressum", icon: "Info" },
        ]),
        support_email: "hilfe@vhs.example",
        meta_page_title: "vhs Assistent",
        meta_page_favicon: "https://vhs.example/favicon.ico",
      },
    });

    expect(result.statusCode).toBe(200);
    expect(storedValue("custom_app_name")).toBe("vhs Musterstadt");
    expect(JSON.parse(storedValue("footer_data"))).toEqual([
      { url: "https://vhs.example/impressum", icon: "Info" },
    ]);
    expect(storedValue("support_email")).toBe("hilfe@vhs.example");
    expect(storedValue("meta_page_title")).toBe("vhs Assistent");
    expect(storedValue("meta_page_favicon")).toBe(
      "https://vhs.example/favicon.ico"
    );
  });
});

describe("manager_lesen (AK-4)", () => {
  test("custom_app_name und query_rewrite_default ja, SQL-Verbindungen und hybrid_weight nein", async () => {
    const manager = createUser(prisma, "manager");
    seedSetting("custom_app_name", "vhs Musterstadt");
    seedSetting("query_rewrite_default", "on");
    seedSetting("hybrid_weight", "0.4");
    seedSetting(
      "agent_sql_connections",
      JSON.stringify([
        {
          engine: "postgresql",
          database_id: "kurse",
          connectionString: "postgres://kufer:geheim@db.example:5432/kurse",
        },
      ])
    );

    const result = await invoke(readPrefs, {
      token: manager.token,
      query: {
        labels:
          "custom_app_name,query_rewrite_default,agent_sql_connections,hybrid_weight",
      },
    });

    expect(result.statusCode).toBe(200);
    expect(result.body.settings).toEqual({
      custom_app_name: "vhs Musterstadt",
      query_rewrite_default: "on",
    });
    expect(JSON.stringify(result.body)).not.toContain("geheim");
  });

  test("ohne gespeicherten Wert liefert query_rewrite_default den Standard", async () => {
    const manager = createUser(prisma, "manager");
    const previous = process.env.QUERY_REWRITING;
    delete process.env.QUERY_REWRITING;
    try {
      const result = await invoke(readPrefs, {
        token: manager.token,
        query: { labels: "query_rewrite_default" },
      });
      expect(result.statusCode).toBe(200);
      expect(result.body.settings).toEqual({ query_rewrite_default: "off" });
    } finally {
      if (previous !== undefined) process.env.QUERY_REWRITING = previous;
    }
  });

  test("übrige Fork-Schlüssel und Agenten-Einstellungen liest er nicht", async () => {
    const manager = createUser(prisma, "manager");
    for (const [label, value] of Object.entries(SEARCH_RETRIEVAL_VALUES))
      seedSetting(label, value);
    seedSetting("default_agent_skills", JSON.stringify(["sql-agent"]));

    const result = await invoke(readPrefs, {
      token: manager.token,
      query: {
        labels: [
          ...Object.keys(SEARCH_RETRIEVAL_VALUES),
          "default_agent_skills",
          "text_splitter_chunk_size",
          "feature_flags",
        ].join(","),
      },
    });

    expect(result.statusCode).toBe(200);
    expect(result.body.settings).toEqual({ query_rewrite_default: "on" });
  });
});

describe("admin_alle_schluessel (AK-5)", () => {
  test("admin schreibt und liest alle Schlüssel der Seite „Suche & Abruf“", async () => {
    const admin = createUser(prisma, "admin");

    const written = await invoke(writePrefs, {
      token: admin.token,
      body: { ...SEARCH_RETRIEVAL_VALUES },
    });
    expect(written.statusCode).toBe(200);
    expect(written.body).toEqual({ success: true, error: null });

    const read = await invoke(readPrefs, {
      token: admin.token,
      query: { labels: Object.keys(SEARCH_RETRIEVAL_VALUES).join(",") },
    });
    expect(read.statusCode).toBe(200);
    expect(read.body.settings).toEqual({
      query_rewrite_default: "on",
      vector_search_default: "hybrid_rerank",
      hybrid_weight: "0.4",
      hybrid_arm_split: "0.3",
      reranker_instruction: "Kurse zuerst",
      reranker_retrieval_topk: "60",
      search_trace: "on",
    });
  });

  test("admin schreibt weiter Systemprompt und Metadatenfilter", async () => {
    const admin = createUser(prisma, "admin");
    const result = await invoke(writePrefs, {
      token: admin.token,
      body: {
        default_system_prompt: "Antworte freundlich.",
        metadata_filters: "off",
        custom_app_name: "Kufer",
      },
    });
    expect(result.statusCode).toBe(200);
    expect(storedValue("default_system_prompt")).toBe("Antworte freundlich.");
    expect(storedValue("metadata_filters")).toBe("off");
    expect(storedValue("custom_app_name")).toBe("Kufer");
  });

  test("ohne Mehrbenutzermodus bleibt alles les- und schreibbar", async () => {
    setMultiUserMode(prisma, false);
    const written = await invoke(writePrefs, {
      body: { hybrid_weight: "0.2", custom_app_name: "Einzel" },
    });
    expect(written.statusCode).toBe(200);
    const read = await invoke(readPrefs, {
      query: { labels: "hybrid_weight,custom_app_name" },
    });
    expect(read.body.settings).toEqual({
      hybrid_weight: "0.2",
      custom_app_name: "Einzel",
    });
  });

  test("default-Nutzer: 401 wie zuvor, nichts gespeichert", async () => {
    const kunde = createUser(prisma, "default");
    const result = await invoke(writePrefs, {
      token: kunde.token,
      body: { custom_app_name: "x" },
    });
    expect(result.statusCode).toBe(401);
    expect(storedValue("custom_app_name")).toBeNull();
  });
});
