// Award lists: Most Awarded, Award Winning and Hidden Gems.
const { fetchFromTMDB } = require("./tmdbService");
const { addWatchHubRatings } = require("../utils/watchHubRating");

const DAY = 24 * 60 * 60 * 1000;
const cache = new Map();

// Award counts for many titles in one request. P4947 = TMDB movie id, P4983 = TV id.
async function countAwards(kind, ids) {
  if (!ids.length) return new Map();
  const property = kind === "movie" ? "P4947" : "P4983";
  const query = `SELECT ?tmdb (COUNT(DISTINCT ?w) AS ?wins)
      (COUNT(DISTINCT ?n) AS ?noms) (COUNT(DISTINCT ?o) AS ?oscars) WHERE {
    VALUES ?tmdb { ${ids.map((id) => `"${id}"`).join(" ")} }
    ?item wdt:${property} ?tmdb .
    OPTIONAL {
      ?item wdt:P166 ?w .
      OPTIONAL {
        ?w rdfs:label ?label .
        FILTER(LANG(?label) = "en" && STRSTARTS(?label, "Academy Award"))
        BIND(?w AS ?o)
      }
    }
    OPTIONAL { ?item wdt:P1411 ?n . }
  } GROUP BY ?tmdb`;
  const res = await fetch("https://query.wikidata.org/sparql", {
    method: "POST",
    headers: {
      Accept: "application/sparql-results+json",
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": "WatchHub/1.0 (https://github.com/Anshsh713/WatchHub)",
    },
    body: new URLSearchParams({ query }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Wikidata error ${res.status}`);
  const rows = (await res.json()).results.bindings;
  return new Map(
    rows.map((r) => [
      r.tmdb.value,
      { wins: Number(r.wins.value), noms: Number(r.noms.value), oscars: Number(r.oscars.value) },
    ]),
  );
}

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const summary = ({ oscars, wins, noms }) =>
  [oscars && plural(oscars, "Oscar"), plural(wins, "win"), plural(noms, "nomination")]
    .filter(Boolean)
    .join(" · ");

async function loadPool(kind, name, filters) {
  const key = `${kind}-${name}-${JSON.stringify(filters)}`;
  const saved = cache.get(key);
  if (saved && Date.now() - saved.time < DAY) return saved.items;

  const pages = await Promise.all(
    [1, 2, 3, 4, 5].map((page) =>
      fetchFromTMDB(`/discover/${kind}`, { page, include_adult: false, ...filters }),
    ),
  );
  const unique = new Map(pages.flatMap((p) => p.results || []).map((i) => [i.id, i]));
  const found = [...unique.values()].filter((i) => i.poster_path);
  const awards = await countAwards(kind, found.map((i) => i.id));
  const items = found
    .filter((i) => awards.get(String(i.id))?.wins > 0)
    .map((i) => {
      const a = awards.get(String(i.id));
      const awardText = `${summary(a)} listed`;
      return {
        ...i,
        media_type: kind,
        release_date: i.release_date || i.first_air_date || null,
        awards: a,
        awardText,
        becauseOf: `Because it has ${summary(a)}`,
      };
    });
  cache.set(key, { time: Date.now(), items });
  return items;
}

const FILTERS = {
  most: { sort_by: "vote_count.desc" },
  awards: { sort_by: "vote_average.desc", "vote_average.gte": 7.3, "vote_count.gte": 500 },
  gems: {
    sort_by: "vote_average.desc",
    "vote_average.gte": 7,
    "vote_count.gte": 80,
    "vote_count.lte": 3000,
    without_genres: "99,10770", // no documentaries or TV movies
  },
};

const byWins = (a, b) => b.awards.wins - a.awards.wins || b.awards.oscars - a.awards.oscars;
const byOscars = (a, b) => b.awards.oscars - a.awards.oscars || byWins(a, b);

async function getAwardList(name, { mediaType = "all", page = 1, country } = {}) {
  const anime = mediaType === "anime";
  const kinds = mediaType === "movie" || mediaType === "tv" ? [mediaType] : ["movie", "tv"];
  const filters = {
    ...FILTERS[name],
    ...(anime ? { with_genres: "16", with_original_language: "ja" } : {}),
    ...(/^[A-Z]{2}$/.test(country || "") ? { with_origin_country: country } : {}),
  };
  const pools = await Promise.all(kinds.map((kind) => loadPool(kind, name, filters)));
  const all = pools.flat().sort(name === "gems" ? byOscars : byWins);
  const start = (Math.max(Number(page) || 1, 1) - 1) * 20;
  return addWatchHubRatings(all.slice(start, start + 20));
}

module.exports = { getAwardList };
