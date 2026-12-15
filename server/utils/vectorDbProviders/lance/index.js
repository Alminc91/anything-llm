const lancedb = require("@lancedb/lancedb");
const {
  toChunks,
  getEmbeddingEngineSelection,
  getRerankerProviderSelection,
} = require("../../helpers");
const { TextSplitter } = require("../../TextSplitter");
const { SystemSettings } = require("../../../models/systemSettings");
const { storeVectorResult, cachedVectorInformation } = require("../../files");
const { v4: uuidv4 } = require("uuid");
const { sourceIdentifier } = require("../../chats");
const { VectorDatabase } = require("../base");
const { FTS_INDEX_CONFIG } = require("./ftsConfig");
const { optimizeWithRetention } = require("./versionRetention");
const {
  sanitizeSearchFilters,
  filtersToWhere,
  stripTimeFilters,
} = require("./searchFilters");
const SearchTrace = require("./searchTrace");
const { courseSearchExclusion } = require("../../chats/courseInventory");
const {
  selectContexts,
  selectionConfig,
  berlinToday,
  SELECTION_POOL_MIN,
} = require("./contextSelection");
const { withStartNotes } = require("./courseStartNote");
const {
  courseNumberSearchPlan,
  courseNumberMatchesInOrder,
  courseNumberOfText,
  matchesCourseNumber,
  mergeCourseNumberHits,
  noticeLookupFallback,
  COURSE_NUMBER_FTS_LIMIT,
} = require("./courseNumberLookup");
const {
  INFO_POOL,
  INFO_SEARCH_TIMEOUT_MS,
  infoSlotsOff,
  missingInfoPages,
  selectInfoSlots,
} = require("./infoSlots");
const path = require("path");

// KIE-480: DataFusion NULL-cast types for the structured course-metadata
// columns (see searchFilters.js / collector processRawText METADATA_KEYS).
// Used by the automatic schema migration when documents carrying these
// fields are added to a table created before the columns existed.
// NOTE: type names must come from lance-datafusion's supported list
// ("string", "bigint", "double", "boolean", ... — NOT "varchar").
const COURSE_COLUMN_SQL_TYPES = Object.freeze({
  start_date: "STRING",
  end_date: "STRING",
  weekdays: "STRING",
  format: "STRING",
  location: "STRING",
  start_minutes: "BIGINT",
  price: "DOUBLE",
  bookable: "BOOLEAN",
});

/** Benchmark Kategorieregel: COURSE_SELECTION_MAX_CATEGORY gilt. */
const categoryCapOn = (selection) =>
  Number.isInteger(selection?.settings?.maxCategory) &&
  selection.settings.maxCategory >= 0;

// hasCourseMetadata-Cache: namespace → {value, at}
const courseMetadataCache = new Map();
const COURSE_METADATA_CACHE_MS = 10 * 60 * 1000;

/**
 * LancedDB Client connection object
 * @typedef {import('@lancedb/lancedb').Connection} LanceClient
 */

class LanceDb extends VectorDatabase {
  constructor() {
    super();
  }

  get uri() {
    const basePath = !!process.env.STORAGE_DIR
      ? process.env.STORAGE_DIR
      : path.resolve(__dirname, "../../../storage");
    return path.resolve(basePath, "lancedb");
  }

  get name() {
    return "LanceDb";
  }

  /** @returns {Promise<{client: LanceClient}>} */
  async connect() {
    const client = await lancedb.connect(this.uri);
    return { client };
  }

  distanceToSimilarity(distance = null) {
    if (distance === null || typeof distance !== "number") return 0.0;
    if (distance >= 1.0) return 1;
    if (distance < 0) return 1 - Math.abs(distance);
    return 1 - distance;
  }

  /**
   * Runs a query builder with an optional metadata where-clause (KIE-480).
   * Legacy tables ingested before the metadata columns existed would make
   * the filtered query throw ("no field named ...") — in that case we log
   * and RERUN UNFILTERED: a missing filter degrades to today's behavior,
   * an empty result would silently hide courses.
   *
   * KIE-576 Paket 3 (E35, KR-1): `exclusion`
   * (courseInventory.courseSearchExclusion) schließt veraltete
   * Kursdokumente in der Anfrage selbst aus („id NOT IN (…)“, mit der
   * Filterbedingung per AND verbunden), also vor Vektor- und Stichwortsuche
   * und vor dem Reranker, ohne Obergrenze. Scheitert die verbundene
   * Bedingung an Altspalten, gilt wie bisher die Suche ohne Metadatenfilter,
   * aber mit dem Ausschluss. Lehnt LanceDB die erste Form ab, folgt einmal
   * die zweite (Blöcke per AND); die angenommene Form merkt sich der Index
   * (exclusion.form) und versucht sie zuerst. Lehnt LanceDB jede Form ab,
   * gibt die Anfrage keine Treffer zurück (fail-closed) und loggt einen
   * Fehler. Andere Fehler (Tabelle, Index, Datei) gehen wie ohne Ausschluss
   * an den Aufrufer. Treffer werden nie nachträglich verworfen. Ohne
   * `exclusion` läuft alles exakt wie vorher (NAK-K1).
   * @param {(limit?: number) => import('@lancedb/lancedb').Query} buildQuery -
   *   Factory returning a FRESH query builder (must be re-callable for the
   *   retry), with the given row limit.
   * @param {string|null} whereClause - Output of filtersToWhere().
   * @param {{limit?: number, exclusion?: object|null}} [options]
   * @returns {Promise<object[]>} Result rows.
   */
  async filteredQueryRows(
    buildQuery,
    whereClause = null,
    { limit, exclusion = null } = {}
  ) {
    const build = () => buildQuery(limit);
    if (!exclusion) {
      if (!whereClause) return await build().toArray();
      try {
        return await build().where(whereClause).toArray();
      } catch (e) {
        this.logger(
          `searchFilters: filtered query failed (${e.message}) — retrying unfiltered.`
        );
        return await build().toArray();
      }
    }

    const forms = Array.isArray(exclusion.clauses) ? exclusion.clauses : [];
    let rejected = 0;
    for (let i = exclusion.form?.accepted ?? 0; i < forms.length; i++) {
      const attempts = whereClause
        ? [`(${whereClause}) AND (${forms[i]})`, forms[i]]
        : [forms[i]];
      for (const clause of attempts) {
        const rows = await this.rowsWithCondition(build, clause);
        if (rows) {
          if (exclusion.form) exclusion.form.accepted = i;
          return rows;
        }
        rejected++;
      }
    }
    // fail-closed: ohne Ausschluss in der Anfrage keine Treffer
    if (exclusion.stats) exclusion.stats.failClosed++;
    console.error(
      `[courseInventory] Ausschluss veralteter Kurse nicht in der Anfrage möglich (${rejected > 0 ? `${rejected} Bedingungen abgelehnt` : "unzulässige Abschnitt-ID"}), Suche ohne Treffer.`
    );
    return [];
  }

  /**
   * KIE-576 Paket 3 (F): Anfrage mit Bedingung. Lehnt LanceDB die Bedingung
   * ab, ist das Ergebnis null (nächster Versuch); jeder andere Fehler geht
   * an den Aufrufer. Ob es an der Bedingung lag, zeigt eine Gegenprobe mit
   * derselben Anfrage und „id IS NULL“ (jede Zeile hat eine ID, also nie
   * ein Treffer): gelingt sie, war nur die Bedingung abgelehnt (Parse- oder
   * Schemafehler), sonst liegt der Fehler bei Tabelle, Index oder Datei.
   * @param {() => import('@lancedb/lancedb').Query} build
   * @param {string} clause
   * @returns {Promise<object[]|null>}
   */
  async rowsWithCondition(build, clause) {
    try {
      return await build().where(clause).toArray();
    } catch (e) {
      try {
        await build().where("id IS NULL").toArray();
      } catch {
        throw e;
      }
      this.logger(
        `courseInventory: Bedingung abgelehnt (${e.message}), nächster Versuch.`
      );
      return null;
    }
  }

  /**
   * KIE-576 Paket 3 (KR-1, AK-K9, G): alle Zeilen der Tabelle mit den
   * Spalten id, title und published, soweit vorhanden, in einer Abfrage.
   * Daraus bestimmt der Index des Kursbestands vorhandene und verwaiste
   * Abschnitte und die Uploads gespeicherter Quellen. Läuft im Serverprozess
   * selbst, höchstens stündlich mit dem Index. Tabelle fehlt -> leer.
   * @param {string} namespace
   * @returns {Promise<{id: string, title?: string, published?: string}[]>}
   */
  async tableRows(namespace) {
    const { client } = await this.connect();
    if (!(await this.namespaceExists(client, namespace))) return [];
    const table = await client.openTable(namespace);
    const total = await table.countRows();
    if (total === 0) return [];
    const fields = new Set((await table.schema()).fields.map((f) => f.name));
    return await table
      .query()
      .select(["id", "title", "published"].filter((c) => fields.has(c)))
      .limit(total)
      .toArray();
  }

  /**
   * KIE-576 Paket 3, KR-1: Text der Abschnitte zu den IDs.
   * @param {string} namespace
   * @param {string[]} ids
   * @returns {Promise<{id: string, text: string}[]>}
   */
  async rowTexts(namespace, ids = []) {
    const { client } = await this.connect();
    if (!(await this.namespaceExists(client, namespace))) return [];
    const table = await client.openTable(namespace);
    return await this.rowsByIds(table, ids, ["id", "text"]);
  }

  // Zeilen zu IDs in Blöcken, nur vorhandene Spalten; IDs mit fremden
  // Zeichen kommen nicht in die Anfrage (ihre Zeile bleibt unbekannt)
  async rowsByIds(table, ids, columns) {
    const fields = new Set((await table.schema()).fields.map((f) => f.name));
    const select = columns.filter((column) => fields.has(column));
    const safe = [...new Set(ids)].filter(
      (id) => typeof id === "string" && /^[A-Za-z0-9_.:-]{1,100}$/.test(id)
    );
    const rows = [];
    for (let i = 0; i < safe.length; i += 500) {
      const batch = safe.slice(i, i + 500);
      rows.push(
        ...(await table
          .query()
          .where(`id IN (${batch.map((id) => `'${id}'`).join(",")})`)
          .select(select)
          .limit(batch.length)
          .toArray())
      );
    }
    return rows;
  }

  async heartbeat() {
    await this.connect();
    return { heartbeat: Number(new Date()) };
  }

  async tables() {
    const { client } = await this.connect();
    return await client.tableNames();
  }

  async totalVectors() {
    const { client } = await this.connect();
    const tables = await client.tableNames();
    let count = 0;
    for (const tableName of tables) {
      const table = await client.openTable(tableName);
      count += await table.countRows();
    }
    return count;
  }

