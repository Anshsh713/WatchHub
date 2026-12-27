const Franchise = require("../../models/franchise/franchise");
const FranchiseFollow = require("../../models/franchise/franchiseFollowing");
const { fetchFromTMDB } = require("../../services/tmdbService");
const { addWatchHubRatings } = require("../../utils/watchHubRating");

/*
============================================================
DEFAULT FRANCHISES
============================================================

NOTE: `banner` values below are only used as a last-resort
fallback if a live TMDB lookup fails (see resolveBannerAndLogo
below). They are intentionally allowed to be stale/wrong —
the seeding functions always try to replace them with a real,
verified image straight from TMDB first.
============================================================
*/

const DEFAULT_FRANCHISES = [
  {
    name: "Marvel Cinematic Universe",
    slug: "marvel-cinematic-universe",
    description:
      "The epic superhero franchise encompassing Earth's mightiest heroes, cosmic defenders, and the multiverse.",
    logo: "https://image.tmdb.org/t/p/w500/8qBwBD2Yx3d30vJ7mlyJ3d57P9p.png",
    banner:
      "https://image.tmdb.org/t/p/original/muth4OYamXf41G2evdrLEg8d3om.jpg",
    sourceType: "company",
    tmdbCompanyId: 420,
    tmdbKeywordIds: [180547], // Verified TMDB keyword: Marvel Cinematic Universe (MCU)
    tmdbTvIds: [
      85271, // WandaVision
      84958, // Loki
      91363, // What If...? 
      88329, // Hawkeye
      92749, // Moon Knight
      92782, // Ms. Marvel
      92783, // She-Hulk: Attorney at Law
      114472, // Secret Invasion
      122226, // Echo
      138501, // Agatha All Along
      202555, // Daredevil: Born Again
      114471, // Ironheart
      138502, // X-Men '97
      138503, // Your Friendly Neighborhood Spider-Man
      // TODO: verify The Falcon and the Winter Soldier before adding.
    ],
    keywords: [
      "Avengers",
      "Iron Man",
      "Spider-Man",
      "Captain America",
      "Thor",
      "Guardians of the Galaxy",
      "Doctor Strange",
      "Black Panther",
      "Ant-Man",
      "Deadpool",
      "Loki",
      "WandaVision",
    ],
    followers: 0,
  },
  {
    name: "Star Wars Saga",
    slug: "star-wars-saga",
    description:
      "In a galaxy far, far away... The legendary saga of Jedi, Sith, galactic empires and rebels.",
    logo: "https://image.tmdb.org/t/p/w500/6804WSpTM8k41LioZgvtMVPp4v4.png",
    banner:
      "https://image.tmdb.org/t/p/original/5iwx1ScqU220uHw7tB62qmoqL4r.jpg",
    sourceType: "curated",
    tmdbCollectionId: 10,
    tmdbCollectionIds: [
      10, // Star Wars Collection
    ],
    tmdbMovieIds: [
      330459, // Rogue One: A Star Wars Story
      348350, // Solo: A Star Wars Story
      12180, // Star Wars: The Clone Wars (2008)
      1228710, // The Mandalorian and Grogu (2026)
    ],
    tmdbTvIds: [
      82856, // The Mandalorian
      83867, // Andor
      114461, // Ahsoka
      92830, // Obi-Wan Kenobi
      115036, // The Book of Boba Fett
      105971, // Star Wars: The Bad Batch
      4194, // Star Wars: The Clone Wars (2008)
      60554, // Star Wars Rebels
      114478, // Star Wars: Visions
      203085, // Star Wars: Tales of the Jedi
      202879, // Star Wars: Skeleton Crew
      114479, // The Acolyte (2024)
      202998, // Star Wars: Young Jedi Adventures (2023)
      79093, // Star Wars Resistance (2018)
      288055, // Star Wars: Tales of the Underworld (2025)
      289219, // Star Wars: Maul - Shadow Lord (2026)
    ],
    keywords: [
      "Star Wars",
      "Mandalorian",
      "Ahsoka",
      "Andor",
      "Obi-Wan",
      "Bad Batch",
      "Rogue One",
      "Solo",
    ],
    followers: 0,
  },
  {
    name: "Harry Potter Wizarding World",
    slug: "harry-potter",
    description:
      "Step into Hogwarts and experience the magic, spells, and battles against the Dark Arts.",
    banner:
      "https://image.tmdb.org/t/p/original/5NYvVP2YexOQ8UKwFzToL4z8IGa.jpg",
    sourceType: "curated",
    tmdbCollectionId: 1241,
    tmdbCollectionIds: [
      1241, // Harry Potter Collection
      435259, // Fantastic Beasts Collection
    ],
    tmdbMovieIds: [
      899082, // Harry Potter 20th Anniversary: Return to Hogwarts
    ],
    tmdbTvIds: [
      224377, // Harry Potter (HBO series)
    ],
    keywords: ["Harry Potter", "Fantastic Beasts"],
    followers: 0,
  },
  {
    name: "Studio Ghibli Classics",
    slug: "studio-ghibli",
    description:
      "Enchanting animated masterpieces produced by Japan's legendary Studio Ghibli.",
    banner:
      "https://image.tmdb.org/t/p/original/706awcxVJ6V4txw3Z9W6d328H8L.jpg",
    sourceType: "company",
    tmdbCompanyId: 10342,
    keywords: [
      "Studio Ghibli",
      "Hayao Miyazaki",
      "Spirited Away",
      "Totoro",
      "Howl's Moving Castle",
    ],
    followers: 0,
  },
  {
    name: "The Lord of the Rings",
    slug: "lord-of-the-rings",
    description:
      "The timeless epic journey through Middle-earth to destroy the One Ring.",
    banner:
      "https://image.tmdb.org/t/p/original/bccR2CGTWVVSZAG0yqmy3DIvhTX.jpg",
    sourceType: "curated",
    tmdbCollectionId: 119,
    tmdbCollectionIds: [
      119, // The Lord of the Rings Collection
      121938, // The Hobbit Collection
    ],
    tmdbMovieIds: [
      839033, // The Lord of the Rings: The War of the Rohirrim
    ],
    tmdbTvIds: [
      84773, // The Lord of the Rings: The Rings of Power
    ],
    keywords: ["Lord of the Rings", "The Hobbit", "Rings of Power"],
    followers: 0,
  },
  {
    name: "Batman Universe",
    slug: "batman-universe",
    description:
      "Gotham City's Dark Knight fighting crime, villains, and corruption across films and series.",
    banner:
      "https://image.tmdb.org/t/p/original/b0PlSFdDwbyK0cf5RxwDpaOJm2n.jpg",
    sourceType: "curated",
    tmdbCollectionIds: [
      120794, // Batman Collection
      263, // The Dark Knight Collection
      948485, // The Batman Collection
      248534, // Batman: The Dark Knight Returns Collection
      379475, // Batman Beyond Collection
      785583, // Batman: The Long Halloween Collection
      334996, // Son of Batman Collection
      421904, // Batman (DC Universe Animated) Collection
      1313822, // Batman Ninja Collection
      356688, // Batman Unlimited Collection
      1737864, // The Red Hood Collection
      1560779, // Batman: Knightfall Collection
    ],
    tmdbMovieIds: [
      2661, // Batman (1966)
      324849, // The Lego Batman Movie (2017)
      177271, // LEGO Batman: The Movie - DC Super Heroes Unite (2013)
      602307, // LEGO DC Batman: Family Matters (2019)
      300424, // LEGO DC Comics Super Heroes: Batman Be-Leaguered (2014)
      242643, // Batman: Assault on Arkham (2014)
      382322, // Batman: The Killing Joke (2016)
      408648, // Batman and Harley Quinn (2017)
      581997, // Batman vs Teenage Mutant Ninja Turtles (2019)
      13851, // Batman: Gotham Knight (2008)
      69735, // Batman: Year One (2011)
      472027, // Batman: The Dark Knight Returns (2013)
      20077, // The Batman vs. Dracula (2005)
      471474, // Batman: Gotham by Gaslight (2018)
      732450, // Batman: Soul of the Dragon (2021)
      1010830, // Batman: The Long Halloween Deluxe Edition (2022)
      495764, // Birds of Prey (and the Fantabulous Emancipation of One Harley Quinn) (2020)
    ],
    tmdbTvIds: [
      60708, // Gotham (2014)
      2098, // Batman: The Animated Series (1992)
      2287, // Batman (1966)
      2022, // The Batman (2004)
      513, // Batman Beyond (1999)
      125909, // Batman: Caped Crusader (2024)
      89247, // Batwoman (2019)
      79588, // Pennyworth: The Origin of Batman's Butler (2019)
      195868, // Gotham Knights (2023)
      74440, // Harley Quinn (2019)
      15185, // Gotham Girls (2000)
      194764, // The Penguin (2024)
      15804, // Batman: The Brave and the Bold (2008)
      4625, // The New Batman Adventures (1997)
      41676, // Beware the Batman (2013)
    ],
    keywords: [
      "Batman",
      "Dark Knight",
      "The Batman",
      "Penguin",
      "Joker",
      "Gotham",
    ],
    followers: 0,
  },
  {
    name: "DC Extended Universe",
    slug: "dc-multiverse",
    description:
      "Earth's greatest heroes: Superman, Batman, Wonder Woman, Aquaman, and the Justice League.",
    banner:
      "https://image.tmdb.org/t/p/original/t9XkeE7vFJm12TknT1g6pPh36mE.jpg",
    sourceType: "curated",
    tmdbCollectionIds: [
      209131, // Man of Steel Collection
      468552, // Wonder Woman Collection
      573693, // Aquaman Collection
      724848, // Shazam! Collection
      531242, // Suicide Squad Collection
      987044, // Joker Collection
      256287, // Justice League (DCAMU) Collection
      1178688, // Justice League (Tomorrowverse) Collection
      702342, // Justice League Dark Collection
      876125, // Justice League (DC Animated Universe) Collection
      466894, // Teen Titans Collection
      689974, // Teen Titans Go! Collection
      386162, // LEGO DC Comics Super Heroes Collection
    ],
    tmdbKeywordIds: [
      229266, // dc extended universe (dceu)
      312528, // dc universe (dcu)
    ],
    tmdbCompanyIds: [
      128064, // DC Films
      184898, // DC Studios
    ],
    excludeTitlePatterns: [
      "Official Podcast",
      "Making of",
      "^Creating ",
      "Saviour or Destroyer",
      "Is It Canon",
      "Podcast",
      "^Krypto Saves the Day",
    ],
    excludeIds: [
      "tv-231801", // GET JIRO (Vertigo)
    ],
    tmdbMovieIds: [
      141052, // Justice League (2017)
      791373, // Zack Snyder's Justice League (2021)
      298618, // The Flash (2023)
      565770, // Blue Beetle (2023)
      436270, // Black Adam (2022)
      1061474, // Superman (2025)
      487242, // Suicide Squad: Hell to Pay (2018)
      537055, // Wonder Woman: Bloodlines (2019)
      15359, // Wonder Woman (2009)
      43641, // Superman/Shazam!: The Return of Black Adam (2010)
      791346, // DC Showcase: Blue Beetle (2021)
    ],
    tmdbTvIds: [
      110492, // Peacemaker (2022)
      219543, // Creature Commandos (2024)
      194764, // The Penguin (2024)
      75450, // Titans (2018)
      79501, // Doom Patrol (2019)
      95057, // Superman & Lois (2021)
      60735, // The Flash (2014)
      236, // The Flash (1990)
      45140, // Teen Titans Go! (2013)
      604, // Teen Titans (2003)
      84200, // Justice League Unlimited (2004)
      1618, // Justice League (2001)
      68837, // Justice League Action (2016)
      4331, // Wonder Woman (1975)
      229926, // Suicide Squad Isekai (2024)
      4515, // Lois & Clark: The New Adventures of Superman (1993)
    ],
    keywords: [
      "Justice League",
      "Superman",
      "Wonder Woman",
      "Aquaman",
      "The Flash",
      "Suicide Squad",
      "Shazam",
    ],
    followers: 0,
  },
  {
    name: "Spider-Man Universe",
    slug: "spiderman-universe",
    description:
      "Your friendly neighborhood Spider-Man across live-action sagas, Spider-Verse, and Venom.",
    banner:
      "https://image.tmdb.org/t/p/original/8Y43POKjjKDGI9z89v0efz1uWz8.jpg",
    sourceType: "curated",
    tmdbCollectionIds: [
      556, // Spider-Man Collection
      531241, // Spider-Man (MCU) Collection
      573436, // Spider-Man: Spider-Verse Collection
      125574, // The Amazing Spider-Man Collection
      558216, // Venom Collection
      225941, // Spider-Man (TV) Collection
    ],
    tmdbMovieIds: [
      634492, // Madame Web (2024)
      526896, // Morbius (2022)
      539972, // Kraven the Hunter (2024)
      1106299, // The Spider Within: A Spider-Verse Story (2023)
    ],
    tmdbTvIds: [
      888, // Spider-Man (1994)
      3854, // The Spectacular Spider-Man (2008)
      72705, // Marvel's Spider-Man (2017)
      138503, // Your Friendly Neighborhood Spider-Man (2025)
      1482, // Spider-Man (1967)
      1664, // Spider-Man: The New Animated Series (2003)
    ],
    keywords: ["Spider-Man", "Spider-Verse", "Venom"],
    followers: 0,
  },
  {
    name: "Fast & Furious Saga",
    slug: "fast-and-furious",
    description:
      "High-octane action, family, and global heists with Dom Toretto and his crew.",
    banner:
      "https://image.tmdb.org/t/p/original/yF1FAMmL2DB9DEyStfVJzotTYEO.jpg",
    sourceType: "curated",
    tmdbCollectionId: 9485,
    tmdbCollectionIds: [9485], // The Fast and the Furious Collection
    tmdbMovieIds: [
      384018, // Fast & Furious Presents: Hobbs & Shaw (2019)
      77959, // The Turbo Charged Prelude for 2 Fast 2 Furious (2003)
      253835, // Los Bandoleros (2009)
    ],
    tmdbTvIds: [
      95594, // Fast & Furious Spy Racers (2019)
    ],
    keywords: ["Fast & Furious", "Fast and Furious", "Hobbs & Shaw"],
    followers: 0,
  },
  {
    name: "James Bond 007",
    slug: "james-bond",
    description:
      "The iconic British secret agent 007 on dangerous covert missions across the globe.",
    banner:
      "https://image.tmdb.org/t/p/original/3i81E83aElnc7zS6aD2N5qKqP7w.jpg",
    sourceType: "curated",
    tmdbCollectionId: 645,
    tmdbCollectionIds: [645], // James Bond Collection
    tmdbKeywordIds: [
      389820, // james bond
    ],
    tmdbCompanyIds: [
      7576, // EON Productions
    ],
    includeTitlePatterns: [
      "James Bond",
      "007",
      "Dr\\. No",
      "From Russia with Love",
      "Goldfinger",
      "Thunderball",
      "You Only Live Twice",
      "On Her Majesty",
      "Diamonds Are Forever",
      "Live and Let Die",
      "Man with the Golden Gun",
      "Spy Who Loved Me",
      "Moonraker",
      "For Your Eyes Only",
      "Octopussy",
      "View to a Kill",
      "Living Daylights",
      "Licence to Kill",
      "GoldenEye",
      "Tomorrow Never Dies",
      "World Is Not Enough",
      "Die Another Day",
      "Casino Royale",
      "Quantum of Solace",
      "Skyfall",
      "Spectre",
      "No Time to Die",
      "Never Say Never Again",
    ],
    excludeTitlePatterns: [
      "^Inside ",
      "^The Making of",
      "^Location Scouting",
      "^The Exotic Locations",
      "^Casting on ",
      "^Silhouettes:",
      "^GoldenEye: The Secret Files",
      "The World Is Not Enough: The Making of",
      "Die Another Day: From Script to Screen",
      "^Being James Bond",
      "^The Sound of 007",
    ],
    tmdbMovieIds: [
      12208, // Casino Royale (1967)
      281661, // Casino Royale (1954)
      36670, // Never Say Never Again (1983)
    ],
    tmdbTvIds: [
      42245, // James Bond Jr. (1991)
      234455, // 007: Road to a Million (2023)
    ],
    keywords: [
      "James Bond",
      "007",
      "Casino Royale",
      "Skyfall",
      "No Time to Die",
    ],
    followers: 0,
  },
  {
    name: "Jurassic Park & World",
    slug: "jurassic-park",
    description:
      "Dinosaurs walk the Earth once more in John Hammond's revolutionary theme park vision.",
    banner:
      "https://image.tmdb.org/t/p/original/9i3plLl8L1G2Z8t3aV7B9gV5u3A.jpg",
    sourceType: "curated",
    tmdbCollectionId: 328,
    tmdbCollectionIds: [328], // Jurassic Park Collection
    tmdbTvIds: [
      93741, // Jurassic World Camp Cretaceous
      237512, // Jurassic World: Chaos Theory
    ],
    keywords: ["Jurassic Park", "Jurassic World"],
    followers: 0,
  },
  {
    name: "MonsterVerse",
    slug: "monsterverse",
    description:
      "Colossal Titans clash as Godzilla and King Kong battle for supreme dominance.",
    banner:
      "https://image.tmdb.org/t/p/original/7kW8XwL4aK7c6D9i4uW9t7g2t2W.jpg",
    sourceType: "curated",
    tmdbCollectionIds: [
      535313, // Godzilla Collection
      1539140, // Godzilla x Kong Collection
    ],
    tmdbKeywordIds: [
      380322, // monsterverse
    ],
    tmdbMovieIds: [
      293167, // Kong: Skull Island (2017)
    ],
    tmdbTvIds: [
      202411, // Monarch: Legacy of Monsters (2023)
      117678, // Skull Island (2023)
    ],
    keywords: ["Godzilla", "King Kong", "MonsterVerse"],
    followers: 0,
  },
  {
    name: "Transformers",
    slug: "transformers",
    description:
      "Autobots and Decepticons bring their ancient war for Cybertron to planet Earth.",
    banner:
      "https://image.tmdb.org/t/p/original/7BsvSuW2niX4862m7gT8aL0lB8G.jpg",
    sourceType: "curated",
    tmdbCollectionId: 8650,
    tmdbCollectionIds: [8650], // Transformers Collection
    tmdbMovieIds: [
      1857, // The Transformers: The Movie (1986)
      424783, // Bumblebee (2018)
      667538, // Transformers: Rise of the Beasts (2023)
      698687, // Transformers One (2024)
      268092, // Transformers Prime: Beast Hunters - Predacons Rising (2013)
    ],
    tmdbTvIds: [
      4269, // The Transformers (1984)
      958, // Beast Wars: Transformers (1996)
      932, // Beast Machines: Transformers (1999)
      20469, // Transformers: Robots in Disguise (2000)
      982, // Transformers: Armada (2003)
      10548, // Transformers: Animated (2007)
      32910, // Transformers: Prime (2010)
      38881, // Transformers: Rescue Bots (2012)
      63090, // Transformers: Robots In Disguise (2015)
      85521, // Transformers: Rescue Bots Academy (2018)
      83002, // Transformers: Cyberverse (2018)
      100617, // Transformers: War for Cybertron: Siege (2020)
      117682, // Transformers: War for Cybertron: Earthrise (2020)
      128255, // Transformers: War for Cybertron: Kingdom (2021)
      157747, // Transformers: EarthSpark (2022)
      75911, // Transformers: Energon (2004)
      10085, // Transformers: Cybertron (2005)
    ],
    keywords: ["Transformers", "Bumblebee"],
    followers: 0,
  },
  {
    name: "Pirates of the Caribbean",
    slug: "pirates-of-the-caribbean",
    description:
      "Captain Jack Sparrow sets sail on supernatural adventures across the seven seas.",
    banner:
      "https://image.tmdb.org/t/p/original/z8onk7LVZ8O3v7dGv8N2c2t3u7G.jpg",
    sourceType: "curated",
    tmdbCollectionId: 295,
    tmdbCollectionIds: [295], // Pirates of the Caribbean Collection
    keywords: ["Pirates of the Caribbean"],
    followers: 0,
  },
  {
    name: "Avatar Saga",
    slug: "avatar-saga",
    description:
      "Journey to the breathtaking world of Pandora with Jake Sully and the Na'vi.",
    banner:
      "https://image.tmdb.org/t/p/original/4uwX70EzaWVcGUXMtXPoexlNAff.jpg",
    sourceType: "curated",
    tmdbCollectionId: 87096,
    tmdbCollectionIds: [87096], // Avatar Collection
    keywords: ["Avatar"],
    followers: 0,
  },
  {
    name: "Pixar Animation Studio",
    slug: "pixar-animation",
    description:
      "Heartwarming, revolutionary computer animated stories created by Pixar Animation Studios.",
    banner:
      "https://image.tmdb.org/t/p/original/lxD5h2p69wE0fR3uW1V6nZ6vW1P.jpg",
    sourceType: "company",
    tmdbCompanyId: 3,
    keywords: [
      "Toy Story",
      "Inside Out",
      "Incredibles",
      "Cars",
      "Finding Nemo",
    ],
    followers: 0,
  },
];

