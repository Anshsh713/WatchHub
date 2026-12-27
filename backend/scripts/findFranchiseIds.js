require("dotenv").config({
  path: require("path").join(__dirname, "..", ".env"),
});

const { fetchFromTMDB } = require("../src/services/tmdbService");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function safeFetch(endpoint, params = {}, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fetchFromTMDB(endpoint, params);
    } catch (err) {
      const status = err.response?.status;
      if (status === 404) return null;
      if ((status === 429 || !status || status >= 500) && attempt < retries) {
        const retryAfter = Number(err.response?.headers?.["retry-after"]);
        const delayMs =
          status === 429 && Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 10000)
            : 500 * (attempt + 1);
        await sleep(delayMs);
        continue;
      }
      console.error(`  [ERR] ${endpoint} (${JSON.stringify(params)}): ${err.message}`);
      return null;
    }
  }
  return null;
}

async function inBatches(items, batchSize, worker) {
  const out = [];
  for (let i = 0; i < items.length; i += batchSize) {
    out.push(...(await Promise.all(items.slice(i, i + batchSize).map(worker))));
  }
  return out;
}

const yearOf = (item) =>
  (item?.release_date || item?.first_air_date || "").slice(0, 4) || "n/a";

const FRANCHISE_QUERIES = [
  {
    slug: "spiderman-universe",
    name: "Spider-Man Universe",
    terms: [
      "spider-man",
      "spider-verse",
      "venom",
      "madame web",
      "morbius",
      "kraven",
      "spectacular spider-man",
      "spider-man animated series",
    ],
  },
  {
    slug: "batman-universe",
    name: "Batman Universe",
    terms: [
      "batman",
      "dark knight",
      "batman begins",
      "lego batman",
      "batman animated series",
      "batman beyond",
      "batman 1966",
      "gotham",
      "pennyworth",
      "batwoman",
      "gotham knights",
      "harley quinn",
      "batman under the red hood",
      "batman mask of the phantasm",
      "batman the long halloween",
      "batman year one",
      "batman the dark knight returns",
      "batman assault on arkham",
      "batman the killing joke",
      "son of batman",
      "batman vs robin",
      "batman bad blood",
      "batman hush",
      "batman soul of the dragon",
      "batman ninja",
      "batman gotham by gaslight",
      "the batman vs dracula",
    ],
  },
  {
    slug: "dc-multiverse",
    name: "DC Extended Universe",
    terms: [
      "dc extended universe",
      "dceu",
      "dc films",
      "dc studios",
      "dc entertainment",
      "man of steel",
      "justice league",
      "wonder woman",
      "aquaman",
      "shazam",
      "suicide squad",
      "the suicide squad",
      "peacemaker",
      "creature commandos",
      "the penguin",
      "titans",
      "doom patrol",
      "blue beetle",
      "black adam",
      "joker",
      "superman 2025",
      "superman & lois",
      "the flash",
    ],
  },
  {
    slug: "fast-and-furious",
    name: "Fast & Furious Saga",
    terms: [
      "fast and furious",
      "hobbs & shaw",
      "spy racers",
      "fast x",
      "turbo-charged prelude",
      "los bandoleros",
      "tokyo drift",
    ],
  },
  {
    slug: "james-bond",
    name: "James Bond 007",
    terms: [
      "james bond",
      "007",
      "eon productions",
      "casino royale",
      "never say never again",
      "dr. no",
      "from russia with love",
      "goldfinger",
      "thunderball",
      "you only live twice",
      "on her majesty's secret service",
      "diamonds are forever",
      "live and let die",
      "the man with the golden gun",
      "the spy who loved me",
      "moonraker",
      "for your eyes only",
      "octopussy",
      "a view to a kill",
      "the living daylights",
      "licence to kill",
      "goldeneye",
      "tomorrow never dies",
      "the world is not enough",
      "die another day",
      "quantum of solace",
      "skyfall",
      "spectre",
      "no time to die",
    ],
  },
  {
    slug: "monsterverse",
    name: "MonsterVerse",
    terms: [
      "monsterverse",
      "godzilla",
      "king kong",
      "kong skull island",
      "godzilla king of the monsters",
      "godzilla vs kong",
      "godzilla x kong",
      "monarch legacy of monsters",
    ],
  },
  {
    slug: "transformers",
    name: "Transformers",
    terms: [
      "transformers",
      "the transformers the movie",
      "bumblebee",
      "transformers rise of the beasts",
      "transformers one",
      "beast wars transformers",
      "transformers armada",
      "transformers animated",
      "transformers prime",
      "transformers robots in disguise",
      "transformers rescue bots",
      "transformers cyberverse",
      "transformers war for cybertron",
      "transformers earthspark",
    ],
  },
];

