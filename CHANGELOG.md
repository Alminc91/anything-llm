# Changelog - AnythingLLM (Kufer Fork)

Alle wichtigen Änderungen am AnythingLLM Server werden hier dokumentiert.

## [Unreleased]

### Kategorieregel: höchstens 1 Kategorieseite unter den Quellen (KIE-619, 2026-12-16)

- **Anlass:** Kursübersichten belegten oft mehrere Quellenplätze. Der Übersichts-Deckel der Auswahlstufe greift erst ab 3 Kursen mit Score ≥ 0,3; am 14.12.2026 hatten von 643 Fragen 172 trotzdem mindestens 2 Kategorieseiten unter 4 Quellen.
- **Regel:** Nach der Auswahlstufe bleibt höchstens 1 Kategorieseite (Kursübersicht oder Kurssuche nach dem Titel). Überzählige weichen den nächstbesten Kursen oder Infoseiten in Reranker-Folge, auch hinter dem Pool von 12. Ersatz ist nie eine andere Kategorieseite, nie eine Lehrkräfte-Seite und nie ein eigener Wissenstext (`bamf_…`, `wissensmodul`); Ähnlichkeitsschwelle und Filter gelten wie für jeden Treffer. Fehlt Ersatz, bleibt die Kategorieseite. Die Zahl der Dokumente ändert sich nie.
- **Lehrkräfte-Seiten** (Dozentenprofile und Listen) zählen nicht als Kategorieseite und bleiben stehen (D3), außer ihr Titel enthält `kategorie` (Fortbildungen für Lehrkräfte, D4); für die Infoplätze ändert sich nichts.
- **Messung (15.12.2026, 643 Fragen, blind bewertet):** Regel zusammen mit 6 statt 4 Quellen: richtig 59 → 63 %, falsch 8 → 6 %. Die 6 Quellen sind die Workspace-Einstellung `topN` und gehören nicht zu dieser Änderung.
- **Kosten:** kein weiterer Aufruf. Der Reranker bewertet dieselben Kandidaten wie vorher und gibt sie jetzt alle zurück.
- **Infoplätze (KIE-606):** aufgefüllt wird weiter auf 2 Infoseiten, gezählt nach der Kategorieregel.
- **Aktiv** nur mit eingeschalteter Auswahlstufe (Setting `course_selection`, Tabelle mit Kursdaten) in den Modi `rerank` und `hybrid_rerank`.
- Env `COURSE_SELECTION_MAX_CATEGORY` (Standard `1`, ganze Zahl ab 0; `0` = aus, Auswahl, Reranker-Aufruf und Suchspur wie vorher, Rückweg ohne Neubau); ungültige Werte → Standard mit einmaligem Hinweis `[Auswahlstufe]`. Search-Trace: neu `selection.categoryCap`, Tauschgrund `kategorie`, `rule` endet auf `-kategorie1`; je Suche mit überzähligen Kategorieseiten eine Log-Zeile nur mit Zahlen. Beschreibung in `server/HYBRID_SEARCH_RERANKER.md`, Abschnitt 3f, Punkt 6.
- Keine Schemaänderung, keine Migration, kein neuer Endpunkt.
- Tests: `contextSelection.test.js` (Regel, Stellgröße, Zufallspools), `selectionPaths.test.js` (beide Reranker-Modi mit echter LanceDB-Tabelle, mit `0` Snapshots aus dem Stand davor), `infoSlotsSearch.test.js` (Zählung der Infoplätze).

### Infoplätze: bis zu 2 echte Infoseiten zur Originalfrage (KIE-606, 2026-12-14)

- **Anlass:** „Öffnungszeiten“ nach einer Yoga-Frage sucht der Server als „Öffnungszeiten für Yoga-Kurse“, die Kontaktseite kam nicht an (Bludenz); bei Mainz fehlte so die AGB-Seite, und das Modell erfand Rücktrittsfristen.
- **Regel:** Enthält die Auswahl einer Widget-Antwort weniger als 2 echte Infoseiten, hängt der Server bis dahin welche an, gefunden mit der Originalfrage des Besuchers (Reranker-Score ≥ 0,02, Pool 50). Kurse, Übersichten, Kurssuche- und Lehrkräfte-Seiten sowie eigene Wissenstexte (`bamf_…`, `wissensmodul`) kommen nie auf einen Infoplatz.
- **Unverändert:** Die heutige Auswahl bleibt Dokument für Dokument gleich, der Zusatz steht dahinter (eigenes Feld `infoSources` von `performSimilaritySearch`, nur mit dem neuen Parameter `infoQuery`). Gespeichert wird er mit `infoSlot: true`; der Rückgriff späterer Antworten überspringt ihn. Kurskarten, `[CONTEXT n]`, Kategorieketten und Link-Prüfer wie vorher. Workspace-Chat, API, OpenAI-kompatibler Chat, Vektorsuche-API und Agenten übergeben `infoQuery` nicht.
- **Kosten:** kein LLM-Aufruf. Ist die Suchfrage die Originalfrage und kein Metadatenfilter aktiv, bleibt es bei einer Einbettung und einem Reranker-Aufruf; sonst läuft eine zweite Suche parallel. Fehler, mehr als 3 s oder fehlende Reranker-Scores: Antwort wie ohne Zusatz, eine Log-Zeile ohne Fragetext.
- **Aktiv** nur im Modus `hybrid_rerank` mit eingeschalteter Auswahlstufe (Setting `course_selection`, Tabelle mit Kursdaten).
- Env `INFO_SLOTS` (Standard `2`, ganze Zahl 0 bis 2; `0` = aus, Ergebnis wie 8.3, Rückweg ohne Neubau) und `INFO_SLOTS_MIN_SCORE` (Standard `0.02`, 0 bis 1); ungültige Werte → Standard mit einmaligem Hinweis `[Auswahlstufe]`. Search-Trace: neuer Block `infoSlots`. Beschreibung in `server/HYBRID_SEARCH_RERANKER.md`, Abschnitt 3h.
- Keine Schemaänderung, keine Migration, kein neuer Endpunkt.
- Tests: `infoSlots.test.js` (Einordnung, Auswahl, Stellgrößen), `infoSlotsSearch.test.js` (Suche mit echter LanceDB-Tabelle, Aufrufzahlen, Fehlerfälle, Suchspur), `embedStreamInfoSlots.test.js` (Widget, Rückgriff, Speichern, Kurskarten).

### Große Anfragen mit `priority` an vLLM (priority-chatbot, 2026-12-03, Regel nur Eingabe 2026-12-04)

- **Anlass:** Das KI-RZ hat auf Chat1 Priority Scheduling eingeschaltet und bittet, große oder nicht-interaktive Anfragen mit `priority: 10` zu schicken; kurze Chat-Anfragen ohne Feld (Standard 0) behalten Vorrang. vLLM bearbeitet kleinere Werte zuerst.
- **Neue Variable `GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY`:** ganze Zahl von −1000 bis 1000 (Leerzeichen am Rand egal), für die Flotte `10`. Ohne Variable, leer, `0` oder ungültig schickt keine Anfrage `priority`, der Body bleibt wie bisher. Ein ungültiger Wert erzeugt einmal je Prozess die Warnung `[LargeRequestPriority] GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY has an invalid value and is ignored. …` ohne den Wert. Die Variable übersteht das Neuschreiben der `.env` (`protectedKeys`).
- **Regel „groß“** (ein Helfer `server/utils/helpers/largeRequestPriority.js`, an den tatsächlich gesendeten Nachrichten): mehr als 50.000 Zeichen Text in allen Nachrichten (Strings und Textteile, Bilder zählen nicht). Die Zeichengrenze (D10, D10c) ist gemessen: Deutsche Texte haben auf Chat1 3,15 bis 3,40 Zeichen je Gemma-Token; Kurstext mit 50.000 Zeichen hatte in der Nachmessung 16.309 Token, mit 49.000 Zeichen 15.985. Gewünscht sind etwa 16k bis 17k Token; der Faustwert von 60.000 Zeichen läge bei etwa 19k. Nur große Anfragen tragen `priority` mit dem Wert der Variablen; kleine schicken kein Feld.
- **`max_tokens` zählt nicht** (Fassung 3, D11): vLLM reserviert für `max_tokens` nichts, andere Anfragen bremst vor allem das Einlesen langer Eingaben (Prefill). AnythingLLM setzt `max_tokens` für alle Anfragen gleich (`GENERIC_OPEN_AI_MAX_TOKENS`), der Wert sagt also nichts über die einzelne Anfrage. Die frühere Teilregel „`max_tokens` über 1500“ und die Konstante `LARGE_REQUEST_MAX_TOKENS` sind entfernt; der Helfer bekommt nur noch die Nachrichten.
- **Wo:** Provider `generic-openai` und `litellm` (global oder je Workspace), je an `getChatCompletion` und `streamGetChatCompletion` (Widget, Admin-Chat, Entwickler-API, Query-Rewriter, Filter-Erkennung, Teaser, Folgefragen), an den Agenten-Providern (Chat und Stream) und am LangChain-Weg der Agenten (Zusammenfassen, `summarize.js`). Andere Provider schicken nichts.
- **Folgen:** Auf allen Containern, auch mit `GENERIC_OPEN_AI_MAX_TOKENS` 8192 (`intern`, `entwicklung`), sind nur Anfragen mit mehr als 50.000 Zeichen Text groß. Das Widget der Flotte ist nur bei sehr großem Kontext groß.
- **Entwickler-API:** Ein `priority` im Body (flach am OpenAI-kompatiblen Endpunkt oder unter `llmOptions`) wird ignoriert; nur die Regel entscheidet. Die Erlaubnisliste bleibt unverändert.
- Unverändert: Nachrichten, Prompt-Cache-Präfix und alle übrigen Felder im Body (`max_tokens`, `top_p`, `reasoning_effort`, `chat_template_kwargs`, Thinking-Schalter). Keine Schemaänderung, keine Migration.
- Tests: `largeRequestPriority.test.js` (Regel, Werte, Warnung, Beispielzeile), `largeRequestPriorityProviders.test.js` (LLM-Provider, andere Provider), `largeRequestPriorityAgents.test.js` (Agenten, LangChain, `summarize.js`), `largeRequestPriorityEmbed.test.js` (Widget-Pfad mit echtem Rewriter und Filter), `largeRequestPriorityApi.test.js` (Entwickler-API), `dumpENV.test.js`.

### 8.2.1: Ohne gültige Kategorie-Karte nur geprüfte Kategoriedaten (kategoriezeilen-ohne-karte, 2026-11-19)

- **Anlass:** Regression mit Prompt v3.6 auf entwicklung am 19.11.2026, Karte älter als 36 h: Das Modell nahm die ungeprüften Zeilen „Kategorie-Link:“ aus dem Kontext und erfand eine Kurszahl, 43 von 124 Kategoriezeilen mit Zahl („Alle 1 Kurse in …“). Betroffen sind Kunden ohne Kartenübergabe und jeder Kunde, dessen Karte veraltet.
- **Kontext:** Ohne gültige Karte (kein Wert, verworfen, älter als 36 h, mehr als 1 h in der Zukunft) entfernt der Server im Kopfblock jedes Kontexttexts dieselben Zeilen, die er mit Karte durch die Kette „Kategorie-Ebene d: …“ ersetzt: `Kategorie-Link-Titel:`, `Kategorie-Link:`, `Bereich-Link-Titel:`, `Bereich-Link:`. Alle übrigen Zeilen bleiben bytegleich und in derselben Reihenfolge (auch `Kategoriepfad:`, `Kurs-Link:`, `Kursnummer:`); Zeilen in der Beschreibung und gecrawlte Seiten bleiben unverändert. Wirkt im Widget, im Workspace-Chat und im API-Chat (`chatSync`, `streamChat`), den Aufrufern von `buildChainedContext`. Der OpenAI-kompatible Endpunkt (`openaiCompatible.js`) und der Agenten-Speicher (`agents/aibitat/plugins/memory.js`) bauen ihren Kontext ohne `buildChainedContext` und reichen die Zeilen weiter an das Modell, mit und ohne Karte (Folgepunkt, in 8.2.1 nicht geändert). Nach Prompt v3.6 steht ohne passende Zeile „Kategorie-Ebene“ keine Kategoriezeile in der Antwort.
- **Link-Prüfer im Widget:** Ohne gültige Karte läuft der Prüfer (`createOverviewLinkGuard` mit `OverviewLinkFilter`) mit leerer Knotenmenge statt gar nicht. Kurs-Links als Übersichtslink und Übersichtslinks mit einer Adresse, die in keiner geprüften Quelle steht, entfallen; zu einer bekannten Adresse fällt die Kurszahl im Linktext weg („[Alle 1 Kurse in Englisch](…)“ wird „[Alle Kurse in Englisch](…)“). Anlass: 11 von 66 erfundenen Zahlen-Links der Messung kamen aus `source:` gecrawlter Kategorieseiten oder hatten eine zusammengesetzte Adresse. Stream, Antwort ohne Streaming und gespeicherter Text entscheiden gleich.
- **Eigene Einleitung ohne Link (r1, F02):** Entfällt der Link hinter einer eigenen Einleitung des Modells (R6-D3, etwa „Weitere Angebote finden Sie hier: [Alle 120 Kurse in Digitales und Medien](…)“ mit einer Adresse in keiner Quelle), entfällt die ganze Zeile samt Zeilenende wie bei der Einleitung E29 ohne behaltenen Link. In 8.2 (mit Karte) und 8.2.1-rc1 blieb die Einleitung mit Doppelpunkt ohne Link stehen. Eine Regel mit und ohne gültige Karte; der Filter hält diese Zeile ohnehin bis zur Entscheidung.
- **Umsetzung:** `buildChainedContext` gibt ohne gültige Karte die leere Karte `EMPTY_MAP` zurück (gebaut wie jede Karte, ohne Knoten); Kette und Prüfer laufen unverändert mit ihr. `loadCategoryMap` liefert weiter `null`, die Karte wird weiter einmal je Anfrage gelesen.
- **Unverändert:** Mit gültiger Karte alles bytegleich wie vorher, bis auf die eigene Einleitung ohne Link (F02). Kurskarten-Modus: keine Karte gelesen, Kontext unverändert, kein Prüfer. Quellen (Zitate), Kurskarten und gespeicherter Verlauf behalten die Originaltexte. Keine Änderung an Prompt, Widget, Pipeline, Datenbank oder Endpunkten, keine Migration.
- **Abweichung von KIE-576 NAK-6** (Nutzerentscheidung 19.11.2026): „Ohne Karte bleibt alles wie vorher“ gilt nicht mehr.
- Tests: `embedCategoryChains.test.js` (Block 8.2.1: AK-1 bis AK-4, AK-7, NAK-1 bis NAK-3), `embedStreamCategoryChains.test.js` (Widget ohne gültige Karte mit den Beispielen der Messung und der eigenen Einleitung ohne Link, Stream und ohne Streaming), `embedOverviewLinks.test.js` (F02 mit leerer und gültiger Karte, jede Aufteilung in Token), `categoryChainsChatPaths.test.js` (Workspace- und API-Chat).

### Auswahlstufe: Kurse einer genannten Kursleitung nach Datum (Variante „Person“, 8.2.1, 2026-11-20)

- **Anlass:** Bei Fragen nach einer Kursleitung („Welche Kurse gibt Frau …?“) liegen deren Kurse beim Reranker oft mehr als 1,0 Log-Odds auseinander, weil das Thema die Bewertung prägt. Dann stand mit der Regel D10 (8.2) nicht der nächste Kurs der Kursleitung vorn; Blindbewertung 19.11.2026 bei Kursleitungsfragen 0 zu 5 schlechter als ohne D10.
- **Regel:** Nennt die Suchanfrage den Nachnamen einer Kursleitung, die mindestens 2 Kurse im Pool hat, und hält der Führende diesen Namen, sind dessen Kurse schon bis 1,5 Log-Odds unter ihm gleich relevant (statt 1,0). Spanne 0,02 und Boden 0,3 bleiben; ein Kurs einer anderen Person unter der Schwelle 1,0 wird übersprungen, statt die Suche zu beenden. Geprüft wird die Anfrage, die auch der Reranker bekommt, also nach dem Query Rewriter (D2): Folgefragen wie „Hat sie noch andere Kurse?“ tragen den Namen erst dort.
- **Erkennung** (wie gemessen, nur feste Ausdrücke): Kursleitung = Wert der ersten Zeile `Kursleitung:` im Text eines Kurses; leer (nie die Folgezeile) oder mit Doppelpunkt gilt als kein Name. Namen getrennt durch Komma, Semikolon, Schrägstrich, `&` oder „und“; Titel (Dr., Prof., Dipl., Mag., Frau, Herr, Herrn) fallen weg, ein Name braucht danach 2 Wörter, Nachname = letztes Wort (nur Buchstaben und Bindestrich, klein, NFKC). Treffer, wenn die Anfrage den Nachnamen als ganzes Wort ab 4 Zeichen nennt, bei Doppelnamen genügt ein Teil ab 4 Zeichen.
- **Messung 19.11.2026** (`issues/benchmark-8.2/person/`): bewertet 4,4 gegen 3,0 (8.2) und 3,1 (Regel vom 16.11.), zwei Bewerter, 7 Fragen mit anderer Liste, 5-mal besser, 2-mal gleich, nie schlechter. Echte Kursfragen: 1 von 178 greift, Liste gleich (Kursleitung dort je Kursnummer vorab nachgeschlagen, nicht aus dem Chunk im Pool gelesen); unabhängige Fragen und Kollisionswörter ohne Änderung; Hit@4 und genannte Titel unverändert.
- Env `COURSE_SELECTION_PERSON_LOGIT` (Standard `1.5`, endliche Zahl ab 0 mit Dezimalpunkt): `0` schaltet die Regel ganz ab (keine Erkennung, Ergebnis wie 8.2, Rückweg ohne Neubau); wirksam ist der größere Wert aus ihr und `COURSE_SELECTION_TIE_LOGIT` (D1); ungültige Werte (negativ, Text) → Standard mit einmaligem Hinweis `[Auswahlstufe]`; leer gilt als nicht gesetzt.
- Search-Trace: `rule` endet mit dem Wert, z. B. `stufe-span0.02-logit1-floor0.3-deckel1-person1.5`; neu `selection.person` mit `matched`, `courses` und `applied`, ohne Namen und ohne Fragetext. `selectContexts` nimmt die Option `query` und gibt `person` zurück (`keys`, `courses`, `applied`); beide Reranker-Pfade in `lance/index.js` reichen die Anfrage durch.
- Unverändert: Ohne Anfrage, ohne genannten Nachnamen, mit nur einem Kurs der Person oder mit `0` ist das Ergebnis gleich 8.2. Kein LLM-Aufruf, keine Schemaänderung, kein neuer Log-Eintrag.
- Tests: `contextSelectionPerson.test.js` (Erkennung, Stufenregel, Stellgröße, Anfrage fehlt oder ungültig, 10.000 Zeichen unter 50 ms, Parität mit der Messung auf 61 Fragen der Demodaten, Fixture `kursleitung_paritaet.json`), `selectionPerson.test.js` (beide Reranker-Pfade mit echter LanceDB-Tabelle, Suchspur ohne Namen).

