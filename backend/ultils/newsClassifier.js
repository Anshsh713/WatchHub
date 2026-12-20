const STRONG_SIGNALS = {
  game: [
    /\b(?:video\s*games?|videogames?)\b/i,
    /\bgameplay\b/i,
    /\bdlc\b/i,
    /\bpatch\s*notes\b/i,
    /\b(?:playstation|ps[45])\b/i,
    /\bxbox\b/i,
    /\bnintendo\s*switch\b/i,
    /\bsteam\s*deck\b/i,
    /\besports?\b/i,
    /\bgame\s*pass\b/i,
  ],
  movie: [
    /\bmovies?\b/i,
    /\bfilms?\b/i,
    /\bbox\s*office\b/i,
    /\btrailers?\b/i,
    /\bin\s*theat(?:er|re)s\b/i,
    /\bsequels?\b/i,
    /\bbiopic\b/i,
    /\b(?:oscars?|academy\s*awards?)\b/i,
  ],
  show: [
    /\btv\s*series\b/i,
    /\btv\s*shows?\b/i,
    /\bseason\s*\d+\b/i,
    /\bepisodes?\b/i,
    /\bshowrunners?\b/i,
    /\b(?:renewed|cancell?ed)\b/i,
    /\bemmys?\b/i,
    /\btelevision\b/i,
  ],
  anime: [
    /\banime\b/i,
    /\bmanga\b/i,
    /\bcrunchyroll\b/i,
    /\bisekai\b/i,
    /\bshonen\b/i,
  ],
};

const WEAK_SIGNALS = {
  game: [
    /\bmario\b/i,
    /\bzelda\b/i,
    /\bwitcher\b/i,
    /\blast\s*of\s*us\b/i,
    /\bresident\s*evil\b/i,
    /\belden\s*ring\b/i,
    /\bgta\b/i,
    /\bminecraft\b/i,
    /\bfortnite\b/i,
    /\bvalorant\b/i,
    /\bcall\s*of\s*duty\b/i,
    /\boverwatch\b/i,
    /\bcyberpunk\b/i,
    /\bfinal\s*fantasy\b/i,
    /\bhalo\b/i,
    /\bgod\s*of\s*war\b/i,
    /\bsilent\s*hill\b/i,
    /\bmonster\s*hunter\b/i,
    /\bubisoft\b/i,
    /\bactivision\b/i,
    /\bbethesda\b/i,
    /\bcapcom\b/i,
    /\bsquare\s*enix\b/i,
    /\bfromsoftware\b/i,
    /\bnaughty\s*dog\b/i,
    /\brockstar\s*games\b/i,
    /\briot\s*games\b/i,
    /\bblizzard\b/i,
    /\bcd\s*projekt\b/i,
  ],
  movie: [
    /\bmarvel\b/i,
    /\bmcu\b/i,
    /\bdcu\b/i,
    /\bdceu\b/i,
    /\bpixar\b/i,
    /\bdreamworks\b/i,
    /\ba24\b/i,
    /\bblumhouse\b/i,
    /\bwarner\s*bros\b/i,
    /\buniversal\s*pictures\b/i,
    /\bsony\s*pictures\b/i,
    /\bparamount\s*pictures\b/i,
    /\blionsgate\b/i,
    /\bavengers\b/i,
    /\bspider-man\b/i,
    /\bbatman\b/i,
    /\bsuperman\b/i,
    /\bdeadpool\b/i,
    /\bwolverine\b/i,
    /\bavatar\b/i,
    /\bjurassic\b/i,
    /\bmission:\s*impossible\b/i,
    /\bjames\s*bond\b/i,
    /\bgladiator\b/i,
    /\bimax\b/i,
    /\bcinema\b/i,
    /\bblockbuster\b/i,
    /\bprequel\b/i,
    /\breboot\b/i,
    /\bremake\b/i,
    /\bcannes\b/i,
    /\bsundance\b/i,
  ],
  show: [
    /\bnetflix\b/i,
    /\bhbo\b/i,
    /\bdisney\+/i,
    /\bhulu\b/i,
    /\bapple\s*tv\+/i,
    /\bprime\s*video\b/i,
    /\bpeacock\b/i,
    /\bparamount\+/i,
    /\bstranger\s*things\b/i,
    /\bhouse\s*of\s*the\s*dragon\b/i,
    /\bseverance\b/i,
    /\bwhite\s*lotus\b/i,
    /\bsquid\s*game\b/i,
    /\bbridgerton\b/i,
    /\beuphoria\b/i,
    /\bandor\b/i,
    /\bsitcom\b/i,
    /\bminiseries\b/i,
    /\blimited\s*series\b/i,
  ],
  anime: [
    /\bpok[eé]mon\b/i,
    /\bnaruto\b/i,
    /\bone\s*piece\b/i,
    /\bdemon\s*slayer\b/i,
    /\battack\s*on\s*titan\b/i,
    /\bjujutsu\s*kaisen\b/i,
    /\bdragon\s*ball\b/i,
    /\bgoku\b/i,
    /\bmy\s*hero\s*academia\b/i,
    /\bchainsaw\s*man\b/i,
    /\bsolo\s*leveling\b/i,
    /\bstudio\s*ghibli\b/i,
    /\bghibli\b/i,
    /\bmiyazaki\b/i,
    /\bmappa\b/i,
    /\btoei\b/i,
    /\bufotable\b/i,
    /\baniplex\b/i,
    /\bshueisha\b/i,
    /\bkodansha\b/i,
    /\bfunimation\b/i,
    /\botaku\b/i,
  ],
};

