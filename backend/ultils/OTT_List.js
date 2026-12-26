const clean = (name = "") => {
  name
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/[^a-z0-9]/g, "");
};

const GLOBAL = [
  "Netflix",
  "Amazon Prime Video",
  "Disney Plus",
  "Apple TV",
  "Apple TV+",
  "Crunchyroll",
];

const REGIONS = [
  [["IN"], ["JioHotstar", "SonyLIV", "ZEE5", "Amazon MX Player"]],
  [
    ["US", "CA"],
    ["Hulu", "HBO Max", "Paramount+", "Peacock Premium", "Crave"],
  ],
  [["GB"], ["BBC iPlayer", "ITVX", "Channel 4", "NOW", "Paramount+"]],
  [
    ["DE", "AT", "CH"],
    ["RTL+", "Joyn", "WOW", "Paramount+"],
  ],
  [["FR"], ["Canal+", "HBO Max", "Paramount+"]],
  [["ES"], ["Movistar Plus+", "HBO Max", "SkyShowtime"]],
  [["IT"], ["RaiPlay", "NOW", "Paramount+"]],
  [["JP"], ["U-NEXT", "ABEMA", "d Anime Store"]],
  [["KR"], ["TVING", "wavve", "Watcha", "Coupang Play"]],
  [
    ["ID", "MY", "SG", "TH", "PH"],
    ["Viu", "Vidio", "HBO Max"],
  ],
  [
    ["AE", "SA", "EG", "ZA"],
    ["Shahid VIP", "OSN+", "Starzplay"],
  ],
  [
    ["BR", "MX", "AR", "CO", "CL"],
    ["HBO Max", "Globoplay", "ViX", "Claro video", "Paramount+"],
  ],
  [
    ["AU", "NZ"],
    ["Stan", "BINGE", "Neon", "Paramount+"],
  ],
];

export const isPopularOtt = (providerName, countryCode = "IN") => {
  const local =
    REGIONS.find(([codes]) => codes.includes(countryCode))?.[1] || [];
  const name = clean(providerName);
  return [...GLOBAL, ...local].some((p) => clean(p) === name);
};
