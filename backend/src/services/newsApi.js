const axios = require("axios");
const https = require("https");
const Parser = require("rss-parser");
const { classifyArticle } = require("../utils/newsClassifier");

const NEWS_URL = "https://newsapi.org/v2";
const CACHE_TTL_MS = 3 * 60 * 1000;
const NEWSAPI_COOLDOWN_MS = 5 * 60 * 1000;
const FEED_CACHE_TTL_MS = 10 * 60 * 1000;
const FEED_TIMEOUT_MS = 8000;

const responseCache = new Map();
const feedCache = new Map();
const recentArticles = new Map();
let newsApiBlockedUntil = 0;

const feedParser = new Parser({
  timeout: FEED_TIMEOUT_MS,
  customFields: {
    item: [
      ["media:content", "mediaContent", { keepArray: true }],
      ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
      ["content:encoded", "contentEncoded"],
    ],
  },
});

const PUBLISHER_FEEDS = {
  movie: [
    { url: "https://variety.com/v/film/feed/", name: "Variety", category: "movie" },
    { url: "https://collider.com/feed/", name: "Collider", category: "movie" },
    { url: "https://www.hollywoodreporter.com/t/movies/feed/", name: "The Hollywood Reporter", category: "movie" },
  ],
  show: [
    { url: "https://variety.com/v/tv/feed/", name: "Variety", category: "show" },
    { url: "https://deadline.com/tag/tv/feed/", name: "Deadline", category: "show" },
    { url: "https://screenrant.com/feed/", name: "Screen Rant", category: "show" },
  ],
  anime: [
    { url: "https://myanimelist.net/rss/news.xml", name: "MyAnimeList", category: "anime" },
    { url: "https://otakumode.com/news/feed", name: "Tokyo Otaku Mode", category: "anime" },
  ],
  game: [
    { url: "https://feeds.feedburner.com/ign/all", name: "IGN", category: "game" },
    { url: "https://www.polygon.com/rss/index.xml", name: "Polygon", category: "game" },
  ],
};

const cleanText = (value = "") =>
  String(value)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();

const getMediaUrl = (value) => {
  if (!value) return null;
  if (Array.isArray(value)) {
    for (const media of value) {
      const url = getMediaUrl(media);
      if (url) return url;
    }
    return null;
  }
  if (typeof value === "string") return value;
  return (
    value.url ||
    value.href ||
    value.$?.url ||
    value.$?.href ||
    value["$"]?.url ||
    null
  );
};

const getContentImage = (content = "") => {
  const match = String(content).match(/<img\b[^>]*\bsrc=["']([^"']+)["']/i);
  return match?.[1] || null;
};

const getItemImage = (item) => {
  if (item.enclosure?.type?.toLowerCase().startsWith("image/")) {
    return item.enclosure.url || null;
  }
  return (
    getMediaUrl(item.mediaContent) ||
    getMediaUrl(item.mediaThumbnail) ||
    getContentImage(item.contentEncoded || item["content:encoded"] || item.content)
  );
};

const isHttpUrl = (value = "") => /^https?:\/\//i.test(String(value).trim());

const canonicalizeUrl = (rawUrl = "") => {
  const trimmed = String(rawUrl || "").trim();
  if (!isHttpUrl(trimmed)) return "";
  try {
    const parsed = new URL(trimmed);
    parsed.hostname = parsed.hostname.toLowerCase();
    parsed.hash = "";
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.toLowerCase().startsWith("utm_")) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return "";
  }
};

const rememberArticles = (articles = []) => {
  articles.forEach((article) => {
    if (article?.url) {
      recentArticles.set(article.url, article);
      const canon = canonicalizeUrl(article.url);
      if (canon && canon !== article.url) {
        recentArticles.set(canon, article);
      }
    }
  });
  while (recentArticles.size > 1000) {
    recentArticles.delete(recentArticles.keys().next().value);
  }
};

