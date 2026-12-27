require("dotenv").config({
  path: require("path").join(__dirname, "..", ".env"),
});

const { fetchFromTMDB } = require("../src/services/tmdbService");
const { DEFAULT_FRANCHISES } = require("../src/controllers/franchise/franchiseController");

const yearOf = (item) =>
  (item.release_date || item.first_air_date || "").slice(0, 4) || "n/a";

const expectedNameHints = {
  "marvel-cinematic-universe": ["marvel", "mcu"],
  "star-wars-saga": ["star wars"],
  "harry-potter": ["harry potter", "fantastic beasts"],
  "lord-of-the-rings": ["lord of the rings", "hobbit"],
  "batman-universe": ["batman", "dark knight"],
  "dc-multiverse": ["dc", "superman", "steel", "justice", "wonder", "aquaman", "shazam", "suicide", "flash", "blue beetle", "joker", "peacemaker", "penguin", "creature"],
  "spiderman-universe": ["spider", "venom", "madame", "morbius", "kraven"],
  "fast-and-furious": ["fast", "furious", "hobbs", "shaw", "spy racers"],
  "james-bond": ["bond", "007"],
  "jurassic-park": ["jurassic"],
  "monsterverse": ["monster", "godzilla", "kong", "monarch"],
  "transformers": ["transformer"],
  "pirates-of-the-caribbean": ["pirates"],
  "avatar-saga": ["avatar"],
};

async function verifyId(type, id) {
  try {
    const item = await fetchFromTMDB(`/${type}/${id}`);
    const name =
      item.name || item.title || item.original_name || item.original_title || "";
    return {
      ok: Boolean(name),
      name,
      year: yearOf(item),
    };
  } catch (error) {
    return { ok: false, name: "", year: "", error: error.message };
  }
}

async function verifyDefaults() {
  for (const franchise of DEFAULT_FRANCHISES) {
    const sources = [
      ["collection", franchise.tmdbCollectionIds],
      ["legacy collection", franchise.tmdbCollectionId],
      ["keyword", franchise.tmdbKeywordIds],
      ["movie", franchise.tmdbMovieIds],
      ["tv", franchise.tmdbTvIds],
      ["company", franchise.tmdbCompanyId],
    ];
    console.log(`\n${franchise.slug}`);
    for (const [type, value] of sources) {
      const ids = Array.isArray(value) ? value : value != null ? [value] : [];
      for (const id of ids) {
        const endpointType =
          type === "legacy collection" ? "collection" : type;
        const result = await verifyId(endpointType, id);
        if (result.ok) {
          const hints = expectedNameHints[franchise.slug] || [];
          const unexpected =
            ["collection", "keyword", "company", "legacy collection"].includes(type) &&
            hints.length > 0 &&
            !hints.some((hint) =>
              result.name.toLowerCase().includes(hint.toLowerCase()),
            );
          console.log(
            `  ${unexpected ? "WARN unexpected name" : "OK"} ${franchise.slug} | ${type} | ${id} | ${result.name} (${result.year})`,
          );
        } else {
          console.log(
            `  ERROR ${franchise.slug} | ${type} | ${id} | ${result.error || "no name resolved"}`,
          );
        }
      }
    }
  }
}

async function searchNames(names) {
  for (const name of names) {
    console.log(`\n=== ${name} ===`);
    const searches = [
      ["collection", "/search/collection"],
      ["tv", "/search/tv"],
      ["movie", "/search/movie"],
      ["keyword", "/search/keyword"],
    ];
    for (const [type, endpoint] of searches) {
      try {
        const data = await fetchFromTMDB(endpoint, { query: name });
        console.log(type);
        for (const item of (data.results || []).slice(0, 5)) {
          const resolvedName =
            item.name || item.title || item.original_name || item.original_title || "";
          console.log(
            `  ${item.id} | ${resolvedName} | ${yearOf(item)} | popularity=${item.popularity ?? "n/a"}`,
          );
        }
      } catch (error) {
        console.log(`  ERROR ${type}: ${error.message}`);
      }
    }
  }
}

const args = process.argv.slice(2);
if (args[0]?.toLowerCase() === "search") {
  const names = args.slice(1);
  if (names.length === 0) {
    console.log("Usage: node scripts/verifyFranchiseIds.js search \"Name one\" \"Name two\"");
  } else {
    searchNames(names).catch((error) => {
      console.error(error);
      process.exit(1);
    });
  }
} else {
  verifyDefaults().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