  async namespaceCount(_namespace = null) {
    const { client } = await this.connect();
    const exists = await this.namespaceExists(client, _namespace);
    if (!exists) return 0;

    const table = await client.openTable(_namespace);
    return (await table.countRows()) || 0;
  }

  /**
   * Performs a SimilaritySearch + Reranking on a namespace.
   * @param {Object} params - The parameters for the rerankedSimilarityResponse.
   * @param {Object} params.client - The vectorDB client.
   * @param {string} params.namespace - The namespace to search in.
   * @param {string} params.query - The query to search for (plain text).
   * @param {number[]} params.queryVector - The vector of the query.
   * @param {number} params.similarityThreshold - The threshold for similarity.
   * @param {number} params.topN - the number of results to return from this process.
   * @param {string[]} params.filterIdentifiers - The identifiers of the documents to filter out.
   * @param {object|null} [params.selection] - Auswahlstufe (resolveCourseSelection);
   *   null/disabled = Verhalten wie vor der Stufe (Reranker-topK = topN).
   * @returns
   */
  async rerankedSimilarityResponse({
    client,
    namespace,
    query,
    queryVector,
    topN = 4,
    similarityThreshold = 0.25,
    filterIdentifiers = [],
    whereClause = null,
    exclusion = null,
    trace = null,
    selection = null,
  }) {
    const reranker = getRerankerProviderSelection();
    const collection = await client.openTable(namespace);
    const totalEmbeddings = await this.namespaceCount(namespace);
    const result = {
      contextTexts: [],
      sourceDocuments: [],
      scores: [],
    };

    /**
     * For reranking, we want to work with a larger number of results than the topN.
     * This is because the reranker can only rerank the results it it given and we dont auto-expand the results.
     * We want to give the reranker a larger number of results to work with.
     *
     * However, we cannot make this boundless as reranking is expensive and time consuming.
     * So we limit the number of results to a maximum of 50 and a minimum of 10.
     * This is a good balance between the number of results to rerank and the cost of reranking
     * and ensures workspaces with 10K embeddings will still rerank within a reasonable timeframe on base level hardware.
     *
     * Benchmarks:
     * On Intel Mac: 2.6 GHz 6-Core Intel Core i7 - 20 docs reranked in ~5.2 sec
     */
    const searchLimit = Math.max(
      10,
      Math.min(50, Math.ceil(totalEmbeddings * 0.1))
    );
    const vectorStart = Date.now();
    const vectorSearchResults = await this.filteredQueryRows(
      (limit) =>
        collection
          .vectorSearch(queryVector)
          .distanceType("cosine")
          .limit(limit),
      whereClause,
      { limit: searchLimit, exclusion }
    );
    if (trace)
      trace.vectorArm = {
        ms: Date.now() - vectorStart,
        count: vectorSearchResults.length,
        error: null,
        top: SearchTrace.captureRows(vectorSearchResults, "similarity", (r) =>
          this.distanceToSimilarity(r._distance)
        ),
      };
    // Vektor-Rang je Kandidat (1-basiert) für die Shift-Metrik im Trace.
    const vectorRankById = trace
      ? new Map(vectorSearchResults.map((r, i) => [r.id, i + 1]))
      : null;

    // Auswahlstufe: Reranker liefert einen größeren Pool (topK ≥ 12), die
    // Stufe wählt daraus. Ohne Stufe exakt der bisherige Aufruf (topK = topN).
    const selectionOn = selection?.enabled === true;
    const rerankTopK = selectionOn ? Math.max(topN, SELECTION_POOL_MIN) : topN;
    // Benchmark Kategorieregel: alle Kandidaten zurück, der Rest hinter
    // rerankTopK ist nur Reserve für den Ersatz von Kategorieseiten
    const capOn = selectionOn && categoryCapOn(selection);
    let selectionResult = null;

    const rerankStart = Date.now();
    await reranker
      .rerank(query, vectorSearchResults, {
        topK: capOn
          ? Math.max(rerankTopK, vectorSearchResults.length)
          : rerankTopK,
      })
      .then((rerankResults) => {
        const passes = (item) => {
          if (this.distanceToSimilarity(item._distance) < similarityThreshold)
            return false;
          const { vector: _, ...rest } = item;
          if (filterIdentifiers.includes(sourceIdentifier(rest))) {
            this.logger(
              "A source was filtered from context as it's parent document is pinned."
            );
            return false;
          }
          return true;
        };
        let chosen;
        if (selectionOn) {
          // Heutige Auswahl = die zulässigen unter den ersten topN; sie ist
          // genau der Anfang von `eligible`. Die Stufe behält deren Anzahl
          // (nie weniger, nie mehr Dokumente als heute).
          const ranked = capOn
            ? rerankResults.slice(0, rerankTopK)
            : rerankResults;
          const ok = ranked.map(passes);
          const eligible = ranked.filter((_, i) => ok[i]);
          const todaysCount = ok.slice(0, topN).filter(Boolean).length;
          selectionResult = selectContexts(eligible, {
            topN: todaysCount,
            today: selection.today,
            settings: selection.settings,
            // dieselbe Anfrage wie der Reranker (Kursleitung, Regel 2b, D2)
            query,
            ...(capOn
              ? { reserve: rerankResults.slice(rerankTopK).filter(passes) }
              : {}),
          });
          this.logCategoryCap(namespace, selectionResult);
          chosen = selectionResult.selected;
        } else {
          chosen = rerankResults.filter(passes);
        }
        chosen.forEach((item) => {
          const { vector: _, ...rest } = item;
          const score =
            item?.rerank_score || this.distanceToSimilarity(item._distance);

          result.contextTexts.push(rest.text);
          result.sourceDocuments.push({
            ...rest,
            score,
          });
          result.scores.push(score);
        });
      })
      .catch((e) => {
        this.logger(e);
        this.logger("rerankedSimilarityResponse", e.message);
      });

    if (trace) {
      // rerank_score bleibt via ...rest auf den Docs erhalten und ist der
      // einzige verlässliche Indikator: `score` wird in diesem Pfad IMMER
      // gesetzt (Fallback distanceToSimilarity) und taugt nicht zur Erkennung.
      const degraded = !result.sourceDocuments.some(
        (d) => typeof d.rerank_score === "number"
      );
      trace.rerank = {
        provider: process.env.RERANKER_PROVIDER || "native",
        model: process.env.RERANKER_MODEL_PREF || null,
        ms: Date.now() - rerankStart,
        sent: vectorSearchResults.length,
        returned: result.sourceDocuments.length,
        degraded,
      };
      trace.selection = SearchTrace.selectionBlock(
        selection,
        selectionResult,
        rerankTopK
      );
      // Finale Dokumente: Vektor-Rang → Endposition (shift, Wirkung von
      // Reranker und Auswahlstufe zusammen) und der Rang in der Reranker-
      // Folge vor der Stufe (rerankRank, 0-basiert, K-R3), gegen den die
      // Auswertung die Reranker-Wirkung rechnet.
      trace.final = {
        count: result.sourceDocuments.length,
        docs: result.sourceDocuments.map((d, i) => {
          const vectorRank = vectorRankById.get(d.id) ?? null;
          return {
            finalRank: i + 1,
            ...SearchTrace.docRef(d),
            rerankScore: SearchTrace.round(
              typeof d.score === "number" ? d.score : null
            ),
            vectorRank,
            rerankRank: selectionResult
              ? (selectionResult.rerankRanks[i] ?? null)
              : i,
            shift: vectorRank !== null ? vectorRank - (i + 1) : null,
          };
        }),
      };
    }

    return result;
  }

  /**
   * Performs a SimilaritySearch on a give LanceDB namespace.
   * @param {Object} params
   * @param {LanceClient} params.client
   * @param {string} params.namespace
   * @param {number[]} params.queryVector
   * @param {number} params.similarityThreshold
   * @param {number} params.topN
   * @param {string[]} params.filterIdentifiers
   * @returns
   */
  async similarityResponse({
    client,
    namespace,
    queryVector,
    similarityThreshold = 0.25,
    topN = 4,
    filterIdentifiers = [],
    whereClause = null,
    exclusion = null,
    trace = null,
  }) {
    const collection = await client.openTable(namespace);
    const result = {
      contextTexts: [],
      sourceDocuments: [],
      scores: [],
    };

    const vectorStart = Date.now();
    const response = await this.filteredQueryRows(
      (limit) =>
        collection
          .vectorSearch(queryVector)
          .distanceType("cosine")
          .limit(limit),
      whereClause,
      { limit: topN, exclusion }
    );
    if (trace)
      trace.vectorArm = {
        ms: Date.now() - vectorStart,
        count: response.length,
        error: null,
        top: SearchTrace.captureRows(response, "similarity", (r) =>
          this.distanceToSimilarity(r._distance)
        ),
      };

    response.forEach((item) => {
      if (this.distanceToSimilarity(item._distance) < similarityThreshold)
        return;
      const { vector: _, ...rest } = item;
      if (filterIdentifiers.includes(sourceIdentifier(rest))) {
        this.logger(
          "A source was filtered from context as it's parent document is pinned."
        );
        return;
      }

      result.contextTexts.push(rest.text);
      result.sourceDocuments.push({
        ...rest,
        score: this.distanceToSimilarity(item._distance),
      });
      result.scores.push(this.distanceToSimilarity(item._distance));
    });

    if (trace)
      trace.final = {
        count: result.sourceDocuments.length,
        docs: result.sourceDocuments.map((d, i) => ({
          finalRank: i + 1,
          ...SearchTrace.docRef(d),
          similarity: SearchTrace.round(d.score),
        })),
      };

    return result;
  }

  /**
   * Resolves the hybrid-search knobs from SystemSettings with hard fallbacks.
   * Kept here (not inline) so hybrid + hybrid_rerank read identical config.
   * @returns {Promise<{hybridWeight:number, retrievalTopK:number, armSplit:number, instruction:string}>}
   */
  async hybridSettings() {
    const splitClamp = SystemSettings.hybridArmSplitClamp;
    // Independent reads — fetch in parallel, this sits on the per-message
    // retrieval hot path.
    const [rawWeight, rawTopK, rawSplit, instruction] = await Promise.all([
      SystemSettings.getValueOrFallback({ label: "hybrid_weight" }, 0.7),
      SystemSettings.getValueOrFallback(
        { label: "reranker_retrieval_topk" },
        40
      ),
      SystemSettings.getValueOrFallback(
        { label: "hybrid_arm_split" },
        splitClamp.DEFAULT
      ),
      SystemSettings.getValueOrFallback({ label: "reranker_instruction" }, ""),
    ]);

    let hybridWeight = parseFloat(rawWeight);
    if (!Number.isFinite(hybridWeight)) hybridWeight = 0.7;
    hybridWeight = Math.min(1, Math.max(0, hybridWeight));

    let retrievalTopK = parseInt(rawTopK, 10);
    if (!Number.isFinite(retrievalTopK)) retrievalTopK = 40;
    // Keep in sync with the systemSettings validator clamp (1..500).
    retrievalTopK = Math.min(500, Math.max(1, retrievalTopK));

    // Vector share of the reranker nomination budget in hybrid_rerank
    // (Qdrant-prefetch-style per-arm quota). 0.5 = neutral halves; raise for
    // semantics-heavy corpora, lower for keyword-heavy ones. Clamp shared
    // with the systemSettings validator via hybridArmSplitClamp.
    let armSplit = parseFloat(rawSplit);
    if (!Number.isFinite(armSplit)) armSplit = splitClamp.DEFAULT;
    armSplit = Math.min(splitClamp.MAX, Math.max(splitClamp.MIN, armSplit));

    return {
      hybridWeight,
      retrievalTopK,
      armSplit,
      instruction: typeof instruction === "string" ? instruction : "",
    };
  }

