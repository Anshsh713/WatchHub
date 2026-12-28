// Top Rated: WatchHub reviews first, then TMDB top rated to fill the row.
const MediaReview = require("../models/reviews/mediaReviews");
const { fetchFromTMDB } = require("./tmdbService");
const { normalizeRatingId } = require("../utils/ratingConfig");
const { addWatchHubRatings } = require("../utils/watchHubRating");

const ROW = 20;

async function rankReviews(mediaType) {
  const match = mediaType === "all" ? {} : { MediaType: mediaType };
  const rows = await MediaReview.aggregate([
    { $match: match },
    { $group: { _id: { id: "$MediaID", type: "$MediaType", rating: "$rating" }, count: { $sum: 1 } } },
  ]);
  const titles = new Map();
  rows.forEach(({ _id, count }) => {
    const value = normalizeRatingId(_id.rating);
    if (value === null) return;
    // Merge season-specific reviews (e.g. "70523-s1") into their base title ID.
    const id = String(_id.id).replace(/-s\d+$/i, "");
    if (!/^\d+$/.test(id)) return;
    const key = `${_id.type}-${id}`;
    const t = titles.get(key) || { id, type: _id.type, total: 0, sum: 0 };
    t.total += count;
    t.sum += value * count;
    titles.set(key, t);
  });
  // Scale is 1-4. Three neutral votes stop a single review from topping the list.
  return [...titles.values()]
    .map((t) => ({ ...t, score: (t.sum + 2.5 * 3) / (t.total + 3) }))
    .filter((t) => t.sum / t.total >= 3)
    .sort((a, b) => b.score - a.score || b.total - a.total)
    .slice(0, ROW);
}

async function details({ id, type, total }) {
  // Anime can be a show or a film, so only accept a Japanese animation match.
  for (const kind of type === "anime" ? ["tv", "movie"] : [type]) {
    try {
      const d = await fetchFromTMDB(`/${kind}/${id}`);
      const isAnime = d.original_language === "ja" && d.genres?.some((g) => g.id === 16);
      if (type === "anime" && !isAnime) continue;
      return {
        ...d,
        media_type: kind,
        release_date: d.release_date || d.first_air_date || null,
        becauseOf: `Because of ${total} WatchHub review${total === 1 ? "" : "s"}`,
      };
    } catch {
      // try the next kind
    }
  }
  return null;
}

async function getTopRated(mediaType = "all") {
  const seen = new Set();
  const ranked = (await Promise.all((await rankReviews(mediaType)).map(details))).filter((item) => {
    if (!item) return false;
    const key = `${item.media_type}-${item.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const anime = mediaType === "anime";
  const kinds = mediaType === "movie" || mediaType === "tv" ? [mediaType] : ["movie", "tv"];

  const lists = await Promise.all(
    kinds.map(async (kind) => {
      const data = await fetchFromTMDB(`/discover/${kind}`, {
        sort_by: "vote_average.desc",
        "vote_count.gte": anime ? 200 : 1000,
        ...(anime ? { with_genres: "16", with_original_language: "ja" } : {}),
      });
      return (data.results || []).map((i) => ({
        ...i,
        media_type: kind,
        release_date: i.release_date || i.first_air_date,
      }));
    }),
  );
  const filler = lists
    .flat()
    .sort((a, b) => b.vote_average - a.vote_average)
    .filter((i) => !seen.has(`${i.media_type}-${i.id}`));

  return addWatchHubRatings([...ranked, ...filler].slice(0, ROW));
}

module.exports = { getTopRated };