// Explicitly deprecated wrong default IDs removed safely during merge seeding.
// Admin additions not listed here are always preserved.
// Example: { "some-slug": { tmdbMovieIds: [12345], tmdbTvIds: [67890] } }
const DEPRECATED_DEFAULT_IDS = {};

const LEGACY_SHARED_FALLBACK_BANNER =
  "https://image.tmdb.org/t/p/original/vL5LR6WvyjPZ1JvYi2zLSpMEvjM.jpg";

/*
============================================================
RESOLVE REAL BANNER/LOGO FROM TMDB
============================================================

Static image hashes typed by hand (or generated) drift out of
date or were simply never real TMDB assets, which is why some
franchise cards were falling back to the placeholder icon.

Instead of guessing paths, this pulls a real, currently-valid
image straight from TMDB using the IDs/keywords the franchise
already has:

  - collection  -> GET /collection/:id            -> backdrop_path
  - company     -> GET /discover/movie?with_companies=:id (most
                   popular title with a backdrop, since TMDB's
                   company endpoint itself has no backdrop_path)
  - keyword/curated -> exact TMDB collection, keyword, movie, TV,
                      or company IDs combined by getFranchiseItems

If the lookup fails for any reason (network issue, bad ID, TMDB
down) it quietly falls back to whatever banner/logo the caller
already had, so seeding never hard-fails because of one bad entry.
============================================================
*/

const TMDB_IMAGE_BASE = "https://image.tmdb.org/t/p/original";
const PAGE_SIZE = 24;
const MAX_DISCOVER_PAGES = 500; // TMDB hard page cap
const MAX_DRAFT_PREVIEW_PAGES = 5; // Keep admin draft builder fast
const DISCOVER_PAGE_DELAY_MS = 100; // Polite pacing across multi-page TMDB scans
const FRANCHISE_CACHE_TTL = 6 * 60 * 60 * 1000;
const franchiseCache = new Map();

const clearFranchiseCache = (franchise) => {
  if (!franchise) return;
  for (const [key] of franchiseCache) {
    if (key.startsWith(`${franchise.slug}:`) || key.startsWith(`${franchise._id}:`)) {
      franchiseCache.delete(key);
    }
  }
};

const clearAllFranchiseCache = () => {
  franchiseCache.clear();
};

const inBatches = async (items, batchSize, worker) => {
  const output = [];
  for (let index = 0; index < items.length; index += batchSize) {
    const batch = items.slice(index, index + batchSize);
    output.push(...(await Promise.all(batch.map(worker))));
  }
  return output;
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const fetchFromTMDBWithRetry = async (endpoint, params = {}, maxRetries = 2) => {
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const data = await fetchFromTMDB(endpoint, params);
      return { ok: true, status: 200, data, error: null, transientFailure: false };
    } catch (err) {
      const status = err.response?.status || null;
      const message = err.response?.data?.status_message || err.message || "TMDB request failed";

      if (status === 404) {
        console.warn(`[tmdb:404] Bad ID or missing resource: ${endpoint}`);
        return { ok: false, status: 404, data: null, error: `404: ${message}`, transientFailure: false };
      }

      const isRetryable = !status || status === 429 || status >= 500;
      if (isRetryable && attempt < maxRetries) {
        let delayMs = 500 * (attempt + 1);
        if (status === 429) {
          const retryAfter = Number(err.response?.headers?.["retry-after"]);
          if (Number.isFinite(retryAfter) && retryAfter > 0) {
            delayMs = Math.min(retryAfter * 1000, 15000);
          } else {
            delayMs = 1200 * (attempt + 1);
          }
        }
        await sleep(delayMs);
        continue;
      }

      return {
        ok: false,
        status,
        data: null,
        error: status ? `${status}: ${message}` : message,
        transientFailure: true,
      };
    }
  }
};

const compileTitlePatterns = (patterns) => {
  if (!Array.isArray(patterns)) return [];
  const compiled = [];
  for (const pattern of patterns) {
    if (typeof pattern !== "string" || !pattern.trim()) continue;
    try {
      compiled.push(new RegExp(pattern, "i"));
    } catch (err) {
      console.warn(`[franchise] Invalid regex pattern "${pattern}": ${err.message}`);
    }
  }
  return compiled;
};

const matchesTitlePatterns = (item, includeRegexes, excludeRegexes) => {
  const title = item?.title || item?.name || "";
  if (includeRegexes.length > 0 && !includeRegexes.some((re) => re.test(title))) {
    return false;
  }
  if (excludeRegexes.length > 0 && excludeRegexes.some((re) => re.test(title))) {
    return false;
  }
  return true;
};