  /**
   * Weighted Reciprocal-Rank-Fusion of a vector-arm and an FTS-arm by RANK.
   *
   * score(doc) = alpha/(k + rank_vec) + (1 - alpha)/(k + rank_fts), k = 60.
   * alpha is the vector-arm weight (hybrid_weight, default 0.7). A document that
   * appears in only one arm simply omits the other term. Ranks are 1-based on the
   * order returned by each arm (best = rank 1).
   *
   * NOTE: RRF scores are tiny (~0.02) and are NOT comparable to cosine
   * similarity, so the 0.25 similarityThreshold MUST NOT be applied to them.
   * @param {Array<object>} vectorRows - Vector-arm rows (best-first).
   * @param {Array<object>} ftsRows - FTS-arm rows (best-first).
   * @param {number} alpha - Vector-arm weight in [0,1].
   * @param {number} [k=60] - RRF dampening constant.
   * @returns {Array<{row: object, score: number}>} Fused rows, best-first.
   */
  weightedRRF(vectorRows = [], ftsRows = [], alpha = 0.7, k = 60) {
    const fused = new Map(); // id -> { row, score }

    const accumulate = (rows, weight) => {
      rows.forEach((row, i) => {
        const rank = i + 1;
        const contribution = weight / (k + rank);
        const id = row?.id ?? `__norank_${weight}_${i}`;
        if (fused.has(id)) {
          const existing = fused.get(id);
          existing.score += contribution;
        } else {
          fused.set(id, { row, score: contribution });
        }
      });
    };

    accumulate(vectorRows, alpha);
    accumulate(ftsRows, 1 - alpha);

    return Array.from(fused.values()).sort((a, b) => b.score - a.score);
  }

  /**
   * Applies the workspace similarityThreshold to the vector arm BEFORE fusion
   * (same cosine semantics as similarityResponse). Keeps hybrid modes honest
   * for query-mode refusal: if neither a relevant vector hit nor any BM25 hit
   * exists, the fused result is empty. FTS rows are never passed through here —
   * they have no cosine similarity to threshold.
   * @param {Array<object>} vectorRows - Vector-arm rows (with _distance).
   * @param {number} similarityThreshold - Minimum cosine similarity in [0,1].
   * @returns {Array<object>} Rows meeting the threshold, original order.
   */
  thresholdVectorArm(vectorRows = [], similarityThreshold = 0.25) {
    return vectorRows.filter(
      (row) => this.distanceToSimilarity(row._distance) >= similarityThreshold
    );
  }

  /**
   * Performs a Hybrid (dense vector + BM25) search on a LanceDB namespace and
   * fuses the two arms with weighted RRF (KIE-471).
   *
   * Runs two independent queries — a cosine vector search and a BM25 full-text
   * search over the "text" column — then fuses by RANK (see weightedRRF). The
   * emitted score is the fused RRF score. The vector field is stripped. The
   * similarityThreshold filters the VECTOR arm (cosine) before fusion — same
   * semantics as similarityResponse — so query-mode refusal keeps working;
   * BM25-only hits carry no cosine similarity and are deliberately not
   * thresholded, and neither are the (tiny) fused RRF scores.
   * filterIdentifiers / sourceIdentifier / pinned-doc filtering is identical
   * to similarityResponse.
   * @param {Object} params
   * @param {LanceClient} params.client
   * @param {string} params.namespace
   * @param {string} params.query - Plain-text query for BM25.
   * @param {number[]} params.queryVector - Embedding for the vector arm.
   * @param {number} [params.topN=4]
   * @param {number} [params.similarityThreshold=0.25] - Applied to the vector
   *   arm before fusion; NOT applied to FTS hits or RRF scores.
   * @param {string[]} [params.filterIdentifiers=[]]
   * @returns {Promise<{contextTexts:string[], sourceDocuments:object[], scores:number[]}>}
   */
  async hybridSimilarityResponse({
    client,
    namespace,
    query,
    queryVector,
    topN = 4,
    similarityThreshold = 0.25,
    filterIdentifiers = [],
    whereClause = null,
    exclusion = null,
    trace = null,
  }) {
    const collection = await client.openTable(namespace);
    const { hybridWeight, retrievalTopK } = await this.hybridSettings();
    const totalEmbeddings = await this.namespaceCount(namespace);

    const result = {
      contextTexts: [],
      sourceDocuments: [],
      scores: [],
    };

    // Retrieve a candidate pool per arm large enough to fuse meaningfully, but
    // bounded by retrievalTopK and the collection size.
    const armLimit = Math.max(
      topN,
      Math.min(retrievalTopK, totalEmbeddings || retrievalTopK)
    );

    const { vectorRows, ftsRows } = await this.hybridArms({
      collection,
      query,
      queryVector,
      armLimit,
      whereClause,
      exclusion,
      trace,
    });

    const fused = this.weightedRRF(
      this.thresholdVectorArm(vectorRows, similarityThreshold),
      ftsRows,
      hybridWeight
    );

    // Trace: Fusion mit Arm-Herkunft je Kandidat (inVector/inFts).
    const vectorIds = trace ? new Set(vectorRows.map((r) => r.id)) : null;
    const ftsIds = trace ? new Set(ftsRows.map((r) => r.id)) : null;
    if (trace) {
      trace.fusion = {
        alpha: hybridWeight,
        armLimit,
        candidates: fused.length,
        top: fused.slice(0, SearchTrace.CAPTURE_TOP_N).map((f, i) => ({
          rank: i + 1,
          ...SearchTrace.docRef(f.row),
          rrf: SearchTrace.round(f.score),
          inVector: vectorIds.has(f.row.id),
          inFts: ftsIds.has(f.row.id),
        })),
      };
    }

    for (const { row, score } of fused) {
      if (result.sourceDocuments.length >= topN) break;
      const { vector: _v, _distance: _d, _score: _s, ...rest } = row;
      if (filterIdentifiers.includes(sourceIdentifier(rest))) {
        this.logger(
          "A source was filtered from context as it's parent document is pinned."
        );
        continue;
      }
      result.contextTexts.push(rest.text);
      // No `score` on the source documents here: raw RRF scores max out at
      // 1/(k+1) ≈ 0.016 and the citation UI would render them as "2% match".
      // Omitting the field triggers the UI's !!score guard (no percentage
      // shown); the fused scores stay available via result.scores.
      result.sourceDocuments.push({ ...rest });
      result.scores.push(score);
    }

    if (trace)
      trace.final = {
        count: result.sourceDocuments.length,
        docs: result.sourceDocuments.map((d, i) => ({
          finalRank: i + 1,
          ...SearchTrace.docRef(d),
          rrf: SearchTrace.round(result.scores[i]),
          inVector: vectorIds.has(d.id),
          inFts: ftsIds.has(d.id),
        })),
      };

    return result;
  }

  /**
   * Runs the two hybrid arms (cosine vector + BM25 FTS) and returns their raw
   * result rows (best-first). Shared by hybrid and hybrid_rerank paths.
   * The FTS arm degrades gracefully to [] if BM25 fails (e.g. empty query).
   * @param {Object} params
   * @param {import('@lancedb/lancedb').Table} params.collection
   * @param {string} params.query
   * @param {number[]} params.queryVector
   * @param {number} params.armLimit - Per-arm retrieval limit.
   * @returns {Promise<{vectorRows: object[], ftsRows: object[]}>}
   */
  async hybridArms({
    collection,
    query,
    queryVector,
    armLimit,
    whereClause = null,
    exclusion = null,
    trace = null,
  }) {
    let vectorError = null;
    const vectorStart = Date.now();
    const vectorRows = await this.filteredQueryRows(
      (limit) =>
        collection
          .query()
          .nearestTo(queryVector)
          .distanceType("cosine")
          .limit(limit),
      whereClause,
      { limit: armLimit, exclusion }
    ).catch((e) => {
      this.logger("hybridArms:vector", e.message);
      vectorError = e.message;
      return [];
    });
    if (trace)
      trace.vectorArm = {
        ms: Date.now() - vectorStart,
        count: vectorRows.length,
        error: vectorError,
        top: SearchTrace.captureRows(vectorRows, "similarity", (r) =>
          this.distanceToSimilarity(r._distance)
        ),
      };

    let ftsRows = [];
    let ftsError = null;
    const ftsStart = Date.now();
    if (typeof query === "string" && query.trim().length > 0) {
      ftsRows = await this.filteredQueryRows(
        (limit) =>
          collection
            .query()
            .fullTextSearch(query, { columns: "text" })
            .limit(limit),
        whereClause,
        { limit: armLimit, exclusion }
      ).catch((e) => {
        this.logger("hybridArms:fts", e.message);
        ftsError = e.message;
        return [];
      });
    }
    if (trace)
      trace.ftsArm = {
        ms: Date.now() - ftsStart,
        count: ftsRows.length,
        error: ftsError,
        top: SearchTrace.captureRows(ftsRows, "bm25", (r) => r._score),
      };

    return { vectorRows, ftsRows };
  }