### Query Rewriter: Folgefragen behalten ihr Thema (Variante E, Form E2, 2026-11-16)

- **Widget-Chat:** Der Rewriter sieht wie bisher die letzten 2 Runden des geladenen Verlaufs und zusätzlich die eine frühere Frage des Besuchers derselben Unterhaltung direkt davor (höchstens 1, auf 40 Wörter gekürzt, als „1. …“, unabhängig von `message_limit`) und sucht das Thema rückwärts durch sie (Nachrichtenform E2, D4). Grenze 1 (Nutzer 16.11., vorher 5, dann 2): nur die eine Frage vor den Runden, die das Antwortmodell sieht, denn darüber hinaus kennt es den Kontext nicht. Gemessen gleich gut wie 2, Wartezeit ohne messbaren Unterschied (Median 329 ms heute, 346 ms mit 1 Frage, 322 ms mit 2). Eine Konstante `EARLIER_QUESTIONS_MAX` gilt für die Kürzung, für die Abfrage und als Standard von `EmbedChats.earlierPrompts`. Gebunden an die Sitzung wie der Verlauf (KIE-505), nur sichtbare Zeilen, nur das Feld `prompt` (`EmbedChats.earlierPrompts`). Die Abfrage läuft nur, wenn der Rewriter tatsächlich umschreibt (nicht bei Schalter aus, erster Nachricht oder Fragen über der Wortgrenze).
- **Rewriter ohne Protokollzeilen (D3):** Die Antworten im Verlauf des Rewriters stehen ohne Kurskarten-Marker, Teaserzeilen und Folgefragen-Vorschläge, so wie gemessen. Das Antwortmodell bekommt sie weiter.
- **Neuer Prompt und eine Nachrichtenform für alle Aufrufer**, wörtlich die gemessenen (`issues/folgefragen-variante-e/prompt_e.txt`, Form E2). Workspace-, API- und OpenAI-kompatibler Chat geben keine früheren Fragen mit: bis zu 2 Runden wie bisher, ohne Block; Antworten im Rewriter-Verlauf jetzt mit normalisiertem Leerraum (Zeilenumbrüche werden Leerzeichen).
- **`QUERY_REWRITE_MAX_HISTORY`** zählt Runden im Block „Chat history“ und gilt nur als ganze Zahl ab 1; 0, negative Werte, Brüche oder Text ergeben den Standard 2 (bisher wurde ein negativer Wert zu einem unbegrenzten Verlauf).
- **OpenAI-kompatibler Chat (R8-L1):** Steht `content` im Verlauf als Liste von Inhaltsteilen, nimmt der Rewriter in beiden Rollen den Text der Teile vom Typ „text“ wie bei der letzten Nachricht (`extractTextContent`); Bilder und anderes fallen weg, statt als „[object Object]“ im Verlauf zu stehen. Zeichenketten unverändert.
- **Verlauf löschen im Widget** (`markHistoryInvalid`) nutzt dasselbe WHERE wie das Lesen des Verlaufs und der früheren Fragen (`_historyWhere`); Verhalten unverändert.
- Unverändert: Verlauf und Prompt des Antwortmodells, Metadatenfilter, gespeicherte Daten, Wortgrenze und Schalter (`shouldRewrite`). Keine Schemaänderung, keine Migration.
- Tests: `queryRewriterVarianteE.test.js` (Prompt und Form E2 byte-gleich zur Messung, Fixture `queryRewriteFormE2.json` aus `form_e2_referenz.py`; Zufallsabgleich `abgleich_form_e2.js` 400 von 400), `embedChatsEarlierPrompts.test.js` (echte SQLite-Datei: Sitzungsbindung, Invalidieren trifft dieselben Zeilen wie Lesen), `embedStreamEarlierQuestions.test.js` (Widget-Pfad: Form E2, ohne Protokollzeilen, keine Abfrage ohne Rewrite, Antwortmodell unverändert).

### Widget: Antwortsprache bei Nachrichten ohne Wörter (sprache-nur-nummer, 2026-11-16)

- **Anlass:** Besteht eine Widget-Nachricht nur aus einer Kursnummer (z. B. „I730112“), findet das Modell keine Sprache und rät. Flotte am 16.11.2026: Als erste Nachricht eines Gesprächs wurden 58 von 187 solcher Nachrichten englisch beantwortet.
- **Hinweis an der Nutzernachricht der Modellanfrage:** Enthält die Nachricht kein Wort, hängt der Server an die aktuelle Nachricht, die an das Modell geht (`userPrompt` an `compressMessages`), einen kurzen englischen Abschnitt „### Response Language (ACTIVE)“ an, abgesetzt durch zwei Zeilenumbrüche. Ohne frühere Nachricht des Besuchers mit Wörtern heißt er „Answer in German“, sonst „Answer in the language of the user's earlier messages in this conversation“. Wort: ein durch Leerraum getrenntes Stück mit mindestens einem Buchstaben (alle Schriften), für das eines gilt: keine Ziffer 0 bis 9, oder ein Zeichen einer Schrift ohne Wortabstände (Han, Hiragana, Katakana, Hangul, Thai, Lao, Khmer, Myanmar), oder mindestens 4 Buchstaben am Stück. Nachricht ohne Wörter: mindestens eine Ziffer und kein Wort (`XI41050`, `26W1001, 26W1002`, `12.12.`, `😀 123`, `abc123`, `TM3000`, `4M14`; nicht `Kurs XI41050`, `Nr. 123`, `课程 123`, `我想报名XI41050`, `コースXI41050`, `course123`, `Kurs123`, `Ok`). Kursnummern haben höchstens 3 Buchstaben am Stück und keine Zeichen dieser Schriften; im Zweifel gilt ein Stück als Wort, und es gibt keinen Hinweis.
- **Warum an der Nutzernachricht (D5):** In 8.2-rc5 stand der Hinweis am Ende des System-Prompts, also vor den Kurstexten, und das Modell überging ihn (live auf entwicklung 3 von 9 richtige Antwortsprachen). Messung am 16.11.2026 offline mit Chat1 und den echten Quellen: derselbe Wortlaut an der Nutzernachricht 9 von 9 (Nummer zuerst, nach deutscher und nach englischer Frage, je 3 Läufe). Der Wortlaut ist seit rc5 unverändert, nur die Stelle ist neu.
- **Unverändert:** Der System-Prompt ist für jede Nachricht byte-gleich, mit und ohne Hinweis, Karten an und aus; damit auch der gecachte Präfix. Für jede Nachricht mit Wörtern geht die Nachricht unverändert an das Modell. Der Hinweis steht nie im Verlauf, nie in der gespeicherten Nachricht und in keinem Chunk an das Widget; Query Rewriter, Filter-Erkennung, Suche mit Kursnummer-Erkennung und die Folgefragen-Regel (Folgefrage gleich der Nutzerfrage) bekommen die Nachricht ohne Hinweis. Workspace-Prompts bleiben, wie sie sind.
- **Log:** `[embedLanguage] <workspace>: Nachricht ohne Wörter, Sprachhinweis german|previous`, ohne Inhalt der Nachricht. Es erscheint nur, wenn die Anfrage an das Modell geht: Bei der festen Ablehnung im Abfragemodus ohne Treffer gibt es weder Hinweis noch Log (rc7). Die Sprachwahl liest den Verlauf nur bei einer Nachricht ohne Wörter.
- Neu `server/utils/chats/wordlessMessage.js` mit `isWordlessMessage(message)`, `wordlessResponseLanguage(message, previousMessages)` (`"german"`, `"previous"` oder `null`) und `responseLanguageNote("german"|"previous")` (Hinweistext); `embed.js` hängt den Hinweistext an die Nachricht. `embedSystemPrompt(basePrompt, { cardsOn })` bleibt wie vorher. Tests: `wordlessMessage.test.js`, `embedStreamWordlessLanguage.test.js`.

### Auswahlstufe: erst Relevanz, dann Datum (Stufenregel, 2026-11-16)

- Die Auswahlstufe hinter dem Reranker (`contextSelection.js`) vergibt die Kursplätze einzeln: Führend ist der bestbewertete noch freie Kurs, gleich relevant sind die noch freien Kurse bis 0,02 darunter und ab dem Boden 0,3. Unter ihnen kommt zuerst der nächste künftige, buchbare Kurs, dann laufende Kurse, dann Warteliste oder ausgebucht (`bookable = false`, auch bei künftigem Beginn); bei gleichem Rang der höhere Score. Die 2 festen Relevanzplätze und das Band 0,1 entfallen. Anlass: vhs-mainz am 16.11.2026, „Yoga für den Rücken“ zeigte statt der Januar-Termine die laufenden Oktober- und die April-Termine.
- Garantie: Kein Kurs steht vor einem Kurs mit mehr als 0,02 besserem Score. Unter dem Boden 0,3 bleibt die reine Score-Folge.
- Die Quellen gehen in dieser Ordnung an das Modell (bisher Reranker-Reihenfolge); Nicht-Kurs-Dokumente behalten ihren Platz. Kursnummer-Treffer stehen weiter davor, der Deckel „höchstens 1 Übersichtsseite bei Kursfragen“ bleibt.
- Env `COURSE_SELECTION_TIE_SPAN` (Standard `0.02`, ungültige Werte → Standard); `COURSE_SELECTION_KEEP` und `COURSE_SELECTION_BAND` sind ohne Wirkung (einmaliger Hinweis im Log). Search-Trace: neu `selection.reordered`, `rule` z. B. `stufe-span0.02-logit1-floor0.3-deckel1` (seit rc11 mit Log-Odds-Spanne).
- Schalter aus, Tabelle ohne Kursspalten oder Reranker ohne Scores: Ergebnis unverändert (Snapshot-Tests).
- Korrekturrunde rc7 (Review 8.2-rc6): Innerhalb derselben Stufe geht unter gleich relevanten Kursen der früheste künftige Beginn vor, auch auf der Warteliste (D7). Anlass: Live-Probe rc6 „Wann ist der nächste Einbürgerungstest?“ mit zwölf ausgebuchten Terminen; die Quellen begannen mit dem 24.06. statt dem 21.01. Begonnene Wartelisten-Kurse folgen nach Score, laufende Kurse bleiben nach Score; Stufenfolge und Garantie unverändert. Suchspur: `naehe` ist bei Wartelisten-Kursen mit künftigem Beginn jetzt die Zahl der Tage bis Start (bisher immer `null`).
- Korrekturrunde rc11 (Titel-Fund 17.11.2026, D10): Gleich relevant ist ein Kurs nur noch, wenn sein Score höchstens 0,02 unter dem Führenden liegt **und** seine Log-Odds `ln(p / (1 - p))` höchstens 1,0 darunter liegen (`p` auf `[1e-7, 1 - 1e-7]` begrenzt). Grund: Der Reranker staucht nahe 1 große Unterschiede in winzige Abstände (0,9999 gegen 0,997), mit der Spanne allein verdrängte das Datum den gefragten Kurs. Anlass: Fragen mit genauem Kurstitel („Datenverwaltung am PC mit ACCESS“) bekamen „Ich konnte keinen Kurs mit dem exakten Titel … finden“; bei vhs-mainz stand „Rücken- und Yin-Yoga“ vor „Yoga für den Rücken“. Offline (testset_v1, 165 Fragen) fehlt kein genannter Titel mehr (vorher 2 von 31), Hit@4 semesterunabhängig 128 → 132. Env `COURSE_SELECTION_TIE_LOGIT` (Standard `1.0`, endliche Zahl größer 0, ungültige Werte → Standard mit einmaligem Hinweis `[Auswahlstufe]`); `100` schaltet die Bedingung praktisch ab (Rückweg ohne Neubau). Die Garantie gilt auf beiden Skalen.
- Stille Rückfälle im Log: Bleibt die Kursnummernsuche ohne Volltextindex oder wegen eines Fehlers ohne Treffer, steht einmal je Tabelle und Prozess ein Hinweis `[Kursnummernsuche]` im Log; ein per Kursnummer gefragter Kurs hängt dann an der Stufe, die ihn nicht eigens schützt (D8). Ungültige, gesetzte Werte für `COURSE_SELECTION_TIE_SPAN` oder `COURSE_SELECTION_FLOOR` melden sich einmal mit `[Auswahlstufe]`.
- **Hinweis für API-Nutzer und Auswertungen:** In den Modi `rerank` und `hybrid_rerank` kommen die Quellen in der Ordnung der Stufe, nicht mehr in Reranker-Reihenfolge. `POST /v1/workspace/:slug/vector-search` liefert `results[].score` damit nicht mehr absteigend; das Agent-Plugin `rag-memory` (`plugins/memory.js`) bekommt dieselbe Ordnung. Hit@1 und MRR aus Messreihen (`retrieval_runner.js`, `eval_retrieval.py`) sind mit Reihen vor dieser Änderung nicht vergleichbar. Der Rang vor der Stufe steht in der Suchspur unter `final.docs[].rerankRank` (0-basiert, Treffer der Kursnummernsuche außerhalb der Auswahl `null`) und in den Tausch-Einträgen von `selection`; `selectContexts` gibt ihn je Ausgabeplatz als `rerankRanks` zurück. Der Bericht `searchTraceReport.js` rechnet die Reranker-Wirkung (Top-1, Rang-Verschiebung, Rettungen) gegen diesen Rang.

### Startvermerk „Bereits gestartet“ zur Fragezeit vom Server (2026-11-16)

- Der Server setzt den Vermerk in der Kopfzeile `Beginn:` von Kursdokumenten bei jeder Anfrage selbst, aus `start_date` und dem heutigen Kalendertag in Europe/Berlin (`berlinToday`, in den Reranker-Modi derselbe Wert wie für die Auswahlstufe). Beginn vor heute: `Beginn: <Datum> — Bereits gestartet, Einstieg möglich`, bei `bookable = false` (Warteliste oder ausgebucht) `Beginn: <Datum> — Bereits gestartet`. Beginn heute oder später: ein vorhandener Vermerk fällt weg. Anlass: Benchmark 8.2, Kette M02 auf entwicklung nannte einen Kochkurs vom 03.11. als kommenden Termin, weil der Vermerk beim Einlesen im September noch fehlte.
- Eine Stelle für alle Chatwege: `LanceDb.performSimilaritySearch` wendet die reine Regel (`server/utils/vectorDbProviders/lance/courseStartNote.js`) nach Suchmodus, Kursnummernsuche und gelockerten Filtern auf die Kontexttexte an. Die Quellen tragen denselben Text; Widget, Workspace und API bauen den Kontext des Modells aus ihnen, OpenAI-kompatibel und das Agent-Gedächtnis aus `contextTexts`. Gespeicherte Quellen zeigen damit den Stand zur Fragezeit, auch `POST /v1/workspace/:slug/vector-search` liefert diesen Text.
- Unverändert: Prompt (der Vermerk behält den Wortlaut des Extraktors, den der Prompt erkennt), Suche, Metadatenfilter, Kursnummernsuche, Auswahlstufe und Suchspur (sie arbeiten auf Metadaten, Score und dem eingelesenen Text); Datumsteil der Zeile, Nicht-Kurs-Dokumente, Zeilen ohne gültiges `start_date` und richtige Vermerke bleiben byte-gleich. Geändert wird nur die erste `Beginn:`-Zeile im Kopfblock (beginnt mit `Titel:`), nie eine Zeile der Beschreibung. Kurskarten lesen Datum und Zustand weiter aus den Metadaten.
- Grenzen: Angeheftete Dokumente und der Rückgriff auf Quellen früherer Antworten (`fillSourceWindow`) laufen nicht durch die Suche und behalten den Text, mit dem sie gespeichert wurden. Andere Vektorspeicher als LanceDB sind nicht betroffen.
- Tests: `courseStartNote.test.js` (Regel, Kurskarten mit Vermerk), `startNoteSearch.test.js` (echte LanceDB-Tabelle, vier Suchmodi, Stichtag Europe/Berlin, Vergleich mit und ohne Regel), `startNoteChatPaths.test.js` (alle Chatpfade mit echter Suche, System-Prompt byte-gleich, eine Stelle im Code).

### Konversationen: letzte Korrekturrunde vor dem Merge (Fixliste 7, 2026-10-14)

