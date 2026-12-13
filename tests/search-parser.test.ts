import { describe, it } from "node:test";
import assert from "node:assert";
import {
  buildFilterQuery,
  parseSearchPage,
} from "../src/services/scraper/parsers/search.parser";

const MOCK_SEARCH_HTML = `
<!DOCTYPE html>
<html>
<body>
  <div class="film-list">
    <div class="item">
      <a class="name" href="/play/solo-leveling.abc1">Solo Leveling</a>
      <img src="https://img.animeworld.so/poster/sl.jpg" />
      <span class="badge">12 Ep</span>
      <div class="genres">
        <a href="/genre/1">Azione</a>
        <a href="/genre/9">Fantasy</a>
      </div>
    </div>
    <div class="item">
      <a class="name" href="/play/frieren.def2">Frieren</a>
      <img data-src="https://img.animeworld.so/poster/frieren.jpg" />
      <span class="badge">28 Ep</span>
      <div class="genres">
        <a href="/genre/2">Avventura</a>
      </div>
    </div>
  </div>

  <div class="pagination">
    <span class="active">1</span>
    <a href="/filter?page=2">2</a>
    <a href="/filter?page=5">5</a>
    <span class="total">Pagina 1 di 5</span>
  </div>
</body>
</html>
`;

describe("Search Parser & Filter Query Builder", () => {
  it("should parse search results and pagination correctly", () => {
    const result = parseSearchPage(
      MOCK_SEARCH_HTML,
      "https://www.animeworld.so",
    );

    assert.strictEqual(result.items.length, 2);
    assert.strictEqual(result.items[0].title, "Solo Leveling");
    assert.strictEqual(result.items[0].id, "solo-leveling.abc1");
    assert.strictEqual(
      result.items[0].thumbnail,
      "https://img.animeworld.so/poster/sl.jpg",
    );
    assert.strictEqual(result.items[0].badge, "12 Ep");
    assert.deepStrictEqual(result.items[0].genres, ["Azione", "Fantasy"]);

    assert.strictEqual(result.items[1].title, "Frieren");
    assert.strictEqual(
      result.items[1].thumbnail,
      "https://img.animeworld.so/poster/frieren.jpg",
    );

    // Pagination
    assert.strictEqual(result.currentPage, 1);
    assert.strictEqual(result.totalPages, 5);
  });

  it("should build filter query params correctly", () => {
    const query1 = buildFilterQuery({
      query: "Jujutsu Kaisen",
      genre: 1,
      genreMode: "and",
      year: 2024,
      order: 1,
      status: 2,
      season: 1,
      type: "anime",
      dub: 1,
      audio: "ita",
      page: 2,
    });

    assert.ok(query1.includes("keyword=Jujutsu+Kaisen"));
    assert.ok(query1.includes("genre=1"));
    assert.ok(query1.includes("genre_mode=and"));
    assert.ok(query1.includes("year=2024"));
    assert.ok(query1.includes("sort=1"));
    assert.ok(query1.includes("status=2"));
    assert.ok(query1.includes("season=1"));
    assert.ok(query1.includes("type=anime"));
    assert.ok(query1.includes("dub=1"));
    assert.ok(query1.includes("audio=ita"));
    assert.ok(query1.includes("page=2"));
  });

  it("should omit empty parameters", () => {
    const query = buildFilterQuery({ query: "Bleach" });
    assert.strictEqual(query, "keyword=Bleach");
  });

  it("should parse AnimeWorld .paging-wrapper (#page-input, .total, paginationMaxPage) accurately", () => {
    const awFilterPage2Html = `
      <!DOCTYPE html>
      <html>
      <body>
        <div class="film-list">
          <div class="item">
            <a class="name" href="/play/dragon-ball-z.xyz">Dragon Ball Z</a>
            <img data-src="https://img.animeworld.so/poster/dbz.jpg" />
          </div>
        </div>
        <div class="paging-wrapper">
          <a href="https://www.animeworld.ac/filter?keyword=dragon&page=1" id="go-previous-page">Precedente</a>
          <a href="https://www.animeworld.ac/filter?keyword=dragon&page=3" id="go-next-page">Successiva</a>
          <form id="paging-form">
            <input id="page-input" type="number" name="page" placeholder="2" value="" />
            <span class="total">4</span>
          </form>
        </div>
        <script>
          window.paginationMaxPage = parseInt("4");
        </script>
      </body>
      </html>
    `;
    const result = parseSearchPage(awFilterPage2Html, "https://www.animeworld.so");
    assert.strictEqual(result.items.length, 1);
    assert.strictEqual(result.currentPage, 2);
    assert.strictEqual(result.totalPages, 4);

    // Fallback to paginationMaxPage when .total is absent
    const scriptOnlyPagingHtml = `
      <div class="film-list">
        <div class="item"><a class="name" href="/play/test.1">Test</a></div>
      </div>
      <script>window.paginationMaxPage = parseInt("7");</script>
    `;
    const scriptResult = parseSearchPage(scriptOnlyPagingHtml, "https://www.animeworld.so");
    assert.strictEqual(scriptResult.totalPages, 7);
    assert.strictEqual(scriptResult.currentPage, 1);
  });
});
