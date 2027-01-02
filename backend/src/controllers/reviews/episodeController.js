const EpisodeRating = require("../../models/reviews/episodeRating");
const { fetchFromTMDB } = require("../../services/tmdbService");
const { normalizeRatingId } = require("../../utils/ratingConfig");
const { todayIn } = require("../../utils/today");

const HOUR = 60 * 60 * 1000;
const cache = new Map();

// Re-read hourly, so newly announced and aired episodes appear on their own.
async function seasonEpisodes(showId, season) {
  const key = `${showId}-${season}`;
  const saved = cache.get(key);
  if (saved && Date.now() - saved.time < HOUR) return saved.episodes;
  const data = await fetchFromTMDB(`/tv/${showId}/season/${season}`);
  const episodes = (data.episodes || []).map((e) => ({
    number: e.episode_number,
    name: e.name,
    airDate: e.air_date || null,
  }));
  cache.set(key, { time: Date.now(), episodes });
  return episodes;
}

const emptyStats = () => ({ total: 0, counts: { 1: 0, 2: 0, 3: 0, 4: 0 } });
const withPercent = ({ total, counts }) => ({
  total,
  counts,
  stats: Object.fromEntries(
    Object.entries(counts).map(([id, n]) => [id, total ? Math.round((n / total) * 100) : 0]),
  ),
});

const valid = (...values) => values.every((v) => /^\d+$/.test(v));

exports.getSeason = async (req, res) => {
  const { showId, season } = req.params;
  if (!valid(showId, season)) return res.status(400).json({ message: "Invalid season" });
  try {
    const match = { ShowID: showId, Season: Number(season) };
    const [episodes, rows, mine] = await Promise.all([
      seasonEpisodes(showId, season),
      EpisodeRating.aggregate([
        { $match: match },
        { $group: { _id: { episode: "$Episode", rating: "$rating" }, count: { $sum: 1 } } },
      ]),
      req.user ? EpisodeRating.find({ ...match, User: req.user._id }).lean() : [],
    ]);
    const stats = new Map();
    rows.forEach(({ _id, count }) => {
      const entry = stats.get(_id.episode) || emptyStats();
      entry.counts[_id.rating] += count;
      entry.total += count;
      stats.set(_id.episode, entry);
    });
    const own = new Map(mine.map((r) => [r.Episode, r.rating]));
    const today = todayIn(req.query.region);
    res.json(
      episodes.map((e) => ({
        ...e,
        aired: Boolean(e.airDate && e.airDate <= today),
        myRating: own.get(e.number) || null,
        ...withPercent(stats.get(e.number) || emptyStats()),
      })),
    );
  } catch (error) {
    console.error("Episode list error:", error.message);
    res.status(502).json({ message: "Failed to load episodes" });
  }
};

// body.rating = 1-4 saves it; null removes it.
exports.rate = async (req, res) => {
  const { showId, season, episode } = req.params;
  if (!valid(showId, season, episode)) return res.status(400).json({ message: "Invalid episode" });
  try {
    const found = (await seasonEpisodes(showId, season)).find((e) => e.number === Number(episode));
    if (!found?.airDate || found.airDate > todayIn(req.body.region)) {
      return res.status(400).json({ message: "This episode has not aired yet" });
    }
    const key = { ShowID: showId, Season: Number(season), Episode: Number(episode) };
    const mine = { ...key, User: req.user._id };
    let myRating = null;
    if (req.body.rating === null) {
      await EpisodeRating.deleteOne(mine);
    } else {
      myRating = Number(normalizeRatingId(req.body.rating));
      if (!myRating) return res.status(400).json({ message: "Invalid rating" });
      await EpisodeRating.updateOne(mine, { $set: { rating: myRating } }, { upsert: true });
    }
    const stats = emptyStats();
    const rows = await EpisodeRating.aggregate([
      { $match: key },
      { $group: { _id: "$rating", count: { $sum: 1 } } },
    ]);
    rows.forEach(({ _id, count }) => {
      stats.counts[_id] += count;
      stats.total += count;
    });
    res.json({ myRating, ...withPercent(stats) });
  } catch (error) {
    console.error("Episode rating error:", error.message);
    res.status(500).json({ message: "Failed to save rating" });
  }
};