async function searchFranchise(franchise) {
  console.log(`\n============================================================`);
  console.log(`FRANCHISE: ${franchise.name} (${franchise.slug})`);
  console.log(`============================================================`);

  const collections = new Map();
  const keywords = new Map();
  const companies = new Map();
  const tvs = new Map();
  const movies = new Map();

  for (const term of franchise.terms) {
    const [colRes, kwRes, compRes, tvRes, movRes] = await Promise.all([
      safeFetch("/search/collection", { query: term, include_adult: false }),
      safeFetch("/search/keyword", { query: term }),
      safeFetch("/search/company", { query: term }),
      safeFetch("/search/tv", { query: term, include_adult: false }),
      safeFetch("/search/movie", { query: term, include_adult: false }),
    ]);

    for (const c of (colRes?.results || []).slice(0, 5)) {
      if (!collections.has(c.id)) collections.set(c.id, c);
    }
    for (const k of (kwRes?.results || []).slice(0, 5)) {
      if (!keywords.has(k.id)) keywords.set(k.id, k);
    }
    for (const co of (compRes?.results || []).slice(0, 5)) {
      if (!companies.has(co.id)) companies.set(co.id, co);
    }
    for (const t of (tvRes?.results || []).slice(0, 5)) {
      if (!tvs.has(t.id)) tvs.set(t.id, t);
    }
    for (const m of (movRes?.results || []).slice(0, 5)) {
      if (!movies.has(m.id)) movies.set(m.id, m);
    }
  }

  console.log(`\n-- COLLECTIONS (${collections.size}) --`);
  for (const c of collections.values()) {
    console.log(`  id=${c.id} | name="${c.name}"`);
  }

  console.log(`\n-- KEYWORDS (${keywords.size}) --`);
  for (const k of keywords.values()) {
    console.log(`  id=${k.id} | name="${k.name}"`);
  }

  console.log(`\n-- COMPANIES (${companies.size}) --`);
  for (const co of companies.values()) {
    console.log(`  id=${co.id} | name="${co.name}" | country=${co.origin_country || "n/a"}`);
  }

  const sortedTvs = Array.from(tvs.values()).sort(
    (a, b) => (b.popularity || 0) - (a.popularity || 0),
  );
  console.log(`\n-- TV SHOWS (${sortedTvs.length}) --`);
  for (const t of sortedTvs) {
    console.log(
      `  id=${t.id} | name="${t.name}" | year=${yearOf(t)} | pop=${(t.popularity || 0).toFixed(1)}`,
    );
  }

  const sortedMovies = Array.from(movies.values()).sort(
    (a, b) => (b.popularity || 0) - (a.popularity || 0),
  );
  const movieDetails = await inBatches(sortedMovies, 6, async (m) => {
    const detail = await safeFetch(`/movie/${m.id}`);
    return { summary: m, detail };
  });

  console.log(`\n-- MOVIES (${movieDetails.length}) --`);
  for (const { summary, detail } of movieDetails) {
    const col = detail?.belongs_to_collection;
    const colStr = col ? `collection=${col.id} ("${col.name}")` : "collection=NONE";
    console.log(
      `  id=${summary.id} | title="${summary.title}" | year=${yearOf(summary)} | pop=${(summary.popularity || 0).toFixed(1)} | ${colStr}`,
    );
  }
}

async function main() {
  if (!process.env.Movies) {
    console.error("Missing TMDB API key in process.env.Movies");
    process.exit(1);
  }
  const filterSlug = process.argv[2];
  const targets = filterSlug
    ? FRANCHISE_QUERIES.filter((f) => f.slug === filterSlug)
    : FRANCHISE_QUERIES;

  for (const franchise of targets) {
    await searchFranchise(franchise);
  }
}

main().catch((err) => {
  console.error("findFranchiseIds failed:", err);
  process.exit(1);
});
