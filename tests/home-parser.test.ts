import { describe, it } from "node:test";
import assert from "node:assert";
import { parseHomePage } from "../src/services/scraper/parsers/home.parser";

const MOCK_HOME_HTML = `
<!DOCTYPE html>
<html>
<body>
  <!-- 1. Hero Widescreen Slider -->
  <div id="swiper-container">
    <div class="items swiper-wrapper">
      <div class="item swiper-slide" style="background-image: url('https://img.animeworld.so/backdrop/solo-leveling-s2.jpg');">
        <a class="name" href="/play/solo-leveling-season-2.abc12">Solo Leveling Season 2</a>
        <div class="desc">Sung Jinwoo si risveglia con nuovi poteri ombra travolgenti.</div>
        <span class="badge">Episodio 12</span>
      </div>
      <div class="item swiper-slide" style="background: url('https://img.animeworld.so/backdrop/frieren.jpg');">
        <a class="name" href="/play/frieren.def34">Frieren: Oltre la Fine del Viaggio</a>
        <div class="desc">Il viaggio intimo di una maga elfa millenaria.</div>
        <span class="badge">Completo</span>
      </div>
    </div>
  </div>

  <!-- 2. Hot New Tabs (All, Sub ITA, Dubbed, Trending) -->
  <div class="hotnew">
    <div class="widget-body">
      <!-- Tab 0: All -->
      <div class="content">
        <div class="item">
          <div class="inner">
            <a class="name" href="/play/jujutsu-kaisen.jj12">Jujutsu Kaisen</a>
            <img src="https://img.animeworld.so/thumb/jjk.jpg" alt="JJK" />
            <span class="ep">Ep. 24</span>
          </div>
        </div>
        <div class="item">
          <div class="inner">
            <a class="name" href="/play/demon-slayer.ds34">Demon Slayer</a>
            <img data-src="https://img.animeworld.so/thumb/ds.jpg" alt="DS" />
            <span class="ep">Ep. 11</span>
          </div>
        </div>
      </div>

      <!-- Tab 1: Sub ITA -->
      <div class="content">
        <div class="item">
          <div class="inner">
            <a class="name" href="/play/chainsaw-man.cm12">Chainsaw Man (SUB ITA)</a>
            <img src="https://img.animeworld.so/thumb/csm.jpg" />
          </div>
        </div>
      </div>

      <!-- Tab 2: Dubbed -->
      <div class="content">
        <div class="item">
          <div class="inner">
            <a class="name" href="/play/attack-on-titan-ita.aot99">L'Attacco dei Giganti (ITA)</a>
            <img src="https://img.animeworld.so/thumb/aot.jpg" />
          </div>
        </div>
      </div>

      <!-- Tab 3: Trending -->
      <div class="content">
        <div class="item">
          <div class="inner">
            <a class="name" href="/play/one-piece.op01">One Piece</a>
            <img src="https://img.animeworld.so/thumb/op.jpg" />
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- 3. Ongoing Widget -->
  <div class="widget">
    <div class="widget-title">
      <div class="title">Anime In corso</div>
    </div>
    <div class="widget-body">
      <div class="film-list">
        <div class="owl-carousel">
          <div class="item">
            <a class="name" href="/play/bleach-tybw.b01">Bleach: Thousand-Year Blood War</a>
            <img src="https://img.animeworld.so/thumb/bleach.jpg" />
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- 4. New Added Widget -->
  <div class="simple-film-list">
    <div class="widget-body">
      <div class="item">
        <a class="name" href="/play/dr-stone.ds99">Dr. Stone Science Future</a>
        <img src="https://img.animeworld.so/thumb/drstone.jpg" />
      </div>
    </div>
  </div>

  <!-- 5. Upcoming Widget -->
  <div class="widget">
    <div class="widget-title">
      <div class="title">Prossime Uscite 2026</div>
    </div>
    <div class="widget-body">
      <div class="film-listnext">
        <div class="inner">
          <a class="name" href="/play/my-hero-academia-final.mha01">My Hero Academia Finale</a>
          <img src="https://img.animeworld.so/thumb/mha.jpg" />
        </div>
      </div>
    </div>
  </div>

  <!-- 6. Ranking (Top Anime) -->
  <div class="ranking">
    <div class="widget-body">
      <div class="content">
        <div class="item-top">
          <a class="thumb"><img src="https://img.animeworld.so/thumb/rank1.jpg" /></a>
          <a class="name" href="/play/rank-one.r1">Anime Numero Uno</a>
          <i class="rank">1</i>
        </div>
        <div class="item">
          <img src="https://img.animeworld.so/thumb/rank2.jpg" />
          <div class="info">
            <a class="name" href="/play/rank-two.r2">Anime Numero Due</a>
          </div>
          <i class="rank">2</i>
        </div>
      </div>
    </div>
  </div>
</body>
</html>
`;

