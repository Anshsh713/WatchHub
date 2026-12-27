const mongoose = require("mongoose");
const NewsAPI = require("../../services/newsApi");
const { classifyArticle } = require("../../utils/newsClassifier");
const NewsReaction = require("../../models/news/newsReaction");
const SavedNews = require("../../models/news/newsSaved");
const NewsView = require("../../models/news/newsView");
const WatchHubWatchlist = require("../../models/watchlist/watchHubWatchlistModel");
require("../../models/franchise/franchise");
const FranchiseFollow = require("../../models/franchise/franchiseFollowing");

mongoose.set("strictQuery", true);

const CATEGORY_FALLBACK_IMAGES = {
  movie:
    "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?q=80&w=600&auto=format&fit=crop",
  show:
    "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?q=80&w=600&auto=format&fit=crop",
  anime:
    "https://images.unsplash.com/photo-1578632767115-351597cf2477?q=80&w=600&auto=format&fit=crop",
  game:
    "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=600&auto=format&fit=crop",
};

const EXCLUSION_QUERY =
  "NOT (politics OR election OR court OR lawsuit OR finance OR stock OR weather OR medical OR accident OR vaccine OR covid OR strike OR arrest OR protest OR legislative OR senate OR parliament OR congress)";

const ENTERTAINMENT_KEYWORDS = [
  "movie",
  "film",
  "cinema",
  "theater",
  "theatre",
  "hollywood",
  "bollywood",
  "actor",
  "actress",
  "director",
  "producer",
  "screenplay",
  "marvel",
  "dc",
  "disney",
  "netflix",
  "hbo",
  "paramount",
  "warner",
  "hulu",
  "peacock",
  "crunchyroll",
  "funimation",
  "sonypictures",
  "universalpictures",
  "show",
  "tv",
  "television",
  "series",
  "episode",
  "season",
  "premiere",
  "trailer",
  "sitcom",
  "casting",
  "anime",
  "manga",
  "otaku",
  "cosplay",
  "goku",
  "naruto",
  "one piece",
  "demon slayer",
  "attack on titan",
  "miyazaki",
  "ghibli",
  "shonen",
  "game",
  "gaming",
  "gamer",
  "playstation",
  "xbox",
  "nintendo",
  "switch",
  "steam",
  "sega",
  "console",
  "esports",
  "developer",
  "studio",
  "fps",
  "rpg",
  "multiplayer",
  "videogame",
  "videogames",
  "video-game",
  "spoiler",
  "review",
  "teaser",
  "cast",
  "box office",
  "blockbuster",
  "soundtrack",
  "entertainment",
  "mcu",
  "dceu",
  "comic-con",
  "oscars",
  "oscars2026",
  "emmy",
];

const escapeRegex = (value = "") =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ENTERTAINMENT_KEYWORD_REGEXES = ENTERTAINMENT_KEYWORDS.map(
  (kw) => new RegExp(`\\b${escapeRegex(kw)}\\b`, "i"),
);