- **Zeitraum als Berliner Kalendertage:** Liste und Export bekommen die gewählten Tage (`fromDay`/`toDay`, beide einschließlich) statt Zeitstempeln des Browsers und begrenzen sie wie Kennzahlen, Diagramm und Zählerbuch in Berliner Zeit – auch in einem Browser in New York oder UTC. Der Hinweis „N Konversationen gezählt, M davon einsehbar" gilt damit in jeder Zeitzone; der Dateiname des Exports nennt den gewählten letzten Tag. `startDate`/`endDate` bleiben für API-Clients gültig. Ein unlesbarer Zeitraum ist in Liste und Export einheitlich 400 (die Liste antwortete 500).
- **Export ohne Suche linear statt quadratisch:** Die Konversationen werden einmal je Export bestimmt (wie mit Suche), die Nachrichten paketweise gelesen – 100.000 Zeilen: 34,4 s → 5,1 s. Nummern und Menge stehen für den ganzen Export fest, auch wenn währenddessen Zeilen gelöscht oder vom Besucher geleert werden. Gelesen werden nur die Zeilen der Paare (Kennung, Sitzung) eines Pakets. Antworten, die kein JSON-Objekt sind, stehen wörtlich in der Datei (wie in Liste und Panel). Abgebrochene Exporte protokollieren in CSV und JSON gleich genau die geschriebenen Konversationen und Zeilen; CSV schreibt je Konversation ein Stück.
- **„Weitere laden" über einen Schlüssel:** `analytics/conversations` nimmt `after: { lastMessageAt, firstChatId }` (die letzte geladene Zeile); verschwindet zwischen zwei Seiten eine Konversation, fehlt keine andere mehr.
- **„Alle Konversationen dieses Besuchers löschen"** sendet die Zahlen der Rückfrage mit (`expected`); Zählen und Löschen laufen in einer Transaktion. Hat der Besucher inzwischen weiter geschrieben, wird nichts gelöscht (409 mit dem neuen Stand), die Rückfrage nennt die neuen Zahlen.
- **`POST /embed/chats` (Upstream-Route, ohne Aufrufer) gehärtet** statt gelöscht: keine Verbindungsdaten, Antwort nur als Text, nur `include = 1`, `offset`/`limit` geprüft (400). **`POST /embed/chats/conversations` (alle Widgets zugleich, ohne Aufrufer) entfernt**, ebenso `EmbedChats.getConversations`.
- **Vorauswahl des Widgets** zählt nur einsehbare Nachrichten (`include = 1`).
- **Oberfläche:** Hervorhebung der Suche nach derselben Regel wie der Server (türkisches ı/I/İ/i, Kelvin-Zeichen, langes s); Enter während einer IME-Eingabe sucht nicht; zwei gleichzeitige Änderungen der Adresse heben sich nicht mehr auf; Absätze in Antworten mit Abstand; Such-Markierung im dunklen Theme ruhiger (6,4:1); „Erste Frage" ohne Versalien; Lösch-Rückfrage mobil 44 px; Widget-Auswahl schließt mit Escape und Klick außerhalb; die Datumsauswahl zeigt beim Öffnen rechts den Monat, in dem der Zeitraum endet; mit Säulenfilter immer „X von Y einsehbar" (Y: der ganze Zeitraum); Lückenhinweis höchstens rund 70 Zeichen breit; die Ansicht stellt ihre Scrollposition selbst ein (`history.scrollRestoration = "manual"`), das Halten des Link-Sprungs endet, sobald das Layout ruhig ist.
- Bewusst so belassen: Treffer nur in Link-Zielen, HTML oder `<think>` bleiben Treffer mit Hinweis im Panel (sie in JS auszusortieren kostete für eine richtige Zählung 3,1–3,2 s bei 100.000 Zeilen, NAK-7 erlaubt 1,5 s); der Sprung der Seite beim Öffnen eines zu tief stehenden Panels ist als Ausnahme in AK-4 festgehalten.

### Konversationen: kompakte Liste nach Tagen, Seitenpanel, Suche und eigene Adresse je Konversation (2026-10-13)

