require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const { fetchFromTMDB } = require("../src/services/tmdbService");

const franchises = [
  "Spider-Man",
  "Batman",
  "DC",
  "James Bond",
  "MonsterVerse",
  "Marvel",
  "Harry Potter",
  "Fantastic Beasts",
  "The Lord of the Rings",
  "The Hobbit",
  "Fast & Furious",
  "Hobbs & Shaw",
  "Jurassic Park",
  "Jurassic World",
  "Transformers",
  "Pirates of the Caribbean",
  "Avatar",
  "Star Wars",
];

async function run() {
  for (const name of franchises) {
    console.log(`\n=== ${name} ===`);

    try {
      const collections = await fetchFromTMDB("/search/collection", {
        query: name,
      });
      console.log("Collections:");
      for (const item of (collections.results || []).slice(0, 5)) {
        console.log(`  ${item.id}: ${item.name}`);
      }
    } catch (error) {
      console.log(`  Collection search failed: ${error.message}`);
    }

    try {
      const keywords = await fetchFromTMDB("/search/keyword", {
        query: name,
      });
      console.log("Keywords:");
      for (const item of (keywords.results || []).slice(0, 10)) {
        console.log(`  ${item.id}: ${item.name}`);
      }
    } catch (error) {
      console.log(`  Keyword search failed: ${error.message}`);
    }
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
