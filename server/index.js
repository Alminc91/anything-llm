process.env.NODE_ENV === "development"
  ? require("dotenv").config({ path: `.env.${process.env.NODE_ENV}` })
  : require("dotenv").config();

require("./utils/logger")();
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");
const path = require("path");
const { reqBody } = require("./utils/http");
const { systemEndpoints } = require("./endpoints/system");
const { workspaceEndpoints } = require("./endpoints/workspaces");
const { chatEndpoints } = require("./endpoints/chat");
const { embeddedEndpoints } = require("./endpoints/embed");
const { embedManagementEndpoints } = require("./endpoints/embedManagement");
const { getVectorDbClass } = require("./utils/helpers");
const { adminEndpoints } = require("./endpoints/admin");
const { inviteEndpoints } = require("./endpoints/invite");
const { utilEndpoints } = require("./endpoints/utils");
const { developerEndpoints } = require("./endpoints/api");
const { extensionEndpoints } = require("./endpoints/extensions");
const { bootHTTP, bootSSL } = require("./utils/boot");
const { workspaceThreadEndpoints } = require("./endpoints/workspaceThreads");
const { documentEndpoints } = require("./endpoints/document");
const { agentWebsocket } = require("./endpoints/agentWebsocket");
const { experimentalEndpoints } = require("./endpoints/experimental");
const { browserExtensionEndpoints } = require("./endpoints/browserExtension");
const { communityHubEndpoints } = require("./endpoints/communityHub");
const { agentFlowEndpoints } = require("./endpoints/agentFlows");
const { mcpServersEndpoints } = require("./endpoints/mcpServers");
const { mobileEndpoints } = require("./endpoints/mobile");
const { audioEndpoints } = require("./endpoints/audio");
const { webPushEndpoints } = require("./endpoints/webPush");
const { httpLogger } = require("./middleware/httpLogger");
const app = express();
const apiRouter = express.Router();
// body-parser buffers the body as one string, so this must stay under
// V8's max string length (~512MB) or the parse can never succeed.
const FILE_LIMIT = "500mb";
const EMBED_BODY_LIMIT = "1mb";

// Only log HTTP requests in development mode and if the ENABLE_HTTP_LOGGER environment variable is set to true
if (
  process.env.NODE_ENV === "development" &&
  !!process.env.ENABLE_HTTP_LOGGER
) {
  app.use(
    httpLogger({
      enableTimestamps: !!process.env.ENABLE_HTTP_LOGGER_TIMESTAMPS,
    })
  );
}
app.use(cors({ origin: true }));
// Kufer (UP-01a): Collapse repeated slashes in the path before anything below
// matches on it, as the reverse proxy does. Otherwise /api//embed/... misses
// the /api/embed mount (and its body limit) while the /api router still
// serves the route. The query string stays untouched.
app.use((request, _response, next) => {
  const queryStart = request.url.indexOf("?");
  const pathname =
    queryStart === -1 ? request.url : request.url.slice(0, queryStart);
  if (pathname.startsWith("/") && pathname.includes("//"))
    request.url =
      pathname.replace(/\/{2,}/g, "/") +
      (queryStart === -1 ? "" : request.url.slice(queryStart));
  next();
});
// Embed endpoints are public-facing and only accept small payloads, so parse them
// first with a tight limit. The global parsers below skip already-parsed bodies.
app.use("/api/embed", [
  bodyParser.text({ limit: EMBED_BODY_LIMIT }),
  bodyParser.json({ limit: EMBED_BODY_LIMIT }),
  bodyParser.urlencoded({ limit: EMBED_BODY_LIMIT, extended: true }),
]);
app.use(bodyParser.text({ limit: FILE_LIMIT }));
app.use(bodyParser.json({ limit: FILE_LIMIT }));
app.use(
  bodyParser.urlencoded({
    limit: FILE_LIMIT,
    extended: true,
  })
);
app.use((err, request, response, next) => {
  if (err?.type === "entity.too.large")
    return response.status(413).json({ error: "Request payload too large." });
  if (err instanceof SyntaxError && "body" in err)
    return response.status(400).json({ error: "Malformed request body." });
  if (err) return response.status(400).json({ error: "Invalid request body." });
  next();
});
// Kufer (UP-01a): The UI and the widget send JSON as text/plain, which the
// routes parse later with reqBody. In an async handler that parse error is
// unhandled and ends the process, so reject malformed text bodies here like
// the JSON parser does. Valid ones still reach the route as the same string.
app.use((request, response, next) => {
  if (typeof request.body !== "string") return next();
  try {
    JSON.parse(request.body);
  } catch {
    return response.status(400).json({ error: "Malformed request body." });
  }
  next();
});

