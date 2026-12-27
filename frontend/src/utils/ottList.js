const clean = (name = "") =>
  name
    .toLowerCase()
    .replace(/\+/g, "plus")
    .replace(/[^a-z0-9]/g, "");

const POPULAR_OTT_NAMES = [
  "Netflix",
  "Prime Video",
  "Amazon Prime Video",
  "Disney+",
  "Apple TV",
  "Apple TV+",
  "Crunchyroll",
  "HBO Max",
  "Paramount+",
  "Paramount+ Premium",
  "Paramount+ Essential",
];

export const isPopularOtt = (name, region = "IN") => {
  if (!name) return false;

  const localNames = {
    IN: ["JioHotstar", "SonyLIV", "ZEE5", "Amazon MX Player"],
    US: ["Hulu", "HBO Max", "Paramount+", "Peacock", "Peacock Premium"],
    CA: ["Crave", "Hulu", "Paramount+", "Peacock"],
    GB: ["BBC iPlayer", "ITVX", "Channel 4", "NOW", "Paramount+"],
  };

  const allowed = [
    ...POPULAR_OTT_NAMES,
    ...(localNames[String(region).toUpperCase()] || []),
  ];
  const cleanedName = clean(name);

  return allowed.some(
    (allowedName) => clean(allowedName) === cleanedName,
  );
};
