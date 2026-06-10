/* eslint-env jest, node */
// UP-01a AK-10 — Thread-Routen finden einen Thread nur im Workspace der URL
// (Upstream a9e3c0585). Die Middleware validWorkspaceAndThreadSlug prüft die
// Mitgliedschaft im Workspace der URL; der Thread muss zu genau diesem
// Workspace gehören, sonst 404.
//
// Geprüft wird gegen die echten Routen mit ihrer ganzen Middleware-Kette
// (siehe endpoints/support/routeHarness.js); ersetzt ist nur die Datenbank.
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

const prisma = require("../../utils/prisma");
const {
  workspaceThreadEndpoints,
} = require("../../endpoints/workspaceThreads");
const {
  collectRoutes,
  invoke,
  setMultiUserMode,
  createUser,
} = require("../endpoints/support/routeHarness");

const routes = collectRoutes(workspaceThreadEndpoints);
const ROUTE = {
  delete: routes["DELETE /workspace/:slug/thread/:threadSlug"],
  update: routes["POST /workspace/:slug/thread/:threadSlug/update"],
};

let workspaceA;
let workspaceB;
beforeEach(() => {
  prisma.__reset();
  jest.spyOn(console, "error").mockImplementation(() => {});
  jest.spyOn(console, "log").mockImplementation(() => {});
  workspaceA = prisma.__seed("workspaces", { name: "A", slug: "a" });
  workspaceB = prisma.__seed("workspaces", { name: "B", slug: "b" });
});
afterEach(() => jest.restoreAllMocks());

const seedThread = (workspace, userId, slug) =>
  prisma.__seed("workspace_threads", {
    name: `Thread ${slug}`,
    slug,
    workspace_id: workspace.id,
    user_id: userId,
  });
const threadRow = (id) =>
  prisma.__rows("workspace_threads").find((row) => row.id === id);

describe("thread_fremder_workspace (AK-10)", () => {
  test("Nutzer in A und B: Thread aus B über den Slug von A wird weder umbenannt noch gelöscht (404)", async () => {
    setMultiUserMode(prisma, true);
    const user = createUser(prisma, "default", [workspaceA.id, workspaceB.id]);
    const thread = seedThread(workspaceB, user.id, "thread-b");

    const update = await invoke(ROUTE.update, {
      params: { slug: workspaceA.slug, threadSlug: thread.slug },
      body: { name: "Umbenannt" },
      token: user.token,
    });
    expect(update.statusCode).toBe(404);
    expect(threadRow(thread.id).name).toBe("Thread thread-b");

    const removal = await invoke(ROUTE.delete, {
      params: { slug: workspaceA.slug, threadSlug: thread.slug },
      token: user.token,
    });
    expect(removal.statusCode).toBe(404);
    expect(threadRow(thread.id)).toBeDefined();
  });

  test("aus B entfernter Nutzer erreicht seinen alten Thread aus B nicht mehr über A", async () => {
    setMultiUserMode(prisma, true);
    const user = createUser(prisma, "default", [workspaceA.id]);
    const thread = seedThread(workspaceB, user.id, "alter-thread");

    const update = await invoke(ROUTE.update, {
      params: { slug: workspaceA.slug, threadSlug: thread.slug },
      body: { name: "Umbenannt" },
      token: user.token,
    });

    expect(update.statusCode).toBe(404);
    expect(threadRow(thread.id).name).toBe("Thread alter-thread");
  });

  test("eigener Thread im Workspace der URL bleibt erreichbar", async () => {
    setMultiUserMode(prisma, true);
    const user = createUser(prisma, "default", [workspaceA.id, workspaceB.id]);
    const thread = seedThread(workspaceB, user.id, "thread-b");

    const update = await invoke(ROUTE.update, {
      params: { slug: workspaceB.slug, threadSlug: thread.slug },
      body: { name: "Umbenannt" },
      token: user.token,
    });

    expect(update.statusCode).toBe(200);
    expect(threadRow(thread.id).name).toBe("Umbenannt");
  });

  test("ohne Mehrbenutzermodus: Thread nur im eigenen Workspace", async () => {
    setMultiUserMode(prisma, false);
    const thread = seedThread(workspaceB, null, "thread-b");

    const fremd = await invoke(ROUTE.delete, {
      params: { slug: workspaceA.slug, threadSlug: thread.slug },
    });
    expect(fremd.statusCode).toBe(404);
    expect(threadRow(thread.id)).toBeDefined();

    const eigen = await invoke(ROUTE.delete, {
      params: { slug: workspaceB.slug, threadSlug: thread.slug },
    });
    expect(eigen.statusCode).toBe(200);
    expect(threadRow(thread.id)).toBeUndefined();
  });
});