const normalizeHandPicked = (item, mediaType) => {
  if (!item) return null;
  const normalized = { ...item, media_type: mediaType };
  if (!Array.isArray(normalized.genre_ids)) {
    normalized.genre_ids = Array.isArray(normalized.genres)
      ? normalized.genres.map((genre) => genre.id)
      : [];
  }
  return normalized;
};

const fetchAllDiscoverPages = async ({
  endpoint,
  mediaType,
  paramsBase,
  maxPages = MAX_DISCOVER_PAGES,
  includeRegexes = [],
  excludeRegexes = [],
  type,
  label,
  report = null,
}) => {
  const collected = [];
  let transientFailure = false;
  let totalRaw = 0;
  let filteredByPattern = 0;

  for (let page = 1; page <= maxPages; page += 1) {
    if (page > 1 && DISCOVER_PAGE_DELAY_MS > 0) {
      await sleep(DISCOVER_PAGE_DELAY_MS);
    }

    const res = await fetchFromTMDBWithRetry(endpoint, { ...paramsBase, page }, 3);
    if (!res.ok) {
      if (res.transientFailure) transientFailure = true;
      if (report) {
        report.push({
          type: `${type}_${mediaType}`,
          id: label,
          ok: false,
          name: `${endpoint.replace(/^\//, "")} page ${page}`,
          error: res.error,
        });
      }
      break;
    }

    const rawResults = Array.isArray(res.data?.results) ? res.data.results : [];
    if (rawResults.length === 0) break;

    totalRaw += rawResults.length;
    for (const raw of rawResults) {
      const item = { ...raw, media_type: mediaType };
      if (matchesTitlePatterns(item, includeRegexes, excludeRegexes)) {
        collected.push(item);
      } else {
        filteredByPattern += 1;
      }
    }

    const totalPages = Math.min(Number(res.data?.total_pages) || 1, maxPages);
    if (page >= totalPages) break;
  }

  return { collected, totalRaw, filteredByPattern, transientFailure };
};

const fetchAllSearchPages = async ({
  endpoint,
  query,
  maxPages = 1,
}) => {
  const items = [];
  for (let page = 1; page <= maxPages; page += 1) {
    if (page > 1 && DISCOVER_PAGE_DELAY_MS > 0) {
      await sleep(DISCOVER_PAGE_DELAY_MS);
    }
    const res = await fetchFromTMDBWithRetry(
      endpoint,
      { query, include_adult: false, page },
      3,
    );
    if (!res.ok) break;
    const rawResults = Array.isArray(res.data?.results) ? res.data.results : [];
    if (rawResults.length === 0) break;
    items.push(...rawResults);
    const totalPages = Math.min(Number(res.data?.total_pages) || 1, maxPages);
    if (page >= totalPages) break;
  }
  return items;
};

const runDiscoverSource = async ({
  type,
  label,
  paramsBase,
  movieParamsBase = null,
  tvParamsBase = null,
  maxPages = MAX_DISCOVER_PAGES,
  includeRegexes,
  excludeRegexes,
  report,
}) => {
  const [movieDiscover, tvDiscover] = await Promise.all([
    fetchAllDiscoverPages({
      endpoint: "/discover/movie",
      mediaType: "movie",
      paramsBase: movieParamsBase || paramsBase,
      maxPages,
      includeRegexes,
      excludeRegexes,
      type,
      label,
      report,
    }),
    fetchAllDiscoverPages({
      endpoint: "/discover/tv",
      mediaType: "tv",
      paramsBase: tvParamsBase || paramsBase,
      maxPages,
      includeRegexes,
      excludeRegexes,
      type,
      label,
      report,
    }),
  ]);

  return {
    collected: [...movieDiscover.collected, ...tvDiscover.collected],
    totalRaw: movieDiscover.totalRaw + tvDiscover.totalRaw,
    filteredByPattern:
      movieDiscover.filteredByPattern + tvDiscover.filteredByPattern,
    transientFailure:
      movieDiscover.transientFailure || tvDiscover.transientFailure,
  };
};

const getFranchiseItems = async (franchise) => {
  const identity = franchise._id?.toString() || franchise.slug || "unknown";
  const updatedAt = franchise.updatedAt
    ? new Date(franchise.updatedAt).getTime()
    : "";
  const cacheKey = `${identity}:${updatedAt}`;
  const cached = franchiseCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < FRANCHISE_CACHE_TTL) {
    return cached.value;
  }

  const stats = {
    collections: 0,
    handPickedMovies: 0,
    handPickedTv: 0,
    keywordDiscover: 0,
    companyDiscover: 0,
    filteredByPattern: 0,
    excluded: 0,
    droppedMissingPosterOrDate: 0,
  };
  const results = [];
  const report = [];
  const droppedItems = [];
  const droppedKeys = new Set();
  let anyTransientFailure = false;

  const usableIds =
    (Array.isArray(franchise.tmdbCollectionIds) ? franchise.tmdbCollectionIds : [])
      .concat(franchise.tmdbCollectionId != null ? [franchise.tmdbCollectionId] : [])
      .filter((id, index, ids) => id != null && ids.indexOf(id) === index);

  const companyIds =
    (Array.isArray(franchise.tmdbCompanyIds) ? franchise.tmdbCompanyIds : [])
      .concat(franchise.tmdbCompanyId != null ? [franchise.tmdbCompanyId] : [])
      .filter((id, index, ids) => id != null && ids.indexOf(id) === index);

  const keywordIds = (Array.isArray(franchise.tmdbKeywordIds)
    ? franchise.tmdbKeywordIds
    : []
  ).filter((id) => id != null);

  const movieIds = Array.isArray(franchise.tmdbMovieIds)
    ? franchise.tmdbMovieIds
    : [];
  const tvIds = Array.isArray(franchise.tmdbTvIds)
    ? franchise.tmdbTvIds
    : [];

  if (
    usableIds.length === 0 &&
    companyIds.length === 0 &&
    keywordIds.length === 0 &&
    movieIds.length === 0 &&
    tvIds.length === 0
  ) {
    console.warn(
      `[franchise] "${franchise.slug}" has no usable TMDB IDs; legacy sourceType=${franchise.sourceType || "unknown"}`,
    );
  }

  const collectionResponses = await inBatches(usableIds, 8, async (id) => ({
    id,
    res: await fetchFromTMDBWithRetry(`/collection/${id}`),
  }));
  for (const { id, res } of collectionResponses) {
    if (res.transientFailure) anyTransientFailure = true;
    const collection = res.data;
    report.push({
      type: "collection",
      id,
      ok: res.ok,
      name: collection?.name || null,
      error: res.error,
    });
    if (res.ok && Array.isArray(collection?.parts)) {
      stats.collections += collection.parts.length;
      results.push(
        ...collection.parts.map((movie) => ({
          ...movie,
          media_type: "movie",
        })),
      );
    }
  }

  const movieResponses = await inBatches(movieIds, 8, async (id) => ({
    id,
    res: await fetchFromTMDBWithRetry(`/movie/${id}`),
  }));
  for (const { id, res } of movieResponses) {
    if (res.transientFailure) anyTransientFailure = true;
    const movie = res.data;
    report.push({
      type: "movie",
      id,
      ok: res.ok,
      title: movie?.title || null,
      error: res.error,
    });
    if (res.ok && movie) {
      stats.handPickedMovies += 1;
      results.push(normalizeHandPicked(movie, "movie"));
    }
  }

  const tvResponses = await inBatches(tvIds, 8, async (id) => ({
    id,
    res: await fetchFromTMDBWithRetry(`/tv/${id}`),
  }));
  for (const { id, res } of tvResponses) {
    if (res.transientFailure) anyTransientFailure = true;
    const show = res.data;
    report.push({
      type: "tv",
      id,
      ok: res.ok,
      name: show?.name || null,
      error: res.error,
    });
    if (res.ok && show) {
      stats.handPickedTv += 1;
      results.push(normalizeHandPicked(show, "tv"));
    }
  }

  const [keywordMeta, companyMeta] = await Promise.all([
    inBatches(keywordIds, 8, async (id) => ({
      id,
      res: await fetchFromTMDBWithRetry(`/keyword/${id}`),
    })),
    inBatches(companyIds, 8, async (id) => ({
      id,
      res: await fetchFromTMDBWithRetry(`/company/${id}`),
    })),
  ]);

  for (const { id, res } of keywordMeta) {
    if (res.transientFailure) anyTransientFailure = true;
    report.push({
      type: "keyword",
      id,
      ok: res.ok,
      name: res.data?.name || null,
      error: res.error,
    });
  }

  for (const { id, res } of companyMeta) {
    if (res.transientFailure) anyTransientFailure = true;
    report.push({
      type: "company",
      id,
      ok: res.ok,
      name: res.data?.name || null,
      error: res.error,
    });
  }

  const includeRegexes = compileTitlePatterns(franchise.includeTitlePatterns);
  const excludeRegexes = compileTitlePatterns(franchise.excludeTitlePatterns);
  const requireKeywordWithCompany = Boolean(franchise.requireKeywordWithCompany);

  if (requireKeywordWithCompany && companyIds.length > 0 && keywordIds.length > 0) {
    const discover = await runDiscoverSource({
      type: "company_keyword_and",
      label: `companies:${companyIds.join("|")}&keywords:${keywordIds.join("|")}`,
      paramsBase: {
        with_companies: companyIds.join("|"),
        with_keywords: keywordIds.join("|"),
        sort_by: "popularity.desc",
        include_adult: false,
      },
      includeRegexes,
      excludeRegexes,
      report,
    });
    if (discover.transientFailure) anyTransientFailure = true;
    stats.companyDiscover += discover.collected.length;
    stats.filteredByPattern += discover.filteredByPattern;
    results.push(...discover.collected);
  } else {
    if (keywordIds.length > 0) {
      const discover = await runDiscoverSource({
        type: "keyword_discover",
        label: keywordIds.join("|"),
        paramsBase: {
          with_keywords: keywordIds.join("|"),
          sort_by: "popularity.desc",
          include_adult: false,
        },
        includeRegexes,
        excludeRegexes,
        report,
      });
      if (discover.transientFailure) anyTransientFailure = true;
      stats.keywordDiscover += discover.collected.length;
      stats.filteredByPattern += discover.filteredByPattern;
      results.push(...discover.collected);
    }

    if (companyIds.length > 0) {
      const discover = await runDiscoverSource({
        type: "company_discover",
        label: companyIds.join("|"),
        paramsBase: {
          with_companies: companyIds.join("|"),
          sort_by: "popularity.desc",
          include_adult: false,
        },
        includeRegexes,
        excludeRegexes,
        report,
      });
      if (discover.transientFailure) anyTransientFailure = true;
      stats.companyDiscover += discover.collected.length;
      stats.filteredByPattern += discover.filteredByPattern;
      results.push(...discover.collected);
    }
  }

  const excluded = new Set(
    Array.isArray(franchise.excludeIds) ? franchise.excludeIds : [],
  );
  const todayISO = new Date().toISOString().slice(0, 10);
  const dedupe = new Map();
  for (const item of results) {
    if (!item) continue;
    const mediaType = item.media_type;
    const key = `${mediaType}-${item.id}`;
    const title = item.title || item.name || "(untitled)";

    if (excluded.has(key)) {
      stats.excluded += 1;
      if (!droppedKeys.has(key)) {
        droppedKeys.add(key);
        droppedItems.push({ key, title, reason: "excluded" });
      }
      continue;
    }

    const releaseDate = item.release_date || item.first_air_date || "";
    if (!releaseDate) {
      stats.droppedMissingPosterOrDate += 1;
      if (!droppedKeys.has(key)) {
        droppedKeys.add(key);
        droppedItems.push({ key, title, reason: "missing date" });
      }
      continue;
    }

    if (!dedupe.has(key)) {
      dedupe.set(key, {
        ...item,
        is_upcoming: releaseDate > todayISO,
        no_poster: !item.poster_path,
      });
    }
  }

  const value = {
    results: Array.from(dedupe.values()),
    stats,
    report,
    droppedItems,
  };
  if (!anyTransientFailure) {
    franchiseCache.set(cacheKey, { timestamp: Date.now(), value });
  } else {
    console.warn(
      `[franchise] "${franchise.slug}" had transient TMDB failures; skipping cache`,
    );
  }
  return value;
};

/*
Gathers every movie TMDB associates with this franchise, using the
exact same source-specific calls getFranchiseItems already relies
on. This gives a real pool of actual movies to choose a banner from,
instead of trusting a single collection/company-level image field
(which is often missing or empty on TMDB even when the collection
or company itself is valid).
*/
const gatherCandidateMovies = async (data) => {
  const { results } = await getFranchiseItems(data);
  return results.filter((item) => item.media_type === "movie");
};

