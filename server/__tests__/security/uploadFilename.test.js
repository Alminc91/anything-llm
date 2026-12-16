/* eslint-env jest, node */
// UP-01a, Fixliste 8.4-rc2 K6: Ein Upload mit einem Dateinamen nur aus
// Leerraum beendet den Serverprozess nicht mehr.
//
// Die fünf Speicher in utils/files/multer.js bilden den Dateinamen mit
// normalizePath. Das wirft „Invalid path.“, wenn vom Namen nach trim() nichts
// bleibt. multer ruft den filename-Callback ohne try/catch auf; der Fehler
// stieg bis in den Datenstrom der Anfrage auf und beendete den Prozess.
// Jetzt geht er an cb(err), und die Anfrage endet mit der vorhandenen
// Fehlerantwort des Upload-Handlers (500, „Invalid file upload. …“).
//
// Geprüft werden die echten Upload-Handler hinter Express über HTTP an
// 127.0.0.1. Die Speicherorte liegen unter .test-storage: STORAGE_DIR zeigt
// wie in hotdirUniqueNames.test.js auf <.test-storage>/server/storage.
const path = require("path");
const TEST_STORAGE_ROOT = process.env.STORAGE_DIR;
process.env.STORAGE_DIR = path.join(TEST_STORAGE_ROOT, "server", "storage");

const fs = require("fs");
const express = require("express");
const {
  handleFileUpload,
  handleAPIFileUpload,
  handleAssetUpload,
  handlePfpUpload,
  handleEmbedLogoUpload,
} = require("../../utils/files/multer");

// Name, Handler, Feldname des Formulars
const STORAGES = [
  ["handleFileUpload", handleFileUpload, "file"],
  ["handleAPIFileUpload", handleAPIFileUpload, "file"],
  ["handleAssetUpload", handleAssetUpload, "logo"],
  ["handlePfpUpload", handlePfpUpload, "file"],
  ["handleEmbedLogoUpload", handleEmbedLogoUpload, "logo"],
];

const written = [];
let server;
let baseUrl;
beforeAll(async () => {
  const app = express();
  for (const [name, handler] of STORAGES)
    app.post(`/upload/${name}`, handler, (request, response) => {
      written.push(request.file.path);
      response.status(200).json({ filename: request.file.filename });
    });
  app.get("/ping", (_, response) =>
    response.status(200).json({ online: true })
  );
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});
afterAll(async () => {
  for (const file of written) fs.rmSync(file, { force: true });
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  process.env.STORAGE_DIR = TEST_STORAGE_ROOT;
});

/** Lädt ein kleines PNG unter `filename` hoch. */
async function upload(name, field, filename) {
  const form = new FormData();
  form.append(
    field,
    new Blob([Buffer.from("89504e470d0a1a0a", "hex")], { type: "image/png" }),
    filename
  );
  const response = await fetch(`${baseUrl}/upload/${name}`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(4_000),
  });
  return { status: response.status, body: await response.json() };
}

describe.each(STORAGES)("%s", (name, _handler, field) => {
  test("dateiname_leerraum: Fehlerantwort, der Server läuft weiter", async () => {
    const response = await upload(name, field, " ");
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      error: "Invalid file upload. Invalid path.",
    });

    const ping = await fetch(`${baseUrl}/ping`);
    expect(ping.status).toBe(200);
  });

  test("dateiname_normal: Upload wie bisher", async () => {
    const response = await upload(name, field, "kursbild.png");
    expect(response.status).toBe(200);
    expect(response.body.filename).toMatch(/kursbild\.png$|\.png$/);
  });
});
