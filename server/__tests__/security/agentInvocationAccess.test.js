/* eslint-env jest, node */
// UP-01a AK-34 — Nutzer und Workspace-Zugriff beim Verbinden einer
// Agent-Invocation erneut prüfen (Upstream 996775aca).
//
// Eine Invocation, die ein Nutzer mit Zugriff angelegt hat, ließ sich über
// den Websocket /agent-invocation/:uuid noch starten, nachdem der Nutzer
// gesperrt, gelöscht oder aus dem Workspace entfernt wurde. Beim Verbinden
// prüft AgentHandler.init jetzt Nutzer, Sperre und Workspace-Zugriff.
//
// Echt sind AgentHandler, User.get, Workspace.getWithUser (mit den
// Rollenregeln des Forks: admin und manager sehen jeden Workspace) und der
// Websocket-Endpunkt. Die Datenbank ist der Prisma-Ersatz im Speicher; die
// Invocation samt Workspace liefert ein Ersatz von getWithWorkspace, weil der
// Prisma-Ersatz diese Relation nicht kennt.
jest.mock("../../utils/prisma", () =>
  require("../endpoints/support/routeHarness").createFakePrisma()
);
jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn() },
}));
// Das MCP-SDK lädt per dynamischem import, das Jest ohne ESM-VM nicht kann;
// für die Zugangsprüfung wird es nicht gebraucht.
jest.mock("../../utils/MCP", () =>
  jest.fn().mockImplementation(() => ({
    activeMCPServers: jest.fn().mockResolvedValue([]),
  }))
);

const { EventEmitter } = require("events");
const prisma = require("../../utils/prisma");
const {
  WorkspaceAgentInvocation,
} = require("../../models/workspaceAgentInvocation");
const { AgentHandler } = require("../../utils/agents");
const { agentWebsocket } = require("../../endpoints/agentWebsocket");

const INVOCATIONS = {};

function seedInvocation(uuid, { user_id, workspace_id }) {
  INVOCATIONS[uuid] = { id: 1, uuid, closed: false, user_id, workspace_id };
}

let savedOllama;
beforeEach(() => {
  prisma.__reset();
  for (const key of Object.keys(INVOCATIONS)) delete INVOCATIONS[key];
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest.spyOn(console, "error").mockImplementation(() => {});
  savedOllama = process.env.OLLAMA_BASE_PATH;
  // Nur für checkSetup des Agent-Anbieters; es geht keine Anfrage hinaus.
  process.env.OLLAMA_BASE_PATH = "http://127.0.0.1:9";

  prisma.__seed("workspaces", {
    id: 1,
    name: "Kurse",
    slug: "kurse",
    agentProvider: "ollama",
    agentModel: "llama3",
  });
  prisma.__seed("users", { id: 1, username: "admin", role: "admin" });
  prisma.__seed("users", { id: 2, username: "mitglied", role: "default" });
  prisma.__seed("users", {
    id: 3,
    username: "gesperrt",
    role: "default",
    suspended: 1,
  });
  prisma.__seed("users", { id: 4, username: "entfernt", role: "default" });
  prisma.__seed("users", { id: 5, username: "manager", role: "manager" });
  prisma.__seed("workspace_users", { user_id: 2, workspace_id: 1 });
  prisma.__seed("workspace_users", { user_id: 3, workspace_id: 1 });

  jest
    .spyOn(WorkspaceAgentInvocation, "getWithWorkspace")
    .mockImplementation(async ({ uuid }) => {
      const invocation = INVOCATIONS[uuid];
      if (!invocation) return null;
      const workspace = await prisma.workspaces.findFirst({
        where: { id: invocation.workspace_id },
      });
      return { ...invocation, workspace };
    });
});
afterEach(() => {
  jest.restoreAllMocks();
  if (savedOllama === undefined) delete process.env.OLLAMA_BASE_PATH;
  else process.env.OLLAMA_BASE_PATH = savedOllama;
});

const init = (uuid) => new AgentHandler({ uuid }).init();

describe("Zugriff besteht weiter", () => {
  test.each([
    ["Mitglied (default)", 2],
    ["admin ohne Mitgliedschaft", 1],
    ["manager ohne Mitgliedschaft", 5],
  ])("%s: Invocation startet", async (_name, userId) => {
    seedInvocation("inv-ok", { user_id: userId, workspace_id: 1 });

    const handler = await init("inv-ok");

    expect(handler.invocation).toMatchObject({
      uuid: "inv-ok",
      user_id: userId,
    });
    expect(handler.provider).toBe("ollama");
  });

  test("ohne Nutzer (Einbenutzerbetrieb): Invocation startet", async () => {
    seedInvocation("inv-single", { user_id: null, workspace_id: 1 });

    const handler = await init("inv-single");

    expect(handler.invocation).toMatchObject({ uuid: "inv-single" });
  });
});

describe("Zugriff entzogen", () => {
  test("gesperrter Nutzer: abgelehnt", async () => {
    seedInvocation("inv-gesperrt", { user_id: 3, workspace_id: 1 });

    await expect(init("inv-gesperrt")).rejects.toThrow(
      "User is not permitted to use this agent invocation"
    );
  });

  test("gelöschter Nutzer: abgelehnt", async () => {
    seedInvocation("inv-geloescht", { user_id: 99, workspace_id: 1 });

    await expect(init("inv-geloescht")).rejects.toThrow(
      "User is not permitted to use this agent invocation"
    );
  });

  test("aus dem Workspace entfernter Nutzer: abgelehnt", async () => {
    seedInvocation("inv-entfernt", { user_id: 4, workspace_id: 1 });

    await expect(init("inv-entfernt")).rejects.toThrow(
      "User does not have access to this workspace"
    );
  });

  test("Workspace gelöscht: abgelehnt", async () => {
    seedInvocation("inv-ohne-ws", { user_id: 2, workspace_id: 77 });

    await expect(init("inv-ohne-ws")).rejects.toThrow(
      "This agent invocation has no valid workspace"
    );
  });

  test("Websocket: gesperrter Nutzer erhält wssFailure, die Verbindung wird geschlossen", async () => {
    seedInvocation("inv-ws", { user_id: 3, workspace_id: 1 });
    let route;
    agentWebsocket({ ws: (_path, handler) => (route = handler) });
    const socket = new EventEmitter();
    socket.send = jest.fn();
    socket.close = jest.fn();

    await route(socket, { params: { uuid: "inv-ws" } });

    expect(socket.close).toHaveBeenCalled();
    expect(socket.listeners("message")).toHaveLength(0);
    const sent = JSON.parse(socket.send.mock.calls.at(-1)[0]);
    expect(sent).toEqual({
      type: "wssFailure",
      content: "User is not permitted to use this agent invocation",
    });
  });
});