/*
"Best" = most popular movie in the franchise that actually has a
backdrop image. Popularity is TMDB's own ranking signal, so this
naturally lands on the most iconic/well-known entry (e.g. Endgame
for MCU) rather than an obscure title with a missing image.
*/
const pickBestMovie = (movies) => {
  const withBackdrop = movies.filter((m) => m && m.backdrop_path);
  if (withBackdrop.length === 0) return null;
  return withBackdrop.sort(
    (a, b) => (b.popularity || 0) - (a.popularity || 0),
  )[0];
};

const resolveBannerAndLogo = async (data) => {
  const fallback = { banner: data.banner || "", logo: data.logo || "" };
  const tag = `[banner:${data.slug}]`;

  try {
    const candidates = await gatherCandidateMovies(data);
    const best = pickBestMovie(candidates);

    if (!best) {
      console.log(
        `${tag} checked ${candidates.length} candidate movie(s), none had a backdrop_path -> keeping fallback banner`,
      );
      return fallback;
    }

    const banner = `${TMDB_IMAGE_BASE}${best.backdrop_path}`;
    console.log(
      `${tag} picked best movie "${best.title}" (popularity ${best.popularity}) out of ${candidates.length} candidates -> ${banner}`,
    );
    return { banner, logo: fallback.logo };
  } catch (err) {
    console.error(`${tag} TMDB call threw an error:`, err.message);
  }

  return fallback;
};

/*
============================================================
DEBUG: CHECK TMDB BANNER RESOLUTION
============================================================

GET /api/franchises/debug/banners

Temporary diagnostic route — walks every default franchise and
reports exactly why each one's TMDB banner lookup succeeds or
fails (bad API key, wrong collection/company id, no backdrop
available, etc). Hit this in your browser or Postman, read the
JSON, then delete this route + the matching one in your routes
file once you're done debugging.
============================================================
*/

exports.debugBanners = async (req, res) => {
  const report = [];

  for (const f of DEFAULT_FRANCHISES) {
    let status = "";
    try {
      const candidates = await gatherCandidateMovies(f);
      const best = pickBestMovie(candidates);

      status = best
        ? `OK -> picked "${best.title}" (popularity ${best.popularity}) out of ${candidates.length} candidate(s), backdrop: ${best.backdrop_path}`
        : `NO USABLE BACKDROP -> got ${candidates.length} candidate(s) but none had a backdrop_path${
            candidates.length === 0
              ? " (zero candidates usually means a wrong TMDB collection/company/keyword/movie/TV ID)"
              : ""
          }`;
    } catch (err) {
      status = `THREW: ${err.message}`;
    }

    report.push({ slug: f.slug, sourceType: f.sourceType, status });
  }

  res.status(200).json({ report });
};

exports.debugFranchiseContent = async (req, res) => {
  try {
    const franchise = await Franchise.findOne({ slug: req.params.slug });
    if (!franchise) {
      return res.status(404).json({ message: "Franchise not found" });
    }
    if (req.query.refresh === "true") {
      clearFranchiseCache(franchise);
    }
    const { results, stats, report, droppedItems } = await getFranchiseItems(franchise);
    const sorted = [...results].sort((a, b) => {
      const dateA = a.release_date || a.first_air_date || "";
      const dateB = b.release_date || b.first_air_date || "";
      if (!dateA && !dateB) return 0;
      if (!dateA) return 1;
      if (!dateB) return -1;
      return dateB.localeCompare(dateA);
    });
    const items = sorted.map((item) => {
      const title = item.title || item.name || "";
      const year = (item.release_date || item.first_air_date || "").slice(0, 4) || "n/a";
      return `[${item.media_type}, ${item.id}, ${title}, ${year}]`;
    });
    res.status(200).json({
      slug: franchise.slug,
      sourceCounts: stats,
      finalTotal: results.length,
      movies: results.filter((item) => item.media_type === "movie").length,
      tvShows: results.filter((item) => item.media_type === "tv").length,
      report,
      droppedItems,
      items,
    });
  } catch (error) {
    console.error("Franchise content debug error:", error);
    res.status(500).json({ message: "Failed to inspect franchise content" });
  }
};

/*
============================================================
GET ALL FRANCHISES
============================================================

GET /api/franchises

Query parameters:

?sort=followers
?sort=new
?sort=old

?sourceType=collection
?sourceType=company
?sourceType=keyword
*/

exports.getFranchises = async (req, res) => {
  try {
    const { sort = "followers", sourceType, includeDrafts } = req.query;

    const query = {};
    if (includeDrafts !== "true") {
      query.status = { $ne: "draft" };
    }

    /*
    ----------------------------------------------------------
    FILTER BY SOURCE TYPE
    ----------------------------------------------------------
    */

    if (sourceType) {
      query.sourceType = sourceType;
    }

    /*
    ----------------------------------------------------------
    SORT
    ----------------------------------------------------------
    */

    let sortOption = {};

    switch (sort) {
      case "new":
        sortOption = {
          createdAt: -1,
        };
        break;

      case "old":
        sortOption = {
          createdAt: 1,
        };
        break;

      case "followers":
      default:
        sortOption = {
          followers: -1,
        };
        break;
    }

    /*
    ----------------------------------------------------------
    FETCH
    ----------------------------------------------------------
    */

    let franchises = await Franchise.find(query).sort(sortOption);

    /*
    ----------------------------------------------------------
    SYNC REAL FOLLOWS COUNT
    ----------------------------------------------------------
    */

    const followCounts = await FranchiseFollow.aggregate([
      {
        $group: {
          _id: "$franchise",
          count: { $sum: 1 },
        },
      },
    ]);

    const countMap = new Map();
    followCounts.forEach((fc) => {
      countMap.set(fc._id.toString(), fc.count);
    });

    franchises.forEach((franchise) => {
      const realCount = countMap.get(franchise._id.toString()) || 0;
      if (franchise.followers !== realCount) {
        franchise.followers = realCount;
        Franchise.updateOne(
          { _id: franchise._id },
          { $set: { followers: realCount } },
        ).exec();
      }
    });

    if (!sort || sort === "followers") {
      franchises.sort((a, b) => (b.followers || 0) - (a.followers || 0));
    }

    /*
    ----------------------------------------------------------
    AUTO-HEAL BANNERS ON EVERY FETCH  (TEMPORARY)
    ----------------------------------------------------------

    Re-resolves every franchise's banner from TMDB on each
    request and persists it if it changed. This exists purely
    so that reloading the franchise list page is enough to fix
    stale/broken banners — no separate POST /seed call needed.

    This does add one round of TMDB calls per franchise per
    request, which is fine for dev/small traffic but wasteful
    long-term. Once you've confirmed images are correct, either
    delete this block (and rely on /seed for future refreshes)
    or gate it behind a `?refreshBanners=true` query param.
    ----------------------------------------------------------
    */

    if (req.query.refreshBanners === "true") {
      franchises = await Promise.all(
        franchises.map(async (franchise) => {
          try {
            const { banner, logo } = await resolveBannerAndLogo(franchise);
            if (banner && banner !== franchise.banner) {
              franchise.banner = banner;
              if (logo) franchise.logo = logo;
              await franchise.save();
            }
          } catch (err) {
            console.error(
              `Auto-heal banner failed for "${franchise.slug}":`,
              err.message,
            );
          }
          return franchise;
        }),
      );
    }

    /*
    ----------------------------------------------------------
    AUTO SEED
    ----------------------------------------------------------

    If database is completely empty, insert default
    franchises automatically — resolving each one's banner
    from TMDB first so the very first paint has real images.
    */

    if (franchises.length === 0 && !sourceType) {
      const totalCount = await Franchise.countDocuments();

      if (totalCount === 0) {
        const resolved = [];
        for (const franchise of DEFAULT_FRANCHISES) {
          const { banner, logo } = await resolveBannerAndLogo(franchise);
          resolved.push({ ...franchise, banner, logo, followers: 0 });
        }

        await Franchise.insertMany(resolved);

        franchises = await Franchise.find(query).sort(sortOption);
      }
    }

    res.status(200).json(franchises);
  } catch (error) {
    console.error("Get franchises error:", error);

    res.status(500).json({
      message: "Failed to fetch franchises",
    });
  }
};

/*
============================================================
SEED DEFAULT FRANCHISES
============================================================

POST /api/franchises/seed

Development/admin utility.

This updates existing default franchises as well — call this
again any time to re-resolve banners against live TMDB data
(e.g. right now, to fix the broken images already in the DB).
*/

const unionArrays = (a, b) => {
  const arrA = Array.isArray(a) ? a : [];
  const arrB = Array.isArray(b) ? b : [];
  return Array.from(new Set([...arrA, ...arrB]));
};

const removeDeprecated = (values, deprecatedValues) => {
  const list = Array.isArray(values) ? values : [];
  if (!Array.isArray(deprecatedValues) || deprecatedValues.length === 0) {
    return list;
  }
  const drop = new Set(deprecatedValues.map((value) => String(value)));
  return list.filter((value) => !drop.has(String(value)));
};

exports.seedFranchises = async (req, res) => {
  try {
    const isReset = req.query.reset === "true";
    clearAllFranchiseCache();

    for (const franchise of DEFAULT_FRANCHISES) {
      const existing = await Franchise.findOne({ slug: franchise.slug });

      if (!existing) {
        const { banner, logo } = await resolveBannerAndLogo(franchise);
        await Franchise.create({
          ...franchise,
          banner,
          logo,
          status: "active",
          followers: 0,
        });
        clearFranchiseCache(franchise);
        continue;
      }

      const realFollowers = await FranchiseFollow.countDocuments({
        franchise: existing._id,
      });

      if (isReset) {
        const { banner, logo } = await resolveBannerAndLogo(franchise);
        await Franchise.updateOne(
          { slug: franchise.slug },
          {
            $set: {
              tmdbCompanyId: null,
              tmdbCompanyIds: [],
              tmdbCollectionId: null,
              tmdbCollectionIds: [],
              tmdbKeywordIds: [],
              tmdbMovieIds: [],
              tmdbTvIds: [],
              includeTitlePatterns: [],
              excludeTitlePatterns: [],
              requireKeywordWithCompany: false,
              excludeIds: [],
              removedDefaultIds: {},
              ...franchise,
              status: "active",
              banner,
              logo,
              followers: realFollowers,
            },
          },
        );
      } else {
        // Merge: union of ID arrays, preserving admin additions while respecting
        // both DEPRECATED_DEFAULT_IDS and admin removals stored in removedDefaultIds.
        const deprecated = DEPRECATED_DEFAULT_IDS[franchise.slug] || {};
        const adminRemoved = existing.removedDefaultIds || {};
        const blockedFor = (field) =>
          unionArrays(deprecated[field], adminRemoved[field]);

        const merged = {
          tmdbCollectionIds: removeDeprecated(
            unionArrays(existing.tmdbCollectionIds, franchise.tmdbCollectionIds),
            blockedFor("tmdbCollectionIds"),
          ),
          tmdbKeywordIds: removeDeprecated(
            unionArrays(existing.tmdbKeywordIds, franchise.tmdbKeywordIds),
            blockedFor("tmdbKeywordIds"),
          ),
          tmdbCompanyIds: removeDeprecated(
            unionArrays(existing.tmdbCompanyIds, franchise.tmdbCompanyIds),
            blockedFor("tmdbCompanyIds"),
          ),
          tmdbMovieIds: removeDeprecated(
            unionArrays(existing.tmdbMovieIds, franchise.tmdbMovieIds),
            blockedFor("tmdbMovieIds"),
          ),
          tmdbTvIds: removeDeprecated(
            unionArrays(existing.tmdbTvIds, franchise.tmdbTvIds),
            blockedFor("tmdbTvIds"),
          ),
          excludeIds: removeDeprecated(
            unionArrays(existing.excludeIds, franchise.excludeIds),
            blockedFor("excludeIds"),
          ),
          keywords: removeDeprecated(
            unionArrays(existing.keywords, franchise.keywords),
            blockedFor("keywords"),
          ),
          includeTitlePatterns: removeDeprecated(
            unionArrays(existing.includeTitlePatterns, franchise.includeTitlePatterns),
            blockedFor("includeTitlePatterns"),
          ),
          excludeTitlePatterns: removeDeprecated(
            unionArrays(existing.excludeTitlePatterns, franchise.excludeTitlePatterns),
            blockedFor("excludeTitlePatterns"),
          ),
          followers: realFollowers,
        };
        const deprecatedColSet = new Set(
          blockedFor("tmdbCollectionIds").map((v) => String(v)),
        );
        const deprecatedCoSet = new Set(
          blockedFor("tmdbCompanyIds").map((v) => String(v)),
        );
        if (
          existing.tmdbCollectionId == null ||
          deprecatedColSet.has(String(existing.tmdbCollectionId))
        ) {
          const fallbackCol = franchise.tmdbCollectionId ?? null;
          merged.tmdbCollectionId =
            fallbackCol != null && deprecatedColSet.has(String(fallbackCol))
              ? null
              : fallbackCol;
        }
        if (
          existing.tmdbCompanyId == null ||
          deprecatedCoSet.has(String(existing.tmdbCompanyId))
        ) {
          const fallbackCo = franchise.tmdbCompanyId ?? null;
          merged.tmdbCompanyId =
            fallbackCo != null && deprecatedCoSet.has(String(fallbackCo))
              ? null
              : fallbackCo;
        }
        if (
          !existing.banner ||
          existing.banner === LEGACY_SHARED_FALLBACK_BANNER
        ) {
          const { banner, logo } = await resolveBannerAndLogo(franchise);
          if (banner) merged.banner = banner;
          if (logo && !existing.logo) merged.logo = logo;
        }
        await Franchise.updateOne({ _id: existing._id }, { $set: merged });
      }

      clearFranchiseCache(existing);
    }

    const franchises = await Franchise.find({ status: { $ne: "draft" } }).sort({
      followers: -1,
    });

    res.status(200).json({
      success: true,
      message: isReset
        ? "Default franchises reset and seeded successfully"
        : "Default franchises merged/seeded successfully",
      franchises,
    });
  } catch (error) {
    console.error("Seed franchises error:", error);

    res.status(500).json({
      message: "Failed to seed franchises",
    });
  }
};