  /**
   * Hybrid retrieval followed by an external/native reranker (KIE-471).
   *
   * The reranker nomination budget (retrievalTopK) is split between the arms
   * via hybrid_arm_split (default 0.5, Qdrant-prefetch-style quotas whose
   * shares sum to the budget exactly); slots freed by overlap, an
   * under-delivering arm or a failed arm are backfilled from the other arm,
   * so the reranker always receives min(budget, available candidates)
   * documents and no candidate is dropped by RRF order before the reranker
   * has seen it. This mirrors how production hybrid+rerank stacks behave
   * (e.g. Open WebUI's ensemble → cross-encoder): fusion weights must not
   * gate what the reranker may judge, because a weighted RRF cut
   * systematically starves the lower-weighted arm's tail (empirically:
   * BM25-only hits beyond rank ~α·k never reached the reranker).
   * hybridWeight/α therefore only orders the graceful-degradation fallback
   * here; it ranks for real only in the pure `hybrid` mode.
   * If the reranker returns the candidates UNMODIFIED (its
   * graceful-degradation contract on failure), we fall back to the
   * weighted-RRF order so hybrid_rerank never regresses below hybrid.
   * @param {Object} params
   * @param {LanceClient} params.client
   * @param {string} params.namespace
   * @param {string} params.query
   * @param {number[]} params.queryVector
   * @param {number} [params.topN=4]
   * @param {number} [params.similarityThreshold=0.25] - Applied to the vector
   *   arm before fusion (see thresholdVectorArm); NOT applied to FTS hits,
   *   RRF scores or rerank scores.
   * @param {string[]} [params.filterIdentifiers=[]]
   * @param {object|null} [params.selection] - Auswahlstufe (resolveCourseSelection);
   *   null/disabled = Verhalten wie vor der Stufe (Reranker-topK = topN).
   * @param {number|null} [params.poolTopK] - Infoplätze (infoSlots.js): So
   *   viele Kandidaten gibt der Reranker zurück, sie stehen zusätzlich in
   *   `pool`. Auswahl und Suchspur sehen weiter nur die bisherige Menge.
   * @returns {Promise<{contextTexts:string[], sourceDocuments:object[], scores:number[], pool?:object[]}>}
   */
  async hybridRerankedSimilarityResponse({
    client,
    namespace,
    query,
    queryVector,
    topN = 4,
    similarityThreshold = 0.25,
    filterIdentifiers = [],
    whereClause = null,
    exclusion = null,
    trace = null,
    selection = null,
    poolTopK = null,
  }) {
    const collection = await client.openTable(namespace);
    const { hybridWeight, retrievalTopK, armSplit, instruction } =
      await this.hybridSettings();
    const totalEmbeddings = await this.namespaceCount(namespace);
    const reranker = getRerankerProviderSelection({ instruction });

    const result = {
      contextTexts: [],
      sourceDocuments: [],
      scores: [],
    };

    // Nomination budget = documents sent to the reranker. At least topN so a
    // tiny budget can still fill the final context. Both arms FETCH the full
    // budget (like plain rerank mode did) so the quota selection below can
    // backfill from either arm when the other under-delivers or fails.
    const budget = Math.max(topN, retrievalTopK);
    const armFetch = Math.min(budget, totalEmbeddings || budget);

    const { vectorRows, ftsRows } = await this.hybridArms({
      collection,
      query,
      queryVector,
      armLimit: armFetch,
      whereClause,
      exclusion,
      trace,
    });

    // Fuse for (a) dedupe + candidate pool and (b) a deterministic fallback order.
    const fused = this.weightedRRF(
      this.thresholdVectorArm(vectorRows, similarityThreshold),
      ftsRows,
      hybridWeight
    );

    // Pinned-doc filtering must happen BEFORE quota selection and the
    // reranker call: the reranker slices to topN, so filtering afterwards
    // could drain the final context below topN with no way to backfill —
    // and a pinned doc must not consume a nomination slot either.
    const notPinned = (docLike) => {
      if (!filterIdentifiers.includes(sourceIdentifier(docLike))) return true;
      this.logger(
        "A source was filtered from context as it's parent document is pinned."
      );
      return false;
    };
    const eligibleFused = fused.filter(({ row }) => notPinned(row));

    // Quota selection (Qdrant-prefetch-style): the vector arm nominates its
    // top round(armSplit·budget) hits by its OWN rank, BM25 the remaining
    // slots — the shares sum to the budget exactly, so no candidate is ever
    // dropped by weighted-RRF order before the reranker has judged it.
    // Slots freed by overlap (a doc nominated by both arms), by an arm that
    // under-delivered, or by a failed arm are backfilled from the remaining
    // fused candidates, so the reranker always receives
    // min(budget, eligible candidates) documents. hybridWeight/α only
    // determines the backfill/fallback ORDER, never membership of the quota
    // picks.
    const vectorQuota = Math.round(budget * armSplit);
    const ftsQuota = budget - vectorQuota;
    const nominated = new Set();
    for (const row of vectorRows.filter(notPinned).slice(0, vectorQuota))
      nominated.add(row.id);
    for (const row of ftsRows.filter(notPinned).slice(0, ftsQuota))
      nominated.add(row.id);
    for (const { row } of eligibleFused) {
      if (nominated.size >= budget) break;
      nominated.add(row.id);
    }

    // Trace: Fusion mit Arm-Herkunft (inVector/inFts) je Kandidat.
    const vectorIds = trace ? new Set(vectorRows.map((r) => r.id)) : null;
    const ftsIds = trace ? new Set(ftsRows.map((r) => r.id)) : null;
    if (trace)
      trace.fusion = {
        alpha: hybridWeight,
        armSplit,
        budget,
        vectorQuota,
        ftsQuota,
        candidates: fused.length,
        top: fused.slice(0, SearchTrace.CAPTURE_TOP_N).map((f, i) => ({
          rank: i + 1,
          ...SearchTrace.docRef(f.row),
          rrf: SearchTrace.round(f.score),
          inVector: vectorIds.has(f.row.id),
          inFts: ftsIds.has(f.row.id),
        })),
      };
    if (fused.length === 0) return result;

    // Build the reranker candidate list in RRF order (deterministic fallback
    // order), stripping the raw vector so we never leak embeddings into the
    // reranker payload or the final sources. By construction |nominated| ≤
    // budget, so the slice is a pure safety clamp.
    const candidates = eligibleFused
      .filter(({ row }) => nominated.has(row.id))
      .map(({ row, score }) => {
        const { vector: _v, _distance: _d, _score: _s, ...rest } = row;
        return { ...rest, rrf_score: score };
      })
      .slice(0, budget);
    if (candidates.length === 0) return result;

    // RRF-Rang je Kandidat (1-basiert) — Basis für die Shift-Metrik im Trace.
    const rrfRankById = trace
      ? new Map(candidates.map((c, i) => [c.id, i + 1]))
      : null;

    // Auswahlstufe: größerer Reranker-Pool (topK ≥ 12); ohne Stufe exakt der
    // bisherige Aufruf (topK = topN).
    const selectionOn = selection?.enabled === true;
    const rerankTopK = selectionOn ? Math.max(topN, SELECTION_POOL_MIN) : topN;

    const toSource = (item) => {
      const { rrf_score, rerank_score, rerank_corpus_id, ...rest } = item;
      // Only real reranker relevance scores ([0,1]) are meaningful in the
      // citation UI; on RRF fallback the tiny fused score is omitted so the
      // UI's !!score guard hides the misleading "2% match" percentage.
      return {
        ...rest,
        ...(typeof rerank_score === "number" ? { score: rerank_score } : {}),
      };
    };

    // Benchmark Kategorieregel: alle Kandidaten zurück, der Rest hinter
    // rerankTopK ist nur Reserve für den Ersatz von Kategorieseiten
    const capOn = selectionOn && categoryCapOn(selection);
    const baseTopK =
      poolTopK === null ? rerankTopK : Math.max(rerankTopK, poolTopK);
    let ordered = candidates;
    let reserve = [];
    const rerankStart = Date.now();
    await reranker
      .rerank(query, candidates, {
        topK: capOn ? Math.max(baseTopK, candidates.length) : baseTopK,
      })
      .then((rerankResults) => {
        if (!Array.isArray(rerankResults) || rerankResults.length === 0) return;
        ordered = rerankResults;
        if (capOn) {
          ordered = rerankResults.slice(0, baseTopK);
          reserve = rerankResults.slice(rerankTopK);
        }
        if (poolTopK === null) return;
        result.pool = rerankResults.slice(0, poolTopK).map(toSource);
        ordered = rerankResults.slice(0, rerankTopK);
      })
      .catch((e) => {
        // Belt-and-suspenders: the reranker contract is non-throwing, but if a
        // provider ever violates it we still degrade to the RRF order.
        this.logger("hybridRerankedSimilarityResponse", e.message);
        ordered = candidates.slice(0, topN);
      });
    const rerankMs = Date.now() - rerankStart;

    // Ohne Reranker-Scores (Degradation) liefert die Stufe ordered.slice(0, topN)
    // — identisch zur bisherigen Schleife.
    const selectionResult = selectionOn
      ? selectContexts(ordered, {
          topN,
          today: selection.today,
          settings: selection.settings,
          // dieselbe Anfrage wie der Reranker (Kursleitung, Regel 2b, D2)
          query,
          ...(capOn ? { reserve } : {}),
        })
      : null;
    this.logCategoryCap(namespace, selectionResult);
    const finalItems = selectionResult ? selectionResult.selected : ordered;

    for (const item of finalItems) {
      if (result.sourceDocuments.length >= topN) break;
      const { rrf_score, rerank_score } = item;
      const score = typeof rerank_score === "number" ? rerank_score : rrf_score;
      result.contextTexts.push(item.text);
      result.sourceDocuments.push(toSource(item));
      result.scores.push(score);
    }

    if (trace) {
      // Degradation erkennbar am fehlenden rerank_score (Graceful-Fallback
      // des Rerankers liefert die Kandidaten unverändert zurück).
      const degraded = !ordered.some(
        (item) => typeof item.rerank_score === "number"
      );
      trace.rerank = {
        provider: process.env.RERANKER_PROVIDER || "native",
        model: process.env.RERANKER_MODEL_PREF || null,
        ms: rerankMs,
        sent: candidates.length,
        returned: ordered.length,
        degraded,
      };
      trace.selection = SearchTrace.selectionBlock(
        selection,
        selectionResult,
        rerankTopK
      );
      // Finale Dokumente mit voller Herkunft: Rerank-Score, RRF-Rang →
      // Final-Rang (shift > 0 = nach oben geholt, von Reranker und
      // Auswahlstufe zusammen), Rang in der Reranker-Folge vor der Stufe
      // (rerankRank, 0-basiert, K-R3), Arm-Herkunft.
      trace.final = {
        count: result.sourceDocuments.length,
        docs: result.sourceDocuments.map((d, i) => {
          const rrfRank = rrfRankById.get(d.id) ?? null;
          return {
            finalRank: i + 1,
            ...SearchTrace.docRef(d),
            rerankScore: SearchTrace.round(
              typeof d.score === "number" ? d.score : null
            ),
            rrfRank,
            rerankRank: selectionResult
              ? (selectionResult.rerankRanks[i] ?? null)
              : i,
            shift: rrfRank !== null ? rrfRank - (i + 1) : null,
            inVector: vectorIds.has(d.id),
            inFts: ftsIds.has(d.id),
          };
        }),
      };
    }

    return result;
  }

