/* eslint-env jest, node */
// UP-01a AK-29 — SQL-Agent mit gebundenen Parametern (Upstream 334ce052f,
// GHSA-jwjx-mw2p-5wc7).
//
// Die Werkzeuge sql-get-table-schema und sql-list-tables setzten table_name,
// database_id und schema per Zeichenkette in die Abfrage ein. Ein Tabellenname
// mit Anführungszeichen (vom Nutzer oder per Prompt-Injection) veränderte so
// die Abfrage. Geprüft wird, was beim Datenbanktreiber ankommt: Die Werkzeuge
// laufen wie im Agenten über ihren Handler, ersetzt sind nur die drei Treiber
// (pg, mysql2, mssql) und die gespeicherten Verbindungen.
const mockDriver = { calls: [] };

jest.mock("pg", () => ({
  Client: jest.fn().mockImplementation(() => ({
    connect: jest.fn(async () => {}),
    end: jest.fn(async () => {}),
    query: jest.fn(async (text, params) => {
      mockDriver.calls.push({ engine: "postgresql", text, params });
      return { rows: [], rowCount: 0 };
    }),
  })),
}));

jest.mock("mysql2/promise", () => ({
  createConnection: jest.fn(async () => ({
    end: jest.fn(async () => {}),
    query: jest.fn(async (text, params) => {
      mockDriver.calls.push({ engine: "mysql", text, params });
      return [[]];
    }),
    execute: jest.fn(async (text, params) => {
      mockDriver.calls.push({ engine: "mysql", text, params });
      return [[]];
    }),
  })),
}));

jest.mock("mssql", () => ({
  connect: jest.fn(async () => ({
    close: jest.fn(async () => {}),
    query: jest.fn(async (text) => {
      mockDriver.calls.push({ engine: "sql-server", text, params: [] });
      return { recordset: [], rowsAffected: [0] };
    }),
    request: jest.fn(() => {
      const inputs = {};
      return {
        input: jest.fn((name, value) => {
          inputs[name] = value;
        }),
        query: jest.fn(async (text) => {
          mockDriver.calls.push({
            engine: "sql-server",
            text,
            params: Object.values(inputs),
            inputs: { ...inputs },
          });
          return { recordset: [], rowsAffected: [0] };
        }),
      };
    }),
  })),
}));

const { SystemSettings } = require("../../models/systemSettings");
const {
  SqlAgentGetTableSchema,
} = require("../../utils/agents/aibitat/plugins/sql-agent/get-table-schema");
const {
  SqlAgentListTables,
} = require("../../utils/agents/aibitat/plugins/sql-agent/list-table");

const CONNECTIONS = [
  {
    database_id: "kurse-pg",
    engine: "postgresql",
    connectionString: "postgresql://u:p@127.0.0.1:5432/kurse",
    schema: "kufer",
  },
  {
    database_id: "kurse-my",
    engine: "mysql",
    connectionString: "mysql://u:p@127.0.0.1:3306/kursdb",
  },
  {
    database_id: "kurse-ms",
    engine: "sql-server",
    connectionString: "mssql://u:p@127.0.0.1:1433/kursdb",
  },
];

// Ein Tabellenname, der die alte Abfrage um eine Bedingung erweitert.
const BOESER_NAME = "kurse' OR '1'='1";

function loadTool(plugin) {
  let tool = null;
  const aibitat = {
    handlerProps: { log: jest.fn() },
    introspect: jest.fn(),
    function(definition) {
      tool = definition;
    },
  };
  plugin.plugin().setup(aibitat);
  return tool;
}

beforeEach(() => {
  mockDriver.calls = [];
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest
    .spyOn(SystemSettings, "get")
    .mockResolvedValue({ value: JSON.stringify(CONNECTIONS) });
});
afterEach(() => jest.restoreAllMocks());

describe("Tabellenname als Parameter (sql-get-table-schema)", () => {
  test.each(["kurse-pg", "kurse-my", "kurse-ms"])(
    "%s: der Tabellenname steht nicht im SQL-Text, sondern als gebundener Wert",
    async (database_id) => {
      const tool = loadTool(SqlAgentGetTableSchema);
      await tool.handler({ database_id, table_name: BOESER_NAME });

      expect(mockDriver.calls).toHaveLength(1);
      const [call] = mockDriver.calls;
      expect(call.text).not.toContain("kurse'");
      expect(call.text).not.toContain("'1'='1");
      expect(call.params).toContain(BOESER_NAME);
    }
  );

  test("PostgreSQL: Tabelle und Schema in eigenen Platzhaltern", async () => {
    const tool = loadTool(SqlAgentGetTableSchema);
    await tool.handler({ database_id: "kurse-pg", table_name: "kurse" });

    const [call] = mockDriver.calls;
    expect(call.text).toMatch(/table_name = \$1 AND table_schema = \$2/);
    expect(call.params).toEqual(["kurse", "kufer"]);
  });

  test("MySQL: Datenbank und Tabelle als Parameter, kein SHOW COLUMNS mit Namen", async () => {
    const tool = loadTool(SqlAgentGetTableSchema);
    await tool.handler({
      database_id: "kurse-my",
      table_name: "kurse; DROP TABLE nutzer",
    });

    const [call] = mockDriver.calls;
    expect(call.text).not.toContain("DROP TABLE");
    expect(call.params).toEqual(["kursdb", "kurse; DROP TABLE nutzer"]);
  });

  test("SQL Server: Tabellenname über request.input als @p0", async () => {
    const tool = loadTool(SqlAgentGetTableSchema);
    await tool.handler({ database_id: "kurse-ms", table_name: BOESER_NAME });

    const [call] = mockDriver.calls;
    expect(call.text).toContain("@p0");
    expect(call.inputs).toEqual({ p0: BOESER_NAME });
  });
});

describe("Schema und Datenbank als Parameter (sql-list-tables)", () => {
  test("PostgreSQL: schema aus der Verbindung als $1", async () => {
    SystemSettings.get.mockResolvedValue({
      value: JSON.stringify([{ ...CONNECTIONS[0], schema: "x' OR '1'='1" }]),
    });
    const tool = loadTool(SqlAgentListTables);
    await tool.handler({ database_id: "kurse-pg" });

    const [call] = mockDriver.calls;
    expect(call.text).not.toContain("'1'='1");
    expect(call.params).toEqual(["x' OR '1'='1"]);
  });

  test("MySQL: Datenbankname als gebundener Wert", async () => {
    const tool = loadTool(SqlAgentListTables);
    await tool.handler({ database_id: "kurse-my" });

    const [call] = mockDriver.calls;
    expect(call.text).not.toContain("kursdb");
    expect(call.params).toEqual(["kursdb"]);
  });
});