const VALID_CATEGORIES = ["game", "anime", "show", "movie"];
const TIE_BREAK_ORDER = ["movie", "show", "anime", "game"];

const normalizeCategoryTags = (categories) => {
  if (!Array.isArray(categories)) return "";
  return categories
    .map((cat) => {
      if (typeof cat === "string") return cat;
      if (cat && typeof cat === "object") {
        return cat._ || cat.term || cat.name || "";
      }
      return "";
    })
    .filter(Boolean)
    .join(" ");
};

const countMatches = (text, patterns) => {
  if (!text) return 0;
  let count = 0;
  for (const regex of patterns) {
    if (regex.test(text)) count += 1;
  }
  return count;
};

const computeFieldScore = (text, cat) => {
  if (!text) return 0;
  const strongHits = countMatches(text, STRONG_SIGNALS[cat]);
  const weakHits = countMatches(text, WEAK_SIGNALS[cat]);
  return strongHits * 3 + weakHits * 1;
};

/**
 * Classifies an article into one of: game | anime | show | movie
 * Weighted signals:
 * - STRONG signals: weight 3
 * - WEAK signals: weight 1
 * - Title x2, Description x1, RSS category tags +4, feedHint +1
 * Minimum score of 2 required (configurable via minScore). Never defaults to "game".
 */
function classifyArticle({
  title = "",
  description = "",
  categories = [],
  feedHint = "",
  minScore = 2,
} = {}) {
  const titleText = String(title || "");
  const descText = String(description || "");
  const categoryText = normalizeCategoryTags(categories);
  const normalizedHint = VALID_CATEGORIES.includes(
    String(feedHint || "").toLowerCase(),
  )
    ? String(feedHint).toLowerCase()
    : "";

  const scores = { game: 0, anime: 0, show: 0, movie: 0 };
  const titleScores = { game: 0, anime: 0, show: 0, movie: 0 };

  for (const cat of VALID_CATEGORIES) {
    const tScore = computeFieldScore(titleText, cat);
    const dScore = computeFieldScore(descText, cat);
    const cHasMatch =
      countMatches(categoryText, STRONG_SIGNALS[cat]) +
        countMatches(categoryText, WEAK_SIGNALS[cat]) >
      0;

    titleScores[cat] = tScore;
    scores[cat] =
      tScore * 2 +
      dScore * 1 +
      (cHasMatch ? 4 : 0) +
      (normalizedHint === cat ? 1 : 0);
  }

  const maxScore = Math.max(...VALID_CATEGORIES.map((c) => scores[c]));
  if (maxScore <= 0 || maxScore < minScore) {
    return "movie";
  }

  const tied = VALID_CATEGORIES.filter((c) => scores[c] === maxScore);
  if (tied.length === 1) {
    return tied[0];
  }

  if (normalizedHint && tied.includes(normalizedHint)) {
    return normalizedHint;
  }

  const maxTitleScore = Math.max(...tied.map((c) => titleScores[c]));
  const titleTied = tied.filter((c) => titleScores[c] === maxTitleScore);
  if (titleTied.length === 1) {
    return titleTied[0];
  }

  for (const fallbackCat of TIE_BREAK_ORDER) {
    if (titleTied.includes(fallbackCat)) {
      return fallbackCat;
    }
  }

  return "movie";
}

module.exports = {
  classifyArticle,
  VALID_CATEGORIES,
};