  /**
   *
   * @param {LanceClient} client
   * @param {string} namespace
   * @returns
   */
  async namespace(client, namespace = null) {
    if (!namespace) throw new Error("No namespace value provided.");
    const collection = await client.openTable(namespace).catch(() => false);
    if (!collection) return null;

    return {
      ...collection,
    };
  }

  /**
   * Ensures a full-text-search (BM25) index exists on the "text" column of a
   * collection so hybrid/hybrid_rerank modes can run BM25 queries (KIE-471).
   *
   * This is idempotent: if an FTS index already covers "text" we do nothing.
   * The index uses the shared n-gram tokenizer config (see ftsConfig.js for
   * the empirical rationale: German compounds + inflection, KIE-478).
   *
   * NOTE: a table WITHOUT this index cannot serve fullTextSearch at all —
   * lancedb throws "Column text has no inverted index" and hybridArms
   * degrades that query to vector-only. The flat-scan fallback only covers
   * rows added AFTER index creation that optimize() has not folded in yet
   * (see optimizeFtsIfStale).
   *
   * Failures are swallowed (logged) so indexing problems never break ingestion
   * or the default/vector path.
   * @param {import('@lancedb/lancedb').Table} collection - An open LanceDB table.
   * @returns {Promise<boolean>} true if the index exists/was created.
   */
  async ensureFullTextIndex(collection) {
    try {
      if (!collection || typeof collection.listIndices !== "function")
        return false;
      const indices = await collection.listIndices();
      const hasTextIndex = (indices || []).some((index) =>
        (index?.columns || []).includes("text")
      );
      if (hasTextIndex) return true;

      await collection.createIndex("text", {
        config: lancedb.Index.fts(FTS_INDEX_CONFIG),
        replace: false,
      });
      this.logger("Created FTS index on 'text' column (n-gram tokenizer).");
      return true;
    } catch (e) {
      this.logger("ensureFullTextIndex", e.message);
      return false;
    }
  }

  /**
   * Trägt die Tabelle einen Volltextindex auf "text" (gleiche Prüfung wie
   * ensureFullTextIndex)? LanceDB 0.31 sucht auch ohne Index per Scan über
   * alle Zeilen; die Kursnummern-Suche läuft trotzdem nur mit Index (AK-6:
   * ohne Index alles wie bisher). Non-throwing, Fehler -> false.
   * @param {import('@lancedb/lancedb').Table} collection
   * @returns {Promise<boolean>}
   */
  async hasTextIndex(collection) {
    try {
      const indices = await collection.listIndices();
      return (indices || []).some((index) =>
        (index?.columns || []).includes("text")
      );
    } catch (e) {
      this.logger("hasTextIndex", e.message);
      return false;
    }
  }

  /**
   * Kursnummern in der Frage (courseNumberLookup.js, HC2 bis HC5): je
   * Kandidat eine Volltextsuche nur nach diesem Wort (alle Trigramme
   * verlangt), immer mit Ausschluss veralteter Kurse (filteredQueryRows).
   * performSimilaritySearch sucht ohne Metadatenfilter (Mainz 16.11.2026)
   * und gibt `whereClause` nur zur Prüfung der Lockerung mit, ob ein
   * gefundener Kurs die Bedingung einer Stufe erfüllt.
   * Der Kandidat steht nie in einer Bedingung. Treffer zählen nur, wenn
   * ihre Kopfzeile „Kursnummer:“ genau den Kandidaten führt; angeheftete
   * Dokumente bleiben wie in allen Pfaden draußen. Ergebnis in der
   * Reihenfolge der Frage, je Kandidat in der Reihenfolge der
   * Volltextsuche, höchstens topN; ein Teil (Nummer ohne angehängtes Wort,
   * Hälfte an einem Halbgeviertstrich) zählt nur dort, wo das ganze Wort
   * keine Kursnummer ergab (courseNumberMatchesInOrder, S-L3, S-L10). Ohne
   * Volltextindex keine Abfrage.
   * Non-throwing: jeder Fehler -> keine Treffer (Suche wie bisher).
   * @param {Object} params
   * @param {LanceClient} params.client
   * @param {string} params.namespace
   * @param {{candidate: string, position: number, part: boolean, alsoPartAt?: number[]}[]} params.candidates
   *   - courseNumberSearchPlan(input), je Schreibweise ein Eintrag
   * @param {string|null} [params.whereClause] - Metadatenfilter (filtersToWhere);
   *   null = Kurse unabhängig von den Filtern
   * @param {object|null} [params.exclusion]
   * @param {string[]} [params.filterIdentifiers]
   * @param {number} params.topN
   * @param {object|null} [params.trace]
   * @param {"off"|"on"|"full"} [params.traceLevel]
   * @returns {Promise<{courseNumber: string, row: object}[]>}
   */
  async courseNumberLookup({
    client,
    namespace,
    candidates = [],
    whereClause = null,
    exclusion = null,
    filterIdentifiers = [],
    topN,
    trace = null,
    traceLevel = "off",
  }) {
    const start = Date.now();
    // Suchspur: Kandidaten der Frage (können Telefonnummern sein) nur bei
    // „full“ im Wortlaut, sonst nur ihre Anzahl (wie der Fragetext)
    const report = {
      candidates: candidates.length,
      ...(traceLevel === "full"
        ? { searched: candidates.map((entry) => entry.candidate) }
        : {}),
      recognized: [],
      found: [],
      skipped: null,
      error: null,
      ms: null,
    };
    const hits = [];
    try {
      const collection = await client.openTable(namespace);
      if (!(await this.hasTextIndex(collection))) {
        report.skipped = "no_fts_index";
        noticeLookupFallback("no_fts_index", namespace);
      } else {
        // alle Spalten außer dem Vektor: Treffer brauchen ihre Metadaten als
        // Quelle, den Vektor nie; je Kandidat bis zu 50 Zeilen (S-L6)
        const columns = (await collection.schema()).fields
          .map((field) => field.name)
          .filter((name) => name !== "vector");
        const perCandidate = await Promise.all(
          candidates.map(({ candidate }) =>
            this.filteredQueryRows(
              (limit) =>
                collection
                  .query()
                  .fullTextSearch(
                    new lancedb.MatchQuery(candidate, "text", {
                      operator: lancedb.Operator.And,
                    })
                  )
                  .select(columns)
                  .limit(limit),
              whereClause,
              { limit: COURSE_NUMBER_FTS_LIMIT, exclusion }
            )
              .then((rows) =>
                rows.filter((row) => matchesCourseNumber(row?.text, candidate))
              )
              .catch((e) => {
                this.logger("courseNumberLookup", e.message);
                report.error = report.error ?? e.message;
                noticeLookupFallback("error", namespace);
                return [];
              })
          )
        );
        const seen = new Set();
        for (const rows of courseNumberMatchesInOrder(
          candidates,
          perCandidate
        )) {
          for (const row of rows) {
            const courseNumber = courseNumberOfText(row.text);
            if (!report.recognized.includes(courseNumber))
              report.recognized.push(courseNumber);
            if (typeof row.id !== "string" || seen.has(row.id)) continue;
            seen.add(row.id);
            const { vector: _v, ...rest } = row;
            if (filterIdentifiers.includes(sourceIdentifier(rest))) {
              this.logger(
                "A source was filtered from context as it's parent document is pinned."
              );
              continue;
            }
            if (hits.length < topN) hits.push({ courseNumber, row });
          }
        }
      }
    } catch (e) {
      this.logger("courseNumberLookup", e.message);
      report.error = e.message;
      noticeLookupFallback("error", namespace);
      hits.length = 0;
    }
    if (trace) {
      report.found = hits.map(({ courseNumber, row }) => ({
        ...SearchTrace.docRef(row),
        courseNumber,
      }));
      report.ms = Date.now() - start;
      trace.courseNumbers = report;
    }
    return hits;
  }

  /**
   * D3: gefundene Kurse vor das Ergebnis des Suchmodus (mergeCourseNumberHits);
   * in der Suchspur stehen danach die ausgelieferten Dokumente mit neuem
   * Rang, gefundene mit ihrer Kursnummer. Ohne Treffer unverändert.
   * @param {{contextTexts: string[], sourceDocuments: object[], scores: number[]}} result
   * @param {{courseNumber: string, row: object}[]|null} hits
   * @param {number} topN
   * @param {object|null} trace
   * @returns {{contextTexts: string[], sourceDocuments: object[], scores: (number|null)[]}}
   */
  withCourseNumberHits(result, hits, topN, trace = null) {
    const merged = mergeCourseNumberHits(result, hits, topN);
    if (merged === result || !trace) return merged;
    const numberById = new Map(hits.map((h) => [h.row.id, h.courseNumber]));
    const before = new Map((trace.final?.docs || []).map((d) => [d.id, d]));
    trace.final = {
      ...(trace.final || {}),
      count: merged.sourceDocuments.length,
      docs: merged.sourceDocuments.map((doc, i) => {
        // Gefundene Kurse, die nicht unter den ausgelieferten Dokumenten
        // waren, haben in Reranker-Modi keinen Rang des Rerankers (null).
        const entry = {
          ...(before.get(doc.id) ?? {
            ...SearchTrace.docRef(doc),
            ...(trace.rerank ? { rerankRank: null } : {}),
          }),
          finalRank: i + 1,
        };
        // Rang-Verschiebung gegenüber dem neuen Rang
        for (const rank of ["vectorRank", "rrfRank"])
          if (typeof entry[rank] === "number")
            entry.shift = entry[rank] - (i + 1);
        if (numberById.has(doc.id)) entry.courseNumber = numberById.get(doc.id);
        return entry;
      }),
    };
    return merged;
  }

  /**
   * Folds newly added rows into the FTS index once the unindexed remainder
   * exceeds a small threshold. Rows added after index creation stay findable
   * via flat-scan (correctness is never at risk), but without optimize() the
   * unindexed remainder grows monotonically with every (hourly) re-ingestion
   * and BM25 gradually degrades to a brute-force scan. The threshold keeps
   * per-document ingestion cheap while bounding the flat-scan cost.
   *
   * Failures are swallowed (logged) — same contract as ensureFullTextIndex.
   * @param {import('@lancedb/lancedb').Table} collection - An open LanceDB table.
   * @param {number} [threshold=100] - Unindexed-row count that triggers optimize().
   * @returns {Promise<void>}
   */
  async optimizeFtsIfStale(collection, threshold = 100) {
    try {
      const stats = await collection.indexStats("text_idx");
      const unindexed = stats?.numUnindexedRows ?? 0;
      if (unindexed < threshold) return;
      // Alte Versionen nach 1 Tag aufräumen statt nach 7 (siehe versionRetention.js).
      await optimizeWithRetention(collection);
      this.logger(
        `Optimized FTS index (${unindexed} unindexed rows folded in).`
      );
    } catch (e) {
      this.logger("optimizeFtsIfStale", e.message);
    }
  }

