/* eslint-env jest */
// UP-01a AK-26 — Ein fehlerhafter Frame am Agent-Websocket beendet den Server
// nicht (Upstream ec6dada82).
//
// handleFeedback rief JSON.parse ungeschützt im message-Listener auf, und
// checkBailCommand warf bei einem binären Frame (Buffer) in safeJsonParse.
// Ein Wurf im Listener wird nirgends abgefangen und kann den Serverprozess
// der Instanz beenden.
//
// Die beiden Upstream-Tests (server/__tests__/endpoints/agentWebsocket.test.js
// und server/__tests__/utils/agents/aibitat/plugins/websocket.test.js) stehen
// hier zusammen, angepasst an den Fork: Der Fork kennt weder Werkzeug-Schalter
// (handleToolToggle) noch Anhänge an der Rückmeldung; handleFeedback ist
// synchron und liefert den Text der Rückmeldung. Die fork-eigene
// Kontingentprüfung beim Verbindungsaufbau (KIE-534) ist ersetzt und lässt
// die Sitzung zu.
const { EventEmitter } = require("events");

jest.mock("../../models/telemetry", () => ({
  Telemetry: { sendTelemetry: jest.fn().mockResolvedValue() },
}));
jest.mock("../../models/workspaceAgentInvocation", () => ({
  WorkspaceAgentInvocation: {
    close: jest.fn(),
    getWithWorkspace: jest.fn().mockResolvedValue({
      uuid: "test-uuid",
      workspace: { id: 1, name: "Kurse", slug: "kurse" },
    }),
  },
}));
jest.mock("../../utils/helpers", () => ({
  ...jest.requireActual("../../utils/helpers"),
  checkWorkspaceMessagesLimit: jest
    .fn()
    .mockResolvedValue({ limitReached: false, errorData: null }),
}));
// Stand-in handler that wires the real websocket plugin onto the socket, so
// frames flow through relayToSocket into the same handlers used in production.
jest.mock("../../utils/agents", () => {
  const {
    websocket,
  } = require("../../utils/agents/aibitat/plugins/websocket.js");
  class AgentHandler {
    constructor() {
      this.invocation = { uuid: "test-uuid" };
      this.log = jest.fn();
      this.closeAlert = jest.fn();
    }
    async init() {
      return this;
    }
    async createAIbitat({ socket }) {
      this.aibitat = {
        onError: jest.fn(),
        onMessage: jest.fn(),
        onTerminate: jest.fn(),
        onInterrupt: jest.fn(),
        terminate: jest.fn(),
        abort: jest.fn(),
      };
      websocket.plugin.call(websocket, { socket }).setup(this.aibitat);
    }
    async startAgentCluster() {}
  }
  return { AgentHandler };
});

const { agentWebsocket } = require("../../endpoints/agentWebsocket");
const {
  websocket,
} = require("../../utils/agents/aibitat/plugins/websocket.js");

const SOCKET_TIMEOUT_MS = 300 * 1_000;

const MALFORMED_FRAMES = [
  ["text", "{bad"],
  ["text", ""],
  ["text", "null"],
  ["text", "[]"],
  ["binary", Buffer.from("{bad")],
  ["binary", Buffer.from("[bad")],
  ["binary", Buffer.alloc(0)],
  ["binary", Buffer.from([0xff, 0xfe, 0x00, 0x7b])],
];

const MALFORMED_TEXT_FRAMES = [
  "{bad",
  "",
  " ",
  "null",
  "1",
  "true",
  '"a string"',
  "[]",
  "{}",
  '{"type":"somethingElse","feedback":"hi"}',
  '{"feedback":"hi"}',
];

const flushPromises = () =>
  new Promise(jest.requireActual("timers").setImmediate);

/** Puts the socket into the WAITING_ON_INPUT state and tracks when it settles. */
function awaitFeedback(socket) {
  const settled = jest.fn();
  const pending = socket
    .askForFeedback(socket, { from: "USER", to: "@agent" })
    .then((result) => {
      settled(result);
      return result;
    });
  return { pending, settled };
}

