/* eslint-env jest, node */
// UP-01a, AK-24 und NAK-8 — Größe der Anfragen.
//
// - Upstream c729bf480 (GHSA-qmjm-qjhp-qfm7): Die öffentlichen Routen unter
//   /api/embed parsen JSON-, Text- und urlencoded-Bodies mit höchstens 1 MB;
//   größere Bodies bekommen 413, fehlerhafte 400, jeweils als JSON und ohne
//   den Prozess zu gefährden. Vorher galt überall 3 GB, vor jeder Prüfung.
// - Upstream 0448b8357: Die Grenze für alle übrigen Routen sinkt von 3 GB auf
//   500 MB (darüber kann der Parser ohnehin nie einen String bauen).
//
// Geprüft wird die echte Parser-Kette aus server/index.js: Die Datei wird
// geladen, ersetzt sind nur die Endpunkt-Module (sie hängen Prüfrouten an
// dieselben Pfade), das Laden der .env und der Start des Servers. Die
// Anfragen gehen über HTTP an 127.0.0.1.
//
// Datei-Uploads laufen als multipart über multer und sind von den Parsern
// nicht betroffen: Die Sprach-Route des Widgets (audio/stt) nimmt auch nach
// dem Fix eine Datei über 1 MB an.
//
// Fixliste 8.4-rc2:
// - K5: Oberfläche und Widget schicken JSON als text/plain; der Text-Parser
//   nimmt jeden Text an, reqBody parst ihn erst in der Route. Ein kaputter
//   Text-Body beendete den Prozess an Routen, die reqBody ohne try/catch
//   aufrufen (POST /api/web-push/subscribe, mit Anmeldung). Jetzt prüft der
//   Server Text-Bodies einmal nach den Parsern und antwortet bei kaputtem
//   JSON mit 400 wie der JSON-Parser. Die Route web-push ist hier die echte;
//   ersetzt sind nur die Anmeldung und der Versand der Benachrichtigungen.
// - K7: Die 1-MB-Grenze hing an der Schreibweise des Pfads: /api//embed/…
//   passte nicht auf den Mount /api/embed, wohl aber auf den Router unter
//   /api. Der Server fasst doppelte Schrägstriche im Pfad jetzt vor den
//   Parsern zusammen (wie der Reverse Proxy); die Query bleibt unverändert.
//   Statische Dateien und die Seiten der Oberfläche kommen weiter an. Die
//   statischen Dateien liegen im Test in einem eigenen Ordner, die Seiten der
//   Oberfläche (MetaGenerator) sind ersetzt.
const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");

const SERVER_ROOT = path.resolve(__dirname, "../..");
const EMBED_UUID = "8b3f0a52-1d7e-4c2b-9a10-2f6e1c9d4b77";
const MB = 1024 * 1024;
const captured = { app: null };
const PUBLIC_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "body-limit-public-"));
const STATIC_FILE = 'console.log("Oberfläche");\n';
const registered = [];

// Prüfrouten an den Pfaden der echten Endpunkte. Sie melden, was der Parser
// übergeben hat.
const echo = (request, response) => {
  const body =
    typeof request.body === "string"
      ? JSON.parse(request.body)
      : request.body ?? {};
  response.status(200).json({
    type: typeof request.body,
    length: JSON.stringify(body).length,
    message: typeof body.message === "string" ? body.message.length : null,
    sha256:
      typeof request.body === "string"
        ? crypto.createHash("sha256").update(request.body).digest("hex")
        : null,
  });
};
const testRoutes = {
  system: (router) => {
    router.get("/ping", (request, response) =>
      response.status(200).json({ url: request.url, query: request.query })
    );
  },
  // die echte Route aus endpoints/webPush.js
  webPush: (router) =>
    jest
      .requireActual(path.join(SERVER_ROOT, "endpoints/webPush"))
      .webPushEndpoints(router),
  embed: (router) => {
    router.post("/embed/:embedId/stream-chat", echo);
    router.post("/embed/:embedId/:sessionId/feedback", echo);
    // wie endpoints/embed/index.js: multer im Speicher, 25 MB
    const multer = require("multer");
    const upload = multer({
      storage: multer.memoryStorage(),
      limits: { fileSize: 25 * MB },
    });
    router.post(
      "/embed/:embedId/audio/stt",
      upload.single("file"),
      (request, response) =>
        response.status(200).json({ size: request.file?.size ?? null })
    );
  },
  document: (router) => {
    router.post("/v1/document/raw-text", echo);
  },
};

