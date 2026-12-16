/* eslint-env jest, node */
/**
 * Infoplätze (KIE-606) in performSimilaritySearch gegen eine echte,
 * temporäre LanceDB-Tabelle mit gemocktem Reranker. Suchfrage und
 * Originalfrage haben eigene Scores: zur Suchfrage liegen Kurse vorn, zur
 * Originalfrage die Infoseiten.
 */
const fs = require("fs");
const os = require("os");
const path = require("path");

process.env.STORAGE_DIR = fs.mkdtempSync(
  path.join(os.tmpdir(), "lance-infoslots-")
);

const mockRerank = jest.fn();
jest.mock("../../../../utils/helpers", () => {
  const actual = jest.requireActual("../../../../utils/helpers");
  return {
    ...actual,
    getRerankerProviderSelection: () => ({
      rerank: (...args) => mockRerank(...args),
    }),
  };
});
jest.mock("../../../../utils/chats/courseInventory", () => ({
  courseSearchExclusion: jest.fn(async () => null),
}));

const { LanceDb } = require("../../../../utils/vectorDbProviders/lance");
const { SystemSettings } = require("../../../../models/systemSettings");
const SearchTrace = require("../../../../utils/vectorDbProviders/lance/searchTrace");
const {
  courseSearchExclusion,
} = require("../../../../utils/chats/courseInventory");
const {
  berlinToday,
} = require("../../../../utils/vectorDbProviders/lance/contextSelection");

let settings = {};
jest
  .spyOn(SystemSettings, "getValueOrFallback")
  .mockImplementation(async ({ label } = {}, fallback) =>
    Object.prototype.hasOwnProperty.call(settings, label)
      ? settings[label]
      : fallback
  );