describe("Home Page Parser", () => {
  it("should parse 16:9 widescreen sliders accurately with style image URL", () => {
    const home = parseHomePage(MOCK_HOME_HTML, "https://www.animeworld.so");

    assert.strictEqual(home.sliders.length, 2);
    assert.strictEqual(home.sliders[0].title, "Solo Leveling Season 2");
    assert.strictEqual(
      home.sliders[0].thumbnail,
      "https://img.animeworld.so/backdrop/solo-leveling-s2.jpg",
    );
    assert.strictEqual(
      home.sliders[0].banner,
      "https://img.animeworld.so/backdrop/solo-leveling-s2.jpg",
    );
    assert.strictEqual(
      home.sliders[0].link,
      "https://www.animeworld.so/play/solo-leveling-season-2.abc12",
    );
    assert.strictEqual(home.sliders[0].id, "solo-leveling-season-2.abc12");
    assert.strictEqual(home.sliders[0].badge, "Episodio 12");
  });

  it("should parse Hot New tabs (All, Sub ITA, Dubbed, Trending)", () => {
    const home = parseHomePage(MOCK_HOME_HTML, "https://www.animeworld.so");

    assert.strictEqual(home.all.length, 2);
    assert.strictEqual(home.all[0].title, "Jujutsu Kaisen");
    assert.strictEqual(
      home.all[0].thumbnail,
      "https://img.animeworld.so/thumb/jjk.jpg",
    );
    assert.strictEqual(home.all[0].badge, "Ep. 24");

    // Data-src thumbnail fallback
    assert.strictEqual(
      home.all[1].thumbnail,
      "https://img.animeworld.so/thumb/ds.jpg",
    );

    assert.strictEqual(home.subITA.length, 1);
    assert.strictEqual(home.subITA[0].title, "Chainsaw Man (SUB ITA)");

    assert.strictEqual(home.dubbed.length, 1);
    assert.strictEqual(home.dubbed[0].title, "L'Attacco dei Giganti (ITA)");

    assert.strictEqual(home.trending.length, 1);
    assert.strictEqual(home.trending[0].title, "One Piece");
  });

  it("should parse Ongoing, New Added, and Upcoming sections", () => {
    const home = parseHomePage(MOCK_HOME_HTML, "https://www.animeworld.so");

    assert.strictEqual(home.ongoing.length, 1);
    assert.strictEqual(
      home.ongoing[0].title,
      "Bleach: Thousand-Year Blood War",
    );

    assert.strictEqual(home.newAdded.length, 1);
    assert.strictEqual(home.newAdded[0].title, "Dr. Stone Science Future");

    assert.strictEqual(home.upcoming.length, 1);
    assert.strictEqual(home.upcoming[0].title, "My Hero Academia Finale");
    assert.strictEqual(home.upcomingTitle, "Prossime Uscite 2026");
  });

  it("should parse Ranking Top Anime with ranks", () => {
    const home = parseHomePage(MOCK_HOME_HTML, "https://www.animeworld.so");

    assert.strictEqual(home.topAnime.length, 1);
    assert.strictEqual(home.topAnime[0].length, 2);
    assert.strictEqual(home.topAnime[0][0].title, "Anime Numero Uno");
    assert.strictEqual(home.topAnime[0][0].rank, "1");
    assert.strictEqual(home.topAnime[0][1].title, "Anime Numero Due");
    assert.strictEqual(home.topAnime[0][1].rank, "2");
  });

  it("should parse realistic cards where poster link precedes title anchor with badge markup", () => {
    const realisticHtml = `
      <div class="hotnew">
        <div class="widget-body">
          <div class="content" data-name="all">
            <div class="item">
              <div class="inner">
                <a href="/play/tokyo-revengers-ita.QrTnb/5gG6TI7Lgq" class="poster">
                  <img src="https://img.animeworld.ac/locandine/kZBdr.jpg" />
                  <div class="status">
                    <div class="dub">DUB</div>
                    <div class="ep"> Ep 4 </div>
                  </div>
                </a>
                <a href="/play/tokyo-revengers-ita.QrTnb/5gG6TI7Lgq" class="name">Tokyo Revengers (ITA)</a>
              </div>
            </div>
            <div class="item">
              <div class="inner">
                <a href="/play/firefly-wedding.ul7Gm/q317hD2Au3" class="poster">
                  <img src="https://img.animeworld.ac/locandine/ul7Gm.png" />
                  <div class="status">
                    <div class="ep"> Ep 4 </div>
                  </div>
                </a>
                <a href="/play/firefly-wedding.ul7Gm/q317hD2Au3" class="name">Firefly Wedding</a>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    const result = parseHomePage(realisticHtml, "https://www.animeworld.so");
    assert.strictEqual(result.all.length, 2);
    assert.strictEqual(result.all[0].title, "Tokyo Revengers (ITA)");
    assert.strictEqual(result.all[0].id, "tokyo-revengers-ita.QrTnb");
    assert.strictEqual(result.all[1].title, "Firefly Wedding");
    assert.strictEqual(result.all[1].id, "firefly-wedding.ul7Gm");
  });
});
