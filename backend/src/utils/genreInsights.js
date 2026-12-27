// Shared genre logic for the Vibe Chart and Explore > Genres.

const NAMES = {
  28: "Action",
  12: "Adventure",
  16: "Animation",
  35: "Comedy",
  80: "Crime",
  99: "Documentary",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Science Fiction",
  53: "Thriller",
  10752: "War",
  37: "Western",
};

// TMDB's TV lists use combined genres; split them into movie-style ones.
const TV_SPLIT = { 10759: [28, 12], 10765: [878, 14], 10768: [10752] };
const MOVIE_TO_TV = {
  28: 10759,
  12: 10759,
  878: 10765,
  14: 10765,
  10752: 10768,
};
// Genres TV does not have at all: matched through keywords instead.
const TV_KEYWORD_ONLY = {
  27: "horror",
  53: "thriller",
  10749: "romance",
  36: "history",
  10402: "music",
};
const MOVIE_ONLY = new Set(Object.keys(NAMES).map(Number));
const TV_NATIVE = new Set([16, 35, 80, 99, 18, 10751, 9648, 37]);

const KEYWORD_HINTS = {
  28: /\b(martial arts|fight|battle|superhero|assassin|sword)/,
  12: /\b(quest|journey|expedition|treasure|adventure)/,
  35: /\b(comedy|parody|satire|slapstick|sitcom)/,
  80: /\b(crime|murder|gangster|heist|mafia|detective|police)/,
  18: /\b(coming of age|tragedy|family relationships|grief)/,
  14: /\b(magic|fantasy|isekai|mythology|witch|dragon|demon)/,
  27: /\b(horror|zombie|haunt|ghost|gore|slasher|vampire)/,
  9648: /\b(mystery|investigation|whodunit|disappearance)/,
  10749: /\b(romance|romantic|love)/,
  878: /\b(space|alien|robot|time travel|dystopia|cyberpunk|mecha|artificial intelligence)/,
  53: /\b(thriller|suspense|psychological|conspiracy|serial killer)/,
  10752: /\b(war|military|soldier)\b/,
};

function buildVibeChart({ genres = [], keywords = [], related = [] }) {
  const scores = new Map();
  const add = (id, points) => scores.set(id, (scores.get(id) || 0) + points);
  const split = (id) => TV_SPLIT[id] || [id];

  // 1. The title's own genres matter most (earlier ones slightly more).
  genres.forEach((genre, index) => {
    const ids = split(genre.id);
    ids.forEach((id) => add(id, Math.max(10 - index * 1.5, 5) / ids.length));
  });

  // 2. Story keywords (max 3 hits per genre).
  const names = keywords.map((k) => String(k.name || "").toLowerCase());
  Object.entries(KEYWORD_HINTS).forEach(([id, pattern]) => {
    const hits = names.filter((name) => pattern.test(name)).length;
    if (hits) add(Number(id), Math.min(hits, 3) * 2.5);
  });

  // 3. Related titles only strengthen genres already found.
  related.forEach((item) => {
    new Set((item.genre_ids || []).flatMap(split)).forEach((id) => {
      if (scores.has(id)) add(id, 4 / related.length);
    });
  });

  // "Animation" is a format, not a mood, so it should not dominate anime.
  if (scores.has(16) && scores.size > 1) scores.set(16, scores.get(16) * 0.3);

  const top = [...scores]
    .filter(([id]) => NAMES[id])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const total = top.reduce((sum, [, score]) => sum + score, 0);
  if (!total) return [];

  // Round so the chart always adds up to exactly 100.
  const parts = top.map(([id, score]) => ({
    name: NAMES[id],
    exact: (score / total) * 100,
  }));
  parts.forEach((p) => (p.percent = Math.floor(p.exact)));
  let left = 100 - parts.reduce((sum, p) => sum + p.percent, 0);
  [...parts]
    .sort((a, b) => (b.exact % 1) - (a.exact % 1))
    .forEach((p) => left-- > 0 && (p.percent += 1));
  return parts.map(({ name, percent }) => ({ name, percent }));
}

// Pairs that look alike: keep each page distinct from its partner.
const PARTNER = { 28: 12, 12: 28, 878: 14, 14: 878 };
const PAIR_KEYWORDS = {
  28: ["martial arts", "superhero", "assassin", "battle", "fight"],
  12: ["adventure", "quest", "journey", "treasure hunt", "expedition"],
  878: ["space", "alien", "robot", "time travel", "dystopia", "cyberpunk"],
  14: ["magic", "witch", "dragon", "mythology", "isekai", "sword and sorcery"],
};
const keywordCache = new Map();

async function keywordId(word, fetchFromTMDB) {
  if (!keywordCache.has(word)) {
    const data = await fetchFromTMDB("/search/keyword", { query: word });
    const match = (data.results || []).find(
      (k) => k.name.toLowerCase() === word,
    );
    keywordCache.set(word, match?.id || null);
  }
  return keywordCache.get(word);
}

async function keywordList(genreId, fetchFromTMDB) {
  const ids = await Promise.all(
    PAIR_KEYWORDS[genreId].map((word) => keywordId(word, fetchFromTMDB)),
  );
  return ids.filter(Boolean).join("|"); // "|" means any of these
}

// Returns discover params for one genre, or null if that type cannot have it.
async function genreParams(type, genreId, fetchFromTMDB) {
  const id = Number(genreId);
  if (type === "movie") {
    const movieId =
      TV_SPLIT[id]?.join("|") || (MOVIE_ONLY.has(id) ? String(id) : null);
    if (!movieId) return null;
    return PARTNER[id]
      ? { with_genres: movieId, without_genres: String(PARTNER[id]) }
      : { with_genres: movieId };
  }
  if (PARTNER[id]) {
    const wanted = await keywordList(id, fetchFromTMDB);
    if (!wanted) return null;
    return {
      with_genres: String(MOVIE_TO_TV[id]),
      with_keywords: wanted,
      without_keywords: await keywordList(PARTNER[id], fetchFromTMDB),
    };
  }
  if (MOVIE_TO_TV[id]) return { with_genres: String(MOVIE_TO_TV[id]) };
  if (TV_KEYWORD_ONLY[id]) {
    const word = TV_KEYWORD_ONLY[id];
    const match = await keywordId(word, fetchFromTMDB);
    return match ? { with_keywords: String(match) } : null;
  }
  const isTvId = TV_NATIVE.has(id) || TV_SPLIT[id] || id >= 10762;
  return isTvId ? { with_genres: String(id) } : null;
}

module.exports = { buildVibeChart, genreParams, TV_SPLIT };
