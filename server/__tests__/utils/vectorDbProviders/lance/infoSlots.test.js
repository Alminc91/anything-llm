/* eslint-env jest, node */
// Infoplätze (KIE-606): Einordnung einer Zeile und Auswahl des Zusatzes,
// reine Funktionen. Suchpfad: infoSlotsSearch.test.js, Widget:
// chats/embedStreamInfoSlots.test.js.
const {
  isInfoPage,
  missingInfoPages,
  selectInfoSlots,
  infoSlotsOff,
} = require("../../../../utils/vectorDbProviders/lance/infoSlots");
const {
  selectionConfig,
} = require("../../../../utils/vectorDbProviders/lance/contextSelection");

const SETTINGS = { infoSlots: 2, infoMinScore: 0.02 };
const page = (id, score = 0.5, title = `seite_${id}.html`) => ({
  id,
  title,
  text: `Text ${id}`,
  score,
});
const added = (chosen, pool, settings = SETTINGS) =>
  selectInfoSlots({ chosen, pool, settings }).map(({ row }) => row.id);

describe("Echte Infoseite (AK-1, NAK-2)", () => {
  test("Kontaktseite, AGB und Zeile ohne Titel zählen", () => {
    expect(isInfoPage(page("a", 0.5, "vhs-mainz.de_agb.html"))).toBe(true);
    expect(isInfoPage(page("a", 0.5, "vhs_kontakt.html"))).toBe(true);
    expect(isInfoPage({ id: "x", text: "Anmeldung" })).toBe(true);
  });

  test("Kurs über gültiges start_date oder die Zeile „Kursnummer:“", () => {
    expect(isInfoPage({ ...page("a"), start_date: "2027-01-11" })).toBe(false);
    expect(
      isInfoPage({ ...page("a"), text: "Titel: Yoga\nKursnummer: 26W1" })
    ).toBe(false);
    // ungültiges Datum und Erwähnung mitten in der Zeile machen keinen Kurs
    expect(isInfoPage({ ...page("a"), start_date: "2027-02-31" })).toBe(true);
    expect(isInfoPage({ ...page("a"), start_date: null })).toBe(true);
    expect(
      isInfoPage({ ...page("a"), text: "Geben Sie die Kursnummer: an" })
    ).toBe(true);
  });

  test.each([
    "programm_sprachen_kategorie.html",
    "vhs_kurse_yoga.html",
    "vhs_kurse.html",
    "vhs_programm_herbst.html",
    "Kursuebersicht.html",
    "lehrkraefte.html",
    "dozentinnen.html",
    "kursleitungen.html",
    "kurssuche.html",
    "kurssuche_liste.html",
    "vhs_kurssuche_suche_yoga.html",
    "vhs_programm.html",
    "kursprogramm_gesundheit.html",
    "VHS_KATEGORIE_SPORT.html",
  ])("Namensregel schließt %s aus", (title) => {
    expect(isInfoPage(page("a", 0.5, title))).toBe(false);
  });

  test.each([
    "bamf_wissensmodul_integrationskurs.txt",
    "BAMF_text.txt",
    "eigenes-Wissensmodul.txt",
  ])("eigener Wissenstext %s zählt nicht", (title) => {
    expect(isInfoPage(page("a", 0.5, title))).toBe(false);
  });

  test("„bamf_“ nur am Titelanfang", () => {
    expect(isInfoPage(page("a", 0.5, "vhs_bamf_kurse-info.html"))).toBe(true);
  });
});

describe("Auswahl des Zusatzes (AK-1)", () => {
  const course = (id) => ({ ...page(id), start_date: "2027-01-11" });

  test("füllt auf 2 echte Infoseiten auf, in der Folge des Pools", () => {
    const pool = [course("k"), page("a"), page("b"), page("c")];
    expect(added([course("k")], pool)).toEqual(["a", "b"]);
    expect(added([course("k"), page("x")], pool)).toEqual(["a"]);
    expect(added([page("x"), page("y")], pool)).toEqual([]);
    expect(added([page("x"), page("y"), page("z")], pool)).toEqual([]);
  });

  test("Übersicht und eigener Wissenstext der Auswahl zählen nicht als Infoseite", () => {
    const chosen = [
      page("u", 0.9, "sport_kategorie.html"),
      page("m", 0.9, "bamf_wissensmodul.txt"),
    ];
    expect(missingInfoPages(chosen, 2)).toBe(2);
    expect(added(chosen, [page("a"), page("b")])).toEqual(["a", "b"]);
  });

  test("Mindestwert einschließlich, ohne echten Score nie", () => {
    const pool = [
      page("a", 0.02),
      page("b", 0.0199),
      page("c", undefined),
      page("d", NaN),
      page("e", null),
    ];
    delete pool[2].score;
    expect(added([], pool)).toEqual(["a"]);
    expect(added([], pool, { infoSlots: 2, infoMinScore: 0 })).toEqual([
      "a",
      "b",
    ]);
  });

  test("gewählter Abschnitt nie doppelt, auch nicht innerhalb des Pools (NAK-3)", () => {
    const pool = [page("a"), page("b"), page("b"), page("c")];
    expect(added([page("a")], pool)).toEqual(["b"]);
    expect(added([], [page("b"), page("b"), page("c")])).toEqual(["b", "c"]);
  });

  test("Rang in der Reranker-Folge (0-basiert), Zeilen unverändert", () => {
    const pool = [course("k"), page("a"), course("l"), page("b")];
    const copy = JSON.parse(JSON.stringify(pool));
    const result = selectInfoSlots({ chosen: [], pool, settings: SETTINGS });
    expect(result.map((r) => r.rerankRank)).toEqual([1, 3]);
    expect(result[0].row).toBe(pool[1]);
    expect(pool).toEqual(copy);
  });

  test("Zahl der Plätze aus INFO_SLOTS", () => {
    const pool = [page("a"), page("b")];
    expect(added([], pool, { ...SETTINGS, infoSlots: 1 })).toEqual(["a"]);
    expect(added([page("x")], pool, { ...SETTINGS, infoSlots: 1 })).toEqual([]);
    expect(added([], pool, { ...SETTINGS, infoSlots: 0 })).toEqual([]);
  });

  test("leere oder fehlende Listen", () => {
    expect(added([], [])).toEqual([]);
    expect(added(undefined, undefined)).toEqual([]);
  });
});

