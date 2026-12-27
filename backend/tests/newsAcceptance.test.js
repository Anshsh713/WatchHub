const assert = require("assert");
const mongoose = require("mongoose");
const NewsAPI = require("../src/services/newsApi");
const NewsReaction = require("../src/models/news/newsReaction");
const NewsView = require("../src/models/news/newsView");
const SavedNews = require("../src/models/news/newsSaved");
const WatchHubWatchlist = require("../src/models/watchlist/watchHubWatchlistModel");
const FranchiseFollow = require("../src/models/franchise/franchiseFollowing");
const NewsComment = require("../src/models/news/newsComments");
const {
  getNews,
  getNewsDetails,
  getForYouNews,
} = require("../src/controllers/news/newsController");
const { getCommentsByNews } = require("../src/controllers/news/newsCommentsController");

const mockRes = () => {
  const out = { statusCode: 200, body: null, headers: {} };
  return {
    set(k, v) {
      out.headers[k] = v;
    },
    status(code) {
      out.statusCode = code;
      return this;
    },
    json(data) {
      out.body = data;
      return out;
    },
    _out: out,
  };
};

(async () => {
  NewsReaction.aggregate = async () => [];
  NewsView.aggregate = async () => [];
  SavedNews.findOne = () => ({ lean: async () => null });

  // 1. Games tab sample (up to 50 articles across pages) & non-empty other tabs
  let gameSample = [];
  for (let p = 1; p <= 3; p++) {
    const r = mockRes();
    await getNews({ query: { contentType: "game", page: p } }, r);
    assert.strictEqual(r._out.statusCode, 200);
    assert.strictEqual(typeof r._out.body.hasMore, "boolean");
    gameSample = gameSample.concat(r._out.body.articles || []);
    if (!r._out.body.hasMore) break;
  }
  gameSample = gameSample.slice(0, 50);
  assert(gameSample.length > 0, "Games tab must be non-empty");
  assert.strictEqual(
    gameSample.filter((a) => a.category !== "game").length,
    0,
    "Games tab had non-game items",
  );
  console.log("PASS 1a: Games tab sample =", gameSample.length, "all game");

  for (const tab of ["movie", "show", "anime"]) {
    const r = mockRes();
    await getNews({ query: { contentType: tab, page: 1 } }, r);
    assert((r._out.body.articles || []).length > 0, `${tab} tab must be non-empty`);
    console.log("PASS 1b:", tab, "tab count =", r._out.body.articles.length);
  }

  // 2. Paging /news page 1, 2, 3 has no duplicates and no skipped items
  const pages = [];
  for (let p = 1; p <= 3; p++) {
    const r = mockRes();
    await getNews({ query: { contentType: "all", page: p } }, r);
    pages.push(r._out.body.articles || []);
  }
  const allUrls = pages.flat().map((a) => a.url);
  assert.strictEqual(
    new Set(allUrls).size,
    allUrls.length,
    "Paging /news 1..3 had duplicates",
  );
  assert.strictEqual(pages[0].length, 20, "Page 1 should have 20 items");
  assert.strictEqual(pages[1].length, 20, "Page 2 should have 20 items");
  console.log("PASS 2: /news paging 1..3 unique count =", allUrls.length);

  // 3. /news/<encoded url containing %20 and %2F> returns article, not 404
  const testUrl = "https://example.com/news/test%20article%2Fdetail";
  NewsAPI.findRecentArticle = (u) =>
    u === testUrl
      ? {
          title: "Test Movie",
          description: "Film",
          url: testUrl,
          source: { name: "Test" },
          publishedAt: new Date().toISOString(),
        }
      : null;
  const detRes = mockRes();
  await getNewsDetails(
    { params: { articleUrl: encodeURIComponent(testUrl) } },
    detRes,
  );
  assert.strictEqual(detRes._out.statusCode, 200, "Expected 200 for encoded URL");
  assert.strictEqual(detRes._out.body.article.title, "Test Movie");
  console.log("PASS 3: getNewsDetails handled %20 and %2F URL cleanly");

  // 4. GET comments response contains no email/password/likes fields; deterministic sort tiebreaker
  let capturedPipeline = null;
  NewsComment.aggregate = async (pipeline) => {
    capturedPipeline = pipeline;
    return [
      {
        _id: "1",
        NewsID: "x",
        comment: "Hi",
        likesCount: 2,
        repliesCount: 0,
        isLiked: false,
        User: { _id: "u1", User_Name: "Alice", avatar: "" },
      },
    ];
  };
  NewsComment.countDocuments = async () => 1;
  const commRes = mockRes();
  await getCommentsByNews(
    {
      params: { NewsID: "x" },
      query: { page: 1, sort: "mostLiked" },
      user: { _id: new mongoose.Types.ObjectId() },
    },
    commRes,
  );
  const projectStage = capturedPipeline.find((s) => s.$project)?.$project;
  const sortStage = capturedPipeline.find((s) => s.$sort)?.$sort;
  assert(
    projectStage &&
      !projectStage.likes &&
      projectStage.User &&
      !projectStage.User.User_Email &&
      !projectStage.User.User_Password,
    "Projection must exclude email/password/likes",
  );
  assert.deepStrictEqual(
    sortStage,
    { likesCount: -1, createdAt: -1, _id: -1 },
    "mostLiked sort must include createdAt and _id tiebreakers",
  );
  console.log("PASS 4: Comments projection & deterministic mostLiked sort verified");

  // 5. /news/for-you checks: logged-out mixed, userA vs userB differ, page 2 != page 1, empty watchlist user doesn't leak
  const guestRes = mockRes();
  await getForYouNews({ query: { page: 1 }, user: null }, guestRes);
  const guestCats = new Set(
    (guestRes._out.body.articles || []).map((a) => a.category),
  );
  assert(guestCats.size >= 2, "Logged-out For You must be mixed");
  assert.strictEqual(guestRes._out.headers["Cache-Control"], "private, no-store");

  const guestP2 = mockRes();
  await getForYouNews({ query: { page: 2 }, user: null }, guestP2);
  const g1 = (guestRes._out.body.articles || []).map((a) => a.url);
  const g2 = (guestP2._out.body.articles || []).map((a) => a.url);
  assert.strictEqual(
    g1.filter((u) => g2.includes(u)).length,
    0,
    "For You page 2 must not repeat page 1",
  );

  const sampleTitle1 =
    pages[0][0].title
      .split(/\s+/)
      .find((w) => w.replace(/[^a-zA-Z0-9]/g, "").length >= 5)
      ?.replace(/[^a-zA-Z0-9]/g, "") || "Marvel";
  const sampleTitle2 =
    pages[1][0].title
      .split(/\s+/)
      .find((w) => w.replace(/[^a-zA-Z0-9]/g, "").length >= 5)
      ?.replace(/[^a-zA-Z0-9]/g, "") || "Nintendo";

  WatchHubWatchlist.find = (q) => ({
    select: () => ({
      sort: () => ({
        limit: () => ({
          lean: async () =>
            q.user === "uA"
              ? [{ title: sampleTitle1 }]
              : q.user === "uB"
                ? [{ title: sampleTitle2 }]
                : [],
        }),
      }),
    }),
  });
  FranchiseFollow.find = (q) => ({
    populate: () => ({
      lean: async () =>
        q.user === "uA"
          ? [
              {
                franchise: {
                  name: "Marvel Studios",
                  slug: "marvel-studios",
                  keywords: ["MCU"],
                },
              },
            ]
          : q.user === "uB"
            ? [
                {
                  franchise: {
                    name: "One Piece",
                    slug: "one-piece",
                    keywords: ["Luffy"],
                  },
                },
              ]
            : [],
    }),
  });

  const uARes = mockRes();
  await getForYouNews({ query: { page: 1 }, user: { _id: "uA" } }, uARes);
  const uBRes = mockRes();
  await getForYouNews({ query: { page: 1 }, user: { _id: "uB" } }, uBRes);
  const uEmptyRes = mockRes();
  await getForYouNews({ query: { page: 1 }, user: { _id: "uEmpty" } }, uEmptyRes);

  assert.notDeepStrictEqual(
    uARes._out.body.articles.slice(0, 5).map((a) => a.url),
    uBRes._out.body.articles.slice(0, 5).map((a) => a.url),
    "Two users with different watchlists must get different order",
  );
  assert.strictEqual(
    uEmptyRes._out.body.personalized,
    false,
    "Empty watchlist user must not get personalized data",
  );
  console.log(
    "PASS 5: For You logged-out, userA vs userB, page 2, and empty watchlist verified",
  );
})();
