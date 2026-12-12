const axios = require("axios");
const https = require("https");

const NEWS_URL = "https://newsapi.org/v2";
const CACHE_TTL_MS = 3 * 60 * 1000;
const NEWSAPI_COOLDOWN_MS = 5 * 60 * 1000;

const responseCache = new Map();
let newsApiBlockedUntil = 0;

const decodeXml = (value = "") =>
  value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const buildRssQuery = (params = {}) => {
  const userSearch = String(params.searchTerm || "").trim();
  const cat = String(params.categoryHint || "").toLowerCase();

  if (userSearch) {
    if (cat === "movie") return `${userSearch} movie OR film`;
    if (cat === "show") return `${userSearch} TV series OR show`;
    if (cat === "anime") return `${userSearch} anime OR manga`;
    if (cat === "game") return `${userSearch} gaming OR video game`;
    return `${userSearch} entertainment`;
  }

  if (cat === "game") return "gaming PlayStation Xbox Nintendo video games";
  if (cat === "anime") return "anime manga Crunchyroll";
  if (cat === "show") return "TV series Netflix HBO television show";
  if (cat === "movie") return "movies Hollywood Marvel DC box office film";

  const rawQuery = String(params.q || "").toLowerCase();
  const categoryHints = [
    rawQuery.includes("movie") || rawQuery.includes("marvel"),
    rawQuery.includes("television") || rawQuery.includes("sitcom") || rawQuery.includes("hbo"),
    rawQuery.includes("anime") || rawQuery.includes("manga"),
    rawQuery.includes("gaming") || rawQuery.includes("playstation") || rawQuery.includes("nintendo"),
  ].filter(Boolean).length;

  if (categoryHints === 1) {
    if (rawQuery.includes("playstation") || rawQuery.includes("nintendo") || rawQuery.includes("gaming")) {
      return "gaming PlayStation Xbox Nintendo video games";
    }
    if (rawQuery.includes("anime") || rawQuery.includes("manga") || rawQuery.includes("ghibli")) {
      return "anime manga Crunchyroll";
    }
    if (rawQuery.includes("television") || rawQuery.includes("sitcom") || rawQuery.includes("hbo")) {
      return "TV series Netflix HBO television show";
    }
    if (rawQuery.includes("movie") || rawQuery.includes("film") || rawQuery.includes("marvel")) {
      return "movies Hollywood Marvel DC box office film";
    }
  }

  return "entertainment movies TV anime gaming";
};

const fetchGoogleNewsRss = (params = {}) =>
  new Promise((resolve, reject) => {
    const query = buildRssQuery(params);
    const page = Math.max(Number(params.page) || 1, 1);
    const pageSize = Math.min(Number(params.pageSize) || 25, 40);

    const rssUrl =
      "https://news.google.com/rss/search?" +
      new URLSearchParams({
        q: `${query} when:7d`,
        hl: "en-US",
        gl: "US",
        ceid: "US:en",
      });

    https
      .get(rssUrl, { timeout: 8000 }, (response) => {
        if (response.statusCode !== 200) {
          response.resume();
          reject(new Error(`Google News RSS returned ${response.statusCode}`));
          return;
        }

        let xml = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          xml += chunk;
        });
        response.on("end", () => {
          const items = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
          const start = (page - 1) * pageSize;
          const sliced = items.slice(start, start + pageSize);

          const articles = sliced.map((item) => {
            const getTag = (tag) =>
              decodeXml(
                (item.match(
                  new RegExp(`<${tag}(?:[^>]*)>([\\s\\S]*?)<\\/${tag}>`, "i"),
                ) || [])[1] || "",
              );
            const title = getTag("title");
            const link = getTag("link");
            const rawDesc = getTag("description");
            const sourceMatch =
              item.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || [];
            const sourceName = decodeXml(sourceMatch[1] || "Google News");

            // Strip trailing source name from Google RSS description if it just repeats title
            const cleanDesc =
              rawDesc && rawDesc !== title
                ? rawDesc
                : `${title} — Latest coverage from ${sourceName}.`;

            return {
              title,
              description: cleanDesc,
              content: cleanDesc,
              url: link,
              urlToImage: null,
              publishedAt: getTag("pubDate"),
              author: sourceName,
              source: {
                name: sourceName,
              },
            };
          });

          resolve({ totalResults: articles.length, articles });
        });
      })
      .on("error", reject)
      .on("timeout", function () {
        this.destroy(new Error("Google News RSS timed out"));
      });
  });

exports.fetchNews = async (params = {}) => {
  const { searchTerm, categoryHint, ...newsApiParams } = params;
  const cacheKey = JSON.stringify({
    q: newsApiParams.q || "",
    searchTerm: searchTerm || "",
    categoryHint: categoryHint || "",
    page: Number(newsApiParams.page) || 1,
    pageSize: Number(newsApiParams.pageSize) || 25,
  });

  const cached = responseCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  let data;

  if (process.env.NEWS_API_KEY && Date.now() >= newsApiBlockedUntil) {
    try {
      const res = await axios.get(`${NEWS_URL}/everything`, {
        timeout: 5000,
        params: {
          apiKey: process.env.NEWS_API_KEY,
          language: "en",
          sortBy: "publishedAt",
          ...newsApiParams,
        },
      });
      data = res.data;
    } catch (error) {
      const status = error.response?.status;
      console.warn(
        "NewsAPI Error:",
        status || error.code || error.message,
        "- falling back to Google News RSS",
      );
      // Put NewsAPI on cooldown so subsequent requests don't hang waiting for it
      newsApiBlockedUntil = Date.now() + NEWSAPI_COOLDOWN_MS;
      data = await fetchGoogleNewsRss(params);
    }
  } else {
    data = await fetchGoogleNewsRss(params);
  }

  responseCache.set(cacheKey, { timestamp: Date.now(), data });
  return data;
};