const VALID_REACTION_TYPES = new Set(["like", "hype", "shocked", "sad"]);
const EMOJI_MAP = {
  like: "👍",
  hype: "🔥",
  shocked: "😲",
  sad: "😢",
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

const sanitizeImageUrl = (rawUrl, fallbackCategory) => {
  const fallback =
    CATEGORY_FALLBACK_IMAGES[fallbackCategory] || CATEGORY_FALLBACK_IMAGES.movie;
  const trimmed = String(rawUrl || "").trim();
  if (!isHttpUrl(trimmed)) return fallback;
  return trimmed.replace(/^http:\/\//i, "https://");
};

const getNormalizedCategory = (type = "") => {
  const t = String(type || "").toLowerCase();
  if (t === "movie" || t === "movies") return "movie";
  if (t === "show" || t === "shows" || t === "tv") return "show";
  if (t === "anime") return "anime";
  if (t === "game" || t === "games") return "game";
  return "all";
};

const isEntertainmentRelated = (article) => {
  const title = article?.title || "";
  const description = article?.description || article?.content || "";
  const source = article?.source?.name || "";
  const combinedText = `${title} ${description} ${source}`;

  return ENTERTAINMENT_KEYWORD_REGEXES.some((regex) =>
    regex.test(combinedText),
  );
};

async function decorateArticles(rawArticles = [], page = 1, minScore = 2) {
  const validRaw = (rawArticles || []).filter((article) => {
    const canon = canonicalizeUrl(article?.url);
    return Boolean(canon);
  });

  const articles = validRaw.map((article, index) => {
    const canonUrl = canonicalizeUrl(article.url);
    const cat =
      article.classifiedCategory ||
      classifyArticle({
        title: article.title,
        description: article.description,
        categories: article.categories,
        feedHint: article.feedCategory || article.category,
        minScore,
      });

    return {
      id: `${page}-${index}`,
      title: article.title,
      description:
        article.description || article.content || "No description available",
      image: sanitizeImageUrl(article.image || article.urlToImage, cat),
      source: article.source?.name || article.source || "Unknown Source",
      author: article.author || "Unknown Author",
      url: canonUrl,
      publishedAt: article.publishedAt,
      category: cat,
      impact: article.impact || getImpact(article.title),
    };
  });

  const articleUrls = articles.map((a) => a.url).filter(Boolean);
  const [reactionAgg, viewsAgg] = await Promise.all([
    articleUrls.length
      ? NewsReaction.aggregate([
          { $match: { NewsID: { $in: articleUrls } } },
          {
            $group: {
              _id: { newsId: "$NewsID", type: "$ReactionType" },
              count: { $sum: 1 },
            },
          },
        ])
      : [],
    articleUrls.length
      ? NewsView.aggregate([
          { $match: { NewsID: { $in: articleUrls } } },
          { $group: { _id: "$NewsID", count: { $sum: 1 } } },
        ])
      : [],
  ]);

  const reactionMap = {};
  reactionAgg.forEach((entry) => {
    const newsId = entry?._id?.newsId;
    const type = entry?._id?.type;
    if (!newsId || !VALID_REACTION_TYPES.has(type)) return;
    if (!reactionMap[newsId]) {
      reactionMap[newsId] = {};
    }
    reactionMap[newsId][type] = (reactionMap[newsId][type] || 0) + entry.count;
  });

  articles.forEach((article) => {
    const counts = reactionMap[article.url];
    if (!counts) {
      article.mostReactedEmoji = null;
      return;
    }
    let maxCount = 0;
    let maxType = null;
    for (const [type, count] of Object.entries(counts)) {
      if (count > maxCount) {
        maxCount = count;
        maxType = type;
      }
    }
    article.mostReactedEmoji = maxType ? EMOJI_MAP[maxType] : null;
  });

  const viewsMap = Object.fromEntries(
    viewsAgg.map((view) => [view._id, view.count]),
  );
  articles.forEach((article) => {
    article.views = viewsMap[article.url] || 0;
  });

  return articles;
}

exports.getNews = async (req, res) => {
  try {
    const { contentType = "all", search = "", page = 1 } = req.query;
    const safePage = Math.max(parseInt(page, 10) || 1, 1);
    const pageSize = 20;
    const targetCat = getNormalizedCategory(contentType);
    const minScore = search ? 1 : 2;

    let query;

    if (search) {
      if (targetCat !== "all") {
        let categoryQuery = "";
        if (targetCat === "movie") {
          categoryQuery = "movie OR film OR cinema OR Marvel OR DC";
        } else if (targetCat === "show") {
          categoryQuery = "television OR series OR Netflix OR HBO OR show";
        } else if (targetCat === "anime") {
          categoryQuery = "anime OR manga OR Crunchyroll";
        } else if (targetCat === "game") {
          categoryQuery =
            "gaming OR PlayStation OR Xbox OR Nintendo OR game OR videogame OR videogames OR video-game";
        }
        query = categoryQuery ? `(${search}) AND (${categoryQuery})` : search;
      } else {
        query = search;
      }
    } else {
      const MOVIE_QUERY =
        'movie OR film OR cinema OR hollywood OR blockbuster OR "box office"';
      const SHOW_QUERY =
        'television OR series OR tv OR sitcom OR episode OR "season premiere"';
      const ANIME_QUERY = "anime OR manga OR Crunchyroll OR Naruto OR Ghibli";
      const GAME_QUERY =
        'gaming OR playstation OR xbox OR nintendo OR videogame OR video-game OR "steam deck"';

      switch (targetCat) {
        case "movie":
          query = MOVIE_QUERY;
          break;
        case "show":
          query = SHOW_QUERY;
          break;
        case "anime":
          query = ANIME_QUERY;
          break;
        case "game":
          query = GAME_QUERY;
          break;
        default:
          query =
            "Marvel OR DC OR Disney OR movie OR film OR Netflix OR HBO OR television OR series OR anime OR manga OR Crunchyroll OR Naruto OR One Piece OR gaming OR PlayStation OR Xbox OR Nintendo";
      }
    }

    const finalQuery = `(${query}) ${EXCLUSION_QUERY}`;

    let news;
    try {
      news = await NewsAPI.fetchNews({
        q: finalQuery,
        pageSize,
        page: safePage,
        searchTerm: search,
        categoryHint: targetCat,
        minScore,
      });
    } catch (apiError) {
      console.warn("NewsAPI fetch failed:", apiError.message);
      news = { articles: [], hasMore: false };
    }

    const rawArticles = Array.isArray(news?.articles) ? news.articles : [];

    const filteredArticles = rawArticles.filter((article) => {
      if (!article || !article.title || article.title === "[Removed]") {
        return false;
      }
      if (!canonicalizeUrl(article.url)) return false;

      // Explicit search with contentType === "all": do not apply category/entertainment filter
      if (search && targetCat === "all") {
        return true;
      }

      if (!article.feedCategory && !search && !isEntertainmentRelated(article)) {
        return false;
      }

      if (targetCat !== "all") {
        const articleCat = classifyArticle({
          title: article.title,
          description: article.description,
          categories: article.categories,
          feedHint: article.feedCategory,
          minScore,
        });
        if (articleCat !== targetCat) return false;
      }

      return true;
    });

    const articles = await decorateArticles(filteredArticles, safePage, minScore);
    const hasMore =
      typeof news?.hasMore === "boolean"
        ? news.hasMore
        : rawArticles.length >= pageSize;

    res.status(200).json({
      success: true,
      page: safePage,
      totalResults: articles.length,
      hasMore,
      articles,
    });
  } catch (error) {
    console.error("NEWS ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch news articles",
    });
  }
};

exports.getNewsDetails = async (req, res) => {
  try {
    const rawParam = req.params.articleUrl;
    if (!rawParam) {
      return res.status(400).json({
        success: false,
        message: "Article URL is required",
      });
    }

    const candidates = [rawParam];
    if (/%[0-9A-Fa-f]{2}/.test(rawParam)) {
      try {
        const decodedOnce = decodeURIComponent(rawParam);
        if (decodedOnce && decodedOnce !== rawParam) {
          candidates.push(decodedOnce);
        }
      } catch {
        // Ignore malformed percent encoding
      }
    }

    const lookupUrls = new Set();
    candidates.forEach((c) => {
      lookupUrls.add(c);
      const canon = canonicalizeUrl(c);
      if (canon) lookupUrls.add(canon);
    });

    // 1. Recent cache
    let article = null;
    for (const urlCandidate of lookupUrls) {
      article = NewsAPI.findRecentArticle(urlCandidate);
      if (article) break;
    }

    // 2. SavedNews
    if (!article) {
      const urlList = [...lookupUrls];
      const savedDoc = await SavedNews.findOne({
        $or: [{ Url: { $in: urlList } }, { NewsID: { $in: urlList } }],
      }).lean();
      if (savedDoc) {
        article = {
          title: savedDoc.Title,
          description: savedDoc.Description,
          content: savedDoc.Description,
          urlToImage: savedDoc.Image,
          source: { name: savedDoc.Source },
          author: "",
          url: savedDoc.Url,
          publishedAt: savedDoc.PublishedAt,
          category: savedDoc.Category,
        };
      }
    }

    // 3. Upstream legacy fetch (last resort, short timeout)
    if (!article) {
      try {
        const news = await Promise.race([
          NewsAPI.fetchLegacyNews({
            q: "movie OR film OR television OR anime OR gaming",
            pageSize: 40,
          }),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Upstream detail timeout")), 4000),
          ),
        ]);

        if (Array.isArray(news?.articles)) {
          article = news.articles.find(
            (item) =>
              lookupUrls.has(item.url) ||
              lookupUrls.has(canonicalizeUrl(item.url)),
          );
        }
      } catch (apiErr) {
        console.warn("NewsAPI detail search error:", apiErr.message);
      }
    }

    if (!article) {
      return res.status(404).json({
        success: false,
        message: "Article not found",
      });
    }

    const impact = getImpact(article.title);
    const category =
      article.classifiedCategory ||
      classifyArticle({
        title: article.title,
        description: article.description,
        categories: article.categories,
        feedHint: article.feedCategory || article.category,
      });

    res.status(200).json({
      success: true,
      article: {
        title: article.title,
        description: article.description,
        content: article.content,
        image: sanitizeImageUrl(article.image || article.urlToImage, category),
        source: article.source?.name || article.source,
        author: article.author,
        url: canonicalizeUrl(article.url) || article.url,
        publishedAt: article.publishedAt,
        category,
        impact,
      },
    });
  } catch (error) {
    console.error("NEWS DETAIL ERROR:", error);
    res.status(500).json({
      success: false,
      message: "An error occurred while fetching news details",
    });
  }
};