/*
============================================================
GET FRANCHISE DETAILS
============================================================

GET /api/franchises/:slug
*/

exports.getFranchiseDetails = async (req, res) => {
  try {
    const franchise = await Franchise.findOne({
      slug: req.params.slug,
    });

    if (!franchise) {
      return res.status(404).json({
        message: "Franchise not found",
      });
    }

    const realFollowers = await FranchiseFollow.countDocuments({
      franchise: franchise._id,
    });

    if (franchise.followers !== realFollowers) {
      franchise.followers = realFollowers;
      await Franchise.updateOne(
        { _id: franchise._id },
        { $set: { followers: realFollowers } },
      );
    }

    res.status(200).json(franchise);
  } catch (error) {
    console.error("Get franchise details error:", error);

    res.status(500).json({
      message: "Failed to fetch franchise",
    });
  }
};

/*
============================================================
GET FRANCHISE CONTENT
============================================================

GET /api/franchises/:slug/content

This fetches movies/shows automatically from TMDB.

Supported:

1. collection
2. company
3. keyword
4. curated
*/

exports.getFranchiseContent = async (req, res) => {
  try {
    const franchise = await Franchise.findOne({
      slug: req.params.slug,
    });

    if (!franchise) {
      return res.status(404).json({
        message: "Franchise not found",
      });
    }

    const pageNum = Math.max(1, Number(req.query.page) || 1);
    const search = (req.query.search || "").trim();
    const type = ["movie", "tv"].includes(req.query.type)
      ? req.query.type
      : "all";
    const sort = ["release", "title", "rating"].includes(req.query.sort)
      ? req.query.sort
      : "release";
    const returnAll = req.query.all === "true";

    if (req.query.refresh === "true") {
      clearFranchiseCache(franchise);
    }

    let { results } = await getFranchiseItems(franchise);

    // Remove duplicates
    results = Array.from(
      new Map(
        results.map((item) => [`${item.media_type}-${item.id}`, item]),
      ).values(),
    );

    if (search) {
      const normalizedSearch = search.toLowerCase();
      results = results.filter((item) =>
        (item.title || item.name || "")
          .toLowerCase()
          .includes(normalizedSearch),
      );
    }

    // Real counts across all pages (before applying the type filter)
    const total = results.length;
    const moviesCount = results.filter(
      (item) => item.media_type === "movie",
    ).length;
    const tvShowsCount = results.filter(
      (item) => item.media_type === "tv",
    ).length;

    // Filter by type on the server across all pages
    if (type === "movie" || type === "tv") {
      results = results.filter((item) => item.media_type === type);
    }

    // Sort on the server across all pages with deterministic tie-breakers
    results.sort((a, b) => {
      if (sort === "title") {
        const titleA = a.title || a.name || "";
        const titleB = b.title || b.name || "";
        const cmp = titleA.localeCompare(titleB);
        if (cmp !== 0) return cmp;
        return (a.id || 0) - (b.id || 0);
      }

      if (sort === "rating") {
        const diff = (b.vote_average || 0) - (a.vote_average || 0);
        if (diff !== 0) return diff;
      }

      const dateA = a.release_date || a.first_air_date || "";
      const dateB = b.release_date || b.first_air_date || "";
      if (!dateA && !dateB) return (a.id || 0) - (b.id || 0);
      if (!dateA) return 1;
      if (!dateB) return -1;
      const dateCmp = dateB.localeCompare(dateA);
      if (dateCmp !== 0) return dateCmp;
      const titleCmp = (a.title || a.name || "").localeCompare(
        b.title || b.name || "",
      );
      if (titleCmp !== 0) return titleCmp;
      return (a.id || 0) - (b.id || 0);
    });

    const filteredTotal = results.length;

    if (returnAll) {
      const allRated = await addWatchHubRatings(results);
      return res.status(200).json({
        franchise: {
          id: franchise._id,
          name: franchise.name,
          slug: franchise.slug,
          sourceType: franchise.sourceType,
        },
        total,
        filteredTotal,
        movies: moviesCount,
        tvShows: tvShowsCount,
        page: 1,
        totalPages: filteredTotal > 0 ? 1 : 0,
        hasMore: false,
        results: allRated,
      });
    }

    const totalPages = Math.ceil(filteredTotal / PAGE_SIZE);
    const start = (pageNum - 1) * PAGE_SIZE;
    const pageResults = await addWatchHubRatings(
      results.slice(start, start + PAGE_SIZE),
    );
    const hasMore = pageNum * PAGE_SIZE < filteredTotal;

    res.status(200).json({
      franchise: {
        id: franchise._id,
        name: franchise.name,
        slug: franchise.slug,
        sourceType: franchise.sourceType,
      },
      total,
      filteredTotal,
      movies: moviesCount,
      tvShows: tvShowsCount,
      page: pageNum,
      totalPages,
      hasMore,
      results: pageResults,
    });
  } catch (error) {
    console.error("Franchise content error:", error);
    res.status(500).json({
      message: "Failed to fetch franchise content",
    });
  }
};

/*
============================================================
CREATE FRANCHISE
============================================================

POST /api/franchises

ADMIN ONLY
*/

exports.createFranchise = async (req, res) => {
  try {
    const {
      name,
      slug,
      description,
      logo,
      banner,
      sourceType,
      tmdbCollectionId,
      tmdbCompanyId,
      tmdbCompanyIds,
      keywords,
      tmdbCollectionIds,
      tmdbKeywordIds,
      tmdbMovieIds,
      tmdbTvIds,
      includeTitlePatterns,
      excludeTitlePatterns,
      requireKeywordWithCompany,
      excludeIds,
    } = req.body;

    /*
    ----------------------------------------------------------
    BASIC VALIDATION
    ----------------------------------------------------------
    */

    if (!name || !slug || !sourceType) {
      return res.status(400).json({
        message: "Name, slug and sourceType are required",
      });
    }

    /*
    ----------------------------------------------------------
    SOURCE VALIDATION
    ----------------------------------------------------------
    */

    if (
      sourceType === "collection" &&
      !tmdbCollectionId &&
      (!Array.isArray(tmdbCollectionIds) || tmdbCollectionIds.length === 0)
    ) {
      return res.status(400).json({
        message: "A TMDB collection ID is required for collection franchises",
      });
    }

    if (
      sourceType === "company" &&
      !tmdbCompanyId &&
      (!Array.isArray(tmdbCompanyIds) || tmdbCompanyIds.length === 0)
    ) {
      return res.status(400).json({
        message: "tmdbCompanyId or tmdbCompanyIds is required for company franchises",
      });
    }

    if (
      sourceType === "keyword" &&
      (!Array.isArray(tmdbKeywordIds) || tmdbKeywordIds.length === 0)
    ) {
      return res.status(400).json({
        message: "At least one TMDB keyword ID is required for keyword franchises",
      });
    }

    if (
      sourceType === "curated" &&
      (!tmdbCollectionIds?.length &&
        !tmdbKeywordIds?.length &&
        !tmdbMovieIds?.length &&
        !tmdbTvIds?.length &&
        !tmdbCompanyId &&
        !tmdbCompanyIds?.length)
    ) {
      return res.status(400).json({
        message:
          "Curated franchises require at least one TMDB collection, keyword, movie, TV, or company ID",
      });
    }

    /*
    ----------------------------------------------------------
    CHECK DUPLICATE SLUG
    ----------------------------------------------------------
    */

    const existing = await Franchise.findOne({
      slug,
    });

    if (existing) {
      return res.status(409).json({
        message: "A franchise with this slug already exists",
      });
    }

    /*
    ----------------------------------------------------------
    RESOLVE BANNER FROM TMDB IF NOT PROVIDED
    ----------------------------------------------------------
    */

    let resolvedBanner = banner;
    if (!resolvedBanner) {
      const resolved = await resolveBannerAndLogo({
        slug,
        sourceType,
        tmdbCollectionId,
        tmdbCompanyId,
        tmdbCompanyIds,
        keywords,
        tmdbCollectionIds,
        tmdbKeywordIds,
        tmdbMovieIds,
        tmdbTvIds,
        includeTitlePatterns,
        excludeTitlePatterns,
        requireKeywordWithCompany,
        excludeIds,
        banner: "",
        logo: "",
      });
      resolvedBanner = resolved.banner;
    }

    /*
    ----------------------------------------------------------
    CREATE
    ----------------------------------------------------------
    */

    const franchise = await Franchise.create({
      name,
      slug,
      description,
      logo,
      banner: resolvedBanner,
      sourceType,
      tmdbCollectionId:
        sourceType === "collection" || sourceType === "curated"
          ? tmdbCollectionId
          : undefined,

      tmdbCompanyId:
        sourceType === "company" || sourceType === "curated"
          ? tmdbCompanyId
          : undefined,

      tmdbCompanyIds:
        (sourceType === "company" || sourceType === "curated") &&
        Array.isArray(tmdbCompanyIds)
          ? tmdbCompanyIds
          : [],

      keywords: Array.isArray(keywords) ? keywords : [],
      tmdbCollectionIds: Array.isArray(tmdbCollectionIds)
        ? tmdbCollectionIds
        : [],
      tmdbKeywordIds: Array.isArray(tmdbKeywordIds) ? tmdbKeywordIds : [],
      tmdbMovieIds: Array.isArray(tmdbMovieIds) ? tmdbMovieIds : [],
      tmdbTvIds: Array.isArray(tmdbTvIds) ? tmdbTvIds : [],
      includeTitlePatterns: Array.isArray(includeTitlePatterns)
        ? includeTitlePatterns
        : [],
      excludeTitlePatterns: Array.isArray(excludeTitlePatterns)
        ? excludeTitlePatterns
        : [],
      requireKeywordWithCompany: Boolean(requireKeywordWithCompany),
      excludeIds: Array.isArray(excludeIds) ? excludeIds : [],

      followers: 0,
    });
    clearFranchiseCache(franchise);

    res.status(201).json(franchise);
  } catch (error) {
    console.error("Create franchise error:", error);

    /*
    ----------------------------------------------------------
    MONGOOSE VALIDATION ERROR
    ----------------------------------------------------------
    */

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }

    /*
    ----------------------------------------------------------
    DUPLICATE KEY
    ----------------------------------------------------------
    */

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Franchise already exists",
      });
    }

    res.status(500).json({
      message: "Failed to create franchise",
    });
  }
};

/*
============================================================
UPDATE FRANCHISE
============================================================

PUT /api/franchises/:id

ADMIN ONLY
*/

exports.updateFranchise = async (req, res) => {
  try {
    const existing = await Franchise.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({
        message: "Franchise not found",
      });
    }

    const next = {
      ...existing.toObject(),
      ...req.body,
    };
    if (next.sourceType === "collection" && !next.tmdbCollectionId && !next.tmdbCollectionIds?.length) {
      return res.status(400).json({
        message: "A TMDB collection ID is required for collection franchises",
      });
    }
    if (
      next.sourceType === "company" &&
      !next.tmdbCompanyId &&
      !next.tmdbCompanyIds?.length
    ) {
      return res.status(400).json({
        message: "tmdbCompanyId or tmdbCompanyIds is required for company franchises",
      });
    }
    if (
      next.sourceType === "keyword" &&
      (!Array.isArray(next.tmdbKeywordIds) || next.tmdbKeywordIds.length === 0)
    ) {
      return res.status(400).json({
        message: "At least one TMDB keyword ID is required for keyword franchises",
      });
    }
    if (
      next.sourceType === "curated" &&
      (!next.tmdbCollectionIds?.length &&
        !next.tmdbKeywordIds?.length &&
        !next.tmdbMovieIds?.length &&
        !next.tmdbTvIds?.length &&
        !next.tmdbCompanyId &&
        !next.tmdbCompanyIds?.length)
    ) {
      return res.status(400).json({
        message:
          "Curated franchises require at least one TMDB collection, keyword, movie, TV, or company ID",
      });
    }

    const franchise = await Franchise.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      },
    );

    if (!franchise) {
      return res.status(404).json({
        message: "Franchise not found",
      });
    }
    clearFranchiseCache(franchise);

    res.status(200).json(franchise);
  } catch (error) {
    console.error("Update franchise error:", error);

    if (error.name === "ValidationError") {
      return res.status(400).json({
        message: error.message,
      });
    }

    res.status(500).json({
      message: "Failed to update franchise",
    });
  }
};

