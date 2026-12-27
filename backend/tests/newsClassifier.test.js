const assert = require("assert");
const { classifyArticle } = require("../src/utils/newsClassifier");

// 1. "Super Mario Bros. Movie sequel" -> movie
assert.strictEqual(
  classifyArticle({ title: "Super Mario Bros. Movie sequel" }),
  "movie",
);

// 2. "Elden Ring DLC patch notes" -> game
assert.strictEqual(
  classifyArticle({ title: "Elden Ring DLC patch notes" }),
  "game",
);

// 3. "Stranger Things season 5 renewed" -> show
assert.strictEqual(
  classifyArticle({ title: "Stranger Things season 5 renewed" }),
  "show",
);

// 4. "Opens Wednesday" with no other signal -> not show
assert.notStrictEqual(
  classifyArticle({ title: "Opens Wednesday" }),
  "show",
);

// 5. unsignalled article with no hint -> movie
assert.strictEqual(
  classifyArticle({
    title: "Industry executives meet in Los Angeles",
    description: "Annual summit covers distribution trends.",
  }),
  "movie",
);

// 6. Pokémon anime episode -> anime
assert.strictEqual(
  classifyArticle({ title: "Pokémon anime episode 50 preview" }),
  "anime",
);

// 7. Extra edge checks: Apple TV+ & feedHint never defaults unsignalled to game
assert.strictEqual(
  classifyArticle({
    title: "New Apple TV+ original",
    description: "Premiering next month",
  }),
  "show",
);
assert.strictEqual(
  classifyArticle({
    title: "Generic industry headline",
    description: "No format keywords here",
    feedHint: "game",
  }),
  "movie",
);

console.log("ALL newsClassifier unit tests passed!");