beforeEach(() => {
  jest.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("agentWebsocket relayToSocket", () => {
  async function openSession() {
    let route;
    agentWebsocket({ ws: (_path, handler) => (route = handler) });

    const socket = new EventEmitter();
    socket.OPEN = 1;
    socket.readyState = 1;
    socket.send = jest.fn();
    socket.close = jest.fn();
    await route(socket, { params: { uuid: "test-uuid" } });

    const [relay] = socket.listeners("message");
    return { socket, relay: (frame) => relay.call(socket, frame) };
  }

  let session;
  beforeEach(async () => {
    session = await openSession();
  });
  afterEach(() => {
    // Release the 5 minute feedback timeout armed by askForFeedback.
    session.socket.handleFeedback?.(
      JSON.stringify({ type: "awaitingFeedback", feedback: "exit" })
    );
  });

  test("die Sitzung ist offen und hört auf Nachrichten", () => {
    expect(session.relay).toEqual(expect.any(Function));
    expect(session.socket.close).not.toHaveBeenCalled();
  });

  test.each(MALFORMED_FRAMES)(
    "survives a malformed %s frame outside of the feedback state",
    (_kind, frame) => {
      const { socket, relay } = session;

      expect(() => relay(frame)).not.toThrow();
      expect(socket.close).not.toHaveBeenCalled();
    }
  );

  test.each(MALFORMED_FRAMES)(
    "survives a malformed %s frame while awaiting feedback",
    async (_kind, frame) => {
      const { socket, relay } = session;
      const { settled } = awaitFeedback(socket);

      expect(() => relay(frame)).not.toThrow();
      await flushPromises();

      expect(settled).not.toHaveBeenCalled();
      expect(typeof socket.handleFeedback).toBe("function");
    }
  );

  test("does not crash the process when a malformed frame is emitted", async () => {
    const { socket } = session;
    awaitFeedback(socket);
    const unhandled = jest.fn();
    process.on("unhandledRejection", unhandled);

    try {
      expect(() => socket.emit("message", Buffer.from("{bad"))).not.toThrow();
      expect(() => socket.emit("message", "{bad")).not.toThrow();
      await flushPromises();
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off("unhandledRejection", unhandled);
    }
  });

  test("accepts valid feedback sent as a binary frame", async () => {
    const { socket, relay } = session;
    const { pending } = awaitFeedback(socket);

    relay(Buffer.from("{bad"));
    relay(
      Buffer.from(JSON.stringify({ type: "awaitingFeedback", feedback: "hi" }))
    );

    await expect(pending).resolves.toBe("hi");
  });

  test("honors a bail command sent as a binary frame", () => {
    const { socket, relay } = session;

    relay(Buffer.from(JSON.stringify({ feedback: "exit" })));

    expect(socket.close).toHaveBeenCalled();
  });
});

describe("websocket plugin handleFeedback", () => {
  function setupPlugin() {
    const socket = { send: jest.fn(), close: jest.fn() };
    const aibitat = {
      onError: jest.fn(),
      onMessage: jest.fn(),
      onTerminate: jest.fn(),
      onInterrupt: jest.fn(),
      terminate: jest.fn(),
    };
    websocket.plugin
      .call(websocket, { socket, introspection: true })
      .setup(aibitat);
    return { socket, aibitat };
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test("announces WAITING_ON_INPUT and arms the feedback handler", () => {
    const { socket } = setupPlugin();
    awaitFeedback(socket);

    expect(typeof socket.handleFeedback).toBe("function");
    const sent = JSON.parse(socket.send.mock.calls.at(-1)[0]);
    expect(sent.type).toBe("WAITING_ON_INPUT");
  });

  test.each(MALFORMED_TEXT_FRAMES)(
    "ignores %j without throwing or ending the wait",
    async (frame) => {
      const { socket } = setupPlugin();
      const { settled } = awaitFeedback(socket);

      expect(() => socket.handleFeedback(frame)).not.toThrow();
      await flushPromises();

      expect(settled).not.toHaveBeenCalled();
      expect(typeof socket.handleFeedback).toBe("function");
    }
  );

  test("still accepts valid feedback after a malformed frame", async () => {
    const { socket } = setupPlugin();
    const { pending } = awaitFeedback(socket);

    socket.handleFeedback("{bad");
    socket.handleFeedback(
      JSON.stringify({ type: "awaitingFeedback", feedback: "hello" })
    );

    await expect(pending).resolves.toBe("hello");
    expect(socket.handleFeedback).toBeUndefined();
  });

  test("resolves with exit when no feedback arrives before the timeout", async () => {
    const { socket } = setupPlugin();
    const { pending } = awaitFeedback(socket);

    socket.handleFeedback("{bad");
    jest.advanceTimersByTime(SOCKET_TIMEOUT_MS);

    await expect(pending).resolves.toBe("exit");
  });

  test("clears the timeout once feedback is accepted", async () => {
    const { socket } = setupPlugin();
    const { pending } = awaitFeedback(socket);

    socket.handleFeedback(
      JSON.stringify({ type: "awaitingFeedback", feedback: "done" })
    );
    await pending;

    expect(jest.getTimerCount()).toBe(0);
  });
});