/*
============================================================
DELETE FRANCHISE
============================================================

DELETE /api/franchises/:id

ADMIN ONLY
*/

exports.deleteFranchise = async (req, res) => {
  try {
    const franchise = await Franchise.findById(req.params.id);

    if (!franchise) {
      return res.status(404).json({
        message: "Franchise not found",
      });
    }

    /*
    ----------------------------------------------------------
    DELETE ALL FOLLOW RECORDS
    ----------------------------------------------------------
    */

    await FranchiseFollow.deleteMany({
      franchise: franchise._id,
    });

    /*
    ----------------------------------------------------------
    DELETE FRANCHISE
    ----------------------------------------------------------
    */

    await Franchise.findByIdAndDelete(franchise._id);
    clearFranchiseCache(franchise);

    res.status(200).json({
      success: true,
      message: "Franchise deleted successfully",
    });
  } catch (error) {
    console.error("Delete franchise error:", error);

    res.status(500).json({
      message: "Failed to delete franchise",
    });
  }
};

/*
============================================================
FOLLOW FRANCHISE
============================================================

POST /api/franchises/follow/:id

AUTHENTICATED USER
*/

exports.followFranchise = async (req, res) => {
  try {
    const franchiseId = req.params.id;

    /*
    ----------------------------------------------------------
    CHECK FRANCHISE
    ----------------------------------------------------------
    */

    const franchise = await Franchise.findById(franchiseId);

    if (!franchise) {
      return res.status(404).json({
        message: "Franchise not found",
      });
    }

    /*
    ----------------------------------------------------------
    CHECK EXISTING FOLLOW
    ----------------------------------------------------------
    */

    const existing = await FranchiseFollow.findOne({
      user: req.user.id,
      franchise: franchiseId,
    });

    if (existing) {
      return res.status(400).json({
        message: "Already following",
      });
    }

    /*
    ----------------------------------------------------------
    CREATE FOLLOW
    ----------------------------------------------------------
    */

    await FranchiseFollow.create({
      user: req.user.id,
      franchise: franchiseId,
    });

    /*
    ----------------------------------------------------------
    UPDATE REAL FOLLOWERS COUNT
    ----------------------------------------------------------
    */

    const realFollowers = await FranchiseFollow.countDocuments({
      franchise: franchiseId,
    });

    await Franchise.findByIdAndUpdate(franchiseId, {
      $set: {
        followers: realFollowers,
      },
    });

    res.status(200).json({
      success: true,
      message: "Franchise followed successfully",
      followers: realFollowers,
    });
  } catch (error) {
    console.error("Follow franchise error:", error);

    res.status(500).json({
      message: "Failed to follow franchise",
    });
  }
};

/*
============================================================
UNFOLLOW FRANCHISE
============================================================

DELETE /api/franchises/follow/:id

AUTHENTICATED USER
*/

exports.unfollowFranchise = async (req, res) => {
  try {
    const franchiseId = req.params.id;

    /*
    ----------------------------------------------------------
    REMOVE FOLLOW
    ----------------------------------------------------------
    */

    const follow = await FranchiseFollow.findOneAndDelete({
      user: req.user.id,
      franchise: franchiseId,
    });

    if (!follow) {
      return res.status(404).json({
        message: "Not following this franchise",
      });
    }

    /*
    ----------------------------------------------------------
    UPDATE REAL FOLLOWERS COUNT
    ----------------------------------------------------------
    */

    const realFollowers = await FranchiseFollow.countDocuments({
      franchise: franchiseId,
    });

    await Franchise.findByIdAndUpdate(franchiseId, {
      $set: {
        followers: realFollowers,
      },
    });

    res.status(200).json({
      success: true,
      message: "Franchise unfollowed successfully",
      followers: realFollowers,
    });
  } catch (error) {
    console.error("Unfollow franchise error:", error);

    res.status(500).json({
      message: "Failed to unfollow franchise",
    });
  }
};

/*
============================================================
MY FOLLOWING FRANCHISES
============================================================

GET /api/franchises/my/following

AUTHENTICATED USER
*/

exports.myFranchises = async (req, res) => {
  try {
    const follows = await FranchiseFollow.find({
      user: req.user.id,
    })
      .populate("franchise")
      .sort({
        createdAt: -1,
      });

    const franchises = follows
      .map((follow) => follow.franchise)
      .filter(Boolean);

    res.status(200).json(franchises);
  } catch (error) {
    console.error("My franchises error:", error);

    res.status(500).json({
      message: "Failed to fetch franchises",
    });
  }
};

/*
============================================================
PART 2 - FRANCHISE BUILDER (ADMIN)
============================================================
*/

const slugifyName = (value) =>
  String(value || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const CONFIDENCE_RANK = { high: 3, medium: 2, low: 1 };

const upsertPreviewItem = (map, item) => {
  if (!item || !item.id || !item.mediaType) return;
  const key = `${item.mediaType}-${item.id}`;
  const existing = map.get(key);
  if (!existing || CONFIDENCE_RANK[item.confidence] > CONFIDENCE_RANK[existing.confidence]) {
    map.set(key, item);
  }
};

exports.buildFranchiseDraft = async (req, res) => {
  try {
    const { name, extraTerms = [] } = req.body || {};
    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Franchise name is required" });
    }

    const terms = [name.trim()]
      .concat(Array.isArray(extraTerms) ? extraTerms : [])
      .map((t) => String(t || "").trim())
      .filter((t, i, arr) => t && arr.indexOf(t) === i);

    const warnings = [];
    const collectionMap = new Map();
    const keywordSearchMap = new Map();
    const companyMap = new Map();
    const movieMap = new Map();
    const tvMap = new Map();

    for (const term of terms) {
      const [colRes, kwRes, coRes, movRes, tvRes] = await Promise.all([
        fetchFromTMDBWithRetry("/search/collection", { query: term, include_adult: false }),
        fetchFromTMDBWithRetry("/search/keyword", { query: term }),
        fetchFromTMDBWithRetry("/search/company", { query: term }),
        fetchFromTMDBWithRetry("/search/movie", { query: term, include_adult: false }),
        fetchFromTMDBWithRetry("/search/tv", { query: term, include_adult: false }),
      ]);

      if (!colRes.ok) warnings.push(`Collection search failed for "${term}": ${colRes.error}`);
      if (!kwRes.ok) warnings.push(`Keyword search failed for "${term}": ${kwRes.error}`);
      if (!coRes.ok) warnings.push(`Company search failed for "${term}": ${coRes.error}`);
      if (!movRes.ok) warnings.push(`Movie search failed for "${term}": ${movRes.error}`);
      if (!tvRes.ok) warnings.push(`TV search failed for "${term}": ${tvRes.error}`);

      for (const c of (colRes.data?.results || []).slice(0, 8)) {
        if (!collectionMap.has(c.id)) collectionMap.set(c.id, c);
      }
      for (const k of (kwRes.data?.results || []).slice(0, 8)) {
        if (!keywordSearchMap.has(k.id)) keywordSearchMap.set(k.id, k);
      }
      for (const co of (coRes.data?.results || []).slice(0, 8)) {
        if (!companyMap.has(co.id)) companyMap.set(co.id, co);
      }
      for (const m of (movRes.data?.results || []).slice(0, 10)) {
        if (!movieMap.has(m.id)) movieMap.set(m.id, m);
      }
      for (const t of (tvRes.data?.results || []).slice(0, 10)) {
        if (!tvMap.has(t.id)) tvMap.set(t.id, t);
      }
    }

    const seedMovies = Array.from(movieMap.values())
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 10);
    const seedTv = Array.from(tvMap.values())
      .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
      .slice(0, 10);

    const keywordCounts = new Map();
    const movieSeedDetails = await inBatches(seedMovies, 5, async (m) => {
      const [detailRes, kwRes] = await Promise.all([
        fetchFromTMDBWithRetry(`/movie/${m.id}`),
        fetchFromTMDBWithRetry(`/movie/${m.id}/keywords`),
      ]);
      return { summary: m, detailRes, kwRes };
    });

    for (const { detailRes, kwRes } of movieSeedDetails) {
      const col = detailRes.data?.belongs_to_collection;
      if (col?.id && !collectionMap.has(col.id)) {
        collectionMap.set(col.id, col);
      }
      const kws = kwRes.data?.keywords || [];
      const seenInSeed = new Set();
      for (const kw of kws) {
        if (seenInSeed.has(kw.id)) continue;
        seenInSeed.add(kw.id);
        const cur = keywordCounts.get(kw.id) || { id: kw.id, name: kw.name, count: 0 };
        cur.count += 1;
        keywordCounts.set(kw.id, cur);
      }
    }

    const tvSeedDetails = await inBatches(seedTv, 5, async (t) => ({
      summary: t,
      kwRes: await fetchFromTMDBWithRetry(`/tv/${t.id}/keywords`),
    }));

    for (const { kwRes } of tvSeedDetails) {
      const kws = kwRes.data?.results || [];
      const seenInSeed = new Set();
      for (const kw of kws) {
        if (seenInSeed.has(kw.id)) continue;
        seenInSeed.add(kw.id);
        const cur = keywordCounts.get(kw.id) || { id: kw.id, name: kw.name, count: 0 };
        cur.count += 1;
        keywordCounts.set(kw.id, cur);
      }
    }

    const totalSeeds = seedMovies.length + seedTv.length;
    const minSeedHits = totalSeeds > 0 ? Math.max(2, Math.ceil(totalSeeds * 0.4)) : 2;
    const proposedKeywords = Array.from(keywordCounts.values())
      .filter((k) => k.count >= minSeedHits || (totalSeeds < 3 && k.count >= 1))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
      .map((k) => ({
        id: k.id,
        name: k.name,
        seedFrequency: totalSeeds > 0 ? Number((k.count / totalSeeds).toFixed(2)) : 0,
      }));

    // Include top direct keyword search matches that weren't in proposedKeywords as 0-frequency candidates
    const candidateKeywords = [...proposedKeywords];
    for (const kw of keywordSearchMap.values()) {
      if (!candidateKeywords.some((c) => c.id === kw.id) && candidateKeywords.length < 15) {
        candidateKeywords.push({ id: kw.id, name: kw.name, seedFrequency: 0 });
      }
    }

    const previewMap = new Map();
    const candidateCollections = [];
    const collectionIds = Array.from(collectionMap.keys()).slice(0, 12);
    const fullCollections = await inBatches(collectionIds, 5, async (id) => ({
      id,
      res: await fetchFromTMDBWithRetry(`/collection/${id}`),
    }));

    for (const { id, res: colRes } of fullCollections) {
      if (!colRes.ok || !colRes.data) {
        warnings.push(`Failed to load collection ${id}: ${colRes.error}`);
        continue;
      }
      const parts = Array.isArray(colRes.data.parts) ? colRes.data.parts : [];
      candidateCollections.push({
        id: colRes.data.id,
        name: colRes.data.name,
        parts: parts.length,
      });
      for (const p of parts) {
        const rd = p.release_date || "";
        upsertPreviewItem(previewMap, {
          mediaType: "movie",
          id: p.id,
          title: p.title || p.original_title || "",
          year: rd.slice(0, 4) || "",
          posterPath: p.poster_path || null,
          source: `collection:${colRes.data.name}`,
          confidence: "high",
        });
      }
    }

    const proposedKwIds = proposedKeywords.map((k) => k.id);
    if (proposedKwIds.length > 0) {
      for (let page = 1; page <= MAX_DRAFT_PREVIEW_PAGES; page += 1) {
        const params = {
          with_keywords: proposedKwIds.join("|"),
          sort_by: "popularity.desc",
          include_adult: false,
          page,
        };
        const [mDisc, tDisc] = await Promise.all([
          fetchFromTMDBWithRetry("/discover/movie", params),
          fetchFromTMDBWithRetry("/discover/tv", params),
        ]);
        for (const m of mDisc.data?.results || []) {
          upsertPreviewItem(previewMap, {
            mediaType: "movie",
            id: m.id,
            title: m.title || m.original_title || "",
            year: (m.release_date || "").slice(0, 4) || "",
            posterPath: m.poster_path || null,
            source: "keyword_discover",
            confidence: "medium",
          });
        }
        for (const t of tDisc.data?.results || []) {
          upsertPreviewItem(previewMap, {
            mediaType: "tv",
            id: t.id,
            title: t.name || t.original_name || "",
            year: (t.first_air_date || "").slice(0, 4) || "",
            posterPath: t.poster_path || null,
            source: "keyword_discover",
            confidence: "medium",
          });
        }
        const mPages = mDisc.data?.total_pages || 1;
        const tPages = tDisc.data?.total_pages || 1;
        if (page >= mPages && page >= tPages) break;
      }
    }

    for (const m of seedMovies) {
      upsertPreviewItem(previewMap, {
        mediaType: "movie",
        id: m.id,
        title: m.title || m.original_title || "",
        year: (m.release_date || "").slice(0, 4) || "",
        posterPath: m.poster_path || null,
        source: "text_search",
        confidence: "low",
      });
    }
    for (const t of seedTv) {
      upsertPreviewItem(previewMap, {
        mediaType: "tv",
        id: t.id,
        title: t.name || t.original_name || "",
        year: (t.first_air_date || "").slice(0, 4) || "",
        posterPath: t.poster_path || null,
        source: "text_search",
        confidence: "low",
      });
    }

    const previewItems = Array.from(previewMap.values()).sort(
      (a, b) => CONFIDENCE_RANK[b.confidence] - CONFIDENCE_RANK[a.confidence],
    );

    res.status(200).json({
      suggestedSlug: slugifyName(name),
      suggestedName: name.trim(),
      candidateCollections,
      candidateKeywords,
      candidateCompanies: Array.from(companyMap.values())
        .slice(0, 12)
        .map((co) => ({ id: co.id, name: co.name })),
      previewItems,
      warnings,
    });
  } catch (error) {
    console.error("Build franchise draft error:", error);
    res.status(500).json({ message: "Failed to build franchise draft" });
  }
};

