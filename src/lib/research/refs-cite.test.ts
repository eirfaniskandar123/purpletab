import { describe, expect, it } from "vitest";
import { cite, htmlText, initials, ordered, ordinal, parseDay, sentenceCase, titleCase } from "./cite";
import { fromCrossref } from "./crossref";
import { mergeInto } from "./ref-list";
import { blankRef, deTex, detectFormat, findDoi, makeKey, normDoi, parseBib, parseCsl, parseNames, parseRis, protect, type Ref, tidy, toBibtex, toCsl, toRis, toTex } from "./refs";

const BIB = String.raw`@string{ucl = "Urban Climate Letters"}
@article{tan2023,
  author  = {Tan, Wei Ling and Lim, Siti Aishah and Kumar, Raj},
  title   = {Shade Trees and Surface Temperature in Tropical {Car} Parks},
  journal = ucl,
  year    = {2023}, volume = {12}, number = {3},
  pages   = {45-67},
  doi     = {10.5555/ucl.2023.0451}
}
@article{tan2023shade,
  author  = {W. L. Tan and S. A. Lim and R. Kumar},
  title   = "Shade trees and surface temperature in tropical car parks",
  journal = {Urban Climate Letters}, year = 2023,
  doi     = {https://doi.org/10.5555/UCL.2023.0451}
}
@inproceedings{muller2019,
  author    = {M{\"u}ller, Jonas and Garc{\'\i}a, Elena and {\O}stergaard, Lars},
  title     = {Counting Insects with {DNA} Barcodes},
  booktitle = {Proceedings of the Field Biology Meeting},
  pages     = {210--215}, year = {2019}, note = {}
}
@misc{greenstreets,
  author = {{Green Streets Network}},
  title  = {How to Measure Shade on a Street},
  url    = {https://example.org/shade-guide}
}
@comment{ignored}`;

const ARTICLE: Ref = {
  ...blankRef("article"),
  authors: [
    { family: "Tan", given: "Wei Ling" },
    { family: "Lim", given: "Siti Aishah" },
    { family: "Kumar", given: "Raj" },
  ],
  title: "Shade Trees and Surface Temperature in Tropical Car Parks",
  container: "Urban Climate Letters",
  year: "2023",
  volume: "12",
  issue: "3",
  pages: "45-67",
  doi: "10.5555/ucl.2023.0451",
};
const plain = (h: string) => htmlText(h);

describe("reading BibTeX", () => {
  const refs = parseBib(BIB);
  it("reads entries, @string and skips @comment", () => {
    expect(refs.map((r) => r.key)).toEqual(["tan2023", "tan2023shade", "muller2019", "greenstreets"]);
    expect(refs[0].container).toBe("Urban Climate Letters");
    expect(refs[0].issue).toBe("3");
    expect(refs[0].prot).toContain("Car");
  });
  it("turns LaTeX accents into letters and keeps organisations whole", () => {
    expect(refs[2].authors.map((a) => a.family)).toEqual(["Müller", "García", "Østergaard"]);
    expect(refs[2].type).toBe("conference");
    expect(refs[2].empty).toBe(1);
    expect(refs[3].authors).toEqual([{ org: "Green Streets Network" }]);
    expect(refs[1].authors[0]).toEqual({ family: "Tan", given: "W. L." });
  });
  it("finds the format", () => {
    expect(detectFormat(BIB)).toBe("bib");
    expect(detectFormat("TY  - JOUR\nER  - ")).toBe("ris");
    expect(detectFormat('[{"id":"a"}]')).toBe("csl");
    expect(detectFormat("hello")).toBe("?");
  });
});

describe("tidying", () => {
  const refs = parseBib(BIB);
  it("takes out repeats by DOI and makes keys", () => {
    const t = tidy(refs, { dedupe: true, keys: "ay", sort: "file" });
    expect(t.repeats).toEqual([["tan2023shade", "tan2023", "doi"]]);
    expect(t.refs.map((r) => r.key)).toEqual(["tan2023", "muller2019", "greennd"]);
    expect(tidy(refs, { dedupe: false, keys: "ay", sort: "file" }).refs.map((r) => r.key)).toEqual(["tan2023", "tan2023a", "muller2019", "greennd"]);
    expect(makeKey(ARTICLE, true)).toBe("tan2023shade");
  });
  it("sorts by author and year", () => {
    expect(tidy(refs, { dedupe: true, keys: "keep", sort: "author" }).refs.map((r) => r.key)).toEqual(["greenstreets", "muller2019", "tan2023"]);
    expect(tidy(refs, { dedupe: true, keys: "keep", sort: "year" }).refs.map((r) => r.key)).toEqual(["muller2019", "tan2023", "greenstreets"]);
  });
});