  /**
   * Infers a DataFusion SQL type for a generic (non-course) field from the
   * first non-null value in the batch. Returns null when no value allows a
   * safe inference — the field is then skipped by the schema migration.
   * @param {object[]} data - Row batch about to be added.
   * @param {string} fieldName
   * @returns {string|null}
   */
  inferSqlTypeForField(data = [], fieldName) {
    for (const row of data) {
      const value = row?.[fieldName];
      if (value === null || value === undefined) continue;
      if (typeof value === "string") return "STRING";
      if (typeof value === "number") return "DOUBLE";
      if (typeof value === "boolean") return "BOOLEAN";
      return null; // arrays/objects: never auto-migrated
    }
    return null;
  }

  /**
   * Aligns an incoming row batch with the table schema before add() —
   * LanceDB requires schema equality (KIE-480 auto-migration, "Weg 2"):
   *   1. Columns the DATA carries but the TABLE lacks are added via
   *      addColumns() with typed NULL defaults (existing rows get null),
   *      so workspaces ingested before the metadata columns existed migrate
   *      in place — no re-embedding required.
   *   2. Fields the TABLE has but a ROW lacks are null-filled (e.g. info
   *      pages without course metadata in a course workspace).
   * Failures are swallowed (logged) and the original batch is returned —
   * add() then surfaces any real problem itself.
   * @param {import('@lancedb/lancedb').Table} collection - Open table.
   * @param {object[]} data - Row batch about to be added.
   * @returns {Promise<object[]>} Schema-aligned row batch.
   */
  async alignSchemaForAdd(collection, data = []) {
    try {
      if (!collection || typeof collection.schema !== "function") return data;
      const schema = await collection.schema();
      const existing = new Set(schema.fields.map((field) => field.name));
      const incoming = new Set();
      for (const row of data)
        for (const key of Object.keys(row || {})) incoming.add(key);

      const missingInTable = [...incoming].filter((key) => !existing.has(key));
      if (missingInTable.length > 0) {
        const additions = missingInTable
          .map((name) => {
            const sqlType =
              COURSE_COLUMN_SQL_TYPES[name] ||
              this.inferSqlTypeForField(data, name);
            return sqlType
              ? { name, valueSql: `CAST(NULL AS ${sqlType})` }
              : null;
          })
          .filter(Boolean);
        if (additions.length > 0) {
          await collection.addColumns(additions);
          this.logger(
            `Schema migration: added column(s) ${additions
              .map((a) => a.name)
              .join(", ")} to existing collection.`
          );
        }
      }

      const finalSchema = await collection.schema();
      // Boolean columns are filled with `false` instead of null: apache-arrow
      // JS serializes an all-null Boolean vector with an empty data buffer
      // that lance rejects ("Need at least 1 bytes for bitmap"), and for our
      // hard-constraint filters false and null are equivalent (a
      // `bookable = true` filter excludes both).
      const fillValues = finalSchema.fields.map((field) => ({
        name: field.name,
        fill: String(field.type).toLowerCase().includes("bool") ? false : null,
      }));
      return data.map((row) => {
        const filled = { ...row };
        for (const { name, fill } of fillValues)
          if (!(name in filled)) filled[name] = fill;
        return filled;
      });
    } catch (e) {
      this.logger("alignSchemaForAdd", e.message);
      return data;
    }
  }

  /**
   *
   * @param {LanceClient} client
   * @param {number[]} data
   * @param {string} namespace
   * @returns
   */
  async updateOrCreateCollection(client, data = [], namespace) {
    const hasNamespace = await this.hasNamespace(namespace);
    if (hasNamespace) {
      const collection = await client.openTable(namespace);
      const aligned = await this.alignSchemaForAdd(collection, data);
      await collection.add(aligned);
      await this.ensureFullTextIndex(collection);
      await this.optimizeFtsIfStale(collection);
      return true;
    }

    const collection = await client.createTable(namespace, data);
    await this.ensureFullTextIndex(collection);
    return true;
  }

  /**
   * KIE-480: Trägt die Tabelle die Kursmetadaten-Spalten (start_date …)? Ohne sie kann kein
   * Metadatenfilter greifen — der Resolver spart sich dann den LLM-Aufruf. 10 min gecacht.
   * @param {string} namespace
   * @returns {Promise<boolean>}
   */
  async hasCourseMetadata(namespace = null) {
    if (!namespace) return false;
    const hit = courseMetadataCache.get(namespace);
    if (hit && Date.now() - hit.at < COURSE_METADATA_CACHE_MS) return hit.value;
    let value = false;
    try {
      const { client } = await this.connect();
      if (await this.namespaceExists(client, namespace)) {
        const schema = await (await client.openTable(namespace)).schema();
        value = schema.fields.some((f) => f.name === "start_date");
      }
    } catch {
      value = false;
    }
    courseMetadataCache.set(namespace, { value, at: Date.now() });
    return value;
  }

  /**
   * Experiment „Benchmark Kategorieregel“ (Regel 6 in contextSelection.js):
   * eine Zeile je Suche, in der die Regel überzählige Kategorieseiten fand.
   * Nur Zahlen und Workspace, keine Inhalte.
   * @param {string} namespace
   * @param {object|null} selectionResult - Ergebnis von selectContexts
   */
  logCategoryCap(namespace, selectionResult) {
    const cap = selectionResult?.categoryCap;
    if (!cap || cap.replaced + cap.kept === 0) return;
    this.logger(
      `Auswahlstufe: ${namespace}: Kategorieregel (höchstens ${cap.max}): ${cap.replaced} Kategorieseiten ersetzt, ${cap.kept} ohne Ersatz behalten`
    );
  }

  /**
   * Auswahlstufe hinter dem Reranker (contextSelection.js): aktiv, wenn das
   * SystemSetting `course_selection` an ist (Standard: an) und die Tabelle
   * Kursmetadaten trägt. Non-throwing — jeder Fehler schaltet die Stufe ab
   * (= Verhalten wie ohne Stufe).
   * @param {string} namespace
   * @returns {Promise<{enabled:boolean, reason:string|null, today?:string,
   *   settings?:{span:number, logitSpan:number, floor:number,
   *   personLogit:number}}>}
   */
  async resolveCourseSelection(namespace) {
    try {
      const value = await SystemSettings.getValueOrFallback(
        { label: "course_selection" },
        SystemSettings.courseSelectionDefault
      );
      if (value !== "on") return { enabled: false, reason: "off" };
      if (!(await this.hasCourseMetadata(namespace)))
        return { enabled: false, reason: "no_metadata" };
      return {
        enabled: true,
        reason: null,
        today: berlinToday(),
        settings: selectionConfig(),
      };
    } catch (e) {
      this.logger("resolveCourseSelection", e.message);
      return { enabled: false, reason: "error" };
    }
  }

  /**
   * KIE-480: Anzahl Einträge (Chunks) mit Kursbeginn — für die Statusanzeige.
   * @param {string} namespace
   * @returns {Promise<number|null>} null bei Fehler
   */
  async courseEntryCount(namespace) {
    try {
      const { client } = await this.connect();
      return await (
        await client.openTable(namespace)
      ).countRows("start_date IS NOT NULL");
    } catch {
      return null;
    }
  }

  async hasNamespace(namespace = null) {
    if (!namespace) return false;
    const { client } = await this.connect();
    const exists = await this.namespaceExists(client, namespace);
    return exists;
  }

  /**
   *
   * @param {LanceClient} client
   * @param {string} namespace
   * @returns
   */
  async namespaceExists(client, namespace = null) {
    if (!namespace) throw new Error("No namespace value provided.");
    const collections = await client.tableNames();
    return collections.includes(namespace);
  }

  /**
   *
   * @param {LanceClient} client
   * @param {string} namespace
   * @returns
   */
  async deleteVectorsInNamespace(client, namespace = null) {
    await client.dropTable(namespace);
    return true;
  }

  async deleteDocumentFromNamespace(namespace, docId) {
    const { client } = await this.connect();
    const exists = await this.namespaceExists(client, namespace);
    if (!exists) {
      this.logger(
        `deleteDocumentFromNamespace - namespace ${namespace} does not exist.`
      );
      return;
    }

    const { DocumentVectors } = require("../../../models/vectors");
    const table = await client.openTable(namespace);
    const vectorIds = (await DocumentVectors.where({ docId })).map(
      (record) => record.vectorId
    );

    if (vectorIds.length === 0) return;
    await table.delete(`id IN (${vectorIds.map((v) => `'${v}'`).join(",")})`);
    return true;
  }

  async deleteBatchFromNamespace(namespace, vectorIds = []) {
    if (!vectorIds || vectorIds.length === 0) {
      console.log("LanceDB:deleteBatchFromNamespace - No vectorIds provided");
      return true;
    }

    const { client } = await this.connect();
    const exists = await this.namespaceExists(client, namespace);
    if (!exists) {
      console.error(
        `LanceDB:deleteBatchFromNamespace - namespace ${namespace} does not exist.`
      );
      return true;
    }

    const table = await client.openTable(namespace);

    // Delete all vectors in a single transaction
    // This is much faster than individual deletions and prevents commit conflicts
    const idList = vectorIds.map((v) => `'${v}'`).join(",");
    console.log(
      `LanceDB:deleteBatchFromNamespace - Deleting ${vectorIds.length} vectors from ${namespace}`
    );

    await table.delete(`id IN (${idList})`);
    return true;
  }