exports.saveBuiltFranchise = async (req, res) => {
  try {
    const {
      name,
      slug,
      description = "",
      sourceType = "curated",
      tmdbCollectionIds = [],
      tmdbKeywordIds = [],
      tmdbCompanyIds = [],
      tmdbMovieIds = [],
      tmdbTvIds = [],
      excludeIds = [],
      includeTitlePatterns = [],
      excludeTitlePatterns = [],
      requireKeywordWithCompany = false,
      keywords = [],
      banner = "",
      logo = "",
    } = req.body || {};

    if (!name || !slug) {
      return res.status(400).json({ message: "Name and slug are required" });
    }

    const colIds = Array.isArray(tmdbCollectionIds) ? tmdbCollectionIds.filter((x) => x != null) : [];
    const kwIds = Array.isArray(tmdbKeywordIds) ? tmdbKeywordIds.filter((x) => x != null) : [];
    const coIds = Array.isArray(tmdbCompanyIds) ? tmdbCompanyIds.filter((x) => x != null) : [];
    const movIds = Array.isArray(tmdbMovieIds) ? tmdbMovieIds.filter((x) => x != null) : [];
    const tvIds = Array.isArray(tmdbTvIds) ? tmdbTvIds.filter((x) => x != null) : [];

    if (!colIds.length && !kwIds.length && !coIds.length && !movIds.length && !tvIds.length) {
      return res.status(400).json({
        message: "At least one TMDB collection, keyword, company, movie, or TV ID is required",
      });
    }

    const existing = await Franchise.findOne({ slug: slug.trim() });
    if (existing) {
      return res.status(409).json({ message: "A franchise with this slug already exists" });
    }

    const payloadForBanner = {
      slug: slug.trim(),
      sourceType,
      tmdbCollectionIds: colIds,
      tmdbKeywordIds: kwIds,
      tmdbCompanyIds: coIds,
      tmdbMovieIds: movIds,
      tmdbTvIds: tvIds,
      excludeIds: Array.isArray(excludeIds) ? excludeIds : [],
      banner,
      logo,
    };

    let resolvedBanner = banner;
    if (!resolvedBanner) {
      const resolved = await resolveBannerAndLogo(payloadForBanner);
      resolvedBanner = resolved.banner;
    }

    const franchise = await Franchise.create({
      name: name.trim(),
      slug: slug.trim(),
      description,
      logo,
      banner: resolvedBanner,
      sourceType,
      status: "active",
      tmdbCollectionIds: colIds,
      tmdbKeywordIds: kwIds,
      tmdbCompanyIds: coIds,
      tmdbMovieIds: movIds,
      tmdbTvIds: tvIds,
      excludeIds: Array.isArray(excludeIds) ? excludeIds : [],
      includeTitlePatterns: Array.isArray(includeTitlePatterns) ? includeTitlePatterns : [],
      excludeTitlePatterns: Array.isArray(excludeTitlePatterns) ? excludeTitlePatterns : [],
      requireKeywordWithCompany: Boolean(requireKeywordWithCompany),
      keywords: Array.isArray(keywords) && keywords.length ? keywords : [name.trim()],
      followers: 0,
    });

    clearFranchiseCache(franchise);
    res.status(201).json(franchise);
  } catch (error) {
    console.error("Save built franchise error:", error);
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: error.message });
    }
    res.status(500).json({ message: "Failed to save franchise" });
  }
};

exports.updateFranchiseSources = async (req, res) => {
  try {
    const franchise = await Franchise.findById(req.params.id);
    if (!franchise) {
      return res.status(404).json({ message: "Franchise not found" });
    }

    const { add = {}, remove = {} } = req.body || {};
    const numericFields = new Set([
      "tmdbCollectionIds",
      "tmdbKeywordIds",
      "tmdbCompanyIds",
      "tmdbMovieIds",
      "tmdbTvIds",
    ]);
    const arrayFields = [
      "tmdbCollectionIds",
      "tmdbKeywordIds",
      "tmdbCompanyIds",
      "tmdbMovieIds",
      "tmdbTvIds",
      "excludeIds",
      "includeTitlePatterns",
      "excludeTitlePatterns",
      "keywords",
    ];

    const normalizeValues = (field, values) => {
      if (!Array.isArray(values)) return [];
      if (numericFields.has(field)) {
        return values.map((v) => Number(v)).filter((v) => Number.isFinite(v));
      }
      return values
        .map((v) => String(v ?? "").trim())
        .filter(Boolean);
    };

    const removedDefaultIds = {};
    const existingRemoved = franchise.removedDefaultIds || {};

    for (const field of arrayFields) {
      const current = normalizeValues(field, franchise[field]);
      const toAdd = normalizeValues(field, add[field]);
      const toAddSet = new Set(toAdd);
      const toRemove = new Set(normalizeValues(field, remove[field]));
      const next = unionArrays(current, toAdd).filter(
        (item) => !toRemove.has(item),
      );
      franchise[field] = next;

      // Record removed IDs so merge seeding won't re-add them.
      // Manually re-adding an ID clears it from removedDefaultIds.
      const prevRemoved = normalizeValues(field, existingRemoved[field]);
      removedDefaultIds[field] = unionArrays(
        prevRemoved.filter((item) => !toAddSet.has(item)),
        Array.from(toRemove),
      );

      // Keep legacy singular ID fields consistent if a removed ID matched them
      if (field === "tmdbCollectionIds" && franchise.tmdbCollectionId != null) {
        if (toRemove.has(Number(franchise.tmdbCollectionId))) {
          franchise.tmdbCollectionId = next[0] ?? null;
        }
      }
      if (field === "tmdbCompanyIds" && franchise.tmdbCompanyId != null) {
        if (toRemove.has(Number(franchise.tmdbCompanyId))) {
          franchise.tmdbCompanyId = next[0] ?? null;
        }
      }
    }

    franchise.removedDefaultIds = removedDefaultIds;
    franchise.markModified("removedDefaultIds");

    // Drop any pending suggestions that were manually excluded
    const excludedSet = new Set(franchise.excludeIds || []);
    if (excludedSet.size > 0 && Array.isArray(franchise.pendingSuggestions)) {
      franchise.pendingSuggestions = franchise.pendingSuggestions.filter(
        (s) => !excludedSet.has(`${s.mediaType}-${s.tmdbId}`),
      );
    }

    await franchise.save();
    clearFranchiseCache(franchise);
    res.status(200).json(franchise);
  } catch (error) {
    console.error("Update franchise sources error:", error);
    res.status(500).json({ message: "Failed to update franchise sources" });
  }
};

/*
============================================================
PART 3 - GENERIC NEW-RELEASE WATCHER
============================================================
*/

const escapeRegex = (str) =>
  String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const titleContainsWholeWord = (item, keyword) => {
  const trimmed = String(keyword || "").trim();
  if (!trimmed) return false;
  const title =
    item?.title ||
    item?.name ||
    item?.original_title ||
    item?.original_name ||
    "";
  if (!title) return false;
  const regex = new RegExp(
    `(?<![\\p{L}\\p{N}])${escapeRegex(trimmed)}(?![\\p{L}\\p{N}])`,
    "iu",
  );
  return regex.test(title);
};

const findNewReleases = async (franchise) => {
  const { results: currentItems } = await getFranchiseItems(franchise);
  const existingKeys = new Set(
    currentItems.map((item) => `${item.media_type}-${item.id}`),
  );
  const excluded = new Set(
    Array.isArray(franchise.excludeIds) ? franchise.excludeIds : [],
  );
  const ignored = new Set(
    Array.isArray(franchise.ignoredSuggestionIds)
      ? franchise.ignoredSuggestionIds
      : [],
  );

  const includeRegexes = compileTitlePatterns(franchise.includeTitlePatterns);
  const excludeRegexes = compileTitlePatterns(franchise.excludeTitlePatterns);

  const now = new Date();
  const twelveMonthsAgo = new Date(now);
  twelveMonthsAgo.setFullYear(twelveMonthsAgo.getFullYear() - 1);
  const minDateISO = twelveMonthsAgo.toISOString().slice(0, 10);

  const autoAddedMovies = new Map();
  const autoAddedTv = new Map();
  const pendingCandidates = new Map();

  const recordAutoAdd = (item, mediaType, source) => {
    if (!item || !item.id) return;
    const numericId = Number(item.id);
    if (!Number.isFinite(numericId)) return;
    const key = `${mediaType}-${numericId}`;
    if (excluded.has(key) || ignored.has(key)) return;

    const releaseDate = item.release_date || item.first_air_date || "";
    if (!releaseDate || releaseDate < minDateISO) return;

    if (!matchesTitlePatterns(item, includeRegexes, excludeRegexes)) {
      return;
    }

    const existingIdList =
      mediaType === "movie" ? franchise.tmdbMovieIds : franchise.tmdbTvIds;
    const alreadyStored =
      Array.isArray(existingIdList) &&
      existingIdList.some((id) => Number(id) === numericId);
    if (alreadyStored) return;

    const targetMap = mediaType === "movie" ? autoAddedMovies : autoAddedTv;
    if (!targetMap.has(numericId)) {
      targetMap.set(numericId, {
        mediaType,
        tmdbId: numericId,
        title:
          item.title ||
          item.name ||
          item.original_title ||
          item.original_name ||
          "",
        year: releaseDate.slice(0, 4),
        releaseDate,
        source,
      });
    }
  };

  const addPendingCandidate = (item, mediaType, source) => {
    if (!item || !item.id) return;
    const numericId = Number(item.id);
    if (!Number.isFinite(numericId)) return;
    const key = `${mediaType}-${numericId}`;
    if (
      existingKeys.has(key) ||
      excluded.has(key) ||
      ignored.has(key) ||
      (autoAddedMovies.has(numericId) && mediaType === "movie") ||
      (autoAddedTv.has(numericId) && mediaType === "tv")
    ) {
      return;
    }

    const releaseDate = item.release_date || item.first_air_date || "";
    if (!releaseDate || releaseDate < minDateISO) return;

    if (!matchesTitlePatterns(item, includeRegexes, excludeRegexes)) {
      return;
    }

    if (!pendingCandidates.has(key)) {
      pendingCandidates.set(key, {
        mediaType,
        tmdbId: numericId,
        title:
          item.title ||
          item.name ||
          item.original_title ||
          item.original_name ||
          "",
        year: releaseDate.slice(0, 4),
        posterPath: item.poster_path || null,
        releaseDate,
        foundAt: new Date(),
        source,
        _popularity: item.popularity || 0,
      });
    }
  };

  // (a) Re-fetch collections (structured source -> auto-add passing matches)
  const colIds = unionArrays(
    franchise.tmdbCollectionIds,
    franchise.tmdbCollectionId != null ? [franchise.tmdbCollectionId] : [],
  ).filter((id) => id != null);

  const cols = await inBatches(colIds, 5, (id) =>
    fetchFromTMDBWithRetry(`/collection/${id}`, {}, 3),
  );
  for (const res of cols) {
    for (const part of res.data?.parts || []) {
      recordAutoAdd(part, "movie", `collection:${res.data?.name || ""}`);
    }
  }

  // (b) Keyword and company discover across ALL result pages (structured -> auto-add)
  const kwIds = (
    Array.isArray(franchise.tmdbKeywordIds) ? franchise.tmdbKeywordIds : []
  ).filter((id) => id != null);
  const coIds = unionArrays(
    franchise.tmdbCompanyIds,
    franchise.tmdbCompanyId != null ? [franchise.tmdbCompanyId] : [],
  ).filter((id) => id != null);

  const scanStructuredDiscover = async (source, baseParams) => {
    const [movieRes, tvRes] = await Promise.all([
      fetchAllDiscoverPages({
        endpoint: "/discover/movie",
        mediaType: "movie",
        paramsBase: {
          ...baseParams,
          sort_by: "primary_release_date.desc",
          "primary_release_date.gte": minDateISO,
          include_adult: false,
        },
        maxPages: MAX_DISCOVER_PAGES,
        includeRegexes,
        excludeRegexes,
        type: source,
        label: franchise.slug,
      }),
      fetchAllDiscoverPages({
        endpoint: "/discover/tv",
        mediaType: "tv",
        paramsBase: {
          ...baseParams,
          sort_by: "first_air_date.desc",
          "first_air_date.gte": minDateISO,
          include_adult: false,
        },
        maxPages: MAX_DISCOVER_PAGES,
        includeRegexes,
        excludeRegexes,
        type: source,
        label: franchise.slug,
      }),
    ]);

    for (const m of movieRes.collected) recordAutoAdd(m, "movie", source);
    for (const t of tvRes.collected) recordAutoAdd(t, "tv", source);
  };

  if (
    franchise.requireKeywordWithCompany &&
    coIds.length > 0 &&
    kwIds.length > 0
  ) {
    await scanStructuredDiscover("company_keyword_and", {
      with_companies: coIds.join("|"),
      with_keywords: kwIds.join("|"),
    });
  } else {
    if (kwIds.length > 0) {
      await scanStructuredDiscover("keyword_discover", {
        with_keywords: kwIds.join("|"),
      });
    }
    if (coIds.length > 0) {
      await scanStructuredDiscover("company_discover", {
        with_companies: coIds.join("|"),
      });
    }
  }

  // Persist auto-added matches from collection, company, and keyword sources
  const addedMovieIds = Array.from(autoAddedMovies.keys());
  const addedTvIds = Array.from(autoAddedTv.keys());
  if (addedMovieIds.length > 0) {
    franchise.tmdbMovieIds = unionArrays(franchise.tmdbMovieIds, addedMovieIds);
  }
  if (addedTvIds.length > 0) {
    franchise.tmdbTvIds = unionArrays(franchise.tmdbTvIds, addedTvIds);
  }

  // (c) Text search of franchise.keywords (1 page per keyword, whole-word title match)
  // -> pendingSuggestions only (never auto-added)
  const textTerms = (
    Array.isArray(franchise.keywords) ? franchise.keywords : []
  )
    .map((k) => String(k || "").trim())
    .filter(Boolean);

  for (const term of textTerms) {
    const [movieResults, tvResults] = await Promise.all([
      fetchAllSearchPages({
        endpoint: "/search/movie",
        query: term,
        maxPages: 1,
      }),
      fetchAllSearchPages({
        endpoint: "/search/tv",
        query: term,
        maxPages: 1,
      }),
    ]);
    for (const m of movieResults) {
      if (titleContainsWholeWord(m, term)) {
        addPendingCandidate(m, "movie", "keyword_text_fallback");
      }
    }
    for (const t of tvResults) {
      if (titleContainsWholeWord(t, term)) {
        addPendingCandidate(t, "tv", "keyword_text_fallback");
      }
    }
  }

  const top20 = Array.from(pendingCandidates.values())
    .sort((a, b) => {
      if (b._popularity !== a._popularity) return b._popularity - a._popularity;
      return b.releaseDate.localeCompare(a.releaseDate);
    })
    .slice(0, 20)
    .map(({ _popularity, ...rest }) => rest);

  franchise.pendingSuggestions = top20;
  franchise.lastScanAt = new Date();
  await franchise.save();

  if (addedMovieIds.length > 0 || addedTvIds.length > 0) {
    clearFranchiseCache(franchise);
  }

  return {
    added: {
      movies: Array.from(autoAddedMovies.values()),
      tv: Array.from(autoAddedTv.values()),
    },
    pendingSuggestions: top20,
  };
};