if (!!process.env.ENABLE_HTTPS) {
  bootSSL(app, process.env.SERVER_PORT || 3001);
} else {
  require("@mintplex-labs/express-ws").default(app); // load WebSockets in non-SSL mode.
}

app.use("/api", apiRouter);
systemEndpoints(apiRouter);
extensionEndpoints(apiRouter);
workspaceEndpoints(apiRouter);
workspaceThreadEndpoints(apiRouter);
chatEndpoints(apiRouter);
adminEndpoints(apiRouter);
inviteEndpoints(apiRouter);
embedManagementEndpoints(apiRouter);
utilEndpoints(apiRouter);
documentEndpoints(apiRouter);
agentWebsocket(apiRouter);
experimentalEndpoints(apiRouter);
developerEndpoints(app, apiRouter);
communityHubEndpoints(apiRouter);
agentFlowEndpoints(apiRouter);
mcpServersEndpoints(apiRouter);
mobileEndpoints(apiRouter);
audioEndpoints(apiRouter);
webPushEndpoints(apiRouter);

// Externally facing embedder endpoints
embeddedEndpoints(apiRouter);

// Externally facing browser extension endpoints
browserExtensionEndpoints(apiRouter);

if (process.env.NODE_ENV !== "development") {
  const { MetaGenerator } = require("./utils/boot/MetaGenerator");
  const IndexPage = new MetaGenerator();

  app.use(
    express.static(path.resolve(__dirname, "public"), {
      extensions: ["js"],
      setHeaders: (res) => {
        // Disable I-framing of entire site UI
        res.removeHeader("X-Powered-By");
        res.setHeader("X-Frame-Options", "DENY");
      },
    })
  );

  app.get("/robots.txt", function (_, response) {
    response.type("text/plain");
    response.send("User-agent: *\nDisallow: /").end();
  });

  app.get("/manifest.json", async function (_, response) {
    IndexPage.generateManifest(response);
    return;
  });

  app.use("/", function (_, response) {
    IndexPage.generate(response);
    return;
  });
} else {
  // Debug route for development connections to vectorDBs
  apiRouter.post("/v/:command", async (request, response) => {
    try {
      const VectorDb = getVectorDbClass();
      const { command } = request.params;
      if (!Object.getOwnPropertyNames(VectorDb).includes(command)) {
        response.status(500).json({
          message: "invalid interface command",
          commands: Object.getOwnPropertyNames(VectorDb),
        });
        return;
      }

      try {
        const body = reqBody(request);
        const resBody = await VectorDb[command](body);
        response.status(200).json({ ...resBody });
      } catch (e) {
        // console.error(e)
        console.error(JSON.stringify(e));
        response.status(500).json({ error: e.message });
      }
      return;
    } catch (e) {
      console.error(e.message, e);
      response.sendStatus(500).end();
    }
  });
}

app.all("*", function (_, response) {
  response.sendStatus(404);
});

// In non-https mode we need to boot at the end since the server has not yet
// started and is `.listen`ing.
if (!process.env.ENABLE_HTTPS) bootHTTP(app, process.env.SERVER_PORT || 3001);