  async addDocumentToNamespace(
    namespace,
    documentData = {},
    fullFilePath = null,
    skipCache = false
  ) {
    const { DocumentVectors } = require("../../../models/vectors");
    try {
      const { pageContent, docId, ...metadata } = documentData;
      if (!pageContent || pageContent.length == 0) return false;

      this.logger("Adding new vectorized document into namespace", namespace);
      if (!skipCache) {
        const cacheResult = await cachedVectorInformation(fullFilePath);
        if (cacheResult.exists) {
          const { client } = await this.connect();
          const { chunks } = cacheResult;
          const documentVectors = [];
          const submissions = [];

          for (const chunk of chunks) {
            chunk.forEach((chunk) => {
              const id = uuidv4();
              const { id: _id, ...metadata } = chunk.metadata;
              documentVectors.push({ docId, vectorId: id });
              submissions.push({ id: id, vector: chunk.values, ...metadata });
            });
          }

          await this.updateOrCreateCollection(client, submissions, namespace);
          await DocumentVectors.bulkInsert(documentVectors);
          return { vectorized: true, error: null };
        }
      }

      // If we are here then we are going to embed and store a novel document.
      // We have to do this manually as opposed to using LangChains `xyz.fromDocuments`
      // because we then cannot atomically control our namespace to granularly find/remove documents
      // from vectordb.
      const EmbedderEngine = getEmbeddingEngineSelection();
      const textSplitter = new TextSplitter({
        chunkSize: TextSplitter.determineMaxChunkSize(
          await SystemSettings.getValueOrFallback({
            label: "text_splitter_chunk_size",
          }),
          EmbedderEngine?.embeddingMaxChunkLength
        ),
        chunkOverlap: await SystemSettings.getValueOrFallback(
          { label: "text_splitter_chunk_overlap" },
          20
        ),
        chunkHeaderMeta: TextSplitter.buildHeaderMeta(metadata),
        chunkPrefix: EmbedderEngine?.embeddingPrefix,
      });
      const textChunks = await textSplitter.splitText(pageContent);

      this.logger("Snippets created from document:", textChunks.length);
      const documentVectors = [];
      const vectors = [];
      const submissions = [];
      const vectorValues = await EmbedderEngine.embedChunks(textChunks);

      if (!!vectorValues && vectorValues.length > 0) {
        for (const [i, vector] of vectorValues.entries()) {
          const vectorRecord = {
            id: uuidv4(),
            values: vector,
            // [DO NOT REMOVE]
            // LangChain will be unable to find your text if you embed manually and dont include the `text` key.
            // https://github.com/hwchase17/langchainjs/blob/2def486af734c0ca87285a48f1a04c057ab74bdf/langchain/src/vectorstores/pinecone.ts#L64
            metadata: { ...metadata, text: textChunks[i] },
          };

          vectors.push(vectorRecord);
          submissions.push({
            ...vectorRecord.metadata,
            id: vectorRecord.id,
            vector: vectorRecord.values,
          });
          documentVectors.push({ docId, vectorId: vectorRecord.id });
        }
      } else {
        throw new Error(
          "Could not embed document chunks! This document will not be recorded."
        );
      }

      if (vectors.length > 0) {
        const chunks = [];
        for (const chunk of toChunks(vectors, 500)) chunks.push(chunk);

        this.logger("Inserting vectorized chunks into LanceDB collection.");
        const { client } = await this.connect();
        await this.updateOrCreateCollection(client, submissions, namespace);
        await storeVectorResult(chunks, fullFilePath);
      }

      await DocumentVectors.bulkInsert(documentVectors);
      return { vectorized: true, error: null };
    } catch (e) {
      this.logger("addDocumentToNamespace", e.message);
      return { vectorized: false, error: e.message };
    }
  }

  /**
   * Infoplätze: startet die eigene Suche zur Originalfrage, derselbe Aufruf
   * wie der normale Lauf im Modus hybrid_rerank, nur ohne Metadatenfilter,
   * Auswahlstufe und Suchspur. Ein Fehler wird hier abgefangen, `outcome`
   * lehnt nie ab, auch wenn niemand mehr darauf wartet.
   * @param {Object} params - Parameter von hybridRerankedSimilarityResponse
   * @param {number[]|null} params.queryVector - null: hier einbetten
   * @param {object} params.LLMConnector
   * @returns {{startedAt: number, outcome: Promise<{pool?: object[], failure?: string, ms: number}>}}
   */
  startInfoSearch({ LLMConnector, queryVector, ...params }) {
    const startedAt = Date.now();
    const run = async () => {
      const { sourceDocuments } = await this.hybridRerankedSimilarityResponse({
        ...params,
        queryVector:
          queryVector ?? (await LLMConnector.embedTextInput(params.query)),
        topN: INFO_POOL,
      });
      return { pool: sourceDocuments };
    };
    return {
      startedAt,
      outcome: run()
        .catch(() => ({ failure: "error" }))
        .then((result) => ({ ...result, ms: Date.now() - startedAt })),
    };
  }

  /**
   * Infoplätze: bestimmt den Zusatz hinter dem Endergebnis der normalen
   * Suche (infoSlots.js). Auf die eigene Suche wird nur gewartet, wenn
   * Infoseiten fehlen, und höchstens INFO_SEARCH_TIMEOUT_MS ab ihrem Start.
   * Jeder Fehler heißt: kein Zusatz, eine Zeile im Log ohne Fehlertext, der
   * die Frage enthalten könnte.
   * @param {Object} params
   * @param {string} params.namespace
   * @param {object[]} params.chosen - Endergebnis der normalen Suche
   * @param {object[]} [params.pool] - Pool des normalen Laufs
   * @param {object|null} params.infoSearch - startInfoSearch, hat Vorrang
   * @param {{infoSlots:number, infoMinScore:number}} params.settings
   * @returns {Promise<object>} Eingabe von SearchTrace.infoSlotsBlock
   */
  async fillInfoSlots({ namespace, chosen, pool = [], infoSearch, settings }) {
    const info = { active: true, ownSearch: infoSearch !== null };
    if (missingInfoPages(chosen, settings.infoSlots) === 0)
      return { ...info, reason: "enough" };

    let found = { pool, ms: null };
    if (infoSearch) {
      let timer;
      const left = infoSearch.startedAt + INFO_SEARCH_TIMEOUT_MS - Date.now();
      found = await Promise.race([
        infoSearch.outcome,
        new Promise((resolve) => {
          timer = setTimeout(
            () => resolve({ failure: "timeout", ms: INFO_SEARCH_TIMEOUT_MS }),
            Math.max(0, left)
          );
        }),
      ]).finally(() => clearTimeout(timer));
    }
    const rows = found.pool ?? [];
    const failure =
      found.failure ??
      (rows.length > 0 && !rows.some((row) => Number.isFinite(row.score))
        ? "degraded"
        : null);
    if (failure) {
      this.logger(`infoSlots: ${namespace}: ohne Zusatzquellen (${failure})`);
      return { ...info, active: false, reason: failure, ms: found.ms };
    }
    const added = selectInfoSlots({ chosen, pool: rows, settings });
    return {
      ...info,
      reason: added.length > 0 ? null : "no_match",
      ms: found.ms,
      added,
    };
  }

