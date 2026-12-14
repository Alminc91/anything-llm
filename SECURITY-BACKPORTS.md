# Übernommene Upstream-Sicherheitsfixes

Die Version in `package.json` bleibt 1.11.0. Diese Liste zeigt, welche Sicherheitsfixes aus AnythingLLM (Upstream) der Fork trotzdem trägt. Grundlage ist der Sicherheitsabgleich vom 13.12.2026 (Paket UP-01a): Fork-Stand `f297987c5` (Release 8.3), Upstream-Stand `53ac2230e` (v1.21.0 + 12).

Jeder übernommene Fix ist ein eigener Commit, der den Upstream-Hash in der Nachricht nennt. Prüfen: `git log --grep=<upstream-hash>`.

Advisory-Kennungen stammen aus der Nachricht des Upstream-Commits. Mit ¹ markierte Kennungen stehen dort nicht; Quelle ist die Spezifikation UP-01a (GHSA) bzw. die Meldung eines Dritten (CVE).

## Übernommene Fixes

| Advisory oder CVE | Upstream-Commit | Fork-Commit | Kurzbeschreibung |
|---|---|---|---|
| CVE-2026-24477 ¹ | `3af21aea0` | bereits enthalten, Upstream `3af21aea0` | API-Schlüssel von Qdrant und Weaviate werden in den Systemeinstellungen nur noch als gesetzt oder nicht gesetzt gemeldet. Enthalten seit Upstream-Version v1.11.0, auf der der Fork aufsetzt. |
| GHSA-rrmw-2j6x-4mf2 ¹ | `9e2d144dc` | `13d9656e0` | Gestreamte Antwort (PromptReply) wird mit DOMPurify bereinigt, bevor sie als HTML erscheint. |
| GHSA-jwjx-mw2p-5wc7 | `334ce052f` | `41e2f85dc` | SQL-Agent: Tabellenname, Datenbank und Schema als Parameter statt per String-Verkettung. |
| GHSA-wfq3-65gm-3g2p | `732eac6fa` | `e310cac41` | Manager lesen und schreiben in den Systemeinstellungen nur die für sie freigegebenen Felder, keine SQL-Zugangsdaten. |
| GHSA-p5rf-8p88-979c | `f2030343d` | `8d10e40f0` | Löschen geparster Chat-Anhänge nur für eigene Dateien im eigenen Workspace. |
| GHSA-2qmm-82f7-8qj5 | `7908c1037` | `1bc58d615` | Chat-Bewertung prüft den Besitzer des Chats. |
| GHSA-7754-8jcc-2rg3 | `a20744909` | `b96e663eb` | Browser-Erweiterung: Schlüssel gelöschter oder gesperrter Nutzer werden abgewiesen. |
| GHSA-rh66-4w74-cf4m | `6a492f038` | `89b9c0820` | Import von Community-Hub-Plugins prüft die Pfade der ZIP-Einträge (Zip Slip). |
| k. A. | `3444b9b0a` | `d20384fb7` | Agent-Flows: Pfadprüfung beim Laden, Speichern und Löschen. |
| k. A. | `f5fa03f47` | `ec3a775df` | Markdown-Renderer maskiert `src`, `alt` und `href`; Diagrammbeschriftungen laufen über DOMPurify. |
| GHSA-jwqg-jfg3-x5vv | `4f3f77119` | `404078aa7` | Sprachausgabe (`tts`) nur für eigene Chats. |
| GHSA-h349-hp2v-8rhw | `9d714f95c` | `56123ba90` | Beim Wechsel in den Mehrbenutzermodus werden Mobilgeräte ohne Nutzer dem Admin zugeordnet. |
| k. A. | `ef06f33c6` | `a479926b3` | Collector weist wörtliche IPv4-Adressen 169.x.x.x im Link ab (u. a. 169.254.169.254); Hostnamen, IPv6-Schreibweisen und Weiterleitungen werden nicht geprüft, laut Upstream kein Sicherheitsmerkmal. |
| k. A. | `c0e941488` | `034f43748` | `DISABLE_SWAGGER_DOCS` bleibt beim Speichern der Einstellungen in der `.env` erhalten. |
| k. A. | `0002d229d` | `969faaa2a` | `isWithin` löst Pfade selbst auf und erkennt Windows-Trenner. |
| k. A. | `0f42baade` | `1e0a9158d` | Schalter `EMBED_REQUIRE_ALLOWLIST` sperrt Embeds ohne Allowlist (eingebaut, standardmäßig nicht gesetzt). |
| k. A. | `a9e3c0585` | `dfbc6a450` | Thread-Suche in der Middleware an den geprüften Workspace gebunden. |
| GHSA-r872-gr59-vf5w | `34a42a33e` | `e232c5eba` | Einbetten geparster Chat-Dateien an Nutzer und Workspace gebunden. |
| k. A. | `9dbc31b55` | `faf250c18` | Folgefix zu `0f42baade`: verdrehte Bedingung des Allowlist-Schalters korrigiert. |
| GHSA-p9pj-g2fw-q567 | `8eca0f59f` | `379886f27` | Startfragen und Bild eines Workspaces nur für Mitglieder. |
| CVE-2026-72917 ¹, GHSA-vv8w-wg6r-hq56 | `61766d06b` | `bd6bb8d3d` | Kontowiederherstellung: zwei Varianten desselben Codes zählen nicht doppelt. |
| GHSA-mc74-6fj4-gwxx | `b6e1386a6` | `ee5260246` | Agent-Plugins: `handler.js` wird nur innerhalb des Plugin-Ordners geladen (`hubId`). |
| k. A. | `20f6d3546` | `5f1d1b557` | Crawl mit Tiefe bleibt auf Origin und Pfadsegment der Startseite. |
| k. A. | `cc33b05c8` | `60b1c894f` | Passwortfelder: Anzeigen beim Gedrückthalten, Passwort aus lauter Sternchen wird abgewiesen. Sinngemäß übernommen (F5). |
| GHSA-rh3m-xv7m-9jhf | `6dff9d71a` | `0953ef9d4` | Meta-Titel und Favicon werden in der erzeugten `index.html` maskiert. |
| k. A. | `7a8e18451` | `ee378ab82` | Verlauf der Systemprompts nur für admin und manager. |
| k. A. | `7383d730a` | `d46db0c81` | Embed-API nimmt `allowlist_domains` auch als Array; eine bestehende Allowlist wird nicht mehr gelöscht. |
| GHSA-8wh8-3v68-whwj | `08ff2c733` | `ed8e16fd1` | Embed-Chats lösen keine Nutzeridentität aus der Anfrage in den Systemprompt auf. |
| GHSA-3f4c-xj8r-h4cr | `37b332097` | `0c3e83603` | Dokumentpfade, die roh aus dem Dokumentenordner führen, werden abgewiesen; Lesen angehefteter Dokumente und Schreiben des Live-Sync prüfen den Pfad erneut. |
| k. A. | `ec6dada82` | `2b80794c9` | Ein nicht lesbarer WebSocket-Frame des Agenten wird ignoriert und beendet den Server nicht mehr. |
| k. A. | `dee82c8d8` | `d8cf67cd2` | Allowlist-Einträge werden als Browser-Origins verglichen. |
| CVE-2026-21484 ¹, GHSA-47vr-w3vm-69ch ¹ | `033930f18` | `af6b543c9` | Gleiche Fehlermeldung und gleiche Laufzeit bei unbekanntem Benutzernamen und falschem Passwort. |
| GHSA-qmjm-qjhp-qfm7 | `c729bf480` | `a4bf277c2` | Größe der Anfrage-Bodies begrenzt (Absturz durch großen Body an das Widget). |
| GHSA-qvjg-9pm4-r683 | `efcfe0314` | `c99a9fe94` | CSV-Export der Chats (Workspace und Widget) setzt vor Zellen, die mit `=`, `+`, `-`, `@`, Tabulator oder Wagenrücklauf beginnen, ein Hochkomma. Wie bei Upstream gilt das auch für den Platzhalter der Spalte Bewertung: Ein Chat ohne Bewertung steht im CSV als `'--` (Entscheidung D11). |
| k. A. | `f1c3f53c9` | `db7b31194` | Fehlermeldungen der Websuche enthalten keine Teile des API-Schlüssels mehr. |
| k. A. | `85c7b5235` | `c24ab5d8c` | Verlauf und Löschen im Widget prüfen Aktivierung, Allowlist und Sitzungs-ID. |
| GHSA-mjm6-6m2m-gjqj | `e495cd26d` | `194a0c627` | Uploads landen im Collector-Hotdir unter eindeutigen Namen; Name, Titel und `docpath` der Dokumente bleiben. |
| k. A. | `c09740cab` | `156b5ff1a` | Schalter `DISABLE_METRICS_ENDPOINT` für `/api/utils/metrics`. |
| k. A. | `101fc04ed` | `0aa95f327` | Schlüssel der Browser-Erweiterung gelten nur, solange der Besitzer admin oder manager ist. |
| k. A. | `996775aca` | `287b22b89` | Agent-Invocation prüft beim Verbinden Nutzer, Sperre und Zugang zum Workspace. |
| k. A. | `2b45f643a` | `4df928c5c` | `X-Frame-Options: DENY` auch auf den erzeugten SPA-Seiten. |
| k. A. | `d71370aff` | `8babd8dfd` | Keine Passwort-Wiederherstellung für gesperrte Nutzer. |
| k. A. | `fac28d042` | `f5fada821` | Schlüsselliste der Browser-Erweiterung zeigt vom Besitzer nur `id`, `username` und `role`. |
| k. A. | `56d4d8319` | `586a8fe60` | Admin-Endpunkte ändern den Nutzer mit der geprüften ID (keine Umdeutung von IDs wie `1e1`). |
| k. A. | `0448b8357` | `2165c0907` | Standardgrenze für Anfrage-Bodies unter der Zeichenkettengrenze von V8. |
| k. A. | `bcc3601d9` | `e397b982d` | Fetch-Rückfall des Collectors mit Prüfung des Content-Type, Größen- und Zeitgrenze. |
| k. A. | `e3f95ac35` | `8f52179b6` | Fehlgeschlagene Anmeldung im Mehrbenutzermodus antwortet mit 401. |