describe("writing", () => {
  const refs = tidy(parseBib(BIB), { dedupe: true, keys: "keep", sort: "file" }).refs;
  it("writes RIS with split pages", () => {
    const ris = toRis(refs, { pages: true });
    expect(ris).toContain("TY  - JOUR\nAU  - Tan, Wei Ling");
    expect(ris).toContain("SP  - 45\nEP  - 67");
    expect(ris).toContain("TY  - CPAPER");
    expect(ris).toContain("AU  - Green Streets Network");
    expect(ris.match(/ER {2}- /g)).toHaveLength(3);
  });
  it("writes BibTeX with LaTeX accents, -- and protected capitals", () => {
    const bib = toBibtex(refs, { tex: true, pages: true, protect: true });
    expect(bib).toContain("pages   = {45--67}");
    expect(bib).toContain(String.raw`M{\"u}ller, Jonas and Garc{\'\i}a, Elena and {\O}stergaard, Lars`);
    expect(bib).toContain("{DNA}");
    expect(bib).toContain("{Car}");
    expect(bib).toContain("author = {{Green Streets Network}}");
    expect(toBibtex(refs, { pages: true })).toContain("Müller");
  });
  it("round-trips RIS and CSL JSON", () => {
    const back = parseRis(toRis(refs, { pages: true }));
    expect(back.map((r) => [r.type, r.title, r.pages, r.year])).toEqual(refs.map((r) => [r.type, r.title, r.pages ? "45-67" === r.pages ? "45-67" : r.pages.replace("--", "-") : "", r.year]));
    const csl = parseCsl(toCsl(refs, { pages: true }));
    expect(csl[0]).toMatchObject({ type: "article", container: "Urban Climate Letters", volume: "12", issue: "3", pages: "45-67", doi: "10.5555/ucl.2023.0451" });
    expect(csl[2].authors).toEqual([{ org: "Green Streets Network" }]);
  });
});

describe("helpers", () => {
  it("handles DOIs, names and accents", () => {
    expect(normDoi("https://doi.org/10.1/ABC")).toBe("10.1/ABC");
    expect(findDoi("see https://doi.org/10.1038/nature12373.")).toBe("10.1038/nature12373");
    expect(findDoi("doi:10.1000/xyz%20abc")).toBe("10.1000/xyz");
    expect(parseNames("Wei Ling Tan and Lim, Siti")).toEqual([
      { family: "Tan", given: "Wei Ling" },
      { family: "Lim", given: "Siti" },
    ]);
    expect(deTex(String.raw`{\'e}t{\'e} \c{c}a {\ss} \& co`)).toBe("été ça ß & co");
    expect(toTex("Café & Ørsted")).toBe(String.raw`Caf{\'e} \& {\O}rsted`);
    expect(protect("Counting DNA in the iPhone era", ["Car"])).toBe("Counting {DNA} in the {iPhone} era");
  });
  it("merges without repeats", () => {
    const { list, added } = mergeInto([ARTICLE], [{ ...ARTICLE, doi: "" }, { ...ARTICLE, title: "Another", doi: "" }]);
    expect(added).toBe(1);
    expect(list).toHaveLength(2);
  });
  it("reads Crossref records", () => {
    const r = fromCrossref({
      type: "journal-article",
      title: ["Soil moisture under <i>plastic</i> mulch"],
      "container-title": ["Tropical Field Studies"],
      author: [{ given: "Jun Hao", family: "Lee" }, { name: "Field Team" }],
      issued: { "date-parts": [[2020, 1]] },
      volume: "8",
      page: "12-20",
      DOI: "10.5555/TFS.2020.0012",
    });
    expect(r).toMatchObject({ type: "article", title: "Soil moisture under plastic mulch", year: "2020", pages: "12-20", doi: "10.5555/TFS.2020.0012" });
    expect(r.authors).toEqual([{ family: "Lee", given: "Jun Hao" }, { org: "Field Team" }]);
  });
});

describe("capitals and small helpers", () => {
  it("changes only Title Case titles to sentence case", () => {
    expect(sentenceCase("Shade Trees and Surface Temperature: A Field Study of DNA")).toBe("Shade trees and surface temperature: A field study of DNA");
    expect(sentenceCase("Urban heat in Kuala Lumpur")).toBe("Urban heat in Kuala Lumpur");
    expect(titleCase("measuring leaf area with a phone camera")).toBe("Measuring Leaf Area with a Phone Camera");
  });
  it("makes initials, ordinals and dates", () => {
    expect(initials("Wei Ling")).toBe("W. L.");
    expect(initials("Jean-Paul", false)).toBe("JP");
    expect(initials("Wei Ling", true, false)).toBe("W.L.");
    expect(ordinal("2")).toBe("2nd");
    expect(ordinal("13")).toBe("13th");
    expect(ordinal("Revised")).toBe("Revised");
    expect(parseDay("5 March")).toEqual({ m: 2, d: 5 });
    expect(parseDay("2024-03-05")).toEqual({ m: 2, d: 5 });
  });
});