describe("Wann aktiv (NAK-4)", () => {
  const selection = { enabled: true, settings: SETTINGS };
  test("nur hybrid_rerank, mit Auswahlstufe und mindestens einem Platz", () => {
    expect(infoSlotsOff({ mode: "hybrid_rerank", selection })).toBeNull();
    for (const mode of ["default", "rerank", "hybrid"])
      expect(infoSlotsOff({ mode, selection })).toBe("mode");
    for (const none of [null, { enabled: false, reason: "no_metadata" }])
      expect(infoSlotsOff({ mode: "hybrid_rerank", selection: none })).toBe(
        "no_selection"
      );
    expect(
      infoSlotsOff({
        mode: "hybrid_rerank",
        selection: { enabled: true, settings: { ...SETTINGS, infoSlots: 0 } },
      })
    ).toBe("off");
  });
});

describe("Stellgrößen INFO_SLOTS und INFO_SLOTS_MIN_SCORE (AK-6)", () => {
  const read = (env) => {
    const { infoSlots, infoMinScore } = selectionConfig(env);
    return [infoSlots, infoMinScore];
  };

  test("Standard 2 und 0,02; gültige Werte gelten", () => {
    expect(read({})).toEqual([2, 0.02]);
    expect(read({ INFO_SLOTS: "0", INFO_SLOTS_MIN_SCORE: "0" })).toEqual([
      0, 0,
    ]);
    expect(read({ INFO_SLOTS: "1", INFO_SLOTS_MIN_SCORE: "1" })).toEqual([
      1, 1,
    ]);
    expect(read({ INFO_SLOTS: "", INFO_SLOTS_MIN_SCORE: " " })).toEqual([
      2, 0.02,
    ]);
  });

  test("ungültig: Standard und einmal ein Hinweis im Log", () => {
    jest.isolateModules(() => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
      try {
        const fresh = require("../../../../utils/vectorDbProviders/lance/contextSelection");
        for (const bad of ["3", "-1", "1.5", "zwei", "NaN"])
          expect(fresh.selectionConfig({ INFO_SLOTS: bad }).infoSlots).toBe(2);
        for (const bad of ["1.1", "-0.1", "0,05"])
          expect(
            fresh.selectionConfig({ INFO_SLOTS_MIN_SCORE: bad }).infoMinScore
          ).toBe(0.02);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(warn.mock.calls[0][0]).toBe(
          '[Auswahlstufe] INFO_SLOTS="3" ist ungültig (erwartet ist eine ganze Zahl von 0 bis 2), es gilt der Standard 2.'
        );
      } finally {
        warn.mockRestore();
      }
    });
  });
});

describe("Namensregeln aus der Auswahlstufe (KIE-619)", () => {
  const {
    isOverviewPage,
    isKnowledgeText,
  } = require("../../../../utils/vectorDbProviders/lance/contextSelection");

  test("isOverviewPage wie vor der Trennung der Lehrkräfte-Seiten (D3)", () => {
    // Muster bis dahin, wörtlich aus 3524702e6 (infoSlots.js)
    const BEFORE =
      /kategorie|_kurse_|_kurse\.|_programm_|kursuebersicht|lehrkraefte|dozent|kursleit|kurssuche(_liste)?\.html|kurssuche_suche|_programm\.html|kursprogramm_/i;
    const overview = [
      "vhs_sprachen_Kategorie_12.html",
      "vhs_kurse_yoga.html",
      "vhs_kurse.html",
      "vhs_programm_sprachen.html",
      "vhs_programm.html",
      "kursprogramm_sprachen.html",
      "intern-kursuebersicht.txt",
      "kurssuche.html",
      "kurssuche_liste.html",
      "kurssuche_suche_yoga.html",
      "lehrkraefte.html",
      "vhs_Dozentin_beispiel.html",
      "vhs_kursleitung_beispiel.html",
      "vhs_programm_dozenten_kategorie.html",
      "vhs_programm_kw_dozenten_beispiel-anna_26_.html",
    ];
    const other = [
      "vhs_kontakt.html",
      "vhs_agb.html",
      "kurs-yoga.txt",
      "programm.html",
      "kurssuche_kontakt.html",
      "bamf_text.txt",
      "lehrer.html",
      "",
    ];
    for (const [titles, expected] of [
      [overview, true],
      [other, false],
    ])
      for (const title of titles)
        expect([title, isOverviewPage({ title }), BEFORE.test(title)]).toEqual([
          title,
          expected,
          expected,
        ]);
  });

  test("isInfoPage schließt Übersichten, Lehrkräfte-Seiten und Wissenstexte aus", () => {
    for (const title of [
      "programm_sprachen_kategorie.html",
      "vhs_kurse_yoga.html",
      "lehrkraefte.html",
      "kurssuche_liste.html",
    ]) {
      expect(isOverviewPage({ title })).toBe(true);
      expect(isInfoPage(page("a", 0.5, title))).toBe(false);
    }
    expect(isKnowledgeText({ title: "bamf_text.txt" })).toBe(true);
    expect(isOverviewPage({ title: "vhs_kontakt.html" })).toBe(false);
    expect(isOverviewPage(null)).toBe(false);
  });
});
