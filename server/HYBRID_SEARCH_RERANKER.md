# Hybrid Search & External Reranker (KIE-471)

Operator guide for the Kufer-fork hybrid search (dense vector + BM25) and the
configurable **external** reranker.

This feature is **additive and per-workspace opt-in**. When `RERANKER_PROVIDER`
is unset and no workspace changes its search mode, behavior is **identical** to
upstream AnythingLLM (pure vector search, optional built-in native reranker).
Nothing here changes existing installs until you explicitly turn it on.

---

## 1. The four search modes

The search mode is resolved per workspace with this precedence (highest first):

`workspace.vectorSearchMode` → SystemSetting `vector_search_default` →
`VECTOR_SEARCH_DEFAULT` env → `"default"`.

Only LanceDB supports hybrid/rerank modes; other vector DBs fall back to pure
vector regardless of the setting.

| Mode | What it does | Reranker used? |
|------|--------------|----------------|
| `default` | Pure dense-vector (cosine) search. Unchanged upstream behavior. | No |
| `rerank` | Vector search, then rerank the candidates. | Yes |
| `hybrid` | Runs a vector arm **and** a BM25 keyword arm, fuses them app-side with weighted Reciprocal Rank Fusion (RRF). | No |
| `hybrid_rerank` **(recommended)** | The arms share the `reranker_retrieval_topk` nomination budget via per-arm quotas (`hybrid_arm_split`, default 50/50; shares sum to the budget exactly). Slots freed by overlap or an under-delivering/failed arm are backfilled from the other arm, so the reranker always receives min(budget, available) candidates — none is dropped by RRF before the reranker has judged it. RRF order is used only as a fallback if the reranker fails; `hybrid_weight` has no effect on which candidates the reranker sees. | Yes |

**Weighted RRF** (used by `hybrid` and as the `hybrid_rerank` fallback):
`score = alpha/(k + rank_vec) + (1 - alpha)/(k + rank_fts)`, with `k = 60` and
`alpha = hybrid_weight` (default `0.7`, i.e. 70% weight on the vector arm).

> RRF `_relevance_score` values are tiny (~0.02). The `similarityThreshold`
> default (0.25) is deliberately **not** applied to fused RRF scores, so hybrid
> results are not silently dropped.

### Native vs external reranker

`rerank` and `hybrid_rerank` call `getRerankerProviderSelection()`:

- `RERANKER_PROVIDER` **unset** → built-in `NativeEmbeddingReranker`
  (on-device, CPU, mxbai-rerank-xsmall). No network. This is the default.
- `RERANKER_PROVIDER=cohere` or `=tei` → `GenericReranker` (HTTP client to your
  own reranker service).

---

## 2. German tokenization: n-gram (KIE-478)

Since the `@lancedb/lancedb` 0.31.x upgrade (KIE-478) the FTS index uses an
**n-gram tokenizer** (trigrams, `lowercase` + `asciiFolding`; single source of
truth: `utils/vectorDbProviders/lance/ftsConfig.js`). Empirically verified with
German course data:

- **Compounds match:** `"Yogakurs"` finds `"Yogakurse"` as the top hit — this
  is impossible for any stemmer and was the main German gap before.
- **Inflection matches:** `"Kurs"` finds `"Kurse"`, `"Kursen"`, etc.
- **Exact tokens stay dominant:** course numbers (KNR) score far above
  n-gram partial overlaps; BM25 keeps true hits on top.
- Trade-offs: the index stores trigrams (~5-7x more entries — megabytes at our
  table sizes; measured: 5000 chunks ≈ 8.7 MB total, FTS query ≈ 3 ms) and
  partial overlaps add slight noise, which the weighted RRF fusion (vector arm
  alpha 0.7) and the reranker absorb.

The German **stemmer** on 0.31 was evaluated and rejected: it clusters
`"Kurse"`/`"Kursen"` but keeps `"Kurs"` separate and never splits compounds.
Do not promise lemmatization to customers — n-gram is surface-form overlap,
not linguistic analysis; the vector arm continues to carry semantics.

**Migration note:** existing indexes keep the tokenizer they were created
with. After deploying this version, run the backfill once with `--rebuild`
(section 6) to recreate all `"text"` indexes with the n-gram config.

---

## 3. Configuration surface

### 3a. Environment variables (GLOBAL, auto-persist)

Set from the admin GUI (**Settings → Search & Retrieval**) — writing them there
persists them via `dumpENV`, so they survive restarts. They can also be seeded
in `server/.env` before first boot.

| Env var | Meaning | Example |
|---------|---------|---------|
| `RERANKER_PROVIDER` | Wire format: `cohere` or `tei`. Unset = native. | `cohere` |
| `RERANKER_BASE_PATH` | Base URL of the reranker service. `/rerank` is appended if you do not already point at a `…/rerank` or `…/v1/rerank` path. | `http://vllm-reranker:8000/v1/rerank` |
| `RERANKER_MODEL_PREF` | Model name sent to the service (ignored by TEI). | `BAAI/bge-reranker-v2-m3` |
| `RERANKER_API_KEY` | Optional bearer token. Leave **empty** for a trusted in-cluster/shared container. | *(empty)* |
| `RERANKER_TIMEOUT_MS` | How long to wait for the reranker before continuing without reranking (graceful degradation). `500`–`60000`. | `8000` |
| `VECTOR_SEARCH_DEFAULT` | Optional global default mode. Prefer the GUI setting. | `default` |

`RERANKER_API_KEY` is never returned by the API in cleartext — `currentSettings()`
exposes it only as a boolean `!!process.env.RERANKER_API_KEY`, and the GUI shows
a masked placeholder that is **not** written back over the real key on save.

### 3b. SystemSettings (GLOBAL tuning, not env vars)

Edited from the same GUI page; stored in the DB (no Prisma migration — the
`vectorSearchMode` workspace column already existed).

| Setting | Default | Range | Meaning |
|---------|---------|-------|---------|
| `vector_search_default` | `default` | one of the 4 modes | Global default mode; invalid values coerce to `default`. |
| `hybrid_weight` | `0.7` | `0.0`–`1.0` | Vector-arm weight (alpha) in RRF. Higher favors semantic, lower favors keyword. Ranks for real only in `hybrid` mode; in `hybrid_rerank` it merely orders the degradation fallback. |
| `reranker_retrieval_topk` | `40` | `1`–`500` | **Total** documents sent to the reranker. In `hybrid_rerank` the arms share this nomination budget via quotas (see `hybrid_arm_split`); unused slots are backfilled so the budget is always exhausted when candidates exist. Also bounds the native CPU reranker's workload. |
| `hybrid_arm_split` | `0.5` | `0.1`–`0.9` | Vector share of the `hybrid_rerank` nomination budget (Qdrant-prefetch-style per-arm quota; BM25 gets the rest). `0.5` = equal halves; raise for semantics-heavy corpora, lower for keyword-heavy ones. Does **not** weight results — the reranker judges all nominees purely by relevance. |
| `reranker_instruction` | `""` | free text | Optional instruction prepended to the query for instruction-tuned rerankers. Empty clears it. |