## Fork-eigene Gegenstücke

Dieselben Lücken an Stellen, die es nur im Fork gibt (F1 bis F5), dazu Härtungen und Korrekturen aus der Prüfung des Pakets (K1 bis K7). Diese Commits nennen keinen Upstream-Hash (außer F5).

| Nr. | Fork-Commit | Kurzbeschreibung |
|---|---|---|
| F1 | `d47a241c0` | `GET /workspace/:slug/tts-stream/:chatId` liefert die Sprachausgabe nur für eigene Chats, wie `tts`. |
| F2 | `fbb246fa0` | Die Zugangsprüfung aus `85c7b5235` (Aktivierung, Allowlist, Sitzungs-ID als UUID) gilt auch für Konversationsliste und Bewertung des Widgets. |
| F3 | `9912fc48f` | `/api/utils/metrics` liefert ohne Anmeldung nur noch `{ online: true }`. |
| F4 | `599f18151` | `setup-complete` liefert ohne Anmeldung keine Basis-Adressen, keinen Speicherpfad und keine Modellnamen mehr. |
| F5 | `60b1c894f` | Passwort-Eingabefelder aus `cc33b05c8` in den bestehenden Dialogen des Forks; der Upstream-Umbau auf `lib/Modal` ist nicht übernommen. |
| K1 | `b2cd7104a` | Seite der Ersteinrichtung: Instanz- und Admin-Passwort mit Auge zum Gedrückthalten, wie in `cc33b05c8` (Ergänzung zu F5). |
| K2 | `094cfa138` | Ein ausgeblendeter, aber aktiver Menüpunkt der Einstellungen führt nicht mehr zur Fehlerseite (`/settings/security` im Mehrbenutzermodus); die Referenz wird wie im Upstream-Stand geprüft. |
| K3 | `47e796f7e` | Die Meldung nach dem Chat-Export nennt das Format (Platzhalter `{{format}}` in de und en). |
| K4 | `ce3666f9f` | Das Image belegt die Zeitzone mit `TZ=Europe/Berlin` vor; ein Wert aus der Umgebung des Containers hat Vorrang. |
| K5 | `49bfd38fd` | Text-Bodies (`text/plain`) mit ungültigem JSON werden zentral mit 400 abgewiesen, statt in der Route den Serverprozess zu beenden. Gültige Text-Bodies erreichen die Route unverändert. |
| K6 | `9badcf1a5` | Ein Upload mit einem Dateinamen nur aus Leerraum endet mit der Fehlerantwort des Uploads statt mit dem Ende des Serverprozesses. |
| K7 | `20cfdcf64` | Mehrfache Schrägstriche im Pfad werden vor den Parsern zusammengefasst; die 1-MB-Grenze der Widget-Routen gilt damit für jede Schreibweise des Pfads. Die Query bleibt unverändert. |