const ENDPOINT_MODULES = {
  admin: "adminEndpoints",
  agentFlows: "agentFlowEndpoints",
  agentWebsocket: "agentWebsocket",
  api: "developerEndpoints",
  audio: "audioEndpoints",
  browserExtension: "browserExtensionEndpoints",
  chat: "chatEndpoints",
  communityHub: "communityHubEndpoints",
  document: "documentEndpoints",
  embed: "embeddedEndpoints",
  embedManagement: "embedManagementEndpoints",
  experimental: "experimentalEndpoints",
  extensions: "extensionEndpoints",
  invite: "inviteEndpoints",
  mcpServers: "mcpServersEndpoints",
  mobile: "mobileEndpoints",
  system: "systemEndpoints",
  utils: "utilEndpoints",
  webPush: "webPushEndpoints",
  workspaces: "workspaceEndpoints",
  workspaceThreads: "workspaceThreadEndpoints",
};

let server = null;
let port = null;

beforeAll(async () => {
  for (const [file, exportName] of Object.entries(ENDPOINT_MODULES))
    jest.doMock(path.join(SERVER_ROOT, "endpoints", file), () => ({
      [exportName]: (router) => testRoutes[file]?.(router),
    }));
  jest.doMock(
    path.join(SERVER_ROOT, "utils/middleware/validatedRequest"),
    () => ({
      validatedRequest: (_request, response, next) => {
        response.locals.user = { id: 3, role: "default" };
        next();
      },
    })
  );
  jest.doMock(path.join(SERVER_ROOT, "utils/PushNotifications"), () => ({
    pushNotificationService: {
      publicVapidKey: "test-key",
      registerSubscription: async (user, subscription) =>
        registered.push({ user, subscription }),
    },
  }));
  jest.doMock(path.join(SERVER_ROOT, "utils/boot/MetaGenerator"), () => ({
    MetaGenerator: class {
      generate(response) {
        response.status(200).type("html").send("<!-- Oberfläche -->");
      }
      generateManifest(response) {
        response.status(200).json({});
      }
    },
  }));
  fs.writeFileSync(path.join(PUBLIC_DIR, "index.js"), STATIC_FILE);
  jest.doMock("dotenv", () => ({ config: jest.fn() }));
  jest.doMock(path.join(SERVER_ROOT, "utils/logger"), () => () => {});
  jest.doMock(path.join(SERVER_ROOT, "utils/helpers"), () => ({
    getVectorDbClass: jest.fn(),
  }));
  jest.doMock(path.join(SERVER_ROOT, "utils/boot"), () => ({
    bootHTTP: jest.fn(),
    bootSSL: jest.fn(),
  }));
  jest.doMock("@mintplex-labs/express-ws", () => ({ default: jest.fn() }));
  jest.doMock("express", () => {
    const express = jest.requireActual("express");
    return Object.assign(
      (...args) => {
        const app = express(...args);
        captured.app ??= app;
        return app;
      },
      express,
      // server/public gibt es nur im Image
      { static: (_root, options) => express.static(PUBLIC_DIR, options) }
    );
  });

  delete process.env.ENABLE_HTTPS;
  require(path.join(SERVER_ROOT, "index.js"));
  expect(captured.app).toBeTruthy();
  await new Promise((resolve) => {
    server = captured.app.listen(0, "127.0.0.1", resolve);
  });
  port = server.address().port;
});

