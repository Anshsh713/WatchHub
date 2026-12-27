const { fetchFromTMDB } = require("../../services/tmdbService");
const { fetchAwards } = require("../../services/wikidataService");

const cache = new Map();
const DAY = 24 * 60 * 60 * 1000;

exports.getAwards = async (req, res) => {
  const { id } = req.params;
  const type = req.query.tmdbType === "tv" ? "tv" : "movie";
  if (!/^\d+$/.test(id)) return res.status(400).json({ message: "Invalid id" });

  const key = `${type}-${id}`;
  const saved = cache.get(key);
  if (saved && Date.now() - saved.time < DAY) return res.json(saved.data);

  try {
    const ids = await fetchFromTMDB(`/${type}/${id}/external_ids`);
    const data = await fetchAwards(ids.wikidata_id);
    cache.set(key, { time: Date.now(), data });
    res.json(data);
  } catch (error) {
    console.error("Awards Error:", error.message);
    res.status(502).json({ message: "Failed to fetch awards" });
  }
};