  /**
   * Performs a similarity search on a namespace, dispatching by search mode.
   *
   * Modes (KIE-471):
   *   - "default"       : pure cosine vector search (unchanged behavior).
   *   - "rerank"        : vector search -> external/native reranker.
   *   - "hybrid"        : weighted-RRF fusion of vector + BM25.
   *   - "hybrid_rerank" : union of both arms -> external/native reranker.
   *
   * The legacy boolean `rerank` param is accepted as a DEPRECATED alias for
   * searchMode "rerank" (kept for one release while call-sites migrate).
   * @param {Object} params
   * @param {string} params.namespace
   * @param {string} params.input - Plain-text query.
   * @param {object} params.LLMConnector
   * @param {number} [params.similarityThreshold=0.25]
   * @param {number} [params.topN=4]
   * @param {string[]} [params.filterIdentifiers=[]]
   * @param {("default"|"rerank"|"hybrid"|"hybrid_rerank")} [params.searchMode]
   * @param {boolean} [params.rerank=false] - Deprecated alias for searchMode "rerank".
   * @param {object|null} [params.filters=null] - Hard-constraint metadata
   *   filters (KIE-480), validated via sanitizeSearchFilters and applied as
   *   a .where() prefilter in ALL modes. Invalid fields are dropped; legacy
   *   tables without the metadata columns fall back to unfiltered queries.
   * @param {string|null} [params.infoQuery=null] - Originalfrage des
   *   Besuchers für die Infoplätze (infoSlots.js), nur im Widget-Chat. Der
   *   Zusatz kommt getrennt in `infoSources` (Feld fehlt ohne Zusatz),
   *   `contextTexts` und `sources` bleiben davon unberührt.
   * @returns {Promise<{contextTexts:string[], sources:object[], message:(string|false), infoSources?:object[]}>}
   */
  async performSimilaritySearch({
    namespace = null,
    input = "",
    LLMConnector = null,
    similarityThreshold = 0.25,
    topN = 4,
    filterIdentifiers = [],
    searchMode = null,
    rerank = false,
    filters = null,
    filtersPromise = null,
    infoQuery = null,
  }) {
    // Attach the rejection handler synchronously, before the first await —
    // a caller-started promise must never surface as an unhandled rejection.
    const pendingFilters = filtersPromise
      ? Promise.resolve(filtersPromise).catch(() => null)
      : null;
    if (!namespace || !input || !LLMConnector)
      throw new Error("Invalid request to performSimilaritySearch.");

    const { client } = await this.connect();
    if (!(await this.namespaceExists(client, namespace))) {
      return {
        contextTexts: [],
        sources: [],
        message: "Invalid query - no documents found for workspace!",
      };
    }

    // Resolve the effective mode. Explicit searchMode wins; otherwise the
    // deprecated boolean `rerank` maps to "rerank"; else "default".
    const validModes = ["default", "rerank", "hybrid", "hybrid_rerank"];
    let mode = validModes.includes(searchMode)
      ? searchMode
      : rerank === true
        ? "rerank"
        : "default";

    // KIE-480: resolve the metadata filters. Explicit `filters` from the
    // caller win. Otherwise the chat handlers start the LLM normalizer
    // (metadataFilterResolver.js) before the query rewrite and pass its
    // promise here; it is awaited IN PARALLEL to the query embedding.
    // Callers without a promise (vector-search API, agent memory) search
    // unfiltered. Off / timeout / error → null clause (= unfiltered 7.1
    // behavior). The promise never rejects.
    let activeFilters = sanitizeSearchFilters(filters);
    const filterTask = activeFilters ? null : pendingFilters;
    // Search-Trace (Opt-in via SystemSetting search_trace): vollständige
    // Hybrid-/Reranker-Metriken pro Suche als JSONL — siehe searchTrace.js.
    const traceLevel = await SearchTrace.resolveTraceLevel();
    const trace =
      traceLevel === "off"
        ? null
        : SearchTrace.beginTrace({
            namespace,
            mode,
            query: input,
            level: traceLevel,
          });
    const traceStart = Date.now();

    // Auswahlstufe nur in den Reranker-Modi (braucht rerank_score); parallel
    // zum Embedding aufgelöst.
    const selectionTask =
      mode === "rerank" || mode === "hybrid_rerank"
        ? this.resolveCourseSelection(namespace)
        : null;
    // KIE-576 Paket 3 (E35): veraltete Kursdokumente des Workspace (Kurs-
    // nummer nicht im Feed) gehen in keinen Schritt der Suche; ohne gültigen
    // Kursbestand null (alles wie vorher). Wirft nie.
    const exclusionTask = courseSearchExclusion(namespace).catch(() => null);
    const [queryVector, resolvedFilters, selection, exclusion] =
      await Promise.all([
        LLMConnector.embedTextInput(input),
        filterTask,
        selectionTask,
        exclusionTask,
      ]);
    if (!activeFilters && resolvedFilters)
      activeFilters = sanitizeSearchFilters(resolvedFilters.filters);
    if (trace && resolvedFilters) {
      trace.filterStage = resolvedFilters.stage;
      trace.filterMs = resolvedFilters.ms;
    }
    // Kursnummern in der Frage (courseNumberLookup.js): Kandidaten nach D2,
    // auch mit Punkt (Nachtrag 8.1.3), höchstens 5. Ohne Kandidaten keine
    // zusätzliche Abfrage (AK-7, NAK-1).
    const lookupTopN = Number.isFinite(Number(topN))
      ? Math.floor(Number(topN))
      : 0;
    const courseNumbers = lookupTopN >= 1 ? courseNumberSearchPlan(input) : [];
    // Einmal je Anfrage, parallel zum ersten Suchlauf und ohne
    // Metadatenfilter (Mainz 16.11.2026: „Ist im Kurs XI66151 noch was
    // frei?“ setzt bookable = true, der Kurs auf der Warteliste fiel heraus):
    // Eine genannte Nummer findet ihren Kurs auch, wenn er die Filter nicht
    // erfüllt; der Kurs zeigt seine Angaben (Status, Termin, Preis) selbst.
    // Ausschluss veralteter Kurse und angeheftete Dokumente gelten weiter.
    const lookupParams = {
      client,
      namespace,
      candidates: courseNumbers,
      exclusion,
      filterIdentifiers,
    };
    const lookup =
      courseNumbers.length > 0
        ? this.courseNumberLookup({
            ...lookupParams,
            topN: lookupTopN,
            trace,
            traceLevel,
          })
        : null;
    // Infoplätze (infoSlots.js): Ist die Suchfrage die Originalfrage und kein
    // Filter aktiv, reicht der Pool des normalen Laufs, sonst läuft eine
    // eigene Suche parallel dazu.
    const infoOff = infoQuery ? infoSlotsOff({ mode, selection }) : "no_query";
    const sharedPool =
      infoOff === null && infoQuery === input && !filtersToWhere(activeFilters);
    const infoSearch =
      infoOff === null && !sharedPool
        ? this.startInfoSearch({
            client,
            namespace,
            query: infoQuery,
            queryVector: infoQuery === input ? queryVector : null,
            LLMConnector,
            similarityThreshold,
            filterIdentifiers,
            exclusion,
          })
        : null;
    // Ein Suchlauf hat Treffer (Lockerung unten), wenn der Suchmodus etwas
    // fand oder ein Kurs mit der Nummer die Bedingung des Laufs erfüllt, wie
    // vorher mit der Bedingung in der Kursnummernsuche. Geprüft wird das nur,
    // wo es entscheidet (Suchmodus leer, Kurs gefunden, Bedingung gesetzt),
    // mit der Kursnummernsuche unter dieser Bedingung, ohne Suchspur.
    const runSearch = async (whereClause, relaxStage = 0) => {
      if (trace) {
        trace.relaxStage = relaxStage;
        trace.whereClause = whereClause || null;
      }
      const [result, hits] = await Promise.all([
        runModeSearch(whereClause),
        lookup,
      ]);
      const found =
        result.sourceDocuments.length > 0 ||
        (Array.isArray(hits) &&
          hits.length > 0 &&
          (!whereClause ||
            (
              await this.courseNumberLookup({
                ...lookupParams,
                whereClause,
                topN: 1,
              })
            ).length > 0));
      return { result, hits, found };
    };
    const runModeSearch = async (whereClause) => {
      switch (mode) {
        case "rerank":
          return await this.rerankedSimilarityResponse({
            client,
            namespace,
            query: input,
            queryVector,
            similarityThreshold,
            topN,
            filterIdentifiers,
            whereClause,
            exclusion,
            trace,
            selection,
          });
        case "hybrid":
          return await this.hybridSimilarityResponse({
            client,
            namespace,
            query: input,
            queryVector,
            similarityThreshold,
            topN,
            filterIdentifiers,
            whereClause,
            exclusion,
            trace,
          });
        case "hybrid_rerank":
          return await this.hybridRerankedSimilarityResponse({
            client,
            namespace,
            query: input,
            queryVector,
            similarityThreshold,
            topN,
            filterIdentifiers,
            whereClause,
            exclusion,
            trace,
            selection,
            poolTopK: sharedPool ? INFO_POOL : null,
          });
        default:
          return await this.similarityResponse({
            client,
            namespace,
            queryVector,
            similarityThreshold,
            topN,
            filterIdentifiers,
            whereClause,
            exclusion,
            trace,
          });
      }
    };

    // Staged empty-result fallback (KIE-480): (1) full filters, (2) without
    // the time constraints ("nichts in diesem Quartal — aber ab Oktober…"),
    // (3) unfiltered. When we relax, the LLM gets an explicit German note so
    // the answer stays transparent instead of silently ignoring the ask.
    // Bei Relax spiegeln die Arm-/Fusion-Felder im Trace den ZULETZT
    // ausgeführten Suchlauf (dessen Ergebnis der Nutzer bekam); relaxStage
    // dokumentiert die Stufe. Gefundene Kurse mit genannter Nummer stehen
    // danach vor dessen Ergebnis.
    let run = await runSearch(filtersToWhere(activeFilters), 0);
    let relaxNote = null;
    if (activeFilters && !run.found) {
      const withoutTime = sanitizeSearchFilters(
        stripTimeFilters(activeFilters)
      );
      const hadTime =
        filtersToWhere(withoutTime) !== filtersToWhere(activeFilters);
      if (hadTime) {
        run = await runSearch(filtersToWhere(withoutTime), 1);
        if (run.found)
          relaxNote =
            "[Hinweis an den Assistenten: Für den angefragten Zeitraum wurden KEINE passenden Kurse gefunden. Die folgenden Treffer erfüllen die übrigen Kriterien, liegen aber außerhalb des angefragten Zeitraums — weise die Nutzerin/den Nutzer transparent darauf hin und nenne die tatsächlichen Termine.]";
      }
      if (!run.found) {
        run = await runSearch(null, 2);
        if (run.found)
          relaxNote =
            "[Hinweis an den Assistenten: Für die angefragten Kriterien (z. B. Zeitraum, Preis, Ort oder Verfügbarkeit) wurden KEINE passenden Kurse gefunden. Die folgenden Treffer sind thematisch ähnlich, erfüllen die Kriterien aber NICHT — sage das der Nutzerin/dem Nutzer klar und nenne die tatsächlichen Konditionen.]";
      }
      if (relaxNote)
        this.logger(
          "metadata_filters: empty result — relaxed filters, note injected."
        );
    }
    const result = this.withCourseNumberHits(
      run.result,
      run.hits,
      lookupTopN,
      trace
    );

    const info =
      infoOff === null
        ? await this.fillInfoSlots({
            namespace,
            chosen: result.sourceDocuments,
            pool: run.result.pool,
            infoSearch,
            settings: selection.settings,
          })
        : { reason: infoOff };

    if (trace) {
      if (infoQuery) trace.infoSlots = SearchTrace.infoSlotsBlock(info);
      trace.totalMs = Date.now() - traceStart;
      trace.relaxed = relaxNote !== null;
      SearchTrace.writeTrace(trace);
    }
    // Je Anfrage nur Zahlen und Workspace, keine Inhalte
    if (exclusion)
      this.logger(
        `courseInventory: ${namespace}: ${exclusion.staleDocs} veraltete Kursdokumente (${exclusion.excludedIds} Abschnitte, davon ${exclusion.headBlockIds} über den Kopfblock) in der Suche ausgeschlossen, ${exclusion.stats.failClosed} Anfragen ohne Treffer (fail-closed)`
      );

    // Startvermerk zur Fragezeit (courseStartNote.js): Kopfzeile „Beginn:“
    // der Kursdokumente nach start_date und heute, für das Modell und die
    // Quellen; heute wie die Auswahlstufe (berlinToday)
    const { sourceDocuments } = result;
    const contextTexts = withStartNotes(
      result.contextTexts,
      sourceDocuments,
      selection?.today || berlinToday()
    );
    const sources = sourceDocuments.map((metadata, i) => {
      return { metadata: { ...metadata, text: contextTexts[i] } };
    });
    return {
      // The relax note goes to the LLM context ONLY — after the sources
      // mapping above, so contextTexts[i] <-> sourceDocuments[i] stays
      // aligned and no citation is fabricated for the note.
      contextTexts: relaxNote ? [relaxNote, ...contextTexts] : contextTexts,
      sources: this.curateSources(sources),
      message: false,
      // Ohne Startvermerk: Eine Infoseite hat nie ein gültiges start_date.
      ...(info.added?.length > 0
        ? {
            infoSources: this.curateSources(
              info.added.map(({ row }) => ({ ...row, infoSlot: true }))
            ),
          }
        : {}),
    };
  }

  async "namespace-stats"(reqBody = {}) {
    const { namespace = null } = reqBody;
    if (!namespace) throw new Error("namespace required");
    const { client } = await this.connect();
    if (!(await this.namespaceExists(client, namespace)))
      throw new Error("Namespace by that name does not exist.");
    const stats = await this.namespace(client, namespace);
    return stats
      ? stats
      : { message: "No stats were able to be fetched from DB for namespace" };
  }

  async "delete-namespace"(reqBody = {}) {
    const { namespace = null } = reqBody;
    const { client } = await this.connect();
    if (!(await this.namespaceExists(client, namespace)))
      throw new Error("Namespace by that name does not exist.");

    await this.deleteVectorsInNamespace(client, namespace);
    return {
      message: `Namespace ${namespace} was deleted.`,
    };
  }

  async reset() {
    const { client } = await this.connect();
    const fs = require("fs");
    fs.rm(`${client.uri}`, { recursive: true }, () => null);
    return { reset: true };
  }

  curateSources(sources = []) {
    const documents = [];
    for (const source of sources) {
      const { text, vector: _v, _distance: _d, ...rest } = source;
      const raw = rest.hasOwnProperty("metadata") ? rest.metadata : rest;
      // KIE-480: BIGINT-Spalten (start_minutes) kommen als BigInt → JSON.stringify wirft
      // („Do not know how to serialize a BigInt", HTTP 500 in der Nicht-Stream-Chat-API).
      const metadata = Object.fromEntries(
        Object.entries(raw).map(([k, v]) => [
          k,
          typeof v === "bigint" ? Number(v) : v,
        ])
      );
      if (Object.keys(metadata).length > 0) {
        documents.push({
          ...metadata,
          ...(text ? { text } : {}),
        });
      }
    }

    return documents;
  }
}

module.exports.LanceDb = LanceDb;