afterAll(async () => {
  // Am alten Stand bleibt eine Anfrage ohne Antwort offen (K5).
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(PUBLIC_DIR, { recursive: true, force: true });
});

/** POST über HTTP; liefert Status, Kopf und Antworttext. */
function post(route, body, contentType = "application/json") {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        host: "127.0.0.1",
        port,
        path: route,
        method: "POST",
        headers: {
          "Content-Type": contentType,
          "Content-Length": Buffer.byteLength(body),
        },
      },
      (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            headers: response.headers,
            text: Buffer.concat(chunks).toString("utf8"),
          })
        );
      }
    );
    // Der Server darf vor dem Ende des Bodys antworten (413)
    request.on("error", (error) =>
      error.code === "EPIPE" || error.code === "ECONNRESET"
        ? null
        : reject(error)
    );
    request.end(body);
  });
}

/**
 * Schickt einen JSON-Body von `length` Bytes, Stück für Stück aus einem
 * Puffer von 1 MB (wenig Speicher beim Senden). Über der Grenze lehnt der
 * Parser anhand von Content-Length ab, liest den Rest nur noch ab und
 * verwirft ihn; erst danach kommt die Antwort.
 * Der Body ist kein gültiges JSON (der String endet nicht).
 * @returns {Promise<{status: number, text: string}>}
 */
function streamBody(route, length) {
  return new Promise((resolve, reject) => {
    const request = http.request({
      host: "127.0.0.1",
      port,
      path: route,
      method: "POST",
      headers: { "Content-Type": "application/json", "Content-Length": length },
    });
    request.on("response", (response) => {
      const chunks = [];
      response.on("data", (chunk) => chunks.push(chunk));
      response.on("end", () =>
        resolve({
          status: response.statusCode,
          text: Buffer.concat(chunks).toString("utf8"),
        })
      );
    });
    request.on("error", (error) =>
      error.code === "EPIPE" || error.code === "ECONNRESET"
        ? null
        : reject(error)
    );
    const head = Buffer.from('{"textContent": "');
    const block = Buffer.alloc(MB, "x");
    let sent = 0;
    const writeMore = () => {
      while (sent < length) {
        const piece =
          sent === 0 ? head : block.subarray(0, Math.min(MB, length - sent));
        sent += piece.length;
        if (!request.write(piece)) return request.once("drain", writeMore);
      }
      request.end();
    };
    writeMore();
  });
}

/** Eine Frage wie aus dem Widget (Text oder JSON) mit n Zeichen. */
const question = (length) =>
  JSON.stringify({
    message: "x".repeat(length),
    sessionId: "6f1c2a9e-0b7d-4e3a-8c55-1a2b3c4d5e6f",
  });
const STREAM_CHAT = `/api/embed/${EMBED_UUID}/stream-chat`;
const json = (response) => JSON.parse(response.text);