const inDays = (n) => {
  const d = new Date(`${berlinToday()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

const SEARCH = "Öffnungszeiten für Yoga-Kurse";
const ORIGINAL = "Geheimfrage Öffnungszeiten";
const NUMBER = "26W1001";
const VECTOR = [1, 0, 0, 0];
const PUBLISHED = "1/1/2026, 10:00:00 AM";
const PINNED = `title:gepinnt.html-timestamp:${PUBLISHED}`;

// 16 Kurse, dazu Seiten; Titel bestimmt die Art der Seite
const COURSES = Array.from({ length: 16 }, (_, i) => `k${i}`);
const PAGES = {
  kontakt: "vhs_kontakt.html",
  agb: "vhs_agb.html",
  faq: "vhs_faq.html",
  gepinnt: "gepinnt.html",
  kategorie: "sport_kategorie.html",
  suche: "kurssuche.html",
  bamf: "bamf_wissensmodul.txt",
  schwach: "vhs_impressum.html",
};
// Scores zur Originalfrage: Ausgeschlossene und Schwache mit im Rennen
const ORIGINAL_SCORES = {
  bamf: 0.99,
  kategorie: 0.98,
  suche: 0.97,
  gepinnt: 0.96,
  kontakt: 0.9,
  agb: 0.6,
  faq: 0.3,
  schwach: 0.01,
};
// Scores zur Suchfrage: Kurse vorn, Infoseiten weit hinter Rang 12
const searchScore = (id) =>
  id.startsWith("k") && id !== "kontakt" && id !== "kategorie"
    ? 0.95 - 0.001 * Number(id.slice(1))
    : (ORIGINAL_SCORES[id] ?? 0) * 0.5;

const scored = async (query, docs, { topK }) =>
  docs
    .map((d, i) => ({
      ...d,
      rerank_corpus_id: i,
      rerank_score:
        query === ORIGINAL ? (ORIGINAL_SCORES[d.id] ?? 0) : searchScore(d.id),
    }))
    .sort((a, b) => b.rerank_score - a.rerank_score)
    .slice(0, topK);

const pageRow = (id, i) => ({
  id,
  title: PAGES[id],
  text: `Öffnungszeiten Seite ${"Wort ".repeat(i + 1)}${id}`,
  vector: [1, 0.3 + 0.01 * i, 0, 0],
  published: PUBLISHED,
});
const courseRow = (id, i) => ({
  id,
  title: `kurs-${id}.txt`,
  text: `Yoga-Kurse ${"Termin ".repeat(i + 1)}${id}`,
  vector: [1, 0.01 * (i + 1), 0, 0],
  published: PUBLISHED,
  // gleich relevant, der späteste Rang beginnt zuerst: Sähe die
  // Auswahlstufe mehr als die ersten 12, wählte sie andere Kurse (AK-5)
  start_date: inDays(30 - i),
  end_date: inDays(30 - i),
  bookable: true,
  start_minutes: 600,
  price: 50 + i,
});

// Kurs, den nur die Kursnummernsuche nach vorn bringt: Score 0 zu jeder Frage
const numberRow = {
  ...courseRow("nummer", 16),
  text: `Titel: Töpfern\nKursnummer: ${NUMBER}\n\nKursbeschreibung: Ton.`,
};

// Ausschluss wie courseSearchExclusion, hier für eine Seite
const EXCLUSION = {
  clauses: ["id NOT IN ('agb')"],
  form: { accepted: 0 },
  stats: { failClosed: 0 },
  staleDocs: 1,
  excludedIds: 1,
  headBlockIds: 0,
};

const lance = new LanceDb();
const embed = jest.fn();
const LLM = { embedTextInput: embed };
const NS = "info_kurse";
const NS_PAGES = "info_ohne_kurse";

const search = (extra = {}) =>
  lance.performSimilaritySearch({
    namespace: NS,
    input: SEARCH,
    LLMConnector: LLM,
    topN: 4,
    searchMode: "hybrid_rerank",
    filterIdentifiers: [PINNED],
    ...extra,
  });
const ids = (rows = []) => rows.map((row) => row.id);
const rerankQueries = () => mockRerank.mock.calls.map(([query]) => query);
const infoLogs = () =>
  console.log.mock.calls
    .map((args) => args.join(" "))
    .filter((line) => line.includes("infoSlots"));

beforeAll(async () => {
  const { client } = await lance.connect();
  const pages = Object.keys(PAGES).map(pageRow);
  await lance.updateOrCreateCollection(client, pages, NS);
  const courses = [...COURSES.map(courseRow), numberRow];
  await lance.updateOrCreateCollection(client, courses, NS);
  await lance.updateOrCreateCollection(client, pages, NS_PAGES);
}, 60000);

afterAll(() => {
  fs.rmSync(process.env.STORAGE_DIR, { recursive: true, force: true });
});

let traces = [];
beforeEach(() => {
  settings = { reranker_retrieval_topk: 50 };
  traces = [];
  embed.mockReset().mockResolvedValue(VECTOR);
  mockRerank.mockReset().mockImplementation(scored);
  courseSearchExclusion.mockReset().mockResolvedValue(null);
  jest.spyOn(console, "log").mockImplementation(() => {});
  jest
    .spyOn(SearchTrace, "writeTrace")
    .mockImplementation((t) => traces.push(JSON.parse(JSON.stringify(t))));
});
afterEach(() => {
  delete process.env.INFO_SLOTS;
  delete process.env.INFO_SLOTS_MIN_SCORE;
  delete process.env.COURSE_SELECTION_MAX_CATEGORY;
  console.log.mockRestore();
  SearchTrace.writeTrace.mockRestore();
});

describe("Zusatz im eigenen Feld", () => {
  test("umgeschriebene Frage: Infoseiten zur Originalfrage, sources und contextTexts unverändert (HC1)", async () => {
    const before = await search();
    const { infoSources, ...rest } = await search({ infoQuery: ORIGINAL });
    expect(rest).toEqual(before);
    expect(ids(before.sources)).toEqual(["k11", "k10", "k9", "k8"]);
    expect(ids(infoSources)).toEqual(["kontakt", "agb"]);
    expect(infoSources[0]).toMatchObject({
      title: "vhs_kontakt.html",
      text: pageRow("kontakt", 0).text,
      score: 0.9,
      infoSlot: true,
    });
    for (const key of ["vector", "rrf_score", "rerank_score", "_distance"])
      expect(infoSources[0]).not.toHaveProperty(key);
  });

  test("Kurs, Übersicht, Kurssuche, eigener Wissenstext und schwache Seite nie im Zusatz (NAK-2)", async () => {
    // nur Ausgeschlossenes und die schwache Seite erreichen den Mindestwert
    // nicht oder sind keine Infoseite: kein Zusatz
    courseSearchExclusion.mockResolvedValue({
      ...EXCLUSION,
      clauses: ["id NOT IN ('agb', 'kontakt', 'faq')"],
    });
    expect((await search({ infoQuery: ORIGINAL })).infoSources).toBeUndefined();
    const docs = mockRerank.mock.calls.find(([q]) => q === ORIGINAL)[1];
    expect(ids(docs)).toEqual(
      expect.arrayContaining(["k0", "bamf", "kategorie", "suche", "schwach"])
    );
    // ohne Mindestwert kommt die schwache, echte Infoseite allein
    process.env.INFO_SLOTS_MIN_SCORE = "0";
    const { infoSources } = await search({ infoQuery: ORIGINAL });
    expect(ids(infoSources)).toEqual(["schwach"]);
  });

  test("schon gewählte Infoseite zählt mit und kommt nicht doppelt (NAK-3)", async () => {
    // zur Suchfrage steht die Kontaktseite vorn
    mockRerank.mockImplementation(async (query, docs, opts) => {
      const rows = await scored(query, docs, { topK: docs.length });
      if (query === SEARCH)
        rows.find((row) => row.id === "kontakt").rerank_score = 0.999;
      return rows
        .sort((a, b) => b.rerank_score - a.rerank_score)
        .slice(0, opts.topK);
    });
    const result = await search({ infoQuery: ORIGINAL });
    expect(ids(result.sources)).toContain("kontakt");
    expect(ids(result.infoSources)).toEqual(["agb"]);
  });

  test("Kurs per Kursnummer verdrängt die Kontaktseite: Sie kommt als Zusatz wieder (AK-1)", async () => {
    // zur Suchfrage drei klare Kurse, dann die Kontaktseite, der Rest weit
    // dahinter: Sie steht auf dem letzten Platz der topN
    const SCORES = { k0: 0.95, k1: 0.94, k2: 0.93, kontakt: 0.5 };
    mockRerank.mockImplementation(async (query, docs, opts) =>
      query === ORIGINAL
        ? scored(query, docs, opts)
        : docs
            .map((d) => ({ ...d, rerank_score: SCORES[d.id] ?? 0.01 }))
            .sort((a, b) => b.rerank_score - a.rerank_score)
            .slice(0, opts.topK)
    );
    const without = await search({ infoQuery: ORIGINAL });
    const courses = ids(without.sources).slice(0, 3);
    expect([...courses].sort()).toEqual(["k0", "k1", "k2"]);
    expect(ids(without.sources)).toEqual([...courses, "kontakt"]);
    expect(ids(without.infoSources)).toEqual(["agb"]);

    // gezählt wird nach der Kursnummernsuche, nicht im Ergebnis davor
    const result = await search({
      input: `${SEARCH} ${NUMBER}`,
      infoQuery: ORIGINAL,
    });
    expect(ids(result.sources)).toEqual(["nummer", ...courses]);
    expect(ids(result.infoSources)).toEqual(["kontakt", "agb"]);
  });

  test("angeheftete Dokumente und ausgeschlossene Kurse nie im Zusatz (NAK-5)", async () => {
    courseSearchExclusion.mockResolvedValue(EXCLUSION);
    for (const infoQuery of [ORIGINAL, SEARCH]) {
      const { infoSources } = await search({ infoQuery });
      expect(ids(infoSources)).toEqual(["kontakt", "faq"]);
    }
    // weder das angeheftete noch das ausgeschlossene Dokument beim Reranker
    for (const [, docs] of mockRerank.mock.calls) {
      expect(ids(docs)).not.toContain("gepinnt");
      expect(ids(docs)).not.toContain("agb");
    }
  });
});

describe("Aufrufe je Frage (AK-4, AK-5)", () => {
  test("Suchfrage gleich Originalfrage ohne Filter: eine Einbettung, ein Reranker-Aufruf, gleiche Auswahl", async () => {
    const before = await search();
    embed.mockClear();
    mockRerank.mockClear();
    const { infoSources, ...rest } = await search({ infoQuery: SEARCH });
    expect(embed).toHaveBeenCalledTimes(1);
    expect(mockRerank).toHaveBeenCalledTimes(1);
    expect(mockRerank.mock.calls[0][2]).toEqual({ topK: 50 });
    expect(rest).toEqual(before);
    // hinter 16 Kursen: nur im größeren Pool
    expect(ids(infoSources)).toEqual(["kontakt", "agb"]);
  });

  test("umgeschrieben: je zwei Aufrufe, der normale Lauf mit topK wie vorher", async () => {
    // die Kategorieregel (KIE-619) ließe den normalen Lauf alle Kandidaten
    // zurückgeben
    process.env.COURSE_SELECTION_MAX_CATEGORY = "0";
    await search({ infoQuery: ORIGINAL });
    expect(embed.mock.calls.map(([text]) => text).sort()).toEqual(
      [SEARCH, ORIGINAL].sort()
    );
    expect(mockRerank).toHaveBeenCalledTimes(2);
    const topK = Object.fromEntries(
      mockRerank.mock.calls.map(([query, , opts]) => [query, opts.topK])
    );
    expect(topK).toEqual({ [SEARCH]: 12, [ORIGINAL]: 50 });
  });

  test("gleiche Frage mit Metadatenfilter: eigene Suche ohne Filter, eine Einbettung", async () => {
    const filters = { priceMax: 60 };
    const before = await search({ filters });
    embed.mockClear();
    mockRerank.mockClear();
    const { infoSources, ...rest } = await search({
      filters,
      infoQuery: SEARCH,
    });
    expect(rest).toEqual(before);
    expect(embed).toHaveBeenCalledTimes(1);
    expect(mockRerank).toHaveBeenCalledTimes(2);
    expect(ids(infoSources)).toContain("kontakt");
  });
});

describe("Kategorieregel davor (KIE-619, AK-4)", () => {
  // Zur Suchfrage: zwei Übersichten vor zwei Kursen, dann die Kontaktseite.
  // Die Regel ersetzt die zweite Übersicht durch die Kontaktseite.
  const SCORES = {
    kategorie: 0.9,
    suche: 0.85,
    k0: 0.8,
    k1: 0.7,
    kontakt: 0.2,
  };
  beforeEach(() => {
    mockRerank.mockImplementation(async (query, docs, opts) =>
      query === ORIGINAL
        ? scored(query, docs, opts)
        : docs
            .map((d) => ({
              ...d,
              rerank_score: SCORES[d.id] ?? (d.id === "agb" ? 0.1 : 0.01),
            }))
            .sort((a, b) => b.rerank_score - a.rerank_score)
            .slice(0, opts.topK)
    );
  });

  test.each([
    ["eigene Suche", ORIGINAL],
    ["gemeinsamer Pool", SEARCH],
  ])(
    "%s: aufgefüllt auf 2 Infoseiten, gezählt nach der Kategorieregel",
    async (_n, infoQuery) => {
      const result = await search({ infoQuery });
      const courses = ids(result.sources).slice(1, 3);
      expect([...courses].sort()).toEqual(["k0", "k1"]);
      expect(ids(result.sources)).toEqual(["kategorie", ...courses, "kontakt"]);
      expect(ids(result.infoSources)).toEqual(["agb"]);

      // Regel aus: keine Infoseite in der Auswahl, beide kommen dazu
      process.env.COURSE_SELECTION_MAX_CATEGORY = "0";
      const without = await search({ infoQuery });
      expect(ids(without.sources)).toEqual(["kategorie", "suche", ...courses]);
      expect(ids(without.infoSources)).toEqual(["kontakt", "agb"]);
    }
  );
});

describe("Abgeschaltet oder nicht zuständig", () => {
  test("INFO_SLOTS=0: Ergebnis und Aufrufe wie ohne infoQuery (AK-6)", async () => {
    process.env.INFO_SLOTS = "0";
    const before = await search();
    const calls = mockRerank.mock.calls.map(([query, docs, opts]) => [
      query,
      ids(docs),
      opts,
    ]);
    for (const infoQuery of [ORIGINAL, SEARCH]) {
      embed.mockClear();
      mockRerank.mockClear();
      expect(await search({ infoQuery })).toEqual(before);
      expect(embed).toHaveBeenCalledTimes(1);
      expect(
        mockRerank.mock.calls.map(([query, docs, opts]) => [
          query,
          ids(docs),
          opts,
        ])
      ).toEqual(calls);
    }
  });

  test.each(["default", "rerank", "hybrid"])(
    "Modus %s: keine Zusatzsuche (NAK-4)",
    async (searchMode) => {
      const before = await search({ searchMode });
      embed.mockClear();
      mockRerank.mockClear();
      expect(await search({ searchMode, infoQuery: ORIGINAL })).toEqual(before);
      expect(embed).toHaveBeenCalledTimes(1);
      expect(rerankQueries()).not.toContain(ORIGINAL);
    }
  );

  test("Workspace ohne Kursdaten oder Auswahlstufe aus: keine Zusatzsuche (NAK-4)", async () => {
    await search({ namespace: NS_PAGES, infoQuery: ORIGINAL });
    settings = { ...settings, course_selection: "off" };
    await search({ infoQuery: ORIGINAL });
    expect(rerankQueries()).toEqual([SEARCH, SEARCH]);
    expect(embed).toHaveBeenCalledTimes(2);
  });

  test("ohne infoQuery: kein Zusatzfeld, keine Suchspur-Angabe (NAK-6)", async () => {
    settings = { ...settings, search_trace: "on" };
    const result = await search();
    expect(Object.keys(result).sort()).toEqual([
      "contextTexts",
      "message",
      "sources",
    ]);
    expect(rerankQueries()).toEqual([SEARCH]);
    expect(traces[0]).not.toHaveProperty("infoSlots");
  });
});

describe("Fehler der Zusatzsuche ändern nichts (NAK-1, HC3, HC5)", () => {
  let unhandled;
  const onUnhandled = (e) => unhandled.push(e);
  beforeEach(() => {
    unhandled = [];
    process.on("unhandledRejection", onUnhandled);
  });
  afterEach(() => process.removeListener("unhandledRejection", onUnhandled));

  const expectPlain = async (reason) => {
    const { infoSources, ...rest } = await search({ infoQuery: ORIGINAL });
    expect(infoSources).toBeUndefined();
    mockRerank.mockImplementation(scored);
    embed.mockResolvedValue(VECTOR);
    const lines = infoLogs();
    expect(rest).toEqual(await search());
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain(reason);
    expect(lines[0]).toContain(NS);
    expect(lines[0]).not.toContain("Geheimfrage");
    await new Promise((resolve) => setImmediate(resolve));
    expect(unhandled).toEqual([]);
  };

  // Führt run aus: genau ein Timer der Zeitgrenze, und er wird gelöscht
  const expectTimerCleared = async (run) => {
    const set = jest.spyOn(global, "setTimeout");
    const clear = jest.spyOn(global, "clearTimeout");
    try {
      await run();
      const timers = set.mock.results
        .filter((_, i) => set.mock.calls[i][1] > 1000)
        .map((r) => r.value);
      expect(timers).toHaveLength(1);
      expect(clear.mock.calls.map(([t]) => t)).toContain(timers[0]);
    } finally {
      set.mockRestore();
      clear.mockRestore();
    }
  };

  test("Einbettung der Originalfrage wirft", async () => {
    embed.mockImplementation(async (text) => {
      if (text === ORIGINAL) throw new Error(`Fehler bei ${text}`);
      return VECTOR;
    });
    await expectPlain("error");
  });

  test("Reranker ohne Scores", async () => {
    mockRerank.mockImplementation(async (query, docs, opts) =>
      query === ORIGINAL
        ? docs.slice(0, opts.topK)
        : await scored(query, docs, opts)
    );
    await expectPlain("degraded");
  });

  test("Suche hängt: nach 3 s weiter ohne Zusatz, kein Timer bleibt", async () => {
    mockRerank.mockImplementation((query, docs, opts) =>
      query === ORIGINAL ? new Promise(() => {}) : scored(query, docs, opts)
    );
    await expectTimerCleared(async () => {
      const start = Date.now();
      await expectPlain("timeout");
      const ms = Date.now() - start;
      expect(ms).toBeGreaterThanOrEqual(2900);
      expect(ms).toBeLessThan(4500);
    });
  }, 10000);

  test("schnelle Suche: der Timer der Zeitgrenze wird gelöscht", async () => {
    await expectTimerCleared(() => search({ infoQuery: ORIGINAL }));
  });

  test("normale Suche wirft, Zusatzsuche auch: nur der normale Fehler, keine unbehandelte Ablehnung", async () => {
    embed.mockImplementation(async (text) => {
      if (text === ORIGINAL) throw new Error("Zusatz");
      return VECTOR;
    });
    const real = lance.hybridRerankedSimilarityResponse;
    lance.hybridRerankedSimilarityResponse = async () => {
      throw new Error("normal");
    };
    try {
      await expect(search({ infoQuery: ORIGINAL })).rejects.toThrow("normal");
      await new Promise((resolve) => setImmediate(resolve));
      expect(unhandled).toEqual([]);
    } finally {
      lance.hybridRerankedSimilarityResponse = real;
    }
  });
});

describe("Suchspur (AK-7)", () => {
  const TIMES = /"(ts|ms|totalMs|filterMs)":("[^"]*"|\d+|null)/g;
  const plain = ({ infoSlots: _, ...trace }) =>
    JSON.parse(JSON.stringify(trace).replace(TIMES, '"$1":0'));

  test.each([
    ["eigene Suche", ORIGINAL, true],
    ["gemeinsamer Pool", SEARCH, false],
  ])(
    "%s: Block infoSlots, übrige Felder gleich",
    async (_n, infoQuery, own) => {
      settings = { ...settings, search_trace: "full" };
      await search();
      const { infoSources } = await search({ infoQuery });
      expect(traces).toHaveLength(2);
      expect(plain(traces[1])).toEqual(plain(traces[0]));
      const block = traces[1].infoSlots;
      expect(block).toEqual({
        active: true,
        reason: null,
        ownSearch: own,
        ms: own ? expect.any(Number) : null,
        added: infoSources.map(({ id, title, score }) => ({
          id,
          title,
          score,
          rerankRank: expect.any(Number),
        })),
      });
      expect(block.added.map((d) => d.id)).toEqual(["kontakt", "agb"]);
      expect(JSON.stringify(traces[1])).not.toContain("Geheimfrage");
    }
  );

  test("Gründe ohne Zusatz", async () => {
    settings = { ...settings, search_trace: "on" };
    const block = async (extra = {}) => {
      traces = [];
      await search({ infoQuery: ORIGINAL, ...extra });
      return traces[0].infoSlots;
    };
    const off = (reason) => ({
      active: false,
      reason,
      ownSearch: false,
      ms: null,
      added: [],
    });
    expect(await block({ searchMode: "hybrid" })).toEqual(off("mode"));
    expect(await block({ namespace: NS_PAGES })).toEqual(off("no_selection"));
    process.env.INFO_SLOTS = "0";
    expect(await block()).toEqual(off("off"));
    delete process.env.INFO_SLOTS;

    process.env.INFO_SLOTS_MIN_SCORE = "1";
    expect(await block()).toMatchObject({
      active: true,
      reason: "no_match",
      ownSearch: true,
      added: [],
    });
    delete process.env.INFO_SLOTS_MIN_SCORE;

    mockRerank.mockImplementation(async (query, docs, { topK }) =>
      docs.slice(0, topK)
    );
    expect(await block()).toMatchObject({
      active: false,
      reason: "degraded",
      ownSearch: true,
      added: [],
    });
  });

  test("genug Infoseiten in der Auswahl: nicht auf die Zusatzsuche gewartet", async () => {
    settings = { ...settings, search_trace: "on" };
    mockRerank.mockImplementation(async (query, docs, { topK }) =>
      query === ORIGINAL
        ? new Promise(() => {})
        : docs
            .map((d) => ({
              ...d,
              rerank_score: ["kontakt", "agb"].includes(d.id) ? 0.9 : 0.1,
            }))
            .sort((a, b) => b.rerank_score - a.rerank_score)
            .slice(0, topK)
    );
    const start = Date.now();
    const result = await search({ infoQuery: ORIGINAL });
    expect(Date.now() - start).toBeLessThan(2000);
    expect(result.infoSources).toBeUndefined();
    expect(traces[0].infoSlots).toMatchObject({
      active: true,
      reason: "enough",
      added: [],
    });
  });
});