function getImpact(title = "") {
  const lower = title.toLowerCase();

  if (
    lower.includes("cancelled") ||
    lower.includes("shutdown") ||
    lower.includes("acquired")
  ) {
    return "Breaking";
  }

  if (
    lower.includes("announced") ||
    lower.includes("confirmed") ||
    lower.includes("official")
  ) {
    return "Major";
  }

  if (
    lower.includes("trailer") ||
    lower.includes("teaser") ||
    lower.includes("first look")
  ) {
    return "Medium";
  }

  return "Minor";
}

exports.ToggleNewsReaction = async (req, res) => {
  try {
    const { newsId, reactionType } = req.body;
    const userId = req.user?._id;
    const canonicalNewsId = canonicalizeUrl(newsId) || String(newsId || "").trim();

    if (!canonicalNewsId || !reactionType || !VALID_REACTION_TYPES.has(reactionType)) {
      return res
        .status(400)
        .json({ message: "Valid newsId and reactionType are required" });
    }

    const removedSame = await NewsReaction.findOneAndDelete({
      NewsID: canonicalNewsId,
      User: userId,
      ReactionType: reactionType,
    });

    if (removedSame) {
      return res.status(200).json({
        success: true,
        message: "Reaction removed",
      });
    }

    try {
      const updated = await NewsReaction.findOneAndUpdate(
        { NewsID: canonicalNewsId, User: userId },
        { $set: { ReactionType: reactionType } },
        { new: true, upsert: true, setDefaultsOnInsert: true },
      );

      return res.status(200).json({
        success: true,
        message: updated ? "Reaction updated" : "Reaction added",
      });
    } catch (err) {
      if (err?.code === 11000) {
        await NewsReaction.findOneAndUpdate(
          { NewsID: canonicalNewsId, User: userId },
          { $set: { ReactionType: reactionType } },
        );
        return res.status(200).json({
          success: true,
          message: "Reaction updated",
        });
      }
      throw err;
    }
  } catch (error) {
    console.error("ToggleNewsReaction error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

exports.getNewsReactions = async (req, res) => {
  try {
    const { newsId } = req.params;
    const canonicalNewsId = canonicalizeUrl(newsId) || String(newsId || "").trim();

    if (!canonicalNewsId) {
      return res.status(400).json({ message: "newsId is required" });
    }

    const reactions = await NewsReaction.find({ NewsID: canonicalNewsId }).lean();

    const result = {
      like: 0,
      hype: 0,
      shocked: 0,
      sad: 0,
      userReaction: null,
    };

    reactions.forEach((reaction) => {
      if (VALID_REACTION_TYPES.has(reaction.ReactionType)) {
        result[reaction.ReactionType]++;
      }

      const userId = req.user?._id;
      if (userId && reaction.User && reaction.User.toString() === userId.toString()) {
        result.userReaction = reaction.ReactionType;
      }
    });

    res.status(200).json({
      success: true,
      reactions: result,
    });
  } catch (error) {
    console.error("getNewsReactions error:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

exports.ToggleSaveNews = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      NewsID,
      Title,
      Description,
      Image,
      Source,
      Url,
      PublishedAt,
      Category,
    } = req.body;

    const canonicalUrl = canonicalizeUrl(Url || NewsID);
    const canonicalNewsId = canonicalizeUrl(NewsID || Url);

    if (!canonicalNewsId || !String(Title || "").trim() || !canonicalUrl) {
      return res.status(400).json({
        message: "Valid NewsID, Title, and http(s) Url are required",
      });
    }

    const removed = await SavedNews.findOneAndDelete({
      User: userId,
      NewsID: canonicalNewsId,
    });

    if (removed) {
      return res.json({
        saved: false,
        message: "Removed from saved",
      });
    }

    try {
      await SavedNews.create({
        User: userId,
        NewsID: canonicalNewsId,
        Title: String(Title).trim(),
        Description: Description || "",
        Image: sanitizeImageUrl(Image, Category),
        Source: Source || "",
        Url: canonicalUrl,
        PublishedAt,
        Category: Category || "movie",
      });
    } catch (err) {
      if (err?.code === 11000) {
        return res.json({
          saved: true,
          message: "Saved successfully",
        });
      }
      throw err;
    }

    res.json({
      saved: true,
      message: "Saved successfully",
    });
  } catch (error) {
    console.error("SAVE ERROR:", error);
    res.status(500).json({
      message: "Failed to toggle saved news",
    });
  }
};

exports.GetSavedNews = async (req, res) => {
  try {
    const savedNews = await SavedNews.find({
      User: req.user._id,
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json(savedNews);
  } catch (error) {
    console.error("GET SAVED NEWS ERROR:", error);
    res.status(500).json({
      message: "Failed to fetch saved news",
    });
  }
};

exports.CheckSavedNews = async (req, res) => {
  try {
    const rawId = req.params.NewsID;
    const canonId = canonicalizeUrl(rawId) || rawId;

    const saved = await SavedNews.exists({
      User: req.user._id,
      NewsID: { $in: [rawId, canonId] },
    });

    res.json({
      saved: !!saved,
    });
  } catch (error) {
    console.error("CHECK SAVED NEWS ERROR:", error);
    res.status(500).json({
      message: "Failed to check saved status",
    });
  }
};

exports.addView = async (req, res) => {
  try {
    const { NewsID } = req.body;
    const userId = req.user._id;
    const canonicalNewsId = canonicalizeUrl(NewsID) || String(NewsID || "").trim();

    if (!canonicalNewsId) {
      return res.status(400).json({
        message: "NewsID required",
      });
    }

    await NewsView.findOneAndUpdate(
      {
        NewsID: canonicalNewsId,
        User: userId,
      },
      {
        $setOnInsert: {
          NewsID: canonicalNewsId,
          User: userId,
        },
      },
      {
        upsert: true,
        new: true,
      },
    );

    const totalViews = await NewsView.countDocuments({
      NewsID: canonicalNewsId,
    });

    res.json({
      success: true,
      views: totalViews,
    });
  } catch (error) {
    console.error("ADD VIEW ERROR:", error);
    res.status(500).json({
      message: "Failed to record view",
    });
  }
};

exports.getViews = async (req, res) => {
  try {
    const rawId = req.params.NewsID;
    const canonicalNewsId = canonicalizeUrl(rawId) || String(rawId || "").trim();

    const views = await NewsView.countDocuments({
      NewsID: canonicalNewsId,
    });

    res.json({
      views,
    });
  } catch (error) {
    console.error("getViews error:", error);
    res.status(500).json({
      message: "Internal server error",
    });
  }
};

const FRANCHISE_ALIAS_MAP = {
  "marvel cinematic universe": [
    "marvel",
    "marvel studios",
    "mcu",
    "avengers",
    "spider-man",
    "iron man",
    "captain america",
    "thor",
    "black panther",
    "x-men",
    "deadpool",
    "fantastic four",
    "daredevil",
    "loki",
  ],
  "star wars": [
    "star wars",
    "jedi",
    "sith",
    "mandalorian",
    "andor",
    "ahsoka",
    "obi-wan",
    "skywalker",
  ],
  "dc universe": [
    "dc",
    "dcu",
    "dceu",
    "batman",
    "superman",
    "joker",
    "justice league",
    "wonder woman",
    "aquaman",
    "peacemaker",
    "james gunn",
  ],
  "harry potter": [
    "harry potter",
    "wizarding world",
    "hogwarts",
    "fantastic beasts",
    "voldemort",
  ],
  "lord of the rings": [
    "lord of the rings",
    "lotr",
    "middle-earth",
    "rings of power",
    "hobbit",
    "gandalf",
  ],
  "fast & furious": ["fast & furious", "fast and furious", "dom toretto"],
  "john wick": ["john wick", "ballerina"],
  "james bond": ["james bond", "007"],
  monsterverse: ["monsterverse", "godzilla"],
  dune: ["dune", "arrakis", "paul atreides"],
  "one piece": ["one piece", "luffy", "straw hat"],
  naruto: ["naruto", "boruto", "shippuden"],
  "demon slayer": ["demon slayer", "kimetsu no yaiba", "tanjiro"],
  "attack on titan": ["attack on titan", "shingeki no kyojin", "eren"],
  "jujutsu kaisen": ["jujutsu kaisen", "gojo", "sukuna"],
  "dragon ball": ["dragon ball", "goku", "vegeta", "daima"],
  "studio ghibli": ["studio ghibli", "ghibli", "miyazaki"],
  pokemon: ["pokemon", "pokémon", "pikachu"],
  zelda: ["zelda", "hyrule"],
  mario: ["super mario", "mario"],
  witcher: ["witcher", "geralt"],
  "stranger things": ["stranger things", "hawkins", "upside down"],
  "game of thrones": [
    "game of thrones",
    "house of the dragon",
    "westeros",
    "targaryen",
  ],
};

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "into",
  "over",
  "part",
  "season",
  "movie",
  "series",
  "episode",
  "story",
  "last",
  "next",
  "home",
  "life",
  "love",
  "time",
  "good",
  "best",
]);

const buildWordBoundaryRegex = (term = "") => {
  const cleaned = String(term).trim();
  if (!cleaned) return null;
  return new RegExp(`\\b${escapeRegex(cleaned)}\\b`, "i");
};

const interleaveRoundRobin = (articles = []) => {
  const buckets = {
    movie: [],
    show: [],
    anime: [],
    game: [],
  };

  const sorted = [...articles].sort(
    (a, b) => new Date(b.publishedAt || 0) - new Date(a.publishedAt || 0),
  );

  sorted.forEach((article) => {
    const cat = article.classifiedCategory || "movie";
    if (buckets[cat]) {
      buckets[cat].push(article);
    } else {
      buckets.movie.push(article);
    }
  });

  const order = ["movie", "show", "anime", "game"];
  const result = [];
  let added = true;

  while (added) {
    added = false;
    for (const cat of order) {
      if (buckets[cat].length > 0) {
        result.push(buckets[cat].shift());
        added = true;
      }
    }
  }

  return result;
};

const FOR_YOU_CACHE_TTL_MS = 5 * 60 * 1000;
const TEN_MINUTES_MS = 10 * 60 * 1000;
const forYouCache = new Map();

const getTokenSet = (str = "") =>
  new Set(
    String(str)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2),
  );

const matchFranchiseAliases = (franchiseName = "", franchiseSlug = "") => {
  const cleanName = String(franchiseName || "").trim().toLowerCase();
  const cleanSlug = String(franchiseSlug || "")
    .replace(/-/g, " ")
    .trim()
    .toLowerCase();

  if (cleanName.length < 3 && cleanSlug.length < 3) {
    return [];
  }

  const nameTokens = getTokenSet(`${cleanName} ${cleanSlug}`);
  const matchedAliases = new Set();

  for (const [key, aliases] of Object.entries(FRANCHISE_ALIAS_MAP)) {
    const keyTokens = getTokenSet(key);
    const allKeyTokensMatch =
      keyTokens.size > 0 && [...keyTokens].every((t) => nameTokens.has(t));
    const aliasMatch = aliases.some((alias) => {
      const aliasLower = alias.toLowerCase();
      if (aliasLower === cleanName || aliasLower === cleanSlug) return true;
      const aliasTokens = getTokenSet(aliasLower);
      return (
        aliasTokens.size > 0 &&
        [...aliasTokens].every((t) => nameTokens.has(t))
      );
    });

    if (allKeyTokensMatch || aliasMatch) {
      aliases.forEach((a) => matchedAliases.add(a));
    }
  }

  return [...matchedAliases];
};

exports.getForYouNews = async (req, res) => {
  try {
    res.set("Cache-Control", "private, no-store");

    const { search = "", page = 1 } = req.query;
    const safePage = Math.max(parseInt(page, 10) || 1, 1);
    const pageSize = 20;
    const userId = req.user?._id || null;
    const cacheKey = `${userId ? userId.toString() : "guest"}::${String(search || "").trim().toLowerCase()}`;

    const cached = forYouCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < FOR_YOU_CACHE_TTL_MS) {
      const start = (safePage - 1) * pageSize;
      const paged = cached.orderedCandidates.slice(start, start + pageSize);
      const articles = await decorateArticles(paged, safePage);
      return res.status(200).json({
        success: true,
        page: safePage,
        totalResults: articles.length,
        hasMore: start + articles.length < cached.orderedCandidates.length,
        personalized: cached.hasInterests,
        articles,
      });
    }

    let rawData;
    try {
      rawData = await NewsAPI.fetchPublisherFeeds({
        categoryHint: "all",
        searchTerm: search,
        page: 1,
        pageSize: 200,
      });
    } catch (err) {
      console.warn("Publisher feeds error in getForYouNews:", err.message);
    }

    if (!rawData?.articles?.length) {
      rawData = await NewsAPI.fetchLegacyNews({
        q: search || "movie OR film OR television OR anime OR gaming",
        searchTerm: search,
        categoryHint: "all",
        page: 1,
        pageSize: 40,
      });
    }

    const candidates = (rawData?.articles || [])
      .filter(
        (article) =>
          article &&
          article.title &&
          article.title !== "[Removed]" &&
          canonicalizeUrl(article.url),
      )
      .map((article) => {
        const classifiedCategory =
          article.classifiedCategory ||
          classifyArticle({
            title: article.title,
            description: article.description,
            categories: article.categories,
            feedHint: article.feedCategory || article.category,
          });
        return {
          ...article,
          classifiedCategory,
        };
      });

    // Each entry: { fullRegex, baseRegex, isShortSingleWord }
    const watchlistMatchers = [];
    const franchiseRegexes = [];

    if (userId) {
      const [watchlistItems, followedFranchises] = await Promise.all([
        WatchHubWatchlist.find({ user: userId })
          .select("title")
          .sort({ updatedAt: -1, addedAt: -1 })
          .limit(200)
          .lean(),
        FranchiseFollow.find({ user: userId })
          .populate("franchise", "name slug keywords")
          .lean(),
      ]);

      const seenWatchlistKeys = new Set();
      watchlistItems.forEach((item) => {
        const fullTitle = String(item?.title || "").trim();
        const lowerFull = fullTitle.toLowerCase();
        if (
          fullTitle.length < 4 ||
          STOP_WORDS.has(lowerFull) ||
          seenWatchlistKeys.has(lowerFull)
        ) {
          return;
        }
        seenWatchlistKeys.add(lowerFull);

        const isSingleWord = !/\s/.test(fullTitle);
        const isShortSingleWord = isSingleWord && fullTitle.length <= 6;
        const fullRegex = buildWordBoundaryRegex(fullTitle);

        let baseRegex = null;
        if (fullTitle.includes(":") || fullTitle.includes(" - ")) {
          const basePart = fullTitle.split(/:|\s-\s/)[0].trim();
          const lowerBase = basePart.toLowerCase();
          if (
            basePart.length >= 4 &&
            !STOP_WORDS.has(lowerBase) &&
            lowerBase !== lowerFull
          ) {
            baseRegex = buildWordBoundaryRegex(basePart);
          }
        }

        if (fullRegex || baseRegex) {
          watchlistMatchers.push({
            fullRegex,
            baseRegex,
            isShortSingleWord,
          });
        }
      });

      const seenFranchiseTerms = new Set();
      followedFranchises.forEach((entry) => {
        const franchise = entry?.franchise;
        if (!franchise) return;

        const name = String(franchise.name || "").trim();
        const slug = String(franchise.slug || "").replace(/-/g, " ").trim();
        if (name.length < 3 && slug.length < 3) return;

        const aliases = matchFranchiseAliases(name, slug);
        const terms = new Set([
          ...(name.length >= 3 ? [name] : []),
          ...(slug.length >= 3 ? [slug] : []),
          ...(franchise.keywords || []),
          ...aliases,
        ]);

        terms.forEach((term) => {
          const clean = String(term || "").trim();
          const lower = clean.toLowerCase();
          if (clean.length >= 2 && !seenFranchiseTerms.has(lower)) {
            seenFranchiseTerms.add(lower);
            const re = buildWordBoundaryRegex(clean);
            if (re) franchiseRegexes.push(re);
          }
        });
      });
    }

    const hasInterests =
      watchlistMatchers.length > 0 || franchiseRegexes.length > 0;
    const bucketedNowMs =
      Math.floor(Date.now() / TEN_MINUTES_MS) * TEN_MINUTES_MS;

    let orderedCandidates = [];

    if (hasInterests) {
      const scored = candidates.map((article) => {
        const titleText = String(article.title || "");
        const descText = String(article.description || "");
        let interestScore = 0;

        for (const matcher of watchlistMatchers) {
          let itemScore = 0;
          if (matcher.isShortSingleWord) {
            // Single-word titles <= 6 chars match in title only at half weight
            if (matcher.fullRegex?.test(titleText)) {
              itemScore = 2.5;
            }
          } else {
            let fullScore = 0;
            if (matcher.fullRegex?.test(titleText)) fullScore = 5;
            else if (matcher.fullRegex?.test(descText)) fullScore = 2;

            let baseScore = 0;
            if (matcher.baseRegex?.test(titleText)) baseScore = 5;
            else if (matcher.baseRegex?.test(descText)) baseScore = 2;

            itemScore = Math.max(fullScore, baseScore);
          }
          interestScore += itemScore;
        }

        for (const regex of franchiseRegexes) {
          if (regex.test(titleText) || regex.test(descText)) {
            interestScore += 4;
            break;
          }
        }

        interestScore = Math.min(interestScore, 12);

        const publishedMs = new Date(article.publishedAt || 0).getTime();
        const ageHours = Number.isFinite(publishedMs)
          ? Math.max(0, (bucketedNowMs - publishedMs) / (1000 * 60 * 60))
          : 72;
        const recencyBonus = Math.max(0, 3 * (1 - ageHours / 72));

        return {
          article,
          interestScore,
          totalScore: interestScore + recencyBonus,
        };
      });

      const personalized = scored
        .filter((item) => item.interestScore > 0)
        .sort((a, b) => {
          if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
          return (
            new Date(b.article.publishedAt || 0) -
            new Date(a.article.publishedAt || 0)
          );
        })
        .map((item) => item.article);

      const discoveryPool = interleaveRoundRobin(
        scored
          .filter((item) => item.interestScore === 0)
          .map((item) => item.article),
      );

      if (personalized.length === 0) {
        orderedCandidates = interleaveRoundRobin(candidates);
      } else {
        let pIdx = 0;
        let dIdx = 0;
        const totalCount = personalized.length + discoveryPool.length;
        for (let slot = 0; slot < totalCount; slot++) {
          const isDiscoverySlot = (slot + 1) % 4 === 0;
          if (isDiscoverySlot && dIdx < discoveryPool.length) {
            orderedCandidates.push(discoveryPool[dIdx++]);
          } else if (pIdx < personalized.length) {
            orderedCandidates.push(personalized[pIdx++]);
          } else if (dIdx < discoveryPool.length) {
            orderedCandidates.push(discoveryPool[dIdx++]);
          }
        }
      }
    } else {
      orderedCandidates = interleaveRoundRobin(candidates);
    }

    forYouCache.set(cacheKey, {
      timestamp: Date.now(),
      orderedCandidates,
      hasInterests,
    });
    while (forYouCache.size > 200) {
      forYouCache.delete(forYouCache.keys().next().value);
    }

    const start = (safePage - 1) * pageSize;
    const paged = orderedCandidates.slice(start, start + pageSize);
    const articles = await decorateArticles(paged, safePage);

    res.status(200).json({
      success: true,
      page: safePage,
      totalResults: articles.length,
      hasMore: start + articles.length < orderedCandidates.length,
      personalized: hasInterests,
      articles,
    });
  } catch (error) {
    console.error("FOR YOU NEWS ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch personalized news",
    });
  }
};