describe("Body-Grenze 1 MB für /api/embed (c729bf480)", () => {
  test.each([
    ["JSON", "application/json"],
    ["Text wie das Widget (fetchEventSource)", "text/plain;charset=UTF-8"],
    ["urlencoded", "application/x-www-form-urlencoded"],
  ])("embed_413: %s über 1 MB an stream-chat", async (_, contentType) => {
    const body =
      contentType === "application/x-www-form-urlencoded"
        ? `message=${"x".repeat(MB + 1000)}`
        : question(MB + 1000);
    const response = await post(STREAM_CHAT, body, contentType);
    expect(response.status).toBe(413);
    expect(json(response)).toEqual({ error: "Request payload too large." });

    // Der Server läuft weiter und nimmt normale Fragen an
    const next = await post(STREAM_CHAT, question(200));
    expect(next.status).toBe(200);
    expect(json(next).message).toBe(200);
  });

  test("embed_klein: Fragen und Bewertungen unter 1 MB kommen unverändert an", async () => {
    const big = await post(
      STREAM_CHAT,
      question(MB - 1000),
      "text/plain;charset=UTF-8"
    );
    expect(big.status).toBe(200);
    expect(json(big)).toEqual(
      expect.objectContaining({ type: "string", message: MB - 1000 })
    );
    const feedback = await post(
      `/api/embed/${EMBED_UUID}/6f1c2a9e-0b7d-4e3a-8c55-1a2b3c4d5e6f/feedback`,
      JSON.stringify({ chatId: 12, feedback: false, comment: "Zu lang." })
    );
    expect(feedback.status).toBe(200);
    expect(json(feedback).type).toBe("object");
  });

  test("parserfehler_400: fehlerhaftes JSON gibt 400 als JSON, ohne Stack", async () => {
    for (const route of [STREAM_CHAT, "/api/v1/document/raw-text"]) {
      const response = await post(route, '{"message": "Hallo",');
      expect(response.status).toBe(400);
      expect(response.headers["content-type"]).toMatch(/application\/json/);
      expect(json(response)).toEqual({ error: "Malformed request body." });
      expect(response.text).not.toMatch(/SyntaxError|at JSON\.parse/);
    }
  });

  test("multipart_unberuehrt: Audio-Datei über 1 MB an audio/stt (multer)", async () => {
    const boundary = "----kufer-test-boundary";
    const audio = Buffer.alloc(2 * MB, 7);
    const body = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="frage.webm"\r\nContent-Type: audio/webm\r\n\r\n`
      ),
      audio,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    const response = await post(
      `/api/embed/${EMBED_UUID}/audio/stt`,
      body,
      `multipart/form-data; boundary=${boundary}`
    );
    expect(response.status).toBe(200);
    expect(json(response)).toEqual({ size: 2 * MB });
  });

  test("global_gross: Entwickler-API nimmt weiter Bodies über 1 MB", async () => {
    const textContent = "Kurs ".repeat(Math.ceil((5 * MB) / 5));
    const response = await post(
      "/api/v1/document/raw-text",
      JSON.stringify({ textContent, metadata: { title: "Kursliste" } })
    );
    expect(response.status).toBe(200);
    expect(json(response).length).toBeGreaterThan(5 * MB);
  });
});

describe("Body-Grenze 500 MB für alle übrigen Routen (0448b8357)", () => {
  // Vorher puffert der Server den ganzen Body (über 500 MB im Speicher)
  // und antwortet 400, weil das JSON nicht endet.
  test("global_500mb: Body über 500 MB bekommt 413, ohne gepuffert zu werden", async () => {
    const response = await streamBody(
      "/api/v1/document/raw-text",
      500 * MB + 1
    );
    expect(response.status).toBe(413);
    expect(JSON.parse(response.text)).toEqual({
      error: "Request payload too large.",
    });

    // Der Server läuft weiter
    const next = await post(
      "/api/v1/document/raw-text",
      JSON.stringify({ textContent: "Kurs 4711" })
    );
    expect(next.status).toBe(200);
  }, 60_000);
});

/** GET über HTTP; liefert Status, Kopf und Antworttext. */
function get(route) {
  return new Promise((resolve, reject) => {
    http
      .get({ host: "127.0.0.1", port, path: route }, (response) => {
        const chunks = [];
        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () =>
          resolve({
            status: response.statusCode,
            headers: response.headers,
            text: Buffer.concat(chunks).toString("utf8"),
          })
        );
      })
      .on("error", reject);
  });
}

const SUBSCRIBE = "/api/web-push/subscribe";
const subscription = {
  endpoint: "https://push.example.org/abc",
  keys: { p256dh: "BNc…", auth: "tBH…" },
};

describe("Text-Bodies mit kaputtem JSON (K5)", () => {
  beforeEach(() => {
    registered.length = 0;
  });

  // Vorher: reqBody wirft im async-Handler, die Ablehnung fängt niemand,
  // die Anfrage bleibt ohne Antwort und der Prozess endet.
  test("text_400: kaputter Text-Body an eine angemeldete Route gibt 400, der Server läuft weiter", async () => {
    for (const body of ["{kaputt", '{"endpoint": "https://push.example.org"']) {
      const response = await post(SUBSCRIBE, body, "text/plain;charset=UTF-8");
      expect(response.status).toBe(400);
      expect(response.headers["content-type"]).toMatch(/application\/json/);
      expect(json(response)).toEqual({ error: "Malformed request body." });
      expect(response.text).not.toMatch(/SyntaxError|at JSON\.parse/);
    }
    expect(registered).toEqual([]);

    const next = await post(
      SUBSCRIBE,
      JSON.stringify(subscription),
      "text/plain;charset=UTF-8"
    );
    expect(next.status).toBe(201);
    expect((await get("/api/ping")).status).toBe(200);
  });

  test("text_widget: kaputter Text-Body an das Widget gibt 400", async () => {
    const response = await post(
      STREAM_CHAT,
      '{"message": "Hallo",',
      "text/plain;charset=UTF-8"
    );
    expect(response.status).toBe(400);
    expect(json(response)).toEqual({ error: "Malformed request body." });
  });

  test("text_gueltig: gültiger Text-Body kommt unverändert an", async () => {
    const response = await post(
      SUBSCRIBE,
      JSON.stringify(subscription),
      "text/plain;charset=UTF-8"
    );
    expect(response.status).toBe(201);
    expect(registered).toEqual([
      { user: { id: 3, role: "default" }, subscription },
    ]);

    // Die Route sieht den Text Byte für Byte so, wie er gesendet wurde.
    const body = `  ${question(500)}\n`;
    for (const route of [STREAM_CHAT, "/api/v1/document/raw-text"]) {
      const echoed = await post(route, body, "text/plain;charset=UTF-8");
      expect(echoed.status).toBe(200);
      expect(json(echoed)).toEqual(
        expect.objectContaining({
          type: "string",
          message: 500,
          sha256: crypto.createHash("sha256").update(body).digest("hex"),
        })
      );
    }
  });
});

describe("Pfad mit doppelten Schrägstrichen (K7)", () => {
  // Vorher: Der Mount /api/embed passt nicht auf /api//embed, der Router
  // unter /api schon; die Route bekam den ganzen Body (200).
  test.each([
    `/api//embed/${EMBED_UUID}/stream-chat`,
    `/api/embed//${EMBED_UUID}//stream-chat`,
    `//api//embed/${EMBED_UUID}/stream-chat`,
  ])("embed_413_pfad: Body über 1 MB an %s gibt 413", async (route) => {
    const response = await post(
      route,
      question(MB + 1000),
      "text/plain;charset=UTF-8"
    );
    expect(response.status).toBe(413);
    expect(json(response)).toEqual({ error: "Request payload too large." });

    const small = await post(route, question(200));
    expect(small.status).toBe(200);
    expect(json(small).message).toBe(200);
  });

  test("query_unveraendert: die Query behält doppelte Schrägstriche", async () => {
    const response = await get("/api//ping?next=//a//b&x=1");
    expect(response.status).toBe(200);
    expect(json(response)).toEqual({
      url: "/ping?next=//a//b&x=1",
      query: { next: "//a//b", x: "1" },
    });
  });

  test("oberflaeche: statische Dateien und Seiten wie bisher", async () => {
    for (const route of ["/index.js", "//index.js", "/index"]) {
      const response = await get(route);
      expect(response.status).toBe(200);
      expect(response.text).toBe(STATIC_FILE);
      expect(response.headers["x-frame-options"]).toBe("DENY");
    }
    for (const route of ["/", "/login", "//settings//security?a=1"]) {
      const response = await get(route);
      expect(response.status).toBe(200);
      expect(response.text).toBe("<!-- Oberfläche -->");
    }
    const robots = await get("//robots.txt");
    expect(robots.status).toBe(200);
    expect(robots.text).toBe("User-agent: *\nDisallow: /");
  });
});
