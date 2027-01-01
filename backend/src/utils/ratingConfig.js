const RATINGS = [
  { id: 1, label: "Skip", icon: "👎", color: "#9CA3AF" },
  { id: 2, label: "One-Time Watch", icon: "🙂", color: "#FACC15" },
  { id: 3, label: "Must Watch", icon: "👍", color: "#22C55E" },
  { id: 4, label: "Masterpiece", icon: "🔥", color: "#EC4899" },
];

const LEGACY_RATING_MAP = {
  "skip it": 1,
  skip: 1,
  timepass: 2,
  "go for it": 3,
  goforit: 3,
  perfection: 4,
  pass: 1,
  "streaming night": 2,
  "big screen": 3,
  "all-time great": 4,
  "one-time watch": 2,
  "must watch": 3,
  masterpiece: 4,
};

const normalizeRatingId = (raw) => {
  if (raw === null || raw === undefined) return null;
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 1 && num <= 4) {
    return num;
  }
  const key = String(raw).trim().toLowerCase();
  return LEGACY_RATING_MAP[key] ?? null;
};

const getRatingConfig = (raw) => {
  const id = normalizeRatingId(raw);
  return RATINGS.find((r) => r.id === id) || null;
};

module.exports = {
  RATINGS,
  normalizeRatingId,
  getRatingConfig,
};