### 3c. Per-workspace override

Each workspace has a **Search Mode** dropdown (Workspace Settings → Vector
Database) offering all four modes. A workspace value **other than `default`**
overrides the global default; the value `default` means "follow the global
setting" (the column is non-null with schema default `"default"`, so an unset
workspace is indistinguishable from an explicit `default` — a workspace
therefore cannot pin itself to pure vector search while a non-default global
mode is active; this trade-off avoids a Prisma migration across ~40 client
databases). The dropdown is guarded to LanceDB workspaces only and shows this
hint on the `default` option.

---

## 3d. Metadata filters (KIE-480, opt-in)

With the SystemSetting `metadata_filters = on` (Settings → Search & Retrieval)
a **deterministic German extractor** (`server/utils/chats/metadataFilterExtractor.js`,
P0 eval winner: 68/68 gold cases; LLM arms lose exactly on calendar
arithmetic) parses hard constraints from the — already rewritten — query and
pre-filters retrieval via `.where()` on the flat metadata columns
(`start_date`, `start_minutes`, `weekdays`, `price`, `bookable`, `format`,
`location`) in ALL search modes and BOTH hybrid arms:

- time: "dieses Quartal", "nächste Woche", "ab Oktober", "abends", "dienstags"
- price: "unter 50 €", "kostenlos" — status: "noch buchbar", "freie Plätze"
- format: "nur online", "kein Onlinekurs" (negation) — location: only values
  from the `metadata_filter_locations` list (comma-separated, per customer,
  written nightly by the crawler pipeline from the course feed — not editable
  in the GUI) ever become filters. `metadata_filters` defaults to on; tables
  without course columns skip the normalizer LLM call.