describe("the six styles", () => {
  it("APA 7", () => {
    const c = cite("apa", ARTICLE);
    expect(plain(c.ref)).toBe("Tan, W. L., Lim, S. A., & Kumar, R. (2023). Shade trees and surface temperature in tropical car parks. Urban Climate Letters, 12(3), 45–67. https://doi.org/10.5555/ucl.2023.0451");
    expect(c.ref).toContain("<i>Urban Climate Letters</i>, <i>12</i>(3)");
    expect(c.cites).toEqual(["(Tan et al., 2023)", "Tan et al. (2023)"]);
    const two = cite("apa", { ...ARTICLE, authors: ARTICLE.authors.slice(0, 2) });
    expect(two.cites).toEqual(["(Tan &amp; Lim, 2023)", "Tan and Lim (2023)"]);
  });
  it("APA book, web page and chapter", () => {
    const book: Ref = { ...blankRef("book"), authors: [{ family: "Hassan", given: "Nurul" }], title: "Field Methods for Small Ecology Projects", year: "2021", edition: "2", publisher: "Northgate Academic" };
    expect(plain(cite("apa", book).ref)).toBe("Hassan, N. (2021). Field methods for small ecology projects (2nd ed.). Northgate Academic.");
    const web: Ref = { ...blankRef("web"), authors: [{ org: "Green Streets Network" }], title: "How to measure shade on a street", container: "Green Streets Network", year: "2024", date: "5 March", url: "https://example.org/shade-guide" };
    expect(plain(cite("apa", web).ref)).toBe("Green Streets Network. (2024, March 5). How to measure shade on a street. https://example.org/shade-guide");
    const ch: Ref = { ...blankRef("chapter"), authors: [{ family: "Ong", given: "Mei" }], title: "Measuring leaf area with a phone camera", container: "Low-cost tools for plant science", editors: [{ family: "Rahman", given: "Aminah" }, { family: "Lee", given: "Jun Hao" }], year: "2022", pages: "101-118", publisher: "Northgate Academic" };
    expect(plain(cite("apa", ch).ref)).toBe("Ong, M. (2022). Measuring leaf area with a phone camera. In A. Rahman & J. H. Lee (Eds.), Low-cost tools for plant science (pp. 101–118). Northgate Academic.");
    expect(plain(cite("harvard", ch).ref)).toBe("Ong, M. (2022) ‘Measuring leaf area with a phone camera’, in Rahman, A. and Lee, J.H. (eds) Low-cost tools for plant science. Northgate Academic, pp. 101–118.");
  });
  it("MLA 9", () => {
    const c = cite("mla", ARTICLE);
    expect(plain(c.ref)).toBe("Tan, Wei Ling, et al. “Shade Trees and Surface Temperature in Tropical Car Parks.” Urban Climate Letters, vol. 12, no. 3, 2023, pp. 45–67, https://doi.org/10.5555/ucl.2023.0451.");
    expect(c.cites[0]).toBe("(Tan et al. 45)");
  });
  it("Chicago author-date", () => {
    const c = cite("chicago", ARTICLE);
    expect(plain(c.ref)).toBe("Tan, Wei Ling, Siti Aishah Lim, and Raj Kumar. 2023. “Shade Trees and Surface Temperature in Tropical Car Parks.” Urban Climate Letters 12 (3): 45–67. https://doi.org/10.5555/ucl.2023.0451.");
    expect(c.cites[0]).toBe("(Tan, Lim, and Kumar 2023)");
  });
  it("Harvard", () => {
    const c = cite("harvard", ARTICLE);
    expect(plain(c.ref)).toBe("Tan, W.L., Lim, S.A. and Kumar, R. (2023) ‘Shade trees and surface temperature in tropical car parks’, Urban Climate Letters, 12(3), pp. 45–67. Available at: https://doi.org/10.5555/ucl.2023.0451.");
    expect(c.cites[0]).toBe("(Tan, Lim and Kumar, 2023)");
  });
  it("IEEE", () => {
    const c = cite("ieee", ARTICLE, 4);
    expect(plain(c.ref)).toBe("[4] W. L. Tan, S. A. Lim, and R. Kumar, “Shade trees and surface temperature in tropical car parks,” Urban Climate Letters, vol. 12, no. 3, pp. 45–67, 2023, doi: 10.5555/ucl.2023.0451.");
    expect(c.cites).toEqual(["[4]", "Tan <i>et al.</i> [4]"]);
  });
  it("Vancouver", () => {
    const c = cite("vancouver", ARTICLE, 2);
    expect(plain(c.ref)).toBe("2. Tan WL, Lim SA, Kumar R. Shade trees and surface temperature in tropical car parks. Urban Climate Letters. 2023;12(3):45-67. doi:10.5555/ucl.2023.0451");
    expect(c.cites[0]).toBe("(2)");
  });
  it("escapes text and keeps titles when asked", () => {
    const c = cite("apa", { ...ARTICLE, title: "<script>A & B</script> In Title Case Here" }, 1, false);
    expect(c.ref).toContain("&lt;script&gt;A &amp; B&lt;/script&gt; In Title Case Here");
    expect(c.ref).not.toContain("<script>");
  });
  it("orders author styles A to Z and numbered styles as added", () => {
    const list = [ARTICLE, { ...ARTICLE, authors: [{ family: "Ahmad", given: "A" }] }];
    expect(ordered(list, "apa").map((x) => x.index)).toEqual([1, 0]);
    expect(ordered(list, "ieee").map((x) => x.index)).toEqual([0, 1]);
  });
});