- **Kompakte Liste:** Statt einer Karte je Konversation (rund 105 px) eine Zeile von rund 56 px – Uhrzeit der letzten Nachricht, erste Frage als Haupttext (eine Zeile, mit „…" gekürzt), darunter „N Fragen", bei Bedarf „begonnen am 9. Okt." und „Grund: <erster Grund einer negativen Bewertung>", rechts Marken mit Anzahl der positiven/negativen Bewertungen. Kein „Konversation #N", keine Kennung in der Zeile, kein „NEU". Gruppiert nach dem **Berliner Tag der letzten Nachricht** („Heute · Dienstag, 13. Oktober", „Gestern · …", sonst Wochentag und Datum, aus einem anderen Jahr mit Jahreszahl), sortiert wie bisher nach letzter Nachricht absteigend – eine weitergeführte alte Konversation steht wieder oben. Je Gruppe die Zahl der Konversationen (nicht bei der letzten, wenn sie auf der nächsten Seite weitergeht). „Weitere Konversationen laden" ersetzt die Seitenzahlen; nach dem Löschen lädt die Liste dieselbe Menge ab vorn neu.
- **Seitenpanel (ab 1024 px) bzw. Vollbild (darunter):** Ein Klick (oder Eingabetaste) öffnet den Gesprächsverlauf rechts neben der Liste; die Zeile ist markiert (`aria-current`), die Liste bleibt, wo sie ist. Kopf mit Datum, erster Frage, „3 Fragen · 07:47–07:48 Uhr", Bewertungshinweis, vorherige/nächste (über das Ende der geladenen Zeilen hinaus wird nachgeladen), „⋯" und ✕; Kopf und Fußzeile bleiben beim Scrollen stehen. Fragen als Sprechblase mit „Besucher · HH:MM", Antworten über den bestehenden `MarkdownRenderer`, die Bewertung direkt unter der bewerteten Antwort („Negativ bewertet · <Grund>" mit dem Kommentar wörtlich, „Positiv bewertet"). Keine Überschriften ANFRAGE/ANTWORT, keine Randbalken. „⋯": Kennung kopieren („Kennung kopiert"), Link kopieren, „Alle Konversationen dieses Besuchers löschen" (wenn angeboten), Konversation löschen (Rückfrage aus KIE-538); Fußzeile mit gekürzter Kennung (kopierbar) und „Konversation löschen". Escape und ✕ schließen. Mobil: Vollbild mit „‹ Konversationen", Bedienelemente 44 px hoch. ↑/↓ auf einer Zeile wechseln die Auswahl (bei offenem Panel folgt es).
- **Adresse:** `/settings/chatbot/conversations?widget=<id>&conversation=<chatId>&q=<Suche>`. `conversation` ist die id einer Zeile der Konversation (wie `first_chat_id`, KIE-538) – keine Kennung des Besuchers. Öffnen aus der geschlossenen Liste legt einen Verlaufseintrag an (Zurück schließt das Panel), alles andere ersetzt ihn (vorherige/nächste, andere Zeile bei offenem Panel, Suche, Widget). Ein Link öffnet auch Konversationen außerhalb des gewählten Zeitraums (Hinweis „Diese Konversation liegt außerhalb des gewählten Zeitraums"). Rechte wie bisher: Ein Widget, das der Nutzer nicht sehen darf, öffnet nichts (Hinweis); der Server liefert ohne Recht keine Nachricht (403).
- **Suche** (Feld in der Kopfzeile der Liste, ab 2 Zeichen, 300 ms nach der letzten Eingabe; Markierung „Suche: …" mit ✕, „N von M einsehbar", Leerzustand „Keine Konversationen mit „…" im gewählten Zeitraum"). Neuer Parameter `q` für `POST /embed/:embedId/analytics/conversations` und `…/analytics/export`: durchsucht Frage, angezeigten Antworttext (bei JSON nur `$.text`, nicht Quellen oder Metadaten), Grund und Kommentar der Bewertung; Groß-/Kleinschreibung egal, auch bei Umlauten (LIKE plus GLOB mit Zeichenklassen; ß/SS und ü/ue gelten nicht als gleich). `%`, `_`, `*`, `?`, `[`, `'`, `\` und `"` gelten wörtlich. `q` kein Text oder länger als 200 Zeichen: 400. Treffer sind im Panel hervorgehoben (`<mark>`, nur in Textknoten nach dem Bereinigen; das Panel scrollt zum ersten). Die Suche filtert nur die Liste und den Export – Kennzahlen, Diagramm und Uhrzeit-Karte bleiben unberührt. Exportformat und Dateiname unverändert.
- **Server:** Liste und Gesamtzahl kommen aus einer Abfrage (`EmbedChats.conversationPage`, `COUNT(*) OVER ()`); der Treffer wird je Zeile vor der Gruppierung bestimmt; bei gleicher letzter Nachricht feste Reihenfolge (`first_chat_id`). Je Zeile neu `first_negative_reason`. Messung (lokal, 100.000 Zeilen in einem Widget, Antwort-JSON mit Quellen ≈ 5,6 KB je Zeile, Median aus 5 Läufen): ganzer Bestand ≈ 0,7–0,8 s, letzte 30 Tage ≈ 0,25–0,3 s.
- Keine Schemaänderung, keine Migration, keine neue Abhängigkeit. Neue Texte `embed-analytics.rows.*`, `search.*`, `panel.*` (Deutsch und Englisch ausformuliert, sonst `null`); 23 nicht mehr benutzte Schlüssel der früheren Karten entfernt (`conversations.*-ago`, `conversation-number`, `new-badge`, `created`, `last-message`, `message-count`, `copy-id`, `id-copied`, `embed-analytics.request`, `response`, `feedback.*`).
- Tests: `server/__tests__/endpoints/embedConversationSearch.test.js` (echte Route, echte SQLite-Datei: Suche, Umlaute, Sonderzeichen, unsichtbare Teile, Rechte, Export, Reihenfolge, Alt-Chats), Frontend `conversationView.test.mjs` (Tagesgruppen in drei Zeitzonen, Hervorhebung ohne HTML), `conversationPanel.test.mjs` (Zeilen, Gruppen, Panel, vorherige/nächste, Tastatur, Suche, Adresse, Link, Rechte, Menü, Mobil, Kennzahlen unverändert, Export); `conversationExportDelete.test.mjs` und `embedAnalyticsInteraction.test.mjs` auf Panel und Nachladen umgestellt.

### KIE-538 — Konversationen: Export und „Konversation löschen"; Nachrichtentabelle entfällt (2026-10-13)

- **„Exportieren" in der Ansicht „Konversationen"** (Kopfzeile der Liste, rechts neben den Bewertungsfiltern; Auswahl CSV / JSON). Exportiert wird, was gerade ausgewählt ist: Widget, Zeitraum, Feedback-Filter und – falls gesetzt – der Abschnitt aus dem Diagramm, über alle Seiten der Liste.
- **Neuer Endpunkt `POST /embed/:embedId/analytics/export`** mit denselben Parametern wie `analytics/conversations` (`startDate`, `endDate`, `feedbackFilter`, `startedFromDay`/`startedToDay`) plus `format` (`csv` | `json`). Er liefert genau die Konversationen der Liste – dieselbe Gruppierung, dieselbe laufende Nummer, nur `include = 1` – und je Konversation die Nachrichten, die die Liste zählt (im Zeitraum, nach Zeitpunkt). Sortiert nach laufender Nummer (jüngster Beginn zuerst), darin nach Zeitpunkt. Prüfungen wie beim Einsehen: `DISABLE_VIEW_CHAT_HISTORY` (422), Rolle `default` nur für Widgets ihrer Workspaces (403), unbekanntes Widget 404; ungültiges Format, unlesbarer Zeitpunkt oder ungültiger Abschnitt 400.
- **Spalten (CSV) bzw. Felder (JSON):** Konversation (laufende Nummer wie in der Liste), Konversations-ID, Nachricht (laufende Nummer in der Konversation), Zeitpunkt, Frage, Antwort, Bewertung (positiv / negativ / leer), Grund und Kommentar zur negativen Bewertung. **Nicht enthalten:** IP-Adresse, Host, Kennung der Browser-Sitzung, Quellen-Texte der Antwort. Konversationen ohne eigene `conversation_id` (Alt-Zeilen; die Liste zeigt dort die `session_id` als ID) haben im Export eine leere ID. JSON: Liste von Konversationen (`conversation`, `conversationId`, `messages` mit `message`, `timestamp`, `prompt`, `response`, `rating`, `ratingReason`, `ratingComment`); der Zeitpunkt steht dort als Berliner Zeit mit Versatz (`2026-09-01T08:30:00+02:00`).
- **CSV für deutsches Excel:** UTF-8 mit BOM, Semikolon als Trenner, CRLF, Zeitpunkte in Berliner Zeit (`TT.MM.JJJJ HH:MM:SS`), Text immer in Anführungszeichen. **Formeln werden entschärft:** Beginnt eine Zelle – auch nach führendem Leerraum – mit `=`, `+`, `-`, `@`, Tabulator oder Wagenrücklauf, steht ein Hochkomma davor (Excel zeigt es beim Öffnen einer CSV mit an; das trifft auch harmlose Zellen wie „- Punkt 1"). JSON wird nicht entschärft.
- **Große Exporte:** Die Datei wird zeilenweise geschrieben, die Datenbank in Paketen gelesen (Konversationen über einen Schlüssel statt `OFFSET`, höchstens 500 je Abfrage; Nachrichten paketweise, von der Antwort nur der Text per `json_extract`). Nachrichten, die während des Exports entstehen, gehören nicht mehr dazu. Bricht der Export mittendrin ab, wird die Verbindung beendet – der Browser speichert keine abgeschnittene Datei.
- **Dateiname:** `konversationen_<widget>_<von>_<bis>.csv|json` (z. B. `konversationen_vhs-musterstadt-3_2026-09-01_2026-09-30.csv`; `<widget>` = Name des Workspaces und Nummer des Widgets, Tage im Berliner Kalender; ohne Zeitraum `gesamt`).
- **„Konversation löschen"** am Fuß einer aufgeklappten Konversation, mit Rückfrage (erste Frage gekürzt, Zahl der Nachrichten). `DELETE /embed/:embedId/conversation` mit `{ chatId }` im Rumpf (die id der ersten Zeile der Konversation, `first_chat_id` aus der Liste) löscht alle Zeilen der Konversation in diesem Widget, auch die vom Besucher bereits geleerten. Löschen darf, wer einsehen darf: `admin` und `manager` für jedes Widget, **`default` für die Widgets seiner Workspaces**. Unbekannte oder fremde Konversation: 404, nichts gelöscht.
- **„Alle Konversationen dieses Besuchers löschen"** (nur angeboten, wenn derselbe Browser in diesem Widget weitere Konversationen hat; die Rückfrage nennt die Anzahl): `DELETE /embed/:embedId/conversation/visitor`. Die Browser-Sitzung bestimmt der Server; sie steht weder in der Anfrage noch in der Antwort. `POST /embed/:embedId/conversation/deletion-preview` liefert die Zahlen für die Rückfragen.
- **Bezeichnet wird die Konversation über die id ihrer ersten Zeile (`first_chat_id` der Liste), nicht über ihre Kennung** – bei den drei Aufrufen im Rumpf (`{ chatId }`), nicht in der Adresse. Die `conversation_id` vergibt der Besucher (der öffentliche Chat-Endpunkt speichert sie ungeprüft): Sendet eine zweite Browser-Sitzung dieselbe Kennung, sind das in der Liste zwei Konversationen – und ebenso beim Aufklappen, in der Rückfrage und beim Löschen. Gelöscht wird die eine Karte; die Konversation der anderen Sitzung bleibt, und „Alle Konversationen dieses Besuchers löschen" bleibt für beide möglich. Einen Pfadabschnitt „.." oder „." hätte der Browser zudem vor dem Senden aufgelöst – aus dem Löschen einer so benannten Konversation wäre `DELETE /embed/:embedId` geworden, das Löschen des ganzen Widgets. Als gelöscht meldet die Oberfläche nur, was der Server mit der Zahl der Nachrichten belegt.
- **Die aufgeklappte Konversation zeigt genau die Zeilen, die „Konversation löschen" entfernt.** `GET /embed/:embedId/conversation/:chatId` (bisher `:sessionId`) nimmt die id einer Zeile der Konversation und versteht eine Konversation wie Liste, Export und Löschen – dieselbe Browser-Sitzung und dieselbe Kennung: nicht mehr alle Konversationen der Browser-Sitzung und nicht die Zeilen einer anderen Sitzung mit derselben Kennung. Eine `session_id` oder `conversation_id` an dieser Stelle liefert eine leere Liste.
- **Löschen ändert Kennzahlen, Diagramm und Kontingent nicht** – das Zählerbuch (KIE-532) wird nicht angefasst.
- **Protokoll (`event_logs`):** `embed_conversations_exported` (Nutzer, Widget, Format, Zeitraum, Zahl der Konversationen und Zeilen, `completed`), `embed_conversation_deleted` und `embed_visitor_conversations_deleted` (Nutzer, Widget, Zahl der Zeilen) – ohne Inhalte, ohne Konversations- oder Sitzungs-Kennung.
- **Die Nachrichtentabelle entfällt.** „Chatbot" hat die Unterpunkte „Widgets" und „Konversationen"; `/settings/chatbot/messages` leitet auf „Konversationen" um. **Damit entfallen in der Oberfläche:**
  - die Sicht über alle Widgets zugleich und der Sammelhinweis zu den Aufbewahrungsfristen (in „Konversationen" wird das Widget gewählt; die Frist steht dort je Widget),
  - das Löschen einer einzelnen Nachricht – gelöscht wird die ganze Konversation; **`DELETE /embed/chats/:chatId` gibt es nicht mehr** (`POST /embed/chats`, die flache Nachrichtenliste, bleibt mit unveränderten Prüfungen bestehen, hat in der Oberfläche aber keinen Aufrufer mehr),
  - die Anzeige von IP-Adresse, Host und Benutzername der Sitzung,
  - der Export der Widget-Chats als JSONL und Alpaca (für `admin` weiter über `GET /system/export-chats?chatType=embed`, unverändert seit KIE-533).
- Der Export der Workspace-Chats (Administrator → Workspace-Chats) ist unverändert. „Alle Chats löschen" je Widget bleibt im Bearbeiten-Dialog des Widgets.
- Die laufende Nummer der Konversationen ist jetzt auch dann eindeutig, wenn zwei Konversationen im selben Augenblick beginnen (die frühere Zeile entscheidet).
- Keine Schemaänderung, keine Migration, keine neue Abhängigkeit. Neue Texte in allen Sprachdateien (Deutsch und Englisch ausformuliert, sonst `null`); 26 nicht mehr benutzte Schlüssel der Nachrichtentabelle entfernt.
- Tests: `server/__tests__/endpoints/embedConversationExport.test.js` (echte Route, echte SQLite-Datei; die CSV wird mit einem eigenen RFC-4180-Leser zurückgelesen, 20.000 Nachrichten), `server/__tests__/models/embedChatsDeleteConversation.test.js` (Löschen, Zählerbuch, Rechte), `loeschpfade_halten_stand` um die neuen Löschwege ergänzt; Frontend `conversationExportDelete.test.mjs` (Anfragen, Auswahl, Rückfragen), `chatbotSidebar.test.mjs` und `chatbotMessagesRedirect.test.mjs` (zwei Unterpunkte, Umleitung).

### Konversationen: Feinschliff – schmale Leerzustände, Bewertungen und Zufriedenheit, Sprung zur Liste (2026-10-13)

- **Leerzustände als eine schmale Zeile:** Hat das Diagramm nichts zu zeichnen, ist die Karte eine einzige gedämpfte Zeile „<Titel> – <Hinweis>" statt eines Rahmens von 240 px – „Nachrichten pro Tag – Keine Nachrichten im gewählten Zeitraum", „… – Für dieses Widget wurden noch keine Nachrichten gezählt. … Zu den Widgets", „Konversationen pro Tag – Im gewählten Zeitraum wurde keine Konversation begonnen", „… – Die Zählwerte konnten nicht geladen werden." Kein reservierter Diagrammraum, keine Achsen, kein Tabellenschalter. Daneben stehen nur Schalter, die die Lage ändern können: „Vorzeitraum vergleichen" (bei leerem Zeitraum und ohne Konversation), Nachrichten | Konversationen (ohne Konversation, oder wenn die andere Größe eine Linie des Vorzeitraums hätte), „Als Tabelle" (wenn der Vorzeitraum Werte hat). Die Karte „Wann schreiben Ihre Besucher?" ist ohne Raster ebenso eine Zeile – „Wann schreiben Ihre Besucher? – Für diese Ansicht bitte mindestens 28 Tage wählen" (bzw. „Zu wenige Nachrichten …", „Keine Nachrichten im gewählten Zeitraum", Ladefehler) –, ohne Zeitraum-Untertitel, Legende und „Als Tabelle". Höhe (ab `md`): Diagramm 332 px → 46 px (mit Schaltern 60 px), Uhrzeit-Karte 262 px → 46 px. Vor der ersten Antwort bleibt der Rahmen „Laden..." in der bisherigen Höhe; lädt eine leere Ansicht neu, bleibt die schmale Zeile gedämpft stehen.
- **Kennzahlen: „Bewertungen" und „Zufriedenheit" statt „Positiv/Negativ bewertete Antworten"** (der Streifen behält vier Felder). „Bewertungen": große Zahl = bewertete Antworten (positiv + negativ), darunter „13 % der Antworten bewertet · 9 positiv, 3 negativ" – die Quote bezogen auf die Nachrichten im Zeitraum (ganze Prozent, kaufmännisch gerundet, höchstens 100; „< 1 %", wenn es Bewertungen gibt, die Quote aber auf 0 gerundet würde; ohne Nachrichten keine Quote; ohne Bewertung „Keine Bewertungen"). „3 negativ" ist – nur bei mehr als 0 – der Verweis, der den Listenfilter „Negativ bewertet" setzt und zur Liste springt (bisher „Betroffene Konversationen anzeigen"; Name für Screenreader „3 negativ – Betroffene Konversationen anzeigen"). „Zufriedenheit": große Zahl = Anteil positiver an allen Bewertungen in ganzen Prozent, darunter „9 von 12 Bewertungen positiv"; unter 10 Bewertungen (`MIN_RATINGS`) „–" und „Zu wenige Bewertungen (4)", ohne Bewertung „Keine Bewertungen". Mit eingeschaltetem, verfügbarem Vergleich: „Bewertungen" wie die übrigen Felder in Prozent („+20 % ggü. Vorzeitraum (10)"), „Zufriedenheit" in Prozentpunkten der angezeigten Zahlen („+15 Punkte ggü. Vorzeitraum (60 %)", „+1 Punkt …", „−3 Punkte …", „±0 Punkte …") – nur, wenn beide Zeiträume mindestens 10 Bewertungen haben, sonst keine Zeile. Rechenfunktionen `ratedShare`, `formatRatedShare`, `satisfactionShare`, `satisfactionChange`, `satisfactionChangeLabel` in `frontend/src/utils/analyticsTimeline.js`; `kpiValues` liefert `rated`, `ratedShare`, `satisfaction` statt `positiveShare`. Neue Texte `embed-analytics.kpi.ratings`, `rated-share`, `positive-count`, `negative-count`, `negative-action`, `satisfaction`, `satisfaction-value`, `satisfaction-of`, `few-ratings` und `embed-analytics.compare.change-points` (Einzahl/Mehrzahl); entfallen sind die nicht mehr benutzten `kpi.positive`, `kpi.negative`, `kpi.positive-share`, `kpi.no-negative` (Deutsch und Englisch ausformuliert, sonst `null`).
- **Sprung zur Liste:** In der Kopfzeile der Ansicht steht neben der Überschrift „Konversationen" ein unauffälliger Verweis „45 Konversationen ansehen ↓" („1 Konversation ansehen ↓"; solange die Liste lädt, ohne Zahl „Konversationen ansehen ↓"). Die Zahl ist die der Liste („N einsehbar", mit gesetzten Filtern die gefilterte). Der Klick scrollt weich zur Liste und setzt den Fokus auf deren Überschrift (`tabindex="-1"`, ohne zweites Scrollen). Ohne einsehbare Konversation entfällt der Verweis: Die Liste sagt es selbst, und „Keine Konversationen" stünde neben der Kennzahl „Konversationen" aus dem Zählerbuch, die gelöschte und geleerte Inhalte mitzählt. Neue Texte `embed-analytics.list.jump` (Einzahl/Mehrzahl) und `jump-pending`. Der Pfeil ist für Screenreader ausgeblendet.
- **Reihenfolge der Seite unverändert:** Kopfzeile, Aufbewahrungszeile, Kennzahlen, Diagramm, Uhrzeit-Karte, Liste – keine Reiter.
- **Gesetzte Filter sichtbar:** Bisher war ein aktiver Bewertungsfilter nur am gefüllten Daumen der Schaltfläche zu erkennen – oben stand dann z. B. „18 Konversationen ansehen ↓" neben der Kennzahl „Konversationen 215". Jetzt nennt der Verweis in der Kopfzeile den Filter: „18 negativ bewertete Konversationen ansehen ↓", „25 positiv bewertete Konversationen ansehen ↓", mit Abschnitt aus dem Diagramm „4 Konversationen aus „Di., 06.10.2026" ansehen ↓" (Abschnitt benannt wie in der Markierung „Nur …"), mit beidem kurz „2 gefilterte Konversationen ansehen ↓"; ohne Filter wie bisher. In der Kopfzeile der Liste steht bei gesetztem Bewertungsfilter „18 von 214 einsehbar" (Gesamtzahl = einsehbare Konversationen ohne Bewertungsfilter im selben Zeitraum und Abschnitt) und eine Markierung „Filter: Negativ bewertet" bzw. „Filter: Positiv bewertet" in der Gestaltung der Abschnitts-Markierung „Nur …" (gemeinsame Komponente `FilterMark`); ihr ✕ („Filter „Negativ bewertet" aufheben") hebt den Filter auf, die Liste beginnt wieder auf Seite 1. Die Gesamtzahl kommt aus der zuletzt geladenen ungefilterten Liste desselben Zuschnitts; fehlt sie (Filter bleibt gesetzt, während Zeitraum, Widget oder Abschnitt wechseln), startet neben der Liste einmal eine Zählabfrage an `analytics/conversations` (`limit: 1`, ohne Bewertungsfilter). Ohne Bewertungsfilter keine zusätzliche Anfrage; Server unverändert. Die Schaltflächen „Positiv/Negativ bewertet" bleiben wie sie sind.
- **„N positiv" im Feld „Bewertungen" ebenfalls ein Verweis:** wie „M negativ" (nur bei mehr als 0, gleiche Gestaltung) – setzt den Listenfilter „Positiv bewertet" und springt zur Liste; Name für Screenreader „9 positiv – Betroffene Konversationen anzeigen". Prop `onShowNegative` → `onShowRated(mode)`.
- Neue Texte `embed-analytics.list.jump-negative`, `jump-positive`, `jump-bucket`, `jump-filtered`, `viewable-of` (je Einzahl/Mehrzahl), `only-feedback`, `clear-feedback` und `embed-analytics.kpi.positive-action` (Deutsch und Englisch ausformuliert, sonst `null`). Tests: `embedAnalyticsInteraction.test.mjs` (Verweis-Text mit/ohne Bewertungsfilter und Abschnitt, „18 von 214 einsehbar" und Markierung, ✕ hebt auf und führt auf Seite 1, „3 negativ"/„9 positiv" zeigen die Markierung, Zählabfrage nur einmal je fehlendem Zuschnitt und nie ohne Bewertungsfilter), `embedAnalyticsView.test.mjs` (Verweis „9 positiv", nur bei mehr als 0).
- Tests: `analyticsTimeline.test.mjs` (Bewertungsquote, Zufriedenheit, Prozentpunkte), `embedAnalyticsView.test.mjs` (schmale Zeilen, Kennzahl-Felder, Verweis ohne Zahl, Reihenfolge), `weekdayHourCardView.test.mjs` (Hinweiszeile), `embedAnalyticsInteraction.test.mjs` (Zeile „keine Konversation" mit Schaltern, „3 negativ" setzt den Filter und springt, Sprung zur Liste mit Fokus, Zahl und Wegfall bei 0); bestehende Tests auf die schmalen Zeilen und den neuen Zuschnitt umgestellt (`embedAnalyticsCompare*.test.mjs`).

### Chatbot: Widgets heißen wie ihr Workspace – Auswahl ohne „Embed #"; Bewertungsfilter ohne Emojis (2026-10-13)

- **Widget-Auswahl der Ansicht „Konversationen":** Statt „Embed #5 (chatbot-elbe)" steht der Name des Workspaces („Chatbot Elbe"). Kommt eine Bezeichnung unter den sichtbaren Widgets mehrfach vor – mehrere Widgets in einem Workspace oder zwei gleich benannte Workspaces –, tragen genau diese Einträge die Widget-Nummer als Zusatz („KuferMedia · Widget 2", „KuferMedia · Widget 3"); Groß-/Kleinschreibung und Leerzeichen am Rand unterscheiden dabei nicht. Die Nummer ist `embed.id` – sie ändert sich nicht, wenn ein anderes Widget gelöscht wird, und steht auch im Ereignisprotokoll. Ohne Workspace-Namen heißt ein Widget „Widget 7". Platzhalter „Widget wählen" statt „Embed wählen".
- **Reihenfolge der Auswahl:** alphabetisch nach Bezeichnung in der Sortierung der Sprache (`Intl.Collator`, Umlaute bei ihren Grundbuchstaben), bei gleicher Bezeichnung nach Widget-Nummer. **Die Vorauswahl beim Öffnen ist unverändert** das erste Widget der Server-Antwort (das zuletzt angelegte) – sie steht deshalb nicht immer an erster Stelle der Auswahl.
- **Dieselbe Bezeichnung an den übrigen Stellen** (eine Funktion, `frontend/src/utils/embedLabel.js`): Die Widget-Liste zeigt bei mehrdeutigen Einträgen den Zusatz „· Widget 3" gedämpft neben dem Namen (eindeutige Einträge unverändert, Reihenfolge der Liste unverändert); der Dialog „Einbettung aktualisieren" nennt im Titel die Bezeichnung statt „#5"; die Kopfzeile des Design Centers nennt sie statt des bloßen Workspace-Namens (Rückfall „Widget 7" statt „Embed").
- **Deutsche Texte:** „Embed-Chats" heißt in den Meldungen der Nachrichtentabelle „Widget-Chats" (Export, „Alle … löschen"). Englisch: „Select widget"; die Bezeichnung selbst ist in beiden Sprachen gleich aufgebaut.
- Sprachdateien: `embed-analytics.embed-label` ist jetzt ein Objekt mit `unnamed` („Widget {{id}}") und `suffix` („· Widget {{id}}") – Deutsch und Englisch ausformuliert, sonst `null`. Keine Änderung an Server, Endpunkten, Export-Dateinamen oder Ereignisprotokoll.
- **Bewertungsfilter der Konversationsliste ohne Emojis:** Die beiden Schaltflächen über der Liste zeigen je genau einen Daumen – das Umriss-Symbol in der Textfarbe, gefüllt, wenn der Filter gesetzt ist (wie die Bewertung in der Chat-Oberfläche) – und den Text „Positiv bewertet" bzw. „Negativ bewertet" statt „Nur mit 👍" / „Nur mit 👎" (Englisch „Rated positive" / „Rated negative"). Tooltip und Name für Screenreader: „Nur Konversationen mit positiv bewerteter Antwort anzeigen" bzw. „… negativ …". Unter 640 px steht der kurze Text „Positiv" / „Negativ", damit beide Schaltflächen bei 390 px in eine Zeile passen; der Text bricht nicht um. Filterfunktion, `aria-pressed` und die Farben des gesetzten Filters sind unverändert. Auch die nicht mehr verwendeten Texte `embed-analytics.stats.feedback-positive-label` / `feedback-negative-label` stehen ohne Emoji („Positiv", „Negativ"). Neue Texte `embed-analytics.conversations.only-positive-short`, `only-positive-hint`, `only-negative-short`, `only-negative-hint` (Deutsch und Englisch ausformuliert, sonst `null`). Tests in `embedAnalyticsView.test.mjs` (Schaltflächen, Texte; `embed-analytics` in Deutsch und Englisch ohne Emoji) und `embedAnalyticsInteraction.test.mjs` (Klick, `aria-pressed`, Anfrage mit `feedbackFilter`).
- Tests: `frontend/__tests__/embedLabel.test.mjs` (Bezeichnung, Sortierung, Texte; im deutschen Bereich „Chatbot" kein „Embed" mehr) und `embedLabelView.test.mjs` (Auswahl, Vorauswahl, Widget-Liste, Dialog, Design Center – eingehängt). Das Test-Dokument (`helpers/testDom.mjs`) hat dafür ein `<head>` und die Einträge eines `<select>`.

### KIE-539 — Konversationen: Karte „Wann schreiben Ihre Besucher?" (Wochentag × Uhrzeit) (2026-10-13)

- **Neue Karte in der Ansicht „Konversationen"** (`/settings/chatbot/conversations`), zwischen Säulendiagramm und Konversationsliste: Nachrichten des gewählten Zeitraums nach Wochentag (7 Zeilen, Montag bis Sonntag) und Uhrzeit (24 Spalten, Berliner Stunde) – je stärker das Feld, desto mehr Nachrichten. Wochentage links, Uhrzeiten alle drei Stunden unten, Titel und Zeitraum links oben, Legende rechts.
- **Zwei Aussagen über dem Raster:** der stärkste Zeitabschnitt („Dienstag, 10–11 Uhr"; bei Gleichstand das erste Feld in Leserichtung) und der Anteil der Nachrichten „Außerhalb von Montag–Freitag, 8–17 Uhr" in ganzen Prozent. Die Grenze ist in diesem Issue fest (Montag bis Freitag, 8:00 bis 16:59 Uhr) und steht wörtlich in der Beschriftung – keine Aussage über Geschäftszeiten des Kunden. Feiertage zählen als normale Wochentage; das steht am Feld.
- **`POST /embed/:embedId/analytics/summary` liefert zusätzlich `weekdayHour`:** 7 × 24 Summen (`[Wochentag 0 = Montag … 6 = Sonntag][Stunde 0–23]`) für den Zeitraum. Dieselbe Route mit denselben Prüfungen (`DISABLE_VIEW_CHAT_HISTORY` 422, Rolle `default` nur für Widgets ihrer Workspaces 403, unbekanntes Widget 404, ungültiger Zeitraum 400); die übrigen Felder der Antwort sind unverändert. Die Ansicht stellt dafür keine eigene Anfrage.
- **Daten nur aus dem Zählerbuch** (`MessageLedger.summaryForEmbed`, liest `message_ledger`; keine Abfrage auf `embed_chats`): Die Karte bleibt vollständig, wenn Konversationsinhalte gelöscht sind, und die Summe der 168 Felder ist die Kennzahl „Nachrichten". Kennzahlen, Zeitreihe und Raster kommen aus einer einzigen Anweisung, also aus einem Lesestand – die Summe stimmt auch, wenn während der Abfrage gezählt wird (bewusst keine Transaktion: Prisma beginnt sie auf SQLite mit `BEGIN IMMEDIATE`, sie nähme die Schreibsperre). Gruppiert wird in der Datenbank: je Abschnitt der Zeitreihe eine Zeile, höchstens 168 für das Raster. Der Wochentag ergibt sich aus dem Berliner Kalendertag (reine Kalenderrechnung, unabhängig von `TZ`). Zeitumstellung: Im Frühjahr bleibt die Stunde 2 leer, im Herbst zählen beide Durchläufe in Stunde 2.
- **Zusammen mit dem Vergleich aus KIE-537:** `weekdayHour` steht in jeder Antwort, mit und ohne `compare`. Die Karte zeigt immer nur den gewählten Zeitraum: `previous` hat kein Raster, und der Schalter „Vorzeitraum vergleichen" ändert die Karte nicht – sie bleibt auch stehen, während Kennzahlen und Diagramm dafür neu laden. Je Anfrage liest der Server Kennzahlen, Zeitreihe und Raster mit der einen Anweisung; nur mit `compare: true` kommt genau eine weitere Abfrage für den Vorzeitraum dazu (`MessageLedger.previousTimelineForEmbed`, unverändert).
- **Raster und Aussagen erst ab 28 Tagen Zeitraum und 200 Nachrichten** (`MIN_PERIOD_DAYS`, `MIN_MESSAGES` in `frontend/src/utils/weekdayHourGrid.js`). Darunter steht statt des Rasters „Für diese Ansicht bitte mindestens 28 Tage wählen" bzw. „Zu wenige Nachrichten für ein verlässliches Muster (mindestens 200)", ohne Nachrichten „Keine Nachrichten im gewählten Zeitraum" – jeweils ohne Aussagen, Legende und Tabelle.
- **Farbe: eine Farbe in fünf Stufen, dazu eine eigene, neutrale Fläche für 0** – neue Theme-Variablen `--theme-analytics-heat-0` … `-5` in `index.css` (hell `#5fbdf2`–`#0c4a70`, dunkel `#15608f`–`#a5dcfa`). Die Stufe folgt gleich breiten Klassen des Höchstwerts (bei 15: 1–3, 4–6, 7–9, 10–12, 13–15); das Feld mit dem Höchstwert hat immer die stärkste Stufe, Felder ohne Nachricht die Null-Stufe. Die Legende „weniger … mehr" zeigt die sechs Stufen mit ihren Wertebereichen.
- **Die Farbe ist nie der einzige Träger:** Jedes Feld nennt im Tooltip Wochentag, Stunde und Anzahl („Dienstag, 10–11 Uhr: 14 Nachrichten") – mit Maus, Tastatur (ein Tab-Stopp, Pfeiltasten in beide Richtungen, Pos1/Ende) und Tippen, wie im Säulendiagramm entscheidet die letzte Eingabe; der Tooltip steht über der Zeile des Feldes und bleibt in der Karte. „Als Tabelle" zeigt die 168 Werte mit Wochentagen als Zeilen und Stunden als Spalten samt Zeilen- und Spaltensummen. Text steht in den Text-Tokens, nie in der Datenfarbe.
- **Schmale Fenster:** Kein Feld wird schmaler als 24 px. Bei 390 px lässt sich das Raster (ebenso die Tabelle) innerhalb der Karte waagerecht schieben, die Wochentage bleiben stehen; die Legende bricht in der Karte um, wenn ihre Wertebereiche („1.345–1.680") nicht in eine Zeile passen. Die Seite selbst scrollt nicht waagerecht.
- Wochentagsnamen kommen über `Intl` in der Sprache der Oberfläche (fest gregorianisch), Stundenangaben wie im Säulendiagramm aus den Sprachdateien. Neue Texte in allen Sprachdateien (Deutsch und Englisch ausformuliert, sonst `null`).
- Keine Schemaänderung, keine Migration, keine neue Abhängigkeit. Das Zählerbuch wird nur gelesen; Schreibpfade, Kontingent und Nachtrag sind unverändert.
- Tests: `server/__tests__/endpoints/embedAnalyticsSummary.test.js` (`wochentag_stunde`, `raster_summe`, `anteil_ausserhalb`, `raster_sommerzeit`, `fremdes_widget` erweitert, mit dem Vergleich `lesezugriffe` und `raster_ohne_vorzeitraum`; echte Route, echte SQLite-Datei); Frontend `frontend/__tests__/weekdayHourGrid.test.mjs` (Schwellen, Aussagen, Stufen, Legende, Theme-Variablen und Kontrast, Geometrie und Tooltip), `weekdayHourCardView.test.mjs` (Raster, Aussagen, Legende, Hinweise, serverseitig gerendert) und `weekdayHourCardInteraction.test.mjs` (Tooltip mit Maus, Tastatur und Tippen, Tabellenansicht, schmale Karte, Klassen, Zustände in der Ansicht, Karte beim Schalter „Vorzeitraum vergleichen"). Server und Frontend prüfen gegen dieselben Bestände (`server/__tests__/endpoints/support/weekdayHourScenarios.js`).
- **Nach der Browser-Abnahme:**
  - **Gleichstand beim stärksten Zeitabschnitt ist zu erkennen:** Haben weitere Felder denselben Höchstwert, sagt es die Nebenzeile der ersten Aussage – bei genau einem weiteren „16 Nachrichten · gleichauf mit Donnerstag, 10–11 Uhr", bei mehreren „16 Nachrichten · gleichauf mit 2 weiteren Zeitabschnitten". Genannt wird weiter das erste Feld in Leserichtung (`peakCell`); die weiteren liefert `peakTies`, die Zeile `peakNote` (`frontend/src/utils/weekdayHourGrid.js`). Neue Texte `embed-analytics.weekday-hour.peak.tie-slot` und `tie-count` (Einzahl/Mehrzahl; Deutsch und Englisch ausformuliert, sonst `null`).
  - **Felder ohne Nachricht haben eine dünne Kontur:** Die Fläche der Null-Stufe hebt sich von der Karte kaum ab (1,3:1 dunkel, 1,19:1 hell) – auf Weiß wirkten leere Felder wie Hintergrund, das Raster franste aus. Jetzt liegt innen an jedem leeren Feld ein Strich von 1 px in der neuen Theme-Variable `--theme-analytics-empty-outline` (dunkel `#64676a`, hell `#888b8f`; gegen die Fläche der Karte 3,37:1 bzw. 3,42:1), auf ganzen Pixeln (`emptyOutlineBox`); das Legenden-Kästchen der Null-Stufe hat dieselbe Kontur. Unter dem Mauszeiger und mit Tastaturfokus ersetzt der Rahmen der Eingabe die Kontur. Die Flächen der sechs Stufen sind unverändert.

### KIE-537 — Konversationen: Vergleich mit dem Vorzeitraum (2026-10-13)

- **Schalter „Vorzeitraum vergleichen"** am Diagramm der Ansicht „Konversationen", standardmäßig aus. Sein Zustand gilt für die Ansicht und bleibt beim Wechsel von Zeitraum und Widget erhalten (nur in der Sitzung der Seite, kein Server-Zustand). Ausgeschaltet sendet der Browser kein `compare`, und Diagramm, Kennzahlen und Antwort des Servers sind wie in KIE-536.
- **Linie über den Säulen:** Eingeschaltet liegen die Werte des Vorzeitraums als gepunktete Linie mit Punktmarken über den Säulen – gerade von Wert zu Wert, ungeglättet, nie unter 0, in der Textfarbe des Themes (keine zweite Akzentfarbe); die Säulen bleiben das Hauptelement. Dazu eine Legende „Gewählter Zeitraum" / „Vorzeitraum" mit den Tagen, die die Linie zeigt. Die Wertachse reicht bis zum höheren der beiden Höchstwerte – liegt er im Vorzeitraum, werden die Säulen entsprechend niedriger gezeichnet, ihre Werte ändern sich nicht. Bei sehr vielen Säulenplätzen (unter 12 px je Platz) entfallen die Punktmarken. Die Linie nimmt keine Eingaben an: Klick-Filter, Tastaturbedienung, Schalter Nachrichten | Konversationen und „Als Tabelle" funktionieren unverändert.
- **Was der Vorzeitraum ist** (`previousLayout`, `server/utils/helpers/ledgerTimeline.js`): Für die Kennzahlen gleich viele Kalendertage unmittelbar vor dem ersten Tag des Zeitraums (13.09.–12.10. → 14.08.–12.09.). Für die Linie je Säule der Abschnitt an derselben Stelle davor – bei Stunden und Tagen dieselben Tage (ein einzelner Tag: die 24 Stunden des Vortags), bei Kalenderwochen und Monaten die N ganzen Kalenderwochen bzw. Monate unmittelbar vor der Woche bzw. dem Monat der ersten Säule (N = Zahl der Säulen). **Bei Wochen und Monaten vergleichen Linie und Kennzahlen deshalb leicht verschiedene Tage;** die Legende nennt die Tage der Linie, der Tooltip der Veränderung die Tage der Kennzahlen. Einen Vergleich mit dem Vorjahr oder einem frei gewählten zweiten Zeitraum gibt es nicht.
- **Kennzahlen:** Jedes der vier Felder bekommt eine Zeile mit der Veränderung, z. B. „+58 % ggü. Vorzeitraum (266)" – ganze Prozent, kaufmännisch gerundet, mit Vorzeichen (+, −, ±0), Zahlen in deutscher Schreibweise. Bei einem Vorzeitraumwert von 0 steht „Vorzeitraum: 0" ohne Prozentzahl. Die großen Zahlen und die übrigen Nebenwerte ändern sich nicht. Die Zeile ist nicht eingefärbt (mehr negative Bewertungen sind kein „Plus").
- **Tooltip und Tabelle:** Der Tooltip nennt in einer zweiten Zeile „Vorzeitraum: N" (ebenso die Angabe des Säulenplatzes für Screenreader) und steht weiterhin über allem, was er überspannt – jetzt auch über der Linie und ihren Punktmarken. „Als Tabelle" hat je Größe eine zweite Spalte „… (Vorzeitraum)"; die Summe darunter ist die der Spalte, also der Linie.
- **Kein Vergleich ohne Daten:** Beginnt der Vorzeitraum (der frühere der beiden Bereiche) vor dem ersten Tag mit Zählwerten des Widgets, gibt es keinen Vergleich – keine Linie, keine Legende, keine Prozentzahl, kein zweiter Wert in Tooltip und Tabelle. Die Kennzahl-Felder zeigen „Kein Vergleich verfügbar", über dem Diagramm steht „Kein Vergleich verfügbar: Der Vorzeitraum beginnt vor dem TT.MM.JJJJ, dem ersten Tag mit Zählwerten." Das gilt in den ersten Monaten nach Einführung des Zählerbuchs häufig und bei „Gesamt" immer.
- **Zeitraum ohne Nachrichten, Vorzeitraum mit Werten** („Heute" vor der ersten Nachricht, „Gestern" nach einem Tag ohne Nachrichten): Mit eingeschaltetem Vergleich bleibt es nicht beim Leerzustand. Das Diagramm zeichnet die Säulenplätze ohne Säulen, darüber Linie und Legende – die Achse kommt aus den Werten des Vorzeitraums, Tooltip und Screenreader nennen beide Werte –, und der Hinweis „Keine Nachrichten im gewählten Zeitraum" steht als Zeile über dem Diagramm. „Als Tabelle" zeigt die Abschnitte mit den Spalten des Vorzeitraums. Ebenso bei der Größe „Konversationen", wenn im Zeitraum keine Konversation begonnen wurde. Hat auch der Vorzeitraum keinen Wert (im Diagramm: für die gewählte Größe), ist der Vergleich aus oder nicht verfügbar, bleibt es beim Leerzustand von KIE-536.
- **Nach der Browser-Abnahme – der Vergleich sagt, womit er vergleicht** (ersetzt die Angaben oben, wo sie abweichen):
  - **Tooltip:** Die zweite Zeile nennt den Abschnitt des Vorzeitraums, zu dem der Wert gehört, in der Schreibweise der ersten Zeile – „Vorzeitraum: Fr., 09.10.2026 — 12 Nachrichten", bei Stunden „Vorzeitraum: So., 11.10.2026, 10–11 Uhr — 3 Nachrichten", bei Wochen und Monaten mit KW bzw. Monatsname. Dieselbe Angabe steht am Säulenplatz für Screenreader. Die Lage des Tooltips rechnet mit dieser längeren Zeile; im schmalen Diagramm nimmt er dessen Breite ein und bricht um.
  - **Zeile unter dem Kennzahlen-Streifen** (nur bei eingeschaltetem Vergleich): „Veränderung gegenüber dem Vorzeitraum 06.10.2026–09.10.2026." – die Tage der Kennzahlen, bisher nur im `title` der Felder und damit auf dem Handy und mit der Tastatur nicht erreichbar. Bei Wochen und Monaten sind das andere Tage als in der Legende am Diagramm (die der Linie).
  - **Laufender Zeitraum:** Enthält der Zeitraum den heutigen Tag („Heute", „Letzte 30 Tage"), ergänzt die Zeile „Der gewählte Zeitraum läuft noch – die Veränderung ist vorläufig." – verglichen wird dann ein unvollständiger Zeitraum mit einem vollständigen („−100 % ggü. Vorzeitraum" am Vormittag). „Heute" ist der Berliner Kalendertag des Zählerbuchs, nicht der Tag in der Zeitzone des Browsers (`isRunningRange`, bestimmt mit `formatDateForInput` aus `utils/billingDate`).
  - **Kein Vergleich:** „Kein Vergleich verfügbar: Der Vorzeitraum beginnt vor dem TT.MM.JJJJ, dem ersten Tag mit Zählwerten." steht einmal – an derselben Stelle unter dem Kennzahlen-Streifen, direkt über der Karte des Diagramms –, nicht mehr in jedem der vier Felder und nicht mehr in der Karte. Die Felder zeigen dann dieselben Zeilen wie ohne Vergleich (ihre Höhe springt nicht); für Screenreader nennt jedes Feld weiter „Kein Vergleich verfügbar".
  - **Tabelle:** Über der Tabelle steht „Vorzeitraum: 06.10.2026–09.10.2026" (die Tage der Spalten, wie in der Legende; auch in `caption` und Beschriftung des Bereichs). Jede Zeile nennt in der neuen Spalte „Abschnitt im Vorzeitraum" – direkt vor dem ersten Vorzeitraumwert – den Abschnitt, zu dem ihre Vorzeitraumwerte gehören, die Summenzeile den ganzen Bereich. Sichtbar statt als `title`, damit es auch mit Finger und Tastatur zu lesen ist; bei 390 px scrollt die Tabelle wie bisher in ihrem eigenen Bereich.
  - **Punktmarken** der Linie nur noch an Plätzen mit einem Vorzeitraumwert über 0 – keine Punktreihe auf der Grundlinie in der Stundenansicht; die gepunktete Linie läuft durch die Nullwerte, der angesteuerte Platz zeigt seine Marke immer.
  - Neue Texte `embed-analytics.compare.previous-bucket`, `change-range`, `running` und `table.period` (Deutsch und Englisch ausformuliert, sonst `null`). Tests in den drei Frontend-Dateien zum Vergleich, der laufende Zeitraum mit fester Uhr (`frontend/__tests__/helpers/fixedClock.mjs`) in `TZ=UTC`, `Europe/Berlin` und `America/New_York`.
- **Endpunkt `POST /embed/:embedId/analytics/summary`:** nimmt zusätzlich `compare: true` an (genau dieser Wert, alles andere gilt als aus) und ergänzt die Antwort um `previous` mit `available`, `fromDay`, `toDay` (Tage der Kennzahlen), `totals` und `buckets` (gleiche Länge und Form wie `buckets`, nie angeschnitten). `available` ist falsch, wenn es keinen Vergleich gibt; `totals` und `buckets` nennen dann nur, was das Zählerbuch für diese Tage führt, und werden nicht angezeigt. Läge der Vorzeitraum vor dem 01.01.0001, sind `fromDay`, `toDay` und `totals` `null` und `buckets` leer. Kein Fehler, auch nicht beim längsten Zeitraum (92 Kalendermonate) – der Vorzeitraum hat immer so viele Abschnitte wie der Zeitraum und wird mit einer Abfrage mit festen Grenzen gelesen (`MessageLedger.previousTimelineForEmbed`). Prüfungen wie bisher (`DISABLE_VIEW_CHAT_HISTORY`, Rollen, Bindung an den Workspace des Widgets, 400 bei ungültigem Zeitraum vor jedem Lesen).
- Keine Schemaänderung, keine Migration, keine neue Abhängigkeit. Das Zählerbuch wird nur gelesen; Schreibpfade, Kontingent und Nachtrag sind unverändert. Neue Texte in allen Sprachdateien (`embed-analytics.compare`; Deutsch und Englisch ausformuliert, sonst `null`).
- Tests: `server/__tests__/endpoints/embedAnalyticsSummary.test.js` (`vorzeitraum_tage`, `vorzeitraum_wochen_monate`, `vorzeitraum_stunden`, `vergleich_ohne_daten`, `schalter_aus`, `fremdes_widget` mit Vergleich – echte Route, echte SQLite-Datei), `server/__tests__/utils/helpers/ledgerTimeline.test.js` (`previousLayout`); Frontend `frontend/__tests__/analyticsCompare.test.mjs` (Veränderung in Prozent, Linie, Tooltip über der Linie), `embedAnalyticsCompareView.test.mjs` (Linie, Legende, Achse, Kennzahlen, kein Vergleich – serverseitig gerendert) und `embedAnalyticsCompare.test.mjs` (Schalter und Anfragen, Tooltip, Tabelle, Bedienung mit Vergleich). Grün in `TZ=UTC`, `Europe/Berlin` und `America/New_York`.

### KIE-536 — Konversationen: Kennzahlen-Streifen und Säulendiagramm über die Zeit (2026-10-12)

- **Ansicht „Konversationen" neu aufgebaut** (`/settings/chatbot/conversations`), von oben nach unten: Kopfzeile mit Widget-Auswahl und Zeitraum, einzeilige Angabe zur Aufbewahrung, Kennzahlen-Streifen, Säulendiagramm, Konversationsliste. Die sechs farbigen Kacheln und der Kasten mit dem Verfallsdatum entfallen.
- **Neuer Endpunkt `POST /embed/:embedId/analytics/summary`** mit `{ fromDay, toDay }` (Kalendertage `YYYY-MM-DD`, beide einschließlich; der Server rechnet in Berliner Zeit, unabhängig von `TZ` und vom Browser). Antwort: `totals` (`messages`, `conversations`, `feedbackPositive`, `feedbackNegative`), `granularity` (`hour` | `day` | `week` | `month`), `buckets` (je Säule `start`, `end`, `messages`, `conversations`, `partial`; bei Stunden zusätzlich `hour`) und `firstLedgerDay`. Nur Zählwerte und Kalendertage, keine Inhalte. Prüfungen wie `analytics/overview` und die Konversationsliste: `DISABLE_VIEW_CHAT_HISTORY` (422), Nutzer mit Rolle `default` nur für Widgets ihrer Workspaces (403); dazu 404 für ein unbekanntes Widget. Ungültiger Zeitraum (kein Kalendertag, `fromDay` nach `toDay`, mehr als 92 berührte Kalendermonate – damit auch alles über 10 Jahre): 400, bevor das Zählerbuch gelesen wird.
- **Kennzahlen und Diagramm lesen das Zählerbuch** (KIE-532), beide aus derselben Antwort – die Summe der Säulen ist die Kennzahl. Die Statistik bleibt vollständig, wenn Konversationsinhalte nach der Aufbewahrungsfrist oder von Hand gelöscht wurden. **Die Zahlen können von den bisherigen Kacheln abweichen:** Das Zählerbuch zählt jede gespeicherte Nachricht (auch gelöschte und vom Besucher geleerte), „Konversationen" sind die im Zeitraum begonnenen. Ein umgehängtes Widget behält seine Zählwerte aus dem früheren Workspace.
- **Körnung nach Zeitraum:** ein einzelner Tag in 24 Stunden, sonst die feinste aus Tag, Kalenderwoche (Montag–Sonntag) und Monat mit höchstens 92 Säulen (`server/utils/helpers/ledgerTimeline.js`). Erste und letzte Woche bzw. Monat enden am Zeitraum und sind als angeschnitten gekennzeichnet („KW 42 – bis 12.10."). Monatsangaben sind in jeder Sprache gregorianisch und folgen ihrer Schreibweise („Oktober 2026", „2026年10月"). Der Monat ist die gröbste Körnung: Ein Zeitraum, der mehr als 92 Kalendermonate berührt, wird abgelehnt (400); „Gesamt“ reicht deshalb höchstens 92 Monate zurück (laufender Monat eingeschlossen).
- **Kennzahlen-Streifen** mit vier Feldern: Nachrichten (Ø je Säuleneinheit), Konversationen (Ø Nachrichten je Konversation), positiv bewertete Antworten (Anteil an den bewerteten), negativ bewertete Antworten mit „Betroffene Konversationen anzeigen" (setzt den Listenfilter 👎; nur wenn es welche gibt – bei 0 steht dort „Keine negativen Bewertungen" bzw. „Keine Bewertungen"). Schmal 2 × 2. Die technischen Details für `admin` bleiben einklappbar, lesen weiter `analytics/overview` (jetzt erst beim Aufklappen) und nennen, dass sie nur die noch vorhandenen Inhalte auswerten.
- **Säulendiagramm** (eigenes SVG, keine neue Abhängigkeit): Schalter Nachrichten | Konversationen am Diagramm, „Als Tabelle" mit denselben Werten (markierbar, per Tastatur erreichbar), Tooltip bei Maus und Tastaturfokus („Di., 06.10.2026 — 37 Nachrichten"); es gilt die letzte Eingabe – der Mauszeiger auf einer Säule löst den Tastaturfokus ab, Tab und Pfeiltasten den Mauszeiger. Der Fokus aus einem Klick mit Maus oder Stift zählt nicht als Tastaturfokus (kein Rahmen; verlässt der Zeiger das Diagramm, verschwinden Tooltip und Hervorhebung), Tippen auf dem Touchscreen schon. Der Tooltip steht über der höchsten Säule, die er überspannt, und verdeckt so keine Nachbarsäule. Er bleibt im Diagramm: In einem schmalen Diagramm rückt er so weit zurück, dass er am Rand endet; ein Text, der breiter ist als das Diagramm, bricht um (der Tooltip wächst dann nach oben) – bisher ragte er seitlich aus der Karte. Das Diagramm ist ein Tab-Stopp, die Pfeiltasten wechseln die Säule. Eine Akzentfarbe (`--theme-analytics-bar`: hell `#0284c7`, dunkel `#1a9bdc`), Text nie in der Säulenfarbe; gedämpfter Text über `--theme-analytics-text-muted` (hell `#5f6368`, weil `--theme-text-secondary` auf Weiß nur 4,2:1 erreicht).
- **Klick auf eine Säule filtert die Liste** auf Konversationen, deren erste vorhandene Nachricht in diesem Abschnitt liegt (Markierung „Nur <Abschnitt>" mit Schließen; nicht im Stundendiagramm). `POST /embed/:embedId/analytics/conversations` nimmt dafür optional `startedFromDay`/`startedToDay` an (Kalendertage, Berliner Zeit; ungültig → 400): Die Gruppierung läuft dann ohne Datumsfilter, die Bedingung greift auf `MIN(createdAt)` nach der Gruppierung. Ohne die beiden Felder antwortet der Endpunkt wie bisher.
- **Liste:** Kopfzeile nennt „N einsehbar" (Konversationen, deren Inhalte noch vorhanden und nicht geleert sind); reicht der betrachtete Abschnitt hinter die Aufbewahrungsfrist zurück, steht unter der Liste „Ältere Inhalte wurden gemäß Aufbewahrungsfrist gelöscht.". Filtern nach Bewertung, Blättern und Aufklappen unverändert; jeder Wechsel von Bewertungsfilter, Abschnitt, Zeitraum oder Widget führt auf Seite 1, und der Abschnitts-Filter verfällt mit einem Wechsel von Zeitraum oder Widget. „Konversations-ID kopiert" erscheint erst nach erfolgreichem Kopieren, sonst „Kopieren nicht möglich — bitte manuell markieren." (bisher immer die Erfolgsmeldung). Bei 390 px stehen ID und Aufklapp-Symbol der Karten über dem Inhalt, die Seitenleiste scrollt in sich.
- **Standard-Zeitraum „Letzte 30 Tage"** (heute und die 29 Tage davor) statt „Diese Woche"; neue Vorauswahlen „Letzte 30 Tage" und „Letzte 12 Monate". Bei „Gesamt" beginnt das Diagramm am ersten Tag mit Zählwerten. Beginnt ein Zeitraum davor, nennt das Diagramm „Zählwerte liegen ab TT.MM.JJJJ vor".
- **Datumsauswahl bei wenig Platz** (`frontend/src/components/DateRangePicker`): Es entscheidet der Bereich, in dem das Popover zu sehen ist – das Fenster, eingeengt durch scrollende oder beschneidende Vorfahren (neben der Einstellungs-Sidebar nur der Inhaltsbereich), neu vermessen beim Öffnen und bei jeder Größenänderung. Passt das breite Popover (zwei Kalendermonate, 580 px) mit 8 px Rand nicht hinein, zeigt es einen Kalendermonat statt zwei (den, in dem der Zeitraum beginnt), ist höchstens 320 px und nie breiter als der sichtbare Bereich abzüglich 8 px Rand und steht ganz darin – bisher ragte es mit 580 px Mindestbreite bei 390 px links aus dem Bildschirm und lag bei einem Desktop-Fenster von 640 px zur Hälfte unter der Sidebar. Vorauswahlen über dem Kalender, „Anwenden" darunter. Passt das breite Popover, bleibt es unverändert (rechtsbündig am Auslöser); ragte es dabei links aus dem sichtbaren Bereich, rückt es so weit nach rechts, dass es ganz darin steht. „Anwenden" ist jetzt als primäre Schaltfläche zu erkennen (`bg-primary-button`, schwarze Schrift: 10,97:1 im dunklen, 7,61:1 im hellen Theme) – die bisherige Klasse `bg-theme-button-primary` gibt es in `tailwind.config.js` nicht, der Schalter hatte keine Fläche und war im dunklen Theme mit 1,22:1 kaum zu sehen.
- **Leerzustände:** kein sichtbares Widget → „Noch kein Widget vorhanden" mit Verweis auf „Widgets" (bisher blieb „Laden…" stehen); Widget ohne Zählwerte bzw. Zeitraum ohne Nachrichten → Hinweis im Diagrammrahmen, ohne Säulenplätze. Bei genau einem Widget entfällt die Widget-Auswahl.
- Keine Schemaänderung, keine Migration, keine neue Abhängigkeit. Das Zählerbuch wird nur gelesen; Schreibpfade, Kontingent und Nachtrag sind unverändert. Neue Texte in allen Sprachdateien (Deutsch und Englisch ausformuliert, sonst `null`).
- Tests: `server/__tests__/endpoints/embedAnalyticsSummary.test.js` (echte Route, echte SQLite-Datei, Löschjob), `server/__tests__/utils/helpers/ledgerTimeline.test.js`, `beginn_im_abschnitt` in `server/__tests__/models/embedChatsConversationFilter.test.js`; Frontend `frontend/__tests__/analyticsTimeline.test.mjs` (Zeitraum, Beschriftung, Kennzahlen, Geometrie), `embedAnalyticsView.test.mjs` (Diagramm, Kennzahlen-Streifen, Leerzustände, serverseitig gerendert) und `embedAnalyticsInteraction.test.mjs` (Tooltip mit Maus, Tastatur und Tippen, Klick auf eine Säule, Anfragen an den Server, Blättern nach jedem Wechsel, überholte Antworten, ID kopieren) sowie `dateRangePicker.test.mjs` (Datumsauswahl breit und schmal nach dem sichtbaren Bereich, Klassen und Kontrast). Der Test-Renderer rendert Komponenten jetzt auch mit Eigenschaften und hängt sie mit `mount()` in ein Dokument ohne Browser ein (Effekte laufen, Handler lassen sich aufrufen; `helpers/testDom.mjs`). Adresse und Rumpf der Anfragen stehen einmal in `server/__tests__/endpoints/support/embedAnalyticsRequests.js`; Frontend- und Server-Test prüfen beide dagegen.

### KIE-532 — Zählerbuch: Kontingent und Statistik unabhängig von Löschungen (2026-10-12)

- **Neue Tabelle `message_ledger`** (Migration `20261012150626_add_message_ledger`, dazu Index `embed_chats(embed_id, createdAt)`): eine Zeile je Workspace, Widget (`embed_id`, 0 = Workspace-Chat), Berliner Kalendertag und Berliner Stunde mit den Zählern `messages`, `copied`, `conversations_started`, `feedback_positive`, `feedback_negative`. Nur Zählspalten, keine Inhalte. Die Migration ist rein additiv (`CREATE TABLE`/`CREATE INDEX … IF NOT EXISTS`) und ändert keine bestehende Zeile.
- **Gezählt wird beim Anlegen der Chat-Zeile, in derselben Transaktion** (`MessageLedger.transaction` + `MessageLedger.record`, `server/models/messageLedger.js`). Chat-Zeile und Zähler entstehen gemeinsam oder gar nicht; scheitert die Transaktion, wird das Ereignis `message_ledger_write_failed` geschrieben. Zählregel unverändert: +1 je Chat-Zeile, auch bei `include = false`. Widget-Nachrichten zählen unter dem Workspace, dem das Widget beim Schreiben gehört.
- **Keine Löschung senkt den Verbrauch mehr:** Löschjob, „Chats löschen", einzelne Chats, Widget löschen, Nutzer löschen – das Zählerbuch bleibt. `messages` und `copied` sinken nie, es gibt keinen Codepfad dafür. **Widget umhängen verschiebt keinen Verbrauch** mehr.
- **Thread-Verzweigung zählt nicht mehr aufs Kontingent:** Kopien steigen in `copied`, nicht in `messages`. Vor dieser Änderung angelegte Kopien sind nicht erkennbar und bleiben gezählt.
- **Das Kontingent liest das Zählerbuch** (`countMessagesInDateRange`), sobald der Nachtrag als abgeschlossen markiert ist; bis dahin gilt die bisherige Live-Zählung. Danach dient die Live-Zählung nur dem Vergleich: Sind im Fenster mehr Chat-Zeilen vorhanden, als das Zählerbuch gebucht hat, wird `message_ledger_mismatch` geschrieben (höchstens einmal je Workspace und Stunde) – geliefert wird trotzdem das Zählerbuch. Bekannter Fehlalarm: ein in den Workspace umgehängtes Widget. Fenstergrenzen unverändert (`getBillingWindow`, KIE-531). Die Option `throwOnError` aus KIE-534 gilt auch für das Zählerbuch und die Markierung des Nachtrags: Sind sie nicht lesbar, wirft die Limitprüfung der Agent-Sitzung, statt 0 zu zählen oder still auf die Live-Zählung zurückzufallen; ohne die Option bleibt es bei 0 bzw. der Live-Zählung.
- **Nachtrag beim Start, vor Annahme von Anfragen** (`server/utils/boot/messageLedgerBackfill.js`): hält den höchsten Zeilenschlüssel beider Chat-Tabellen fest, trägt den Bestand bis dahin in Paketen nach und markiert den Abschluss in `system_settings` (`message_ledger_backfill`: Zustand, Wasserstand je Tabelle, Abschlusszeit). Wiederholbar und nach Abbruch fortsetzbar; der Stand jedes Workspaces ist danach exakt derselbe wie davor. Schlägt er fehl, startet der Server trotzdem (Ereignis `message_ledger_backfill_failed`, Kontingent weiter aus der Live-Zählung). Gemessen: 1,6 Mio. Chat-Zeilen (2,9 GB) in 19 s, mit kaltem Seiten-Cache 38 s. **Der Start des Containers dauert beim ersten Mal entsprechend länger.**
- **Bewertungen und Konversationen:** `updateFeedbackScore` bucht den Übergang auf die Stunde, in der die Nachricht entstand (nie unter 0, fremde Sessions ändern nichts). Stehen für Widget und Stunde Zeilen unter zwei Workspaces (in dieser Stunde umgehängt), wird eine Bewertung dort abgezogen, wo sie steht. `conversations_started` steigt, wenn es für `COALESCE(conversation_id, session_id)` im Widget noch keine Zeile gab.
- **Öffentlicher Bewertungs-Endpunkt** (`POST /embed/:embedId/:sessionId/feedback`): `chatId` muss eine positive ganze Zahl sein (sonst 400, ohne Datenbankzugriff). Die Chat-Zeile wird zuerst außerhalb der Reihe der Zählerbuch-Transaktionen gelesen; nur ein Treffer mit geänderter Bewertung öffnet eine Transaktion. Je Widget und Sitzung höchstens 30 Bewertungen je Minute, höchstens 32 Bewertungen gleichzeitig in der Reihe – darüber antwortet der Endpunkt mit **429** (`success: false`). Chat-Speicherungen werden nie abgewiesen.
- **Absicherung der Migration:** `docker-entrypoint.sh` ruft nach `prisma migrate deploy` `server/scripts/ensure-message-ledger.js` auf (führt die Anweisungen der Migration idempotent aus, braucht kein `sqlite3` im Image, nie fatal).
- **Parallele Schreibzugriffe:** `server/utils/prisma/engineThreads.js` setzt `TOKIO_WORKER_THREADS` für die Query-Engine auf mindestens 2 × Kerne + 2 (mehr Arbeits-Threads als Verbindungen; der Pool der Engine hat 2 × physische Kerne + 1); Zählerbuch-Transaktionen eines Prozesses laufen nacheinander. Ohne beides blockieren wartende Schreiber die offene Transaktion bis zum Busy-Timeout (gemessen auf 4 Kernen ab 8 parallelen Anfragen). Der Server nimmt die Variable nach dem Nachtrag wieder zurück (die Engine behält ihre Threads), damit sie nicht für LanceDB gilt, das erst mit den Anfragen lädt. Der Job `sync-watched-documents` (eigener Prozess, lädt ebenfalls LanceDB) nimmt sie nach seiner ersten Abfrage zurück. **Ein vom Betrieb gesetzter Wert gilt für die Engine nur, wenn er dieses Minimum erreicht:** Ein kleinerer oder ungültiger Wert wird für die Engine ersetzt, eine Konsolenwarnung nennt beide Werte (gemessen: mit dem Wert 2 steht der Server unter Last über 90 s still); für später ladende Module gilt danach wieder der Wert des Betriebs. Batch-Transaktionen (`prisma.$transaction([…])`) sind für Schreibpfade unzulässig und per Quelltext-Test gesperrt (Prisma 6.14 lässt mit SQLite nach einem fehlgeschlagenen COMMIT die Verbindung mit offener Transaktion zurück); die vier Aufrufe aus dem Upstream-Bestand (`workspaceUsers`, `passwordRecovery`, `vectors`) sind als Ausnahmen benannt und unverändert.
- **Selbsttest der Query-Engine beim Start** (`server/utils/boot/messageLedgerEngineCheck.js`), nach dem Nachtrag und vor Annahme von Anfragen: Die Arbeits-Threads müssen über der Poolgröße liegen, die die Engine beim Verbinden selbst nennt (`Starting a sqlite pool with N connections`, mitgelesen ohne Änderung am Logging); dazu laufen auf einer temporären SQLite-Datei so viele interaktive Transaktionen gleichzeitig, wie der Pool Verbindungen hat (höchstens 7: jeder weitere wartende Schreiber verlängert auch den bestandenen Lauf), plus 3, mit je zwei Rundläufen und einer Zeitgrenze von 1,5 s. Die Transaktionen nehmen die Schreibsperre, ändern aber keine Zeile: Der gemessene Lauf schreibt nicht auf die Platte, eine langsame Platte löst deshalb keinen Alarm aus (mit ändernden Transaktionen rund 40 `fsync` und ein Fehlalarm ab etwa 40 ms je `fsync`). Bestanden dauert das rund 0,06 s (5 Verbindungen). Nicht bestanden: Konsolenfehler und neues Ereignis `message_ledger_engine_check_failed` (`reason`: `threads_not_above_pool`, `transactions_timed_out`, `transactions_failed` oder `check_error`, wenn sich der Test nicht ausführen ließ; dazu Poolgröße und Thread-Zahl) – der Server startet trotzdem. Abhilfe: `TOKIO_WORKER_THREADS` über die Zahl der Verbindungen setzen. Ein nicht bestandener Lauf verzögert den Start um einige Sekunden (bis die stehenden Transaktionen enden, höchstens 10 s). Im Storage entsteht keine Datei, die Datenbank des Servers wird nur für das Ereignis angefasst.
- **Ereignisse für den Tagesbericht:** `message_ledger_write_failed`, `message_ledger_mismatch`, `message_ledger_backfill_failed`, `message_ledger_engine_check_failed` (Selbsttest der Query-Engine beim Start), `message_ledger_marker_recovered` (Markierung des Nachtrags fehlte bei gefülltem Zählerbuch; es wird dann nicht ein zweites Mal nachgetragen). Die Ereignisse enthalten keine Inhalte von Nachrichten. `message_ledger_write_failed` wird je Quelle, Workspace bzw. Widget und Stunde höchstens einmal geschrieben; das nächste Ereignis nennt unter `suppressed`, wie viele Fehler dazwischen nicht gemeldet wurden (in der Konsole steht jeder). Als gemeldet gilt ein Fehler erst, wenn sein Ereignis im Protokoll steht: Lässt es sich nicht schreiben (etwa bei derselben Schreibsperre), versucht es der nächste Fehler erneut, sonst der Server nach 60 s. Was in einer Stunde nach dem Ereignis noch scheitert, wird mit dem Stundenwechsel nachgereicht. Nachgereichte Ereignisse tragen `deferred: true` und `lastFailureAt` (Zeitpunkt des letzten Fehlers); offene Meldungen stehen nur im Speicher des Prozesses.
- **Für den Rollout:** `quota-snapshot.js snapshot --mode current` vor der Migration, `snapshot --mode current --source ledger` nach Migration und Nachtrag, `compare-ledger` muss für jeden Workspace „identisch" melden (sonst Status 1). Auf einem weiterlaufenden Container lässt sich der Stand der Stunde von `--now` nicht bestimmen, wenn danach in dieser Stunde ein Thread verzweigt oder eine späte Chat-Zeile gelöscht wurde („nicht auswertbar" bzw. „abweichend") – dann auf einem eingefrorenen Stand wiederholen. `quota-snapshot.js --deleted-report` listet je Workspace die im laufenden Fenster protokollierten Löschmengen als Vorschlag für eine manuelle Abbuchung (bucht nichts). `ledger-resync.js --from=<YYYY-MM-DD>` hebt nach einem Rollback auf ein älteres Image die Stunden ab dem Datum auf den Stand der vorhandenen Zeilen an (senkt nie). Ein älteres Image startet auf der migrierten Datenbank ohne Fehler (`prisma migrate deploy`: „No pending migrations"), zählt aber nicht.
- Tests gegen eine echte SQLite-Datei aus den Migrationen (`server/__tests__/helpers/sqliteTestDatabase.js`), grün in `TZ=UTC`, `Europe/Berlin` und `America/New_York`. Keine neue Abhängigkeit, keine Änderung an Rollen- oder Rechteprüfungen.

### KIE-533 — Kontingent: Umgehungen über Rollen geschlossen (2026-10-12)

- **Limit, Zyklusstart und Zyklusdauer ändert über die Oberfläche nur noch `admin`.** `POST /workspace/:slug/update` verwirft für alle anderen jetzt auch `cycleStartDate` und `cycleDurationMonths` (bisher nur `messagesLimit`); ein Manager konnte den Verbrauch über einen neuen Zyklusstart auf 0 setzen. Die Abrechnungsansicht zeigt die drei Felder für Manager gesperrt. Wie bisher schon beim Limit gilt das auch ohne Mehrbenutzermodus: Dort ändert nur die API mit Schlüssel. **Kunden mit Rolle `manager`, die den Zyklus bisher selbst gepflegt haben, wenden sich an Kufer.**
- **Workspaces legt nur noch `admin` an:** `POST /admin/workspaces/new` antwortet für `manager` mit 403 (ein neuer Workspace hat kein Limit).
- **Widget-Endpunkte sind an den Workspace gebunden.** Ändern, Löschen, Logo hochladen/entfernen, einzelnen Chat löschen und `analytics/overview`: Ein Nutzer mit Rolle `default` braucht die Mitgliedschaft im Workspace des Widgets, sonst 403 (auch für ein unbekanntes Widget). Anlegen und Umhängen (`workspace_id`) nur in einen Workspace, auf den er selbst Zugriff hat. `admin` und `manager` sind nicht eingeschränkt; ohne Mehrbenutzermodus wird nicht geprüft. `DELETE /embed-chats/clear/:embedId` bleibt `admin`/`manager` vorbehalten und antwortet für `default` jetzt mit 403 statt 401. Auch die einzelne Konversation (`GET /embed/:embedId/conversation/:sessionId`) ist so gebunden – 403 ohne Inhalte für ein fremdes Widget – und beachtet wie die Konversationsliste `DISABLE_VIEW_CHAT_HISTORY` (422).
- `POST /embed/:embedId/analytics/overview` beachtet `DISABLE_VIEW_CHAT_HISTORY` (422) und zählt wie die Konversationsliste nur `include = 1`. **Die Zahlen können dadurch kleiner ausfallen als bisher.**
- **Sammel-Export aller Widget-Chats nur für `admin`:** `GET /system/export-chats?chatType=embed` antwortet für `manager` und `default` mit 403; die Schaltfläche ist für sie ausgeblendet. Der Export der Workspace-Chats ist unverändert.
- **Ungültige Abrechnungswerte werden mit 400 abgelehnt statt umgedeutet** (`POST /v1/workspace/:slug/update`, `POST /v1/workspace/new`, Oberfläche): `messagesLimit` ganze Zahl ≥ 0 oder `null`; `cycleDurationMonths` aus 1, 2, 3, 4, 6, 12 oder `null` und nur zusammen mit einem Startdatum (gesendet oder gespeichert); `cycleStartDate` als ISO-Datum zwischen 2020-01-01 und heute + 5 Jahre oder `null`. Antwort: `{ workspace: null, message, errors: { <Feld>: <Meldung> } }`, gespeichert wird dann nichts. Bisher wurde z. B. `"abc"` oder `-1` zu unbegrenzt, `"10.000"` zu 10 und eine Dauer von 5 zu einem Monat. Gültige Aufrufe antworten wie zuvor; `null`, `""` und Zahlen als Zeichenkette (`"500"`) gelten weiter. **Wer nur das Startdatum entfernt, muss die Dauer mit auf `null` setzen.** Ebenfalls abgelehnt werden Schreibweisen, die bisher durchliefen: ein Datum ohne führende Nullen, mit Schrägstrichen oder Punkten (`2026-9-1`, `2026/09/01`, `01.09.2026`) und Zahlen mit Vorzeichen, Punkt oder Zusatz (`+500`, `500.0`, `1.000`). Bei getrennten Aufrufen zuerst das Startdatum, dann die Dauer senden.
- Bestandswerte bleiben stehen: Ein Wert, der unverändert zurückgesendet wird, wird nicht geprüft; Lesen, Chatten und das Speichern anderer Felder scheitern nicht an einem Altwert. Beim Startdatum gilt auch der reine Berliner Kalendertag des gespeicherten Werts als unverändert – der Tag, ab dem abgerechnet wird; so zeigt und sendet ihn die Abrechnungsansicht (bisher der UTC-Tag, der bei einem Zeitpunkt am späten UTC-Abend wie `2026-09-01T00:00:00+02:00` einen Tag zu früh lag). Der gespeicherte Zeitpunkt bleibt dann stehen. Jeder andere Tag ist eine Änderung des Zyklusstarts und wird geprüft und gespeichert.
- **`messagesLimit = 0` heißt überall „gesperrt", `null` „unbegrenzt"** – jetzt auch in `cycleHelpers` (`isCycleLimitReached`, `messagesRemaining`) und in der Abrechnungsansicht (bisher dort wie unbegrenzt behandelt).
- Keine Schemaänderung, keine Migration; Zählung und Fenstergrenzen unberührt.

### KIE-534 — Kontingent: Limitprüfung für `@agent` im GUI-Chat (2026-10-12)

- `@agent` umging das Nachrichtenlimit. Jetzt prüft `stream.js` das Limit vor dem Start einer Agent-Sitzung, und der Agent-WebSocket prüft es vor jeder weiteren Nutzernachricht. Am Limit erscheint dieselbe Meldung wie im normalen Chat; es entsteht keine Sitzung und keine Chat-Zeile.
- Der Workspace wird je Prüfung frisch geladen (ein geändertes Limit gilt sofort); die Prüfung wartet, bis die vorige Antwortzeile gespeichert ist.
- Kann der Verbrauch nicht gezählt werden, endet die Agent-Sitzung mit einer neutralen Meldung, statt mit Verbrauch 0 weiterzulaufen. Die Zählfunktionen kennen dafür die Option `throwOnError` (Standard `false`); normaler Chat, Embed und API verhalten sich unverändert.
- Ein Bail-Kommando (`exit`) während des Sitzungsstarts beendet die Sitzung ohne Agent-Start und ohne Verbrauch. Bisher beendete ein solcher Frame vor dem Aufbau der Agent-Laufzeit den Serverprozess.
- Keine Schemaänderung, keine neue Abhängigkeit. Weitere Absturzwege über fehlerhafte WebSocket-Frames (Bestand aus dem Upstream-Code): KIE-540.

### KIE-531 — Kontingent: ein einheitliches Zyklusfenster in Berliner Zeit (2026-10-12)

- Eine Funktion bestimmt das Abrechnungsfenster: `getBillingWindow` (`server/utils/helpers/billingWindow.js`). Fenster = `[Start 00:00 Berliner Zeit, nächster Start 00:00 Berliner Zeit)`, ausdrücklich `Europe/Berlin`, unabhängig von `TZ` des Containers. Zählung, Gutschriften/Abbuchungen, API und Abrechnungsansicht verwenden sie.
- **Keine Lücke mehr am Zykluswechsel:** Bisher zählten Nachrichten und Buchungen am Reset-Tag zwischen 00:00 Uhr und 01:00/02:00 Uhr Berliner Zeit in keinem Zyklus. Sie zählen jetzt im neuen Zyklus.
- **Der Reset-Tag wandert nicht mehr:** Start am 29.–31. fällt jeden Zyklus auf den Originaltag, soweit der Monat ihn hat (31.01. → 28.02., 31.03., 30.04. …). Bisher blieb er nach dem ersten kurzen Monat auf dem 28. hängen. **Betroffene Workspaces sehen ein anderes Reset-Datum.**
- **Zyklusstart in der Zukunft:** Bis zum Starttag gilt der Berliner Kalendermonat mit dem gesetzten Limit (bisher zählte bis dahin nichts); mit dem Starttag beginnt der erste Zyklus bei 0. `cycleInfo` der API ist bis dahin `null`.
- API-Felder unverändert in Name und Typ. `currentCycleStart`, `currentCycleEnd` (letzter Tag des Zyklus) und `nextReset` sind Tagesmarken: 00:00 UTC des Berliner Kalendertags, das ISO-Datum nennt also immer den richtigen Tag. `daysRemaining` zählt Kalendertage bis zum Reset.
- Keine Schemaänderung, keine neue Abhängigkeit. Zählquelle bleibt die Live-Zählung (Zählerbuch: KIE-532).
- **Abrechnungsansicht rechnet nicht mehr selbst:** `GET /workspace/:slug/usage` liefert zusätzlich `resetInfo` (`nextReset`, `daysRemaining`) für das laufende Fenster, auch im Kalendermonat und vor dem Zyklusstart – dieselben Werte wie die Sperrmeldung. Kunden- und Admin-Ansicht zeigen sie an; beginnt der erste Zyklus im laufenden Monat, ist der genannte Reset der Starttag. Die ungenutzte Altkomponente `CycleSettings` ist entfernt.
- Die Limit-Meldung des OpenAI-kompatiblen Pfads wird aus demselben Fenster gebildet (`getWorkspaceMessageLimitErrorText`), nicht mehr aus dem Kalendermonat des Prozesses.
- **Vor dem Rollout:** `server/scripts/quota-snapshot.js` (ohne laufenden Server gegen die SQLite-Datei) erstellt je einen Schnappschuss mit den bisherigen (`--mode legacy --legacy-tz <TZ des Containers>`) und den neuen Grenzen (`--mode current`), beide mit demselben `--now`; `compare` nennt je Abweichung die Ursache, listet Workspaces, die durch die neuen Grenzen ihr Limit erreichen, und endet bei einem unerklärten Unterschied mit Status 1. Eine eigene Liste nennt die Workspaces mit Starttag 29.–31., deren Zyklusstart oder nächster Reset wegen der bisherigen Klemmung auf einen anderen Tag fällt, auch bei unverändertem Stand. `compare` nimmt nur `legacy` → `current` mit demselben `--now` an; jede andere Paarung endet mit Status 2.
- Tests in drei Zeitzonen: `yarn test:tz` (bzw. `cd server && yarn test`) lässt Jest mit `TZ=UTC`, `Europe/Berlin` und `America/New_York` laufen; die CI verwendet diesen Aufruf.

### KIE-535 — Navigation: Obermenüpunkt „Chatbot" statt „Werkzeuge → Chat-Widgets" (2026-10-12)

- Einstellungs-Sidebar: neuer erster Block **Chatbot** mit **Widgets**, **Konversationen**, **Nachrichtentabelle** (vorher „Werkzeuge → Chat-Widgets" mit innerer Auswahlspalte „Widgets / Konversationen (neu) / Verlauf (klassisch)").
- Jede Ansicht hat eine eigene Adresse: `/settings/chatbot/widgets`, `/settings/chatbot/conversations`, `/settings/chatbot/messages`. Die alte Adresse `/settings/embed-chat-widgets` leitet auf die Widget-Liste um.
- Die Ansichten nutzen die volle Inhaltsbreite (linksbündig, höchstens 1180 px); die zweite Auswahlspalte und der mobile Zwischenschritt Liste → Vollbild entfallen. Inhalte der drei Ansichten unverändert.
- „Widgets" hängt nicht mehr am einsehbaren Chat-Verlauf (`DisableViewChatHistory`); „Konversationen" und „Nachrichtentabelle" weiterhin — ohne das Recht leiten ihre Adressen auf die Widget-Liste um.
- Kundennutzer (`default`) landen über das Einstellungssymbol auf „Konversationen" (bei abgeschaltetem Chat-Verlauf auf „Widgets").
- Das Design Center (`/settings/embed-config/:embedId/appearance`) bleibt eine Vollbildseite ohne Einstellungs-Sidebar (Einstellungen und Vorschau behalten ihre Breite); „Zurück" und der Rücksprung nach einem Ladefehler führen auf `/settings/chatbot/widgets`.
- Erste Frontend-Tests unter `frontend/__tests__/` (Node-Test-Runner, über `yarn test` mit ausgeführt): Sidebar-Zustand auf den drei Chatbot-Adressen, Design Center ohne Sidebar und mit beiden Rücksprüngen auf die Widget-Liste.
- Reines Frontend, keine Server- oder Datenbankänderung. Übersetzungen: neue Menünamen in allen Sprachdateien; die 421 Fork-Schlüssel, die in 21 Sprachdateien fehlten, stehen dort jetzt als `null` (Rückfall auf Englisch wie bisher), `verify:translations` ist grün.

### Auswahlstufe hinter dem Reranker — frühester Kurs bei Gleichstand, entfernt nie einen Kurs, höchstens eine Übersichtsseite (2026-10-08)

- Neue Nachstufe `contextSelection.js` in den Modi `rerank`/`hybrid_rerank`: Reranker-Pool `topK = max(topN, 12)`; die 2 relevantesten Kurse bleiben, weitere Kursplätze gehen bei Score-Gleichstand (Band 0,1, Boden 0,3) an den früher startenden Kurs; die Stufe entfernt nie einen Kurs — gestartete Kurse mit `bookable = false` sind Wartelisten-Kurse (Kufer-Status 4), bleiben in der Auswahl, wenn der Score sie dorthin trägt, rücken aber nie als „früher“ nach; bei klaren Kursfragen höchstens 1 Übersichtsseite. Reihenfolge bleibt Reranker-Reihenfolge.
- SystemSetting `course_selection` (Standard **an**, wirkt nur mit Kursspalten), Env `COURSE_SELECTION_KEEP/BAND/FLOOR`; Search-Trace-Block `selection`.
- Schalter aus / ohne Kursspalten / ohne Reranker-Scores: Ergebnis byte-gleich zum Stand davor (Snapshot-Tests gegen master).

### 7.8 — Metadatenfilter Standard an, Ortsliste nur Pipeline, LanceDB-Versionen 1 Tag (2026-09-30)

- `metadata_filters` ist ohne gespeicherten Wert **an** (vorher aus). Tabellen ohne Kursspalten (`start_date`) überspringen den Normalisierer-LLM-Aufruf (Schema-Check, 10 min gecacht). Abschalten auch mit `false`/`"OFF"`/`"0"`.
- Einstellungsseite „Suche & Retrieval" zeigt `metadata_filters` und `search_trace` jetzt mit dem gespeicherten Wert (vorher immer „aus", Speichern überschrieb den Wert). Das Eingabefeld der Ortsliste ist entfernt — `metadata_filter_locations` pflegt die Crawler-Pipeline (`sync_metadata_locations.py`, nächtlich).
- LanceDB `optimize()` räumt alte Tabellenversionen nach **1 Tag** statt 7 auf (`versionRetention.js`, auch im FTS-Backfill); die vor 10 min aktuelle Version bleibt für laufende Suchen erhalten. Vorher wuchsen Tabellen mit stündlichen Kurs-Updates auf > 60 GB.

### Search-Traces — vollständige Hybrid-/Reranker-Metriken (2026-07-08)

**Opt-in** per SystemSetting `search_trace` (off | on | full; GUI: Suche & Retrieval → Erweitert). Pro Suche eine JSONL-Zeile (`storage/search-traces/`): beide Arme (Latenz/Count/Top-Scores), RRF-Fusion (α, Arm-Herkunft), Reranker (Latenz, Degradation) und finale Dokumente mit Rang-Verschiebung (RRF→final). Datenschutz: Docs nur als id/title/Scores; Query-Text nur bei `full`. Auswertung: `searchTraceReport.js` (Latenz-Perzentile, Degradations-Rate, Reranker-Rettungen, BM25-Beiträge). Non-throwing, fire-and-forget — Ergebnis-Neutralität im Manual-Test belegt.

### KIE-480 — Metadaten-Filter: Zeit, Preis, Status, Format, Ort (2026-07-07)

**Opt-in** per SystemSetting `metadata_filters` (Default aus) + `metadata_filter_locations` (Standort-Whitelist, GUI: Settings → Suche & Retrieval).

- **Deterministischer deutscher Extraktor** (P0-Eval-Sieger: 68/68 Gold-Fälle; LLM-Arme 98,6 %/95,8 % — einziger Fehler: Kalender-Arithmetik) erkennt harte Bedingungen („dieses Quartal", „unter 50 €", „noch buchbar", „nur online", Orte nur aus Whitelist) auf der umgeschriebenen Query — 0 ms, keine zusätzlichen LLM-Calls.
- **`.where()`-Vorfilter** auf beiden Hybrid-Armen und in allen 4 Suchmodi; Injection-sicher (Whitelist/Escaping); Alt-Tabellen ohne Spalten → ungefilterter Fallback.
- **Gestufter Leere-Treffer-Fallback**: Voll → ohne Zeitbedingungen → ungefiltert, mit explizitem Hinweis an das LLM (nur Kontext, nie erfundene Quelle) — „im angefragten Zeitraum nichts, aber ab Oktober …".
- **Ingestion**: Kurs-Metadaten fließen vom Crawler (Pipelines-Branch `kie-480-metadaten-extractor`) über die Collector-Whitelist als flache LanceDB-Spalten; bestehende Tabellen migrieren automatisch per `addColumns` (typisierte NULLs, kein Re-Embedding).

### KIE-478 — LanceDB 0.31 + N-Gram-FTS für Deutsch (2026-07-07)

- **`@lancedb/lancedb` 0.15.0 → 0.31.0** (apache-arrow 19 → 18.1 wegen Peer-Range); alle drei Manual-Harnesse (9/9, 10/10, 7/7) und Jest-Baseline (191/195) grün gegen die neue Binary.
- **FTS-Tokenizer auf N-Gram (Trigramme)** umgestellt — „Yogakurs" findet „Yogakurse" (Komposita!), „Kurs" findet Flexionsformen, Kursnummern bleiben Top-Treffer. Zentrale Config in `ftsConfig.js` (geteilt von Ingestion + Backfill). Gemessen: 5000 Chunks ≈ 8,7 MB, FTS-Query ≈ 3 ms.
- **`backfillFtsIndex.js --rebuild`**: einmalige Tokenizer-Migration bestehender Indexe (replace, additiv — Vektoren/Zeilen unangetastet). Nach dem Deploy einmal pro Container ausführen.



### 🔍 Hybrid Search (Vektor + BM25) & konfigurierbarer externer Reranker (KIE-471)

**Additiv und per-Workspace opt-in.** Wenn `RERANKER_PROVIDER` nicht gesetzt ist und kein Workspace seinen Suchmodus ändert, bleibt das Verhalten identisch zum Upstream (reine Vektorsuche, optionaler eingebauter Native-Reranker). Bestehende Installationen ändern sich erst, wenn das Feature explizit aktiviert wird. Keine Prisma-Migration (die Spalte `vectorSearchMode` existiert bereits).

#### Hinzugefügt

- **Vier Suchmodi pro Workspace** (`vectorSearchMode`, nur LanceDB):
  - `default` — reine Vektorsuche (unverändert)
  - `hybrid` — gewichtete RRF-Fusion aus Vektor- und BM25-Keyword-Arm (`score = alpha/(k+rank_vec) + (1-alpha)/(k+rank_fts)`, `k=60`, `alpha=hybrid_weight`, Default 0.7)
  - `rerank` — Vektorsuche, dann Reranking
  - `hybrid_rerank` **(empfohlen)** — Union beider Arme, dedupe, dann entscheidet der Reranker; RRF nur als Fallback bei Reranker-Ausfall
- **Externer Reranker** (`server/utils/EmbeddingRerankers/generic/index.js`): HTTP-Client mit zwei Wire-Formaten — Cohere-kompatibel (LiteLLM, vLLM `/rerank`, Cohere, Jina, Infinity, Voyage) und TEI (HuggingFace Text-Embeddings-Inference, Bare-Array-Antwort). Factory `getRerankerProviderSelection()` schaltet über `RERANKER_PROVIDER`; ohne Wert wird der `NativeEmbeddingReranker` verwendet.
- **Graceful Degradation**: Bei jedem Fehler (8s-Timeout, Non-200, Malformed) werden die Dokumente unverändert (Vektor-/RRF-Reihenfolge) zurückgegeben — der Reranker wirft nie in den RAG-Pfad.
- **Globale ENV-Vars** (`RERANKER_PROVIDER`, `RERANKER_BASE_PATH`, `RERANKER_MODEL_PREF`, `RERANKER_API_KEY`) — auto-persistiert über die Admin-GUI; `RERANKER_API_KEY` wird in `currentSettings()` nur als Boolean maskiert.
- **Globale SystemSettings**: `vector_search_default`, `hybrid_weight` (0–1), `reranker_retrieval_topk` (1–100, Default 40), `reranker_instruction`.
- **Admin-GUI** (Settings → Search & Retrieval): globales Hybrid-/Reranker-Formular mit Progressive Disclosure; Workspace-Dropdown mit allen vier Modi (LanceDB-Guard). Hinweis: Workspace-Wert `default` bedeutet „folgt dem globalen Modus" — ein Opt-out auf reine Vektorsuche bei aktivem globalen Nicht-Default-Modus ist ohne Migration nicht möglich.
- **FTS-Index-Backfill** für bestehende LanceDB-Collections: `node server/utils/vectorDbProviders/lance/backfillFtsIndex.js [--dry-run]` (idempotent, read-safe).
- **Operator-Dokumentation**: `server/HYBRID_SEARCH_RERANKER.md` (4 Modi, RERANKER_*-Vars, Reranker-Container-Setup für vLLM/TEI, Shared-Container, deutsche Stemming-Grenze).
- **Eval-Harness-Skeleton** (TODO): `server/__tests__/utils/vectorDbProviders/searchModeEval.eval.js` — vergleicht default/hybrid/rerank/hybrid_rerank auf einem Query-Set (Query-Set + Reranker-Endpoint noch zu verdrahten, läuft absichtlich noch nicht).

#### Bekannte Einschränkung

- **Deutsches Stemming ist auf `@lancedb/lancedb` 0.15.0 ein No-Op.** Der BM25-Index nutzt nur `lowercase` + `asciiFolding`; `"Kurs"` matcht nicht `"Kurse"`. Hybrid hilft daher v.a. bei exakten Tokens (Kursnummern, Dozenten-Namen, Daten, Akronyme), nicht bei morphologischen Varianten. Details in `server/HYBRID_SEARCH_RERANKER.md`.

## [4.1.0] - 2026-02-23

### 📅 DateRange-Picker für Analytics Dashboard

**Problem gelöst:** Die bisherigen Zeitfilter ("Letzte Woche", "Letzter Monat", "Gesamt") waren **rollende Zeitfenster** - "Letzter Monat" änderte sich buchstäblich jede Stunde. Systematisches Abarbeiten (z.B. alle Konversationen vom Januar) war damit unmöglich.

#### Hinzugefügt

- **📅 DateRangePicker-Komponente** (`frontend/src/components/DateRangePicker/index.jsx`)
  - Chatbase-inspiriertes Design: Trigger-Button mit Kalender-Icon + Datumsbereich-Text
  - Popover mit Preset-Dropdown + Dual-Kalender (2 Monate nebeneinander)
  - "Anwenden"-Button für manuelle Kalenderauswahl
  - Click-outside schließt Popover ohne Änderung
  - Library: `react-day-picker` v9 mit deutscher Locale

- **🗓️ Feste Kalender-Presets** (keine rollenden Fenster mehr!):
  - Heute, Gestern, Diese Woche (ab Montag!), Dieser Monat, Letzter Monat, Gesamt
  - "Dieser Monat" = 1. bis heute, "Letzter Monat" = voller Vormonat

- **🎨 Theme-Overrides** für react-day-picker (Dark + Light Mode)
  - CSS-Variablen nutzen bestehende `--theme-*` Farben
  - Ausgewählte Range in Theme-Akzentfarbe

- **🌍 Translations**: Neue `date-picker.*` Keys (DE + EN)

- **📋 Browser-Testanweisung** (`BROWSER-TEST-DATEPICKER.md`): 15 GUI-Testfälle

#### Geändert

- **EmbedAnalyticsView**: State von `dateRange: "week"|"month"|"all"` auf `startDate/endDate` (Date-Objekte) umgebaut
  - `getDateRange()` Funktion entfernt
  - ISO-Strings als stabile useEffect-Dependencies
  - Default: "Dieser Monat" statt "Letzte Woche"

- **ConversationList**: Props von `dateRange`/`getDateRange` auf `startDate`/`endDate` (ISO-Strings) umgestellt
  - Pagination resettet auf Seite 1 bei Datumswechsel

- **CLAUDE.md**: Screenshot-Referenz-Pfade und Excalidraw-Export-Konventionen hinzugefügt

#### Entfernt

- Alte Translation-Keys `embed-analytics.last-week` und `embed-analytics.last-month`
- `getDateRange()` Funktion (ersetzt durch DateRangePicker-Presets)

#### Geänderte Dateien

| Datei | Aktion |
|-------|--------|
| `frontend/src/components/DateRangePicker/index.jsx` | **NEU** |
| `frontend/src/pages/.../EmbedAnalytics/index.jsx` | State-Umbau |
| `frontend/src/pages/.../EmbedAnalytics/ConversationList.jsx` | Props-Anpassung |
| `frontend/src/locales/de/common.js` | Translations |
| `frontend/src/locales/en/common.js` | Translations |
| `frontend/src/index.css` | CSS-Overrides |
| `frontend/package.json` | react-day-picker |
| `CLAUDE.md` | Konventionen |

---

## [4.0.0] - 2026-02-22

### 📊 Analytics Edition - Enhanced Metrics & Pagination

---

## [2.9.0] - 2026-02-22

### 🎯 Conversation ID Tracking & RAG Context Fix (Major Feature)

**Problem gelöst:** RAG Context enthielt vorher ALLE Nachrichten einer Session (auch aus alten Besuchen). Jetzt enthält der Context nur noch Nachrichten der AKTUELLEN Konversation.

#### Hinzugefügt

**Backend:**
- **📊 Conversation ID System**: Neues Feld `conversation_id` in `embed_chats` (UUID v4)
  - Database Migration: Automatische Backfill aller 27 bestehenden Chats mit `conversation_id = session_id`
  - Index auf `conversation_id` für Performance
  - Backwards kompatibel: Alte Chats ohne `conversation_id` funktionieren weiter

- **🎯 RAG Context Fix**: Backend nutzt jetzt `conversation_id` statt `session_id` für History-Retrieval
  - `recentEmbedChatHistory()` filtert nach Konversation statt Session
  - `forEmbedByUser()` unterstützt beide Identifier-Typen ('session_id' / 'conversation_id')
  - **Resultat:** Alte, irrelevante Nachrichten erscheinen nicht mehr im RAG Context!

- **🔌 Neue API-Endpunkte**:
  - `POST /embed/chats/conversations` - Globale Konversations-Liste (gruppiert nach conversation_id)
  - Workspace-Filtering für Rollen-basierte Zugriffskontrolle
  - Pagination Support (offset, limit)

**Frontend (Admin-UI):**
- **🗂️ Konversations-Gruppierung**: Neue Karten-Ansicht statt Flat-Liste
  - Jede Konversation als eigene Karte mit Preview-Text (erste Nachricht, 100 Zeichen)
  - Workspace-Name prominent angezeigt
  - Nachrichtenanzahl pro Konversation

- **🆕 "NEU" Badge**: Grüner Badge für Konversationen mit letzter Nachricht <1 Stunde
  - Badge-Style: `🆕 NEU` mit grünem Hintergrund & Border
  - Automatische Anzeige basierend auf `last_message_at` Timestamp

- **📅 Beide Zeitstempel**:
  - "Erstellt: DD.MM.YYYY, HH:MM:SS Uhr" (absolutes Datum)
  - "Letzte Nachricht: vor X Minuten/Stunden/Tagen" (relative Zeit)
  - Deutsche Formatierung: `formatDateTimeDE()` + `timeAgo()` Funktion

- **🔽 Expandable Details**: Klick auf Karte lädt alle Nachrichten der Konversation
  - User-Prompts & AI-Antworten chronologisch
  - Zeitstempel pro Nachricht
  - Collapse beim 2. Klick

**Widget (Embed):**
- **🎲 UUID v4 Generation**: Widget generiert conversation_id client-seitig
  - Hook: `useConversationId()` mit LocalStorage-Persistenz
  - Format: RFC 4122 UUID v4 (z.B. `f47ac10b-58cc-4372-a567-0e02b2c3d479`)
  - Nicht mehr: `Date.now() + Math.random()` (collision-unsafe)

- **🔄 Reset-Funktionalität**: "Clear Chat" generiert neue conversation_id
  - `resetConversationId()` löscht alte ID aus LocalStorage
  - Neue UUID wird generiert und gespeichert
  - Nächste Nachricht startet neue Konversation (eigener RAG Context!)

- **📤 Backend-Integration**: conversation_id wird an Backend gesendet
  - `ChatService.streamChat()` sendet `conversationId` Parameter
  - `ChatService.resetEmbedChatSession()` nutzt `conversationId` Query-Param
  - Fallback: Wenn Widget keine `conversationId` sendet → `conversationId = sessionId`

#### Geändert

- **Admin-UI**: Tab "Verlauf" zeigt jetzt gruppierte Konversationen (vorher: Flat-Liste aller Chats)
- **Database Query**: RAG Context Query nutzt `WHERE conversation_id = ?` statt `WHERE session_id = ?`
- **Widget Build**: Neu gebaut mit conversation_id Support (70% rewrite des minified JS)

#### Behoben

- **🐛 JSON-Parse-Fehler**: `safeJsonParse()` statt `JSON.parse()` in Konversations-Details
  - Problem: Alte Test-Daten hatten Plain-Text statt JSON im `response` Feld
  - Lösung: Fallback zu Plain-Text wenn JSON-Parse fehlschlägt

- **RAG Context Pollution**: Alte Nachrichten aus früheren Besuchen erscheinen nicht mehr im Context
  - Beispiel vorher: User besucht Seite am 01.01. ("Kontoeröffnung", 3 Nachrichten) + am 01.06. ("Öffnungszeiten", 2 Nachrichten) → RAG Context für 2. Frage enthielt ALLE 5 Nachrichten
  - Beispiel nachher: RAG Context für 2. Frage enthält nur 2 relevante Nachrichten

#### Technische Details

**Geänderte/Neue Dateien:**
- Backend: 4 Dateien (`schema.prisma`, `embedChats.js`, `embedManagement.js`, `embed.js`)
- Frontend: 4 Dateien (`embed.js`, `EmbedChats/index.jsx`, Translations)
- Widget: 8 Dateien (`useConversationId.js`, `chatService.js`, `App.jsx`, Header, ChatContainer, etc.)

**Database Migration:**
```sql
-- 20260222024816_add_conversation_id_to_embed_chats
ALTER TABLE embed_chats ADD COLUMN conversation_id TEXT;
UPDATE embed_chats SET conversation_id = session_id WHERE conversation_id IS NULL;
CREATE INDEX idx_embed_chats_conversation_id ON embed_chats(conversation_id);
```

**Tests:**
- ✅ E2E-Test: Widget → Backend → Database → Admin-UI
- ✅ RAG Context verifiziert: Konversationen getrennt (nur aktuelle Nachrichten im Context)
- ✅ UI-Tests: Karten, Badge, Expand, Zeitstempel (19/19 Features funktionieren)
- ✅ Browser-Test mit Claude Browser Tool (alle Checks bestanden)

#### Roadmap

- **Phase 1** (✅ ABGESCHLOSSEN): Conversation ID Tracking & RAG Context Fix
- **Phase 2** (📋 GEPLANT Q2 2026): LLM-basierte Analytics
  - Häufigste Fragen (Embeddings + Clustering)
  - Sentiment-Analyse pro Konversation
  - Problematische Nachrichten (Moderation API)
- **Phase 3** (🔮 ZUKUNFT Q3 2026): Advanced Features
  - Automatische FAQ-Generierung
  - Response-Quality-Scoring
  - Predictive Analytics (Lead Scoring, Churn-Risk)

Siehe `ROADMAP.md` für Details.

---

## [2.8.2] - 2025-01-30

### Verbessert
- **📅 Einheitliche deutsche Datumsformatierung**: Alle Zeitstempel werden jetzt im Format "DD.MM.YYYY, HH:MM:SS Uhr" angezeigt
  - Neue zentrale Funktion `formatDateTimeDE()` in `utils/directories.js`
  - Angewendet auf: Instance Workspaces, Users, Invitations, API Keys, Chats, Embed Chat History
  - Vorher: `2025-04-23T12:30:57.634Z` → Nachher: `23.04.2025, 12:30:57 Uhr`

---

## [2.8.1] - 2025-12-13

### Verbessert
- **🔒 Passwort-Bestätigung im Admin-Panel**: EditUserModal verlangt jetzt Bestätigung des neuen Passworts
  - Neues "Confirm Password" Feld verhindert Tippfehler beim Setzen von Kundenpasswörtern
  - Fehlermeldung "Passwords do not match" bei unterschiedlichen Eingaben
  - Submit wird blockiert bis beide Passwörter übereinstimmen

---

## [2.8.0] - 2024-12-11

### Hinzugefügt
- **🌍 Unicode-Spracherkennung**: Erkennt Arabisch, Hebräisch, Chinesisch, Japanisch, Koreanisch, Russisch, Griechisch, Thai, Hindi, Bengali direkt via Unicode-Ranges
  - `franc-min` versagt bei nicht-lateinischen Schriften
  - Unicode-Erkennung ist deterministisch und schneller
  - Fallback zu `franc-min` nur für lateinische Sprachen

- **🎵 Audio-Format Auto-Detection**: TTS-Endpoint erkennt Format via Magic Bytes
  - RIFF → WAV, OggS → OGG, fLaC → FLAC, sonst MP3
  - Korrekter Content-Type Header für alle Formate

### Geändert
- **STT Native FormData**: `form-data` Package durch native `FormData + Blob` ersetzt
  - `form-data` funktionierte nicht mit native `fetch()`
  - Behebt "multipart: NextPart: EOF" Fehler bei Groq

### Behoben
- **STT Endpoint**: Korrekte Filename-Ableitung aus Mimetype für Groq Whisper

---

## [2.7.0] - 2024-12-10

### Hinzugefügt
- **🎤 Embed Audio Endpoints**: Neue Server-Endpoints für Embed Widget STT/TTS
  - `GET /embed/:embedId/audio/status` - Prüft ob STT/TTS konfiguriert
  - `POST /embed/:embedId/audio/tts` - Text-to-Speech für Embed
  - Validiert embedId, keine User-Auth nötig

- **Frontend STT Verbesserungen**:
  - Server-STT Provider-Erkennung
  - Tooltip zeigt `[Server]` statt `[Groq]` an

### Geändert
- **TTS Normalizer**: Jetzt für ALLE TTS-Provider aktiv (OpenAI, ElevenLabs, Generic)
- **Kursnummern-Erkennung**: Universelles Pattern `[A-Z]{1,2}\d{4,5}[A-Z]?` für alle Sprachen

### Behoben
- **isTTSConfigured()**: Fehlende Funktion für Embed Audio Status Endpoint hinzugefügt

---

## [2.6.0] - 2024-12-09

### Hinzugefügt
- **TTS Text Normalizer**: Multilingualer Normalizer für bessere Sprachausgabe
  - Deutsche Zahlen (Tausender, Dezimal, Uhrzeiten)
  - Englische AM/PM Zeiten
  - Abkürzungen, Währungen, Einheiten
  - URL-Cleaning und Whitespace-Normalisierung

- **Stimmen für openedai-speech/Piper**:
  - 30+ Sprachen mit hochwertigen ONNX-Voices
  - Absolute Pfade in voice_to_speaker.yaml

### Behoben
- Ukrainische Stimme funktioniert jetzt korrekt (Pfad-Problem)
- Broken Voice Downloads (nl, pl, pt, kk, ml, sw, ne)

---

## [2.5.0] - 2024-12-XX

### Bestehende Features
- AnythingLLM Server mit Workspace-Chat
- RAG (Retrieval Augmented Generation)
- Multi-User Support
- Embed Widget Support
- TTS/STT Provider Integration