Rules: ambiguous → NO filter (a missing filter degrades to today's behavior);
nothing reaches the SQL unvalidated; legacy tables without the columns fall
back to unfiltered queries. **Empty-result fallback** is staged: (1) full
filters, (2) time constraints dropped, (3) unfiltered — on relaxation the LLM
receives an explicit German note (context only, never a fabricated citation)
so the answer says "nothing in the requested period — but from October…".
Exception (since 16.11.2026): a course number named in the question (3g) finds
its course regardless of these filters; all other slots stay filtered, and the
relaxation decides exactly as before.

Data path: the course crawler (Pipelines repo, branch
`kie-480-metadaten-extractor`) sends the structured fields with each upload;
the collector whitelist validates them; ingestion auto-migrates existing
tables via `addColumns` (typed NULLs — no re-embedding needed).

---

## 3e. Search-Traces: Monitoring & Bewertung (opt-in)

SystemSetting `search_trace` (Settings → Suche & Retrieval → Erweitert):

| Wert | Verhalten |
|---|---|
| `off` | Default — nichts wird geschrieben |
| `on` | Voller Trace, Query nur als SHA1-Hash + Länge |
| `full` | Zusätzlich der Query-Text — **nur auf Test-Containern** |

Pro Suche entsteht eine JSONL-Zeile unter `STORAGE_DIR/search-traces/traces-YYYY-MM-DD.jsonl` mit: beiden Retrieval-Armen (Latenz, Trefferzahl, Top-20 mit Scores), RRF-Fusion (α, Kandidaten, Arm-Herkunft je Dokument), Reranker (Provider/Modell, Latenz, Degradations-Flag) und den finalen Dokumenten inkl. **Rang-Verschiebung** (RRF-Rang → Final-Rang; `shift > 0` = vom Reranker nach oben geholt). Dokumente erscheinen nur als id/title/Scores — keine Chunk-Volltexte. Tracing ist non-throwing und fire-and-forget (verändert weder Ergebnis noch Latenz messbar; im Manual-Test per Ergebnisvergleich belegt).

Auswertung zu einem Markdown-Bericht (Latenz-Perzentile, Degradations-/Fehlerraten, Ø-Rang-Verschiebung, „Reranker-Rettungen" jenseits topN, BM25- vs. Vektor-Beiträge der finalen Treffer, Relax-Statistik):

```bash
docker exec <container> node /app/server/utils/vectorDbProviders/lance/searchTraceReport.js
# oder gezielt eine Datei:
docker exec <container> node /app/server/utils/vectorDbProviders/lance/searchTraceReport.js /app/server/storage/search-traces/traces-2026-07-08.jsonl
```

---

## 3f. Auswahlstufe hinter dem Reranker (Kursdaten)

`server/utils/vectorDbProviders/lance/contextSelection.js`: deterministische Nachstufe in
den Modi `rerank` und `hybrid_rerank` (Chat, Embed, API, `POST /v1/workspace/:slug/vector-search`).
Sie bestimmt Menge **und Reihenfolge** der Kontexte nach der Regel „erst Relevanz, dann Datum“
(Stufenregel, Spezifikation `issues/kursauswahl-relevanz-datum.md`, beschlossen am 16.11.2026).
`topN` bleibt die Obergrenze, die Anzahl der Dokumente bleibt wie ohne Stufe.

1. **Pool:** Die Stufe wählt aus den ersten `max(topN, 12)` Treffern des Rerankers. Der Reranker
   gibt mit der Kategorieregel (Punkt 6, Standard) alle Kandidaten zurück (er bewertet ohnehin
   alle); die Treffer hinter dem Pool sind nur Reserve für den Ersatz von Kategorieseiten. Ohne
   die Regel wird er mit `topK = max(topN, 12)` aufgerufen (Ausnahme im gemeinsamen Lauf der
   Infoplätze, Abschnitt 3h). Kursdokument = Zeile mit gültigem `start_date` (KIE-480-Spalte).
2. **Zustände und zeitliche Priorität:** „Heute“ = Datum in `Europe/Berlin`.

   | Rang | Zustand | Bedingung | Nähe |
   |---|---|---|---|
   | 1 | `zukuenftig` | `start_date ≥ heute` und `bookable !== false` | Tage bis Start |
   | 2 | `laufend` | `start_date < heute` und `bookable !== false` (buchbar oder unbekannt) | 0 |
   | 3 | `warteliste` | `bookable === false`, auch bei künftigem Beginn | Tage bis Start, begonnen: keine (`null`) |

   Zeilen ohne gültiges `start_date` sind keine Kurse, sondern Nicht-Kurs-Dokumente (Punkt 5).

   **`bookable`-Semantik der Pipeline:** `bookable = false` schreibt die Crawler-Pipeline für
   Kufer-Status 4 („Warteliste/ausgebucht“). Der Kurs läuft noch und ist eine gültige Antwort.
   Abgeschlossene oder abgesagte Kurse bekommen `bookable` NULL und werden von der Feed-Uhr der
   Pipeline gelöscht. Ein Zustand „abgelaufen“ ist aus `bookable` deshalb **nicht** ableitbar:
   **Die Stufe entfernt nie einen Kurs aus dem Bestand**, sie wählt nur unter den Kandidaten.
   (Erste Fassung 7.18: `bookable === false` und gestartet → entfernt; die Nachmessung auf
   demo-next am 08.10.2026 zeigte, dass das laufende Wartelisten-Kurse mit Score 0,997 gegen
   spätere Kurse austauschte.)

3. **Stufenregel für die Kursplätze:** Platz für Platz ist der bestbewertete noch freie Kurs der
   Führende. Gleich relevant sind die noch freien Kurse mit `score ≥ Führender - 0,02` (Spanne)
   und `score ≥ 0,3` (Boden), deren Log-Odds `ln(p / (1 - p))` zudem höchstens 1,0 unter denen
   des Führenden liegen (Log-Odds-Spanne, D10, `p` auf `[1e-7, 1 - 1e-7]` begrenzt), weil der
   Reranker nahe 1 große Unterschiede in winzige Abstände staucht (0,9999 gegen 0,997: Abstand
   0,003, Log-Odds 3,4 auseinander). Unter ihnen gewinnt der kleinere Rang. Innerhalb desselben Rangs
   gehen Kurse mit künftigem Beginn vor, der früheste zuerst, auch auf der Warteliste (D7, nach
   der Live-Probe 8.2-rc6: zwölf ausgebuchte Termine „Einbürgerungstest“, die Quellen begannen
   mit dem 24.06. statt dem 21.01.); begonnene Wartelisten-Kurse folgen nach Score, laufende
   Kurse ordnet der Score. Bei gleichem Beginn der höhere Score, zuletzt die Reranker-Reihenfolge.
   Feste Relevanzplätze gibt es nicht (bis 8.1.3: 2 feste Plätze, die übrigen an die frühesten
   Kurse im Band 0,1, laufende Kurse mit Nähe 0).
   - **Garantie:** Kein gewählter Kurs steht vor einem späteren oder nicht gewählten Kurs, dessen
     Score mehr als die Spanne oder dessen Log-Odds mehr als die Log-Odds-Spanne höher sind. Ein
     deutlich relevanterer Kurs bleibt vorn, auch wenn er später beginnt.
   - **Boden:** Liegt der Führende unter 0,3, bekommt er den Platz (reine Score-Folge). Bei
     schwachen Trefferlisten zieht das Datum damit nichts nach vorn (Messung 08.10.2026: Eine
     Datumsordnung ohne Boden machte aus „Erste Hilfe“ den Kurs „Englisch 1“ mit Score 0,01).
     Ein Kurs unter dem Boden kommt nie von außerhalb der heutigen Top-N in die Auswahl
     (Ausnahme: als Ersatz für eine Kategorieseite, Punkt 6).
   - **Beispiel vhs-mainz (16.11.2026):** Sechs Termine „Yoga für den Rücken“ mit Score 0,99942
     bis 0,99955, zwei laufend seit 27.10.2026, zwei ab 26.01.2027, zwei ab 06.04.2027. Ausgabe:
     Januar, Januar, April, April, gleich wie der Reranker den Gleichstand ordnet. „Rücken- und
     Yin-Yoga“ ab 11.01.2027 (0,9953 bis 0,9966) liegt in der Spanne, auf der Log-Odds-Skala
     aber 2,0 bis 2,3 unter dem Führenden und zieht deshalb nicht vor (bis 8.2-rc8 stand es
     zweimal vorn).
   - **Beispiel genannter Titel (testset_v1, K4_titel-10):** „Wann findet der Kurs
     „Datenverwaltung am PC mit ACCESS“ statt?“ Der genannte Kurs hat 0,99991, die übrigen
     Access-Kurse 0,9972 bis 0,9995 (Log-Odds 1,7 bis 3,5 darunter). Er bleibt auf Platz 1; mit
     der Spanne allein verdrängte ihn der früheste Access-Kurs.
   - Wartelisten-Kurse weichen gleich relevanten buchbaren und laufenden Kursen; untereinander
     steht der früheste künftige Beginn vorn (D7). Laufende Kurse bleiben wählbar und stehen
     hinter künftigen Kursen gleicher Relevanz.
   - **Kursleitung in der Anfrage (8.2.1, Variante „Person“, `issues/kursauswahl-kursleitung.md`):**
     Nennt die Suchanfrage (dieselbe, die der Reranker bekommt, also nach dem Query Rewriter) den
     Nachnamen einer Kursleitung, die mindestens 2 Kurse im Pool hat, und hält der Führende diesen
     Namen, sind dessen Kurse schon bis 1,5 Log-Odds unter ihm gleich relevant (statt 1,0); Spanne
     0,02 und Boden 0,3 gelten unverändert, ein Kurs einer anderen Person unter der Schwelle 1,0
     wird übersprungen statt die Suche zu beenden. Kursleitung = Wert der ersten Zeile
     `Kursleitung:` im Text eines Kurses (leer oder mit Doppelpunkt: kein Name); Namen getrennt
     durch Komma, Semikolon, Schrägstrich, `&` oder „und“, Titel (Dr., Prof., Dipl., Mag., Frau,
     Herr, Herrn) fallen weg, ein Name braucht danach 2 Wörter, Nachname = letztes Wort. Treffer,
     wenn die Anfrage ihn als ganzes Wort nennt (Wörter ab 4 Zeichen, bei Doppelnamen genügt ein
     Teil ab 4 Zeichen), Groß- und Kleinschreibung egal. Anlass: Bei Kursleitungsfragen liegen
     deren Kurse beim Reranker oft mehr als 1,0 auseinander, weil das Thema die Bewertung prägt,
     und der nächste Kurs der Kursleitung stand nicht vorn (Messung 19.11.2026: bewertet 4,4
     gegen 3,0; echte Kursfragen 1 von 178 betroffen, Liste gleich). Die Garantie gilt dann mit
     1,5 statt 1,0 auf der Log-Odds-Skala.
4. **Reihenfolge der Ausgabe:** Die Kursplätze werden in der Folge der Stufenregel belegt.
   Nicht-Kurs-Dokumente behalten ihren Platz in der Reranker-Reihenfolge der gewählten Menge.
   Bis 8.1.3 blieb die Reranker-Reihenfolge, die Stufe änderte nur die Menge. Treffer der
   Kursnummernsuche (Abschnitt 3g) stehen weiterhin davor.
   **Bekannte Abweichung zur Prompt-Regel** („among equally relevant courses, the one with the
   earliest start date is #1“): Beide ordnen nur innerhalb einer Stufe gleich, also künftige
   buchbare Kurse untereinander (seit D7 auch künftige Wartelisten-Kurse untereinander).
   Laufende und ausgebuchte Kurse setzt die Stufe trotz früherem Beginn hinter gleich relevante
   künftige buchbare Kurse; der Prompt kennt diese Stufen nicht. Der Prompt bleibt in diesem
   Paket unverändert (HC4); Folgepunkt für ein Prompt-Paket.
5. **Übersichts-Deckel:** Bei einer klaren Kursfrage (≥ 3 Kurse mit `score ≥ 0,3`, Warteliste
   zählt mit) höchstens 1 Nicht-Kurs-Dokument (das bestbewertete). Ersetzt wird nur durch Kurse
   der heutigen Top-N oder mit `score ≥ 0,3`, in der Folge der Stufenregel; reichen die nicht,
   bleiben Übersichten drin (nie weniger Dokumente als heute).
6. **Kategorieregel (KIE-619, `issues/KIE-619-kategorieregel.md`):** Nach den Punkten 1 bis 5
   steht höchstens 1 Kategorieseite unter den gewählten Dokumenten, auch wenn die Stufe sonst
   nichts ändert (weniger als 2 Kurse, keine Reranker-Scores). Kategorieseite = kein Kurs, Titel
   nach der Namensregel `COURSE_OVERVIEW_TITLE` (Kursübersichten und Kurssuche-Seiten). Gezählt
   werden Abschnitte: Zwei Abschnitte derselben Übersicht sind zwei Kategorieseiten.
   - **Lehrkräfte-Seiten** (Titel mit `lehrkraefte`, `dozent` oder `kursleit`, Namensregel
     `TEACHER_TITLE`) zählen nicht als Kategorieseite und bleiben stehen (D3), weil Profile
     verschiedener Personen einander nicht ersetzen. Im Volltest kam keine vor. Das gilt auch für
     Profile unter Adressen wie `…_programm_kw_dozenten_…`. Nur mit `kategorie` im Titel ist eine
     solche Seite eine Kursübersicht, etwa Fortbildungen für Kursleitende (D4).
   - Die rangniedrigsten überzähligen weichen den nächstbesten Kursen oder Infoseiten in
     Reranker-Folge, zuerst aus dem Pool, dann aus der Reserve dahinter. Ein Mindestscore gilt
     für den Ersatz nicht. Ähnlichkeitsschwelle, Metadatenfilter, angeheftete Dokumente und
     ausgeschlossene Kurse wirken auf ihn wie auf jeden anderen Treffer. Nie Ersatz sind andere
     Kategorieseiten, Lehrkräfte-Seiten und eigene Wissenstexte (`bamf_…`, `wissensmodul`).
   - Fehlt Ersatz, bleibt die Kategorieseite: nie weniger und nie mehr Dokumente als ohne Regel.
   - Ersatzkurse stehen hinter den Kursplätzen der Stufenregel, Ersatz-Infoseiten auf ihrem Platz
     der Reranker-Folge.
   - **Grenze:** Die Regel gilt je Suche. Findet die Suche weniger als `topN` Treffer, füllt der
     Chat aus früheren Quellen auf (`fillSourceWindow`), ohne die Regel zu kennen; im Kontext
     können dann trotzdem mehrere Kategorieseiten stehen.
   - **Anlass:** Punkt 5 greift erst ab 3 Kursen über dem Boden. Am 14.12.2026 hatten von 643 Fragen
     172 trotzdem mindestens 2 Kategorieseiten unter 4 Quellen.
   - **Messung (15.12.2026, dieselben 643 Fragen, blind bewertet):** Regel zusammen mit 6 statt 4
     Quellen (Workspace-Einstellung `topN`): richtig 59 → 63 %, falsch 8 → 6 %, Antworten mit
     mindestens 2 Kategorieseiten 215 → 31. Die Regel allein mit 4 Quellen ist nicht gemessen.

| Steuerung | Wert |
|---|---|
| SystemSetting `course_selection` | `on` (Standard ohne Eintrag) / `off`; wirkt nur in Tabellen mit Kursspalten (`hasCourseMetadata`) |
| Env `COURSE_SELECTION_TIE_SPAN` | Spanne „gleich relevant“, Standard `0.02`, 0 bis 1 mit Dezimalpunkt; `0` = nur exakter Gleichstand; ungültige Werte → Standard, einmal ein Hinweis `[Auswahlstufe]` im Log |
| Env `COURSE_SELECTION_TIE_LOGIT` | Log-Odds-Spanne „gleich relevant“ (D10), Standard `1.0`, endliche Zahl größer 0 mit Dezimalpunkt; `100` schaltet die Bedingung praktisch ab (Rückweg ohne Neubau, Stand vor 8.2-rc11); ungültige Werte (`0`, negativ, Text) → Standard, einmal ein Hinweis `[Auswahlstufe]` im Log; leer gilt als nicht gesetzt |
| Env `COURSE_SELECTION_FLOOR` | Boden, Standard `0.3`, 0 bis 1; ungültige Werte → Standard, einmal ein Hinweis im Log |
| Env `COURSE_SELECTION_PERSON_LOGIT` | Log-Odds-Spanne unter den Kursen einer in der Anfrage genannten Kursleitung (8.2.1), Standard `1.5`, endliche Zahl ab 0 mit Dezimalpunkt; `0` schaltet die Regel ganz ab (keine Erkennung, Ergebnis wie 8.2, Rückweg ohne Neubau); wirksam ist der größere Wert aus ihr und `COURSE_SELECTION_TIE_LOGIT` (D1); ungültige Werte (negativ, Text) → Standard, einmal ein Hinweis `[Auswahlstufe]` im Log; leer gilt als nicht gesetzt |
| Env `COURSE_SELECTION_MAX_CATEGORY` | Höchstzahl Kategorieseiten unter den gewählten Dokumenten (Punkt 6, KIE-619), Standard `1`, ganze Zahl ab 0; `0` schaltet die Regel ab (Auswahl, Reranker-Aufruf und Suchspur wie vor der Regel, Rückweg ohne Neubau); ungültige Werte → Standard, einmal ein Hinweis `[Auswahlstufe]` im Log; leer gilt als nicht gesetzt |
| Env `COURSE_SELECTION_KEEP` / `_BAND` | seit der Stufenregel ohne Wirkung; ist eine davon gesetzt, steht einmal ein Hinweis im Log |

**Unverändert (byte-gleich zum Stand ohne Stufe):** Schalter aus oder Tabelle ohne
Kursspalten; nur dann ruft der Pfad den Reranker wie bisher mit `topK = topN` auf. Bei
aktivem Schalter und Kursspalten gibt der Reranker mehr zurück (Punkt 1; ohne Kategorieregel
`topK = max(topN, 12)`, im gemeinsamen Lauf der Infoplätze `topK = 50`, Abschnitt 3h). Die Stufe
sieht immer nur die ersten `max(topN, 12)` als Pool, und diese Zahl steht als `poolTopK` in der
Suchspur. Bei Reranker ohne Scores (Degradation) oder < 2 Kursen unter den Kandidaten
bleibt das Ergebnis bis auf ersetzte Kategorieseiten (Punkt 6) byte-gleich,
weil die Stufe dann genau die ersten `topN` Kandidaten (`ordered.slice(0, topN)`) liefert.
Belegt durch Snapshot-Tests, die gegen den Stand vor der Stufe aufgenommen wurden
(`__tests__/utils/vectorDbProviders/lance/selectionPaths.test.js`).
Im Modus `rerank` behält die Stufe die bisherige Dokumentanzahl: Ähnlichkeitsschwelle und
Pin-Filter wirken dort erst nach dem Reranker, die Stufe wählt nur aus den zulässigen
Kandidaten und liefert so viele, wie unter den ersten `topN` zulässig waren.

**Search-Trace:** Block `selection` mit `active`, `reason` (`off`, `no_metadata`, `degraded`,
`few_courses`, …), `courseQuery`, `changed` (andere Menge als die Score-Top-N), `reordered`
(andere Reihenfolge als die Reranker-Reihenfolge der gewählten Menge), `rule` (z. B.
`stufe-span0.02-logit1-floor0.3-deckel1-person1.5-kategorie1`, ohne Kategorieregel ohne das
letzte Glied), `poolTopK` und `swappedIn`/`swappedOut` je Dokument (id,
title, rerankRank, score, naehe, state = `zukuenftig`/`laufend`/`warteliste`/`kein-kurs`, kind,
reason = `datum` (Kurs gegen einen gleich relevanten mit zeitlichem Vorrang getauscht),
`deckel` (Übersicht durch Kurs ersetzt) oder `kategorie` (Kategorieregel, als eigener Schritt
danach angehängt)). Je Grund stehen gleich viele Dokumente in `swappedIn`
wie in `swappedOut`. Zuerst stehen `datum` und `deckel` (`swappedIn` in Ausgabereihenfolge,
`swappedOut` in Reranker-Folge), danach `kategorie`, beide in Reranker-Folge. Holt die
Kategorieregel ein Dokument zurück, das die Stufe ausgewechselt hatte, steht es in beiden Listen
und wird ausgeliefert; was ausgeliefert wurde, zeigt `final.docs`.
`person` (8.2.1) zeigt die Kursleitungs-Regel nur mit Zahlen und Wahrheitswerten: `matched`
(Nachname einer Kursleitung mit mindestens 2 Kursen erkannt), `courses` (Kurse mit diesem
Schlüssel), `applied` (ein Führender trug ihn). Der Nachname steht nie in der Spur, weil er aus
der Anfrage stammt, die bei Stufe `on` nur als Hash erscheint.
`categoryCap` zeigt die Kategorieregel: `max` (Grenze), `replaced` (ersetzte) und `kept` (mangels
Ersatz behaltene überzählige Kategorieseiten), je Abschnitt gezählt; das Feld fehlt, wenn die Regel aus ist. Ein Ersatz
aus der Reserve hat einen `rerankRank` ab `poolTopK` (im Modus `rerank` ab der Zahl der zulässigen
Pool-Treffer). Im Log steht je Suche mit überzähligen Kategorieseiten eine Zeile
`Auswahlstufe: <Workspace>: Kategorieregel (höchstens 1): … ersetzt, … ohne Ersatz behalten`,
nur mit Zahlen.
`rerank.returned` zählt im Modus `hybrid_rerank` den Pool, `final.count` die ausgelieferten Dokumente.
`final.docs[].rerankRank` ist der Rang in der Reranker-Folge vor der Stufe (0-basiert; im Modus
`rerank` unter den Kandidaten nach Ähnlichkeitsschwelle und Pin-Filter; ohne Stufe gleich
`finalRank - 1`; `null` für einen Treffer der Kursnummernsuche, der nicht unter den
ausgewählten Dokumenten war). `shift` bleibt die Verschiebung vom Rang vor dem Reranker zur
Endposition (Reranker und Stufe zusammen); `searchTraceReport.js` rechnet die
„Reranker-Wirkung“ (Top-1, Rang-Verschiebung, Rettungen) gegen `rerankRank`, Suchspuren ohne
das Feld (vor 8.2) wie bisher gegen die Endposition. `selectContexts` gibt denselben Rang je
Ausgabeplatz als `rerankRanks` zurück.

---

## 3g. Kursnummern in Fragen

`server/utils/vectorDbProviders/lance/courseNumberLookup.js` (Spezifikation
`issues/kursnummer-erkennung.md`, immer an, ohne Schalter): Nennt eine Frage eine
Kursnummer, auch mitten im Satz („Ich habe in der Zeitung die Kursnummer 26B7602
gesehen …“), steht der Kurs mit genau dieser Nummer an erster Stelle der Quellen,
in allen vier Modi, sofern die Tabelle einen Volltextindex auf `text` hat.

1. **Kandidaten:** Wörter aus A bis Z, Ziffern, Bindestrich und Punkt, 4 bis 15
   Zeichen, mindestens eine Ziffer; höchstens 5 verschiedene je Frage. Zuerst
   kommen die mit Buchstabe oder Bindestrich, danach die nur aus Ziffern und Punkt
   (Datum, Uhrzeit, Preis, auch „262.302200“), je in der Reihenfolge der Frage;
   so verdrängen Daten und Uhrzeiten eine Kursnummer dahinter nicht (seit 8.1.3).
   Ein Punkt im Inneren gehört zur Nummer („BA56.25“, „26B7154.E“,
   „262.302200“, seit 8.1.3); Punkte und Striche am Wortrand sind Satzzeichen und
   fallen weg („Ich interessiere mich für BA56.25.“). Datum, Preis oder Version mit
   Punkt („14.09.2026“, „1.200“, „v3.5“) sind wie Jahr oder Postleitzahl nur
   Kandidaten. Typografische Striche (U+2010 bis U+2013) gelten als Bindestrich, das
   weiche Trennzeichen (U+00AD) zählt nicht. Dasselbe Wort noch einmal, auch mit
   anderer Groß- und Kleinschreibung, anderem Strich oder Satzpunkt, zählt einmal.
   Weitere Kandidaten aus einem Wort (Teile) kommen nach den ganzen Wörtern
   derselben Art (gesamt höchstens 5 Suchen): die Nummer ohne per Bindestrich oder
   Punkt angehängte Wörter („26B7602-Kurs“,
   „Kurs-262-30748“, „Nr.26B7602“; ein einzelner Buchstabe am Ende wie in
   „X41.501-S“ gehört zur Nummer) und die Hälften an Ziffern- und Halbgeviertstrich
   („26B7602–26B7604“). Ein Teil wird je Schreibweise einmal gesucht und zählt an
   jedem Wort, dessen ganzes Wort keine Kursnummer ergibt. Wörter über 64 Zeichen
   werden vor jeder weiteren Prüfung übersprungen; auf die ungekürzte Frage läuft nur
   eine Regex mit einer Zeichenklasse, Ränder schneidet eine Indexschleife ab (lange
   Eingaben bleiben linear). Ohne Kandidaten läuft keine zusätzliche Abfrage.
2. **Suche:** je Kandidat eine Volltextsuche nur nach diesem Wort (alle Trigramme
   verlangt, höchstens 50 Treffer, ohne Spalte `vector`), einmal je Frage parallel
   zum ersten Suchlauf, mit Ausschluss veralteter Kurse des Kursbestands, aber
   **ohne Metadatenfilter** (seit 16.11.2026, Mainz: „Ist im Kurs XI66151 noch was
   frei?“ setzt `bookable = true`, der Kurs auf der Warteliste fiel heraus). Eine
   genannte Nummer findet ihren Kurs also auch, wenn Status, Termin, Tageszeit,
   Wochentag, Ort, Preis oder Format nicht zu den Filtern passen; seine Angaben
   stehen im Kurs selbst. Die übrigen Plätze bleiben gefiltert. Die Lockerung bei
   leerem Ergebnis (3d) entscheidet wie vorher: Ein Suchlauf zählt als „mit
   Treffern“, wenn der Suchmodus etwas fand oder ein gefundener Kurs die Bedingung
   der Stufe erfüllt. Das prüft eine zweite Kursnummernsuche mit der Bedingung,
   nur wenn der Suchmodus leer ist, ein Kurs gefunden wurde und die Stufe filtert.
   Der Kandidat steht nie in einer `where`-Bedingung.
3. **Prüfung:** Erkannt ist eine Nummer nur, wenn ein Treffer sie in der Kopfzeile
   `Kursnummer:` seines Kopfblocks führt (wie der Kursbestand sie liest). Jahr,
   Postleitzahl, Telefonnummer, Datum oder Preis ohne solches Kursdokument ändern
   nichts.
4. **Reihenfolge:** Gefundene Kurse stehen vor dem Ergebnis des Suchmodus (bei
   mehreren in der Reihenfolge der Frage, höchstens `topN`); Reranker und
   Auswahlstufe bestimmen nur die übrigen Plätze. Angeheftete Dokumente bleiben
   draußen; ein gefundener Kurs, der nicht ohnehin unter den Quellen war, trägt
   `score: null` und kein `distance` (die Quellenanzeige zeigt keinen Prozentwert).
   Weder die Ähnlichkeitsschwelle des Workspace noch `scoreThreshold` der
   Vector-Search-API gelten für ihn. Über `score` erkennt `fillSourceWindow` ihn bei
   Folgefragen als Suchtreffer aus dem Verlauf.

Ohne Volltextindex (LanceDB 0.31 sucht dann per Scan über alle Zeilen) läuft keine
Kursnummern-Suche; Fehler der Suche führen zum Ergebnis ohne sie. Beide Rückfälle stehen
einmal je Tabelle und Prozess als Hinweis `[Kursnummernsuche]` im Log, weil ein per
Kursnummer gefragter Kurs dann allein an der Auswahlstufe (3f) hängt: Die Stufe schützt ihn
nicht selbst (D8), ein gefragter Wartelisten-Kurs kann gleich relevanten buchbaren Kursen
weichen. Lokal gemessen
(6.200 Abschnitte, 1024 Dimensionen): Suche je Nummer etwa 8 ms, wegen der
parallelen Ausführung im Median höchstens 5 ms mehr. **Search-Trace:** Block
`courseNumbers` mit `candidates` (Anzahl; der Wortlaut als `searched` nur bei
`search_trace = full`, weil Kandidaten Telefonnummern sein können), `recognized`
(Kursnummern aus den Kopfzeilen), `found` (id, title, courseNumber), `skipped`
(`no_fts_index`), `error`, `ms`; in `final.docs` tragen gefundene Kurse
`courseNumber`. `courseNumbers` stammt aus der Suche ohne Metadatenfilter (die
Prüfung bei der Lockerung schreibt keine Suchspur); `whereClause` und `relaxStage`
gelten für den Suchmodus.

---

## 3h. Infoplätze: echte Infoseiten zur Originalfrage (Widget-Chat)

`server/utils/vectorDbProviders/lance/infoSlots.js` (KIE-606, Spezifikation
`issues/KIE-606-infoplaetze.md`): Enthält die Auswahl einer Widget-Antwort weniger als 2 echte
Infoseiten (Kontakt, AGB, Anmeldung …), hängt der Server bis dahin welche an, gefunden mit der
**Originalfrage** des Besuchers. Anlass: Der Query Rewriter macht aus „Öffnungszeiten“ nach einer
Yoga-Frage „Öffnungszeiten für Yoga-Kurse“, und bei Kursfragen lässt die Auswahlstufe (3f)
höchstens ein Nicht-Kurs-Dokument zu; die Kontaktseite oder die AGB kamen so nicht an. Gemessen
am 14.12.2026 (243 Fragen mit bekannter Zielseite): Zielseite unter den Quellen 111 → 191.

1. **Heutige Auswahl unverändert:** gleiche Dokumente in gleicher Reihenfolge, der Zusatz steht
   dahinter. `performSimilaritySearch` gibt ihn getrennt in `infoSources` zurück (Feld fehlt ohne
   Zusatz), nur mit dem Parameter `infoQuery`, den allein `utils/chats/embed.js` übergibt.
   Workspace-Chat, API, OpenAI-kompatibler Chat, Vektorsuche-API und Agenten bleiben wie vorher.
2. **Echte Infoseite:** kein Kurs (kein gültiges `start_date`, keine Zeile `Kursnummer:`), der
   Titel gehört nicht zu Übersichten, Kurssuche- oder Lehrkräfte-Seiten (Namensregeln
   `COURSE_OVERVIEW_TITLE` und `TEACHER_TITLE`) und nicht zu eigenen Wissenstexten (Titel beginnt mit `bamf_` oder enthält
   `wissensmodul`). Wissenstexte zählen in der Auswahl nicht mit und kommen nie auf einen
   Infoplatz; in der normalen Auswahl bleiben sie wie vorher.
3. **Zusatz:** aus den bis zu 50 Kandidaten zur Originalfrage in Reranker-Folge die ersten
   fehlenden echten Infoseiten mit Reranker-Score ≥ 0,02, deren Abschnitt (gleiche id) noch nicht
   gewählt ist. Gezählt wird im Endergebnis der Suche, also nach Auswahlstufe (mit
   Kategorieregel, 3f Punkt 6) und Kursnummernsuche: Eine Infoseite, die eine Kategorieseite
   ersetzt hat, zählt mit, auch mit einem Score unter 0,02; sie kann so einen besser bewerteten
   Zusatz zur Originalfrage verdrängen. Angeheftete Dokumente und veraltete Kurse bleiben draußen.
4. **Suche:** Ist die Suchfrage die Originalfrage und kein Metadatenfilter aktiv, reicht der Pool
   des normalen Laufs: Der Reranker gibt dann bis zu 50 Kandidaten zurück (mit Kategorieregel
   alle), die Auswahlstufe sieht weiter nur die ersten `max(topN, 12)` als Pool. Sonst läuft dieselbe Suchfunktion ein zweites Mal
   parallel, mit der Originalfrage und ohne Metadatenfilter (höchstens eine Einbettung und ein
   Reranker-Aufruf mehr, kein LLM-Aufruf). **Poolgröße:** Im gemeinsamen Lauf gehen höchstens
   `max(topN, reranker_retrieval_topk)` Kandidaten an den Reranker. Die eigene Suche nimmt immer
   mindestens 50 als Budget, auch wenn `reranker_retrieval_topk` kleiner ist. Gemessen ist die
   Regel mit `reranker_retrieval_topk = 50`.
5. **Fehler:** Wirft die eigene Suche, dauert sie länger als 3 s oder kommen keine
   Reranker-Scores, bleibt die Antwort wie ohne Zusatz. Im Log steht eine Zeile
   `infoSlots: <Workspace>: ohne Zusatzquellen (error|timeout|degraded)` ohne Fragetext.
6. **Speichern:** Der Zusatz steht am Ende der gespeicherten `sources` mit `infoSlot: true`. Der
   Rückgriff späterer Antworten (`fillSourceWindow`) überspringt diese Quellen. Kurskarten und
   `courseSources` entstehen nie aus einem Infoplatz.

**Folgen für andere Regeln:** Im Chat-Modus `query` zählt der Zusatz als Kontext: Findet nur die
Zusatzsuche etwas, antwortet das Modell daraus, statt dass der feste Abweisungstext kommt. Mit
Zusatz ist die Anfrage an das Modell im Median etwa 4.200 und höchstens etwa 8.700 Zeichen länger;
das zählt bei der Grenze von 50.000 Zeichen mit, ab der eine Anfrage die niedrigere Priorität
bekommt (`GENERIC_OPEN_AI_LARGE_REQUEST_PRIORITY`). Der Link-Prüfer späterer Antworten kennt auch
die Adressen aus gespeicherten Infoplätzen. Das ist gewollt: Das Modell hatte diese Texte im
Kontext, ein Link daraus darf stehen bleiben.

Aktiv nur im Modus `hybrid_rerank` und nur, wenn die Auswahlstufe an ist (`course_selection` und
Tabelle mit Kursspalten).

| Steuerung | Wert |
|---|---|
| Env `INFO_SLOTS` | Zahl echter Infoseiten, bis zu der aufgefüllt wird, Standard `2`, ganze Zahl 0 bis 2; `0` schaltet die Regel ab (keine Zusatzsuche, Ergebnis wie 8.3, Rückweg ohne Neubau); ungültige Werte → Standard, einmal ein Hinweis `[Auswahlstufe]` im Log; leer gilt als nicht gesetzt |
| Env `INFO_SLOTS_MIN_SCORE` | Mindestscore des Rerankers für einen Infoplatz, Standard `0.02`, 0 bis 1 mit Dezimalpunkt; ungültige Werte → Standard, einmal ein Hinweis im Log |

Beide wie die `COURSE_SELECTION_*`-Werte in der Umgebung des Containers setzen: Beim Speichern
von Einstellungen schreibt der Server seine `.env` neu und übernimmt sie nicht.

**Search-Trace:** Block `infoSlots` (nur bei Anfragen mit `infoQuery`) mit `active`, `reason`,
`ownSearch` (eigene Suche gestartet), `ms` (Dauer der eigenen Suche, sonst `null`) und `added` je
Zusatz (id, title, score, rerankRank 0-basiert im Pool der Originalfrage). `reason` ist `null`,
wenn es einen Zusatz gab, sonst `enough` (schon genug Infoseiten, auf die eigene Suche wird nicht
gewartet), `no_match`, bei `active: false` `off` (`INFO_SLOTS=0`), `mode`, `no_selection` (Grund
in `selection.reason`), `error`, `timeout` oder `degraded`. `added` nennt den Zusatz der Suche;
kam ein Abschnitt schon über den Rückgriff in den Kontext, lässt der Widget-Chat ihn weg. Die
Originalfrage steht auch bei `full` nicht im Block, alle übrigen Felder sind wie ohne Zusatz.

---

## 4. Two supported wire formats

The external `GenericReranker` speaks two HTTP shapes. Scores are always mapped
back by the service-provided `index`, never by array position.

### A) Cohere-compatible (`RERANKER_PROVIDER=cohere`)

Covers **LiteLLM, vLLM (`/rerank` or `/v1/rerank`), Cohere, Jina, Infinity, and
Voyage**.

```
POST {basePath}/rerank
{ "model": "<RERANKER_MODEL_PREF>", "query": "…", "documents": ["…", "…"], "top_n": 40 }
->
{ "results": [ { "index": 2, "relevance_score": 0.91 }, … ] }
```

Voyage uses `top_k` instead of `top_n`; this is auto-detected when `voyage`
appears in the base path.

### B) TEI (`RERANKER_PROVIDER=tei`)

HuggingFace Text-Embeddings-Inference. **Special case:** bare-array response, no
`results` wrapper, `score` not `relevance_score`, and no `model` field in the
request.

```
POST {basePath}/rerank
{ "query": "…", "texts": ["…", "…"], "raw_scores": false }
->
[ { "index": 2, "score": 0.91 }, … ]
```

### Graceful degradation (guaranteed)

On **any** failure — 8000 ms timeout (`AbortSignal.timeout`), non-200, malformed
body, unreachable host — the reranker returns the input documents **unmodified**
(preserving vector/RRF order), logs a warning, and **never throws into the RAG
path**. A misconfigured reranker degrades chat quality to plain vector order; it
does not break chat.

---

## 5. Standing up a reranker container

### Option 1 — vLLM `/rerank` (recommended, Cohere-compatible)

```bash
docker run --gpus all -p 8000:8000 \
  vllm/vllm-openai:latest \
  --model BAAI/bge-reranker-v2-m3 \
  --task score
```

Then in the GUI (or `server/.env`):

```
RERANKER_PROVIDER=cohere
RERANKER_BASE_PATH=http://vllm-reranker:8000/v1/rerank
RERANKER_MODEL_PREF=BAAI/bge-reranker-v2-m3
RERANKER_API_KEY=            # empty — shared/trusted container
```

If AnythingLLM and vLLM run in the same Docker network, use the **service name**
(`http://vllm-reranker:8000/...`), not `localhost`. The base-URL validator
accepts dockerized hostnames.

### Option 2 — HuggingFace TEI

```bash
docker run --gpus all -p 8080:80 \
  ghcr.io/huggingface/text-embeddings-inference:latest \
  --model-id BAAI/bge-reranker-v2-m3
```

```
RERANKER_PROVIDER=tei
RERANKER_BASE_PATH=http://tei-reranker:8080
RERANKER_MODEL_PREF=            # ignored by TEI
```

### Option 3 — shared reranker for many tenants

A single reranker container can serve every AnythingLLM workspace/tenant:
reranking is stateless (query + candidate texts in, scores out) and carries no
per-workspace state. Point all instances at the same `RERANKER_BASE_PATH`. Size
the container for peak concurrent chat load, not per-workspace. Leave
`RERANKER_API_KEY` empty when the container is only reachable inside a trusted
network; set a token if it is exposed.

### Enabling it

1. Start the reranker container and confirm it answers a manual `curl` `/rerank`.
2. In **Settings → Search & Retrieval**, set the provider, base URL, model, and
   (optionally) the default mode to `hybrid_rerank`.
3. Save. `RERANKER_*` are persisted; SystemSettings are written to the DB.
4. Existing LanceDB workspaces get their FTS index created lazily on the next
   ingestion, or backfill immediately (next section).
5. Optionally set individual high-value workspaces to `hybrid_rerank` via the
   workspace dropdown.

---

## 6. FTS index backfill for existing workspaces

Hybrid needs a BM25 FTS index on the `text` column. New collections and any
collection touched by ingestion get it automatically. To backfill **all**
existing LanceDB collections without waiting for ingestion:

```bash
# IMPORTANT (Docker deployments): run INSIDE the container so the script sees
# the real STORAGE_DIR / named volume — running it on the host silently
# targets <repo>/server/storage instead and becomes a no-op:
docker exec <container> node /app/server/utils/vectorDbProviders/lance/backfillFtsIndex.js --dry-run
docker exec <container> node /app/server/utils/vectorDbProviders/lance/backfillFtsIndex.js

# Tokenizer migration (once after the KIE-478 n-gram upgrade): recreate ALL
# existing "text" indexes with the current shared config (replace, additive,
# vectors/rows untouched):
docker exec <container> node /app/server/utils/vectorDbProviders/lance/backfillFtsIndex.js --rebuild

# Bare-metal (non-Docker) equivalent, from the repo root:
STORAGE_DIR=/path/to/server/storage node server/utils/vectorDbProviders/lance/backfillFtsIndex.js --dry-run
STORAGE_DIR=/path/to/server/storage node server/utils/vectorDbProviders/lance/backfillFtsIndex.js
```

Idempotent (skips collections that already have the index) and non-throwing per
table.

At runtime the ingestion path keeps the index fresh on its own: after adds it
folds newly written rows into the index via `optimize()` once more than ~100
rows are unindexed (`optimizeFtsIfStale`). Unindexed rows remain findable via
flat-scan in the meantime, so results are always current — the threshold only
bounds the brute-force scan cost. Note that a table **without** any FTS index
cannot serve BM25 at all (lancedb 0.15.0 throws; hybrid degrades to
vector-only for that query) — hence this backfill for pre-existing
collections.

---

## 7. Verifying without a reranker

The framework-free manual tests (no runner is configured in this repo) exercise
the wire encoders/parsers with mocked fetch and the LanceDB hybrid path against
a real temp table:

```bash
node server/__tests__/utils/EmbeddingRerankers/genericReranker.manual.js
node server/__tests__/utils/vectorDbProviders/lanceHybrid.manual.js
node server/__tests__/utils/vectorDbProviders/lanceFtsBackfill.manual.js
```

To compare retrieval quality across the four modes on a real query set, see the
eval-harness **skeleton** at
`server/__tests__/utils/vectorDbProviders/searchModeEval.eval.js` (marked TODO —
wire in the KuferSQL/VHS query set and a live reranker endpoint before running).