const loadFeed = async (feed) => {
  const cached = feedCache.get(feed.url);
  if (cached && Date.now() - cached.timestamp < FEED_CACHE_TTL_MS) {
    return cached.items;
  }

  try {
    const parsedFeed = await feedParser.parseURL(feed.url);
    const items = (parsedFeed.items || []).map((item) => {
      const description = cleanText(item.contentSnippet || item.summary || item.content || "");
      const rawContent = item.contentEncoded || item["content:encoded"] || item.content || "";
      return {
        title: cleanText(item.title || ""),
        description,
        content: cleanText(rawContent) || description,
        url: item.link || item.guid || "",
        urlToImage: getItemImage(item),
        publishedAt: item.isoDate || item.pubDate || "",
        author: cleanText(item.creator || item.author || item["dc:creator"] || feed.name),
        source: { name: cleanText(parsedFeed.title || feed.name) },
        categories: Array.isArray(item.categories) ? item.categories : [],
        feedCategory: feed.category,
      };
    });

    feedCache.set(feed.url, { timestamp: Date.now(), items });
    return items;
  } catch (error) {
    console.warn(`Publisher RSS feed failed (${feed.url}):`, error.message);
    feedCache.set(feed.url, { timestamp: Date.now(), items: [] });
    return [];
  }
};

exports.fetchPublisherFeeds = async ({
  categoryHint,
  searchTerm,
  page = 1,
  pageSize = 20,
  minScore = 2,
} = {}) => {
  const normalizedCategory = String(categoryHint || "all").toLowerCase();
  const allFeeds = Object.values(PUBLISHER_FEEDS).flat();
  const settledFeeds = await Promise.allSettled(allFeeds.map(loadFeed));
  const seenUrls = new Set();
  const searchWords = String(searchTerm || "")
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const classifiedArticles = settledFeeds
    .filter((result) => result.status === "fulfilled")
    .flatMap((result) => result.value)
    .filter((article) => {
      const canon = canonicalizeUrl(article.url);
      if (!canon || seenUrls.has(canon)) return false;
      seenUrls.add(canon);
      return true;
    })
    .map((article) => {
      const classifiedCategory = classifyArticle({
        title: article.title,
        description: article.description,
        categories: article.categories,
        feedHint: article.feedCategory,
        minScore,
      });
      return {
        ...article,
        classifiedCategory,
        category: classifiedCategory,
      };
    });

  rememberArticles(classifiedArticles);

  const filteredArticles = classifiedArticles
    .filter((article) => {
      if (
        normalizedCategory !== "all" &&
        article.classifiedCategory !== normalizedCategory
      ) {
        return false;
      }
      if (searchWords.length > 0) {
        const searchableText = `${article.title} ${article.description}`.toLowerCase();
        return searchWords.every((word) => searchableText.includes(word));
      }
      return true;
    })
    .sort((a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0));

  const safePage = Math.max(Number(page) || 1, 1);
  const safePageSize = Math.min(Math.max(Number(pageSize) || 20, 1), 200);
  const start = (safePage - 1) * safePageSize;
  const sliced = filteredArticles.slice(start, start + safePageSize);
  return {
    totalResults: filteredArticles.length,
    hasMore: start + sliced.length < filteredArticles.length,
    articles: sliced,
  };
};

exports.findRecentArticle = (url) => {
  if (!url) return null;
  return (
    recentArticles.get(url) ||
    recentArticles.get(canonicalizeUrl(url)) ||
    null
  );
};
exports.canonicalizeUrl = canonicalizeUrl;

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

const fetchLegacyNews = async (params = {}) => {
  const { searchTerm, categoryHint, ...newsApiParams } = params;
  let data;

  if (process.env.NEWS_API_KEY && Date.now() >= newsApiBlockedUntil) {
    try {
      const res = await axios.get(`${NEWS_URL}/everything`, {
        timeout: 4000,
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

  rememberArticles(data?.articles);
  return data;
};

exports.fetchLegacyNews = fetchLegacyNews;

exports.fetchNews = async (params = {}) => {
  const { searchTerm, categoryHint, minScore = 2, ...newsApiParams } = params;
  const cacheKey = JSON.stringify({
    q: newsApiParams.q || "",
    searchTerm: searchTerm || "",
    categoryHint: categoryHint || "",
    minScore,
    page: Number(newsApiParams.page) || 1,
    pageSize: Number(newsApiParams.pageSize) || 20,
  });

  const cached = responseCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.data;
  }

  let data;
  try {
    data = await exports.fetchPublisherFeeds(params);
  } catch (error) {
    console.warn("Publisher RSS fetch failed, falling back to NewsAPI/Google RSS:", error.message);
  }
  if (!data?.articles?.length) {
    data = await fetchLegacyNews(params);
  }

  responseCache.set(cacheKey, { timestamp: Date.now(), data });
  return data;
};