## Zurückgestellt

Nicht Teil dieses Pakets.

| Upstream-Commit | Upstream-Titel | Grund |
|---|---|---|
| `e4a5ae93e` | Chore/Maint: Bump Node from 18 to 24 LTS (#6893) | Node.js 24: eigenes Paket mit vollem Build und Test (native Module, Prisma 6.14). |
| `eb4e7ca1f` | Add scopes to developer API keys (#7227) | Eingeschränkte API-Schlüssel: großes Feature mit Migration, hängt an der Rechte-Registry (`0aa6b8398`); kommt mit dem Merge. |
| `61298c1c8` | fix: regenerate and edit should still count toward daily message limit (#6785) | Tageslimit bei Neu-Generieren: greift in die Chat-Zeilen ein, an denen Kontingent und Zählerbuch hängen; UP-06. |
| `b8c8aafa9` | fix: enforce daily message limit on agent session follow-ups (#6918) | Tageslimit in Agent-Sitzungen: Kontingentlogik des Agenten; UP-06. |
| `da6685510` | Fix JSON body corruption when agent flow variables contain quotes (#6402) | JSON-Body der Agent-Flows: ändert das Verhalten des API-Call-Blocks; mit eigenem Flow-Test in UP-01b. |
| `73534f40f` | fix: end JSON body strings at a quote after an escaped backslash in agent flows (#7018) | Folgefix zu `da6685510`, gehört dazu; UP-01b. |

## Bewusst nicht übernommen (kein Teil der Sicherheitsprüfung)

Upstream-Korrekturen an Nachbarzeilen eines übernommenen Fixes. Sie beheben Funktionsfehler, keine Lücke, und bleiben deshalb draußen.

| Upstream-Commit | Upstream-Titel | Grund |
|---|---|---|
| `52ee9c9e2` | fix: report a failed password update instead of always answering success (#6245) | Nachbarzeilen der Sternchen-Prüfung in `/system/update-password` (Passwort einer Instanz ohne Mehrbenutzermodus). Der Endpunkt antwortet im Mehrbenutzermodus sofort mit 401; die Korrektur betrifft nur den Betrieb ohne Mehrbenutzermodus. |
| `30a78124f` | fix: save turning password protection off so it survives a restart (#6562) | Gleicher Endpunkt, gleicher Grund: Das Abschalten des Passwortschutzes wird nicht in die `.env` geschrieben, das betrifft nur Instanzen ohne Mehrbenutzermodus. |

## Nicht anwendbar

Grund für alle Zeilen: Die betroffene Funktion fehlt im Fork; der Fix kommt mit dem Merge der Upstream-Version.

| Upstream-Commit | Advisory | Upstream-Titel |
|---|---|---|
| `21ce03087` | GHSA-vjrp-43mm-j7vw | apply refactor for recursive copy-file with symlinks: GHSA-vjrp-43mm-j7vw |
| `d3510d8bd` | GHSA-vjrp-43mm-j7vw | norm symlink fix from GHSA-vjrp-43mm-j7vw to directories. resolves #5642 |
| `94ed62d32` | GHSA-6hrp-7mw6-8v59 | fix for GHSA-6hrp-7mw6-8v59 |
| `44e9de0a3` | k. A. | gate mid-session agent tool toggle to admins in multi-user mode |
| `cf2f51a4c` | k. A. | disable tool in MUM if previously enabled, ask before creation of job for security/peace of mind |
| `4f9d7bf1a` | k. A. | bump to patched @mintplex-labs/mdpdf pkg |
| `d6e7a8be6` | GHSA-p9pc-ccw4-fxc5 | Patch GHSA-p9pc-ccw4-fxc5 |
| `415e554ea` | k. A. | fix: export only the chats the chat window shows (#6452) |
| `5bf112113` | k. A. | fix: include email body/recipients and job prompt in tool approval requests (#6732) |
| `14fdff33b` | k. A. | fix: preserve daily message quota when deleting threads (#6814) |
| `e2160b00e` | k. A. | fix: keep static agent flow variables out of flow results and status messages (#6950) |
| `739464fde` | k. A. | fix: compare filesystem agent paths case-insensitively on Windows (#6953) |
| `055b30e4a` | k. A. | fix: prevent infinite recursion when copying directory into its own's (#6934) |
| `9a3aa120b` | k. A. | fix: escape and shorten Telegram tool approval prompts (#6987) |
| `d7798ce75` | k. A. | fix: escape workspace and thread names in the Telegram /status and /history messages (#7054) |
| `db06c9e53` | k. A. | fix: escape double quotes in Telegram link hrefs (#7095) |
| `758a77fa8` | k. A. | fix: cap pending agent invocation caches (#7122) |
| `1626d971c` | k. A. | fix: guard image downloads in the PDF, DOCX and PPTX file tools (#7143) |
| `7e30580e8` | k. A. | Agent skill availability: documents everywhere, cloud runtime gates |
| `5fc2b0a06` | k. A. | fix(api): tighten role checks for scoped api keys (#7589) |
| `2def9388f` | k. A. | fix: match document search terms literally instead of as regular expressions (#6268). Die ripgrep-Dokumentsuche (`_rgFileSearch`) fehlt im Fork. |

## Betriebshinweis

`EMBED_REQUIRE_ALLOWLIST` greift bei jedem gesetzten Wert, auch bei `false` oder einem leeren Wert: Geprüft wird nur, ob die Variable gesetzt ist (Verhalten von Upstream). Ist sie gesetzt, antworten Embeds ohne Allowlist nicht mehr. Standardmäßig ist sie nicht gesetzt; zum Abschalten die Zeile entfernen, nicht auf `false` setzen.
