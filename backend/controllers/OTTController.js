const { fetchFromTMDB } = require("../ultils/tmdbService");

// "+" becomes "plus", so "Paramount+" and "Paramount Plus" match
const clean = (name = "") =>
  name
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/[^a-z0-9]/g, "");

// [title shown, ...other names TMDB may use]
const NETFLIX = ["Netflix"];
const PRIME = ["Prime Video", "Amazon Prime Video"];
const DISNEY = ["Disney+"];
const APPLE = ["Apple TV", "Apple TV+"];
const CRUNCHY = ["Crunchyroll"];
const MAX = ["HBO Max"];
const PARAMOUNT = ["Paramount+", "Paramount+ Premium", "Paramount+ Essential"];

const LOCAL = [
  [
    ["IN"],
    [["JioHotstar"], ["SonyLIV", "Sony Liv"], ["ZEE5"], ["Amazon MX Player"]],
  ],
  [
    ["US", "CA"],
    [["Hulu"], MAX, PARAMOUNT, ["Peacock", "Peacock Premium"], ["Crave"]],
  ],
  [["GB"], [["BBC iPlayer"], ["ITVX"], ["Channel 4"], ["NOW"], PARAMOUNT]],
  [
    ["DE", "AT", "CH"],
    [["RTL+"], ["Joyn"], ["WOW"], PARAMOUNT],
  ],
  [["FR"], [["Canal+"], MAX, PARAMOUNT]],
  [["ES"], [["Movistar Plus+"], MAX, ["SkyShowtime"]]],
  [["IT"], [["RaiPlay", "Rai Play"], ["NOW"], PARAMOUNT]],
  [["JP"], [["U-NEXT"], ["ABEMA"], ["d Anime Store"]]],
  [["KR"], [["TVING"], ["wavve"], ["Watcha"], ["Coupang Play"]]],
  [
    ["ID", "MY", "SG", "TH", "PH"],
    [["Viu"], ["Vidio"], MAX],
  ],
  [
    ["AE", "SA", "EG", "ZA"],
    [["Shahid", "Shahid VIP"], ["OSN+"], ["Starzplay"]],
  ],
  [
    ["BR", "MX", "AR", "CO", "CL"],
    [MAX, ["Globoplay"], ["ViX"], ["Claro video"], PARAMOUNT],
  ],
  [
    ["AU", "NZ"],
    [["Stan"], ["BINGE"], ["Neon"], PARAMOUNT],
  ],
];

// platforms that run in many countries get the country / Global toggle
const WORLDWIDE = [NETFLIX, PRIME, DISNEY, APPLE, CRUNCHY];

const cache = {};

exports.getOttProviders = async (req, res) => {
  const region = String(req.query.region || "IN").toUpperCase();
  if (cache[region]?.expiry > Date.now()) return res.json(cache[region].data);

  try {
    const responses = await Promise.all(
      ["movie", "tv"].map((kind) =>
        fetchFromTMDB(`/watch/providers/${kind}`, { watch_region: region }),
      ),
    );
    const providers = responses.flatMap((r) => r.results || []);
    const local = LOCAL.find(([codes]) => codes.includes(region))?.[1] || [];

    // this order is the order of the rows on the home page
    const brands = [NETFLIX, PRIME, ...local, DISNEY, APPLE, CRUNCHY];

    const data = brands.flatMap((names) => {
      const wanted = names.map(clean);
      const found = providers.filter((p) =>
        wanted.includes(clean(p.provider_name)),
      );
      if (!found.length) return []; // not listed in this country
      return [
        {
          name: names[0],
          ids: [...new Set(found.map((p) => p.provider_id))].join("|"),
          logo: found[0].logo_path,
          global: WORLDWIDE.includes(names),
        },
      ];
    });

    cache[region] = { data, expiry: Date.now() + 24 * 60 * 60 * 1000 };
    res.json(data);
  } catch (error) {
    console.error("OTT providers error:", error.message);
    res.status(500).json({ message: "Failed to fetch OTT platforms" });
  }
};