exports.findNewReleases = findNewReleases;

exports.scanFranchiseReleases = async (req, res) => {
  try {
    const franchise = await Franchise.findOne({ slug: req.params.slug });
    if (!franchise) {
      return res.status(404).json({ message: "Franchise not found" });
    }
    const { added, pendingSuggestions } = await findNewReleases(franchise);
    res.status(200).json({
      slug: franchise.slug,
      addedCount: added.movies.length + added.tv.length,
      added,
      count: pendingSuggestions.length,
      pendingSuggestions,
      lastScanAt: franchise.lastScanAt,
    });
  } catch (error) {
    console.error("Scan franchise releases error:", error);
    res.status(500).json({ message: "Failed to scan for new releases" });
  }
};

exports.getSuggestionsSummary = async (req, res) => {
  try {
    const franchises = await Franchise.find({ status: { $ne: "draft" } }).select(
      "name slug pendingSuggestions lastScanAt healthIssues lastHealthCheckAt",
    );
    const summary = franchises.map((f) => ({
      _id: f._id,
      name: f.name,
      slug: f.slug,
      pendingCount: Array.isArray(f.pendingSuggestions) ? f.pendingSuggestions.length : 0,
      lastScanAt: f.lastScanAt,
      healthIssuesCount: Array.isArray(f.healthIssues) ? f.healthIssues.length : 0,
      lastHealthCheckAt: f.lastHealthCheckAt,
    }));
    res.status(200).json(summary);
  } catch (error) {
    console.error("Get suggestions summary error:", error);
    res.status(500).json({ message: "Failed to fetch suggestions summary" });
  }
};

exports.getFranchiseSuggestions = async (req, res) => {
  try {
    const franchise = await Franchise.findOne({ slug: req.params.slug });
    if (!franchise) {
      return res.status(404).json({ message: "Franchise not found" });
    }
    res.status(200).json({
      slug: franchise.slug,
      pendingSuggestions: franchise.pendingSuggestions || [],
      lastScanAt: franchise.lastScanAt,
    });
  } catch (error) {
    console.error("Get franchise suggestions error:", error);
    res.status(500).json({ message: "Failed to fetch suggestions" });
  }
};

exports.approveFranchiseSuggestion = async (req, res) => {
  try {
    const { slug, mediaType, tmdbId } = req.params;
    const numericId = Number(tmdbId);
    if (!["movie", "tv"].includes(mediaType) || !Number.isFinite(numericId)) {
      return res.status(400).json({ message: "Invalid mediaType or tmdbId" });
    }

    const franchise = await Franchise.findOne({ slug });
    if (!franchise) {
      return res.status(404).json({ message: "Franchise not found" });
    }

    if (mediaType === "movie") {
      franchise.tmdbMovieIds = unionArrays(franchise.tmdbMovieIds, [numericId]);
      if (Array.isArray(franchise.removedDefaultIds?.tmdbMovieIds)) {
        franchise.removedDefaultIds.tmdbMovieIds =
          franchise.removedDefaultIds.tmdbMovieIds.filter(
            (id) => Number(id) !== numericId,
          );
        franchise.markModified("removedDefaultIds");
      }
    } else {
      franchise.tmdbTvIds = unionArrays(franchise.tmdbTvIds, [numericId]);
      if (Array.isArray(franchise.removedDefaultIds?.tmdbTvIds)) {
        franchise.removedDefaultIds.tmdbTvIds =
          franchise.removedDefaultIds.tmdbTvIds.filter(
            (id) => Number(id) !== numericId,
          );
        franchise.markModified("removedDefaultIds");
      }
    }

    franchise.pendingSuggestions = (franchise.pendingSuggestions || []).filter(
      (s) => !(s.mediaType === mediaType && s.tmdbId === numericId),
    );
    await franchise.save();
    clearFranchiseCache(franchise);

    res.status(200).json({
      success: true,
      slug: franchise.slug,
      pendingSuggestions: franchise.pendingSuggestions,
      tmdbMovieIds: franchise.tmdbMovieIds,
      tmdbTvIds: franchise.tmdbTvIds,
    });
  } catch (error) {
    console.error("Approve suggestion error:", error);
    res.status(500).json({ message: "Failed to approve suggestion" });
  }
};

exports.ignoreFranchiseSuggestion = async (req, res) => {
  try {
    const { slug, mediaType, tmdbId } = req.params;
    const numericId = Number(tmdbId);
    if (!["movie", "tv"].includes(mediaType) || !Number.isFinite(numericId)) {
      return res.status(400).json({ message: "Invalid mediaType or tmdbId" });
    }

    const franchise = await Franchise.findOne({ slug });
    if (!franchise) {
      return res.status(404).json({ message: "Franchise not found" });
    }

    const key = `${mediaType}-${numericId}`;
    franchise.ignoredSuggestionIds = unionArrays(franchise.ignoredSuggestionIds, [key]);
    franchise.pendingSuggestions = (franchise.pendingSuggestions || []).filter(
      (s) => !(s.mediaType === mediaType && s.tmdbId === numericId),
    );
    await franchise.save();

    res.status(200).json({
      success: true,
      slug: franchise.slug,
      pendingSuggestions: franchise.pendingSuggestions,
    });
  } catch (error) {
    console.error("Ignore suggestion error:", error);
    res.status(500).json({ message: "Failed to ignore suggestion" });
  }
};

exports.runWeeklyReleaseScan = async () => {
  const franchises = await Franchise.find({ status: "active" });
  await inBatches(franchises, 3, async (franchise) => {
    try {
      const { added, pendingSuggestions } = await findNewReleases(franchise);
      const addedCount = added.movies.length + added.tv.length;
      if (addedCount > 0 || pendingSuggestions.length > 0) {
        console.log(
          `[cron:scan] "${franchise.slug}": auto-added ${addedCount}, pending ${pendingSuggestions.length}`,
        );
      }
    } catch (err) {
      console.error(`[cron:scan] Failed for "${franchise.slug}":`, err.message);
    }
  });
};

/*
============================================================
PART 4 - HEALTH CHECK
============================================================
*/

const checkFranchiseHealth = async (franchise) => {
  const issues = [];
  const colIds = unionArrays(
    franchise.tmdbCollectionIds,
    franchise.tmdbCollectionId != null ? [franchise.tmdbCollectionId] : [],
  ).filter((id) => id != null);
  const coIds = unionArrays(
    franchise.tmdbCompanyIds,
    franchise.tmdbCompanyId != null ? [franchise.tmdbCompanyId] : [],
  ).filter((id) => id != null);
  const kwIds = (Array.isArray(franchise.tmdbKeywordIds) ? franchise.tmdbKeywordIds : []).filter(
    (id) => id != null,
  );
  const movIds = Array.isArray(franchise.tmdbMovieIds) ? franchise.tmdbMovieIds : [];
  const tvIds = Array.isArray(franchise.tmdbTvIds) ? franchise.tmdbTvIds : [];

  const checks = [
    ...colIds.map((id) => ({ type: "collection", id, endpoint: `/collection/${id}` })),
    ...coIds.map((id) => ({ type: "company", id, endpoint: `/company/${id}` })),
    ...kwIds.map((id) => ({ type: "keyword", id, endpoint: `/keyword/${id}` })),
    ...movIds.map((id) => ({ type: "movie", id, endpoint: `/movie/${id}` })),
    ...tvIds.map((id) => ({ type: "tv", id, endpoint: `/tv/${id}` })),
  ];

  const responses = await inBatches(checks, 8, async (item) => ({
    ...item,
    res: await fetchFromTMDBWithRetry(item.endpoint),
  }));

  for (const { type, id, res } of responses) {
    if (!res.ok) {
      issues.push({ type, id, error: res.error || "Unknown TMDB error" });
    }
  }

  franchise.healthIssues = issues;
  franchise.lastHealthCheckAt = new Date();
  await franchise.save();
  return issues;
};

exports.checkFranchiseHealth = checkFranchiseHealth;

exports.runWeeklyHealthCheck = async () => {
  const franchises = await Franchise.find({ status: "active" });
  await inBatches(franchises, 3, async (franchise) => {
    try {
      await checkFranchiseHealth(franchise);
    } catch (err) {
      console.error(`[cron:health] Failed for "${franchise.slug}":`, err.message);
    }
  });
};

exports.getFranchiseHealth = async (req, res) => {
  try {
    if (req.query.run === "true") {
      await exports.runWeeklyHealthCheck();
    }
    const franchises = await Franchise.find({
      "healthIssues.0": { $exists: true },
    }).select("name slug status healthIssues lastHealthCheckAt");

    res.status(200).json({
      count: franchises.length,
      franchises,
    });
  } catch (error) {
    console.error("Get franchise health error:", error);
    res.status(500).json({ message: "Failed to fetch franchise health" });
  }
};

exports.DEFAULT_FRANCHISES = DEFAULT_FRANCHISES;
