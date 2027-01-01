export const RATINGS = [
  {
    id: 1,
    label: "Skip",
    icon: "👎",
    color: "#9CA3AF",
    cssVar: "var(--rate-1)",
    textColor: "#ffffff",
    animation: {
      name: "sink-shake",
      durationMs: 850,
      particles: 0,
    },
  },
  {
    id: 2,
    label: "One-Time Watch",
    icon: "🙂",
    color: "#FACC15",
    cssVar: "var(--rate-2)",
    textColor: "#0f0f0f",
    animation: {
      name: "happy-wiggle",
      durationMs: 850,
      particles: 0,
    },
  },
  {
    id: 3,
    label: "Must Watch",
    icon: "👍",
    color: "#22C55E",
    cssVar: "var(--rate-3)",
    textColor: "#0f0f0f",
    animation: {
      name: "thumbs-pop",
      durationMs: 850,
      particles: 4,
    },
  },
  {
    id: 4,
    label: "Masterpiece",
    icon: "🔥",
    color: "#EC4899",
    cssVar: "var(--rate-4)",
    textColor: "#ffffff",
    animation: {
      name: "fire-burst",
      durationMs: 900,
      particles: 6,
    },
  },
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

export const normalizeRatingId = (raw) => {
  if (raw === null || raw === undefined) return null;
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 1 && num <= 4) {
    return num;
  }
  const key = String(raw).trim().toLowerCase();
  return LEGACY_RATING_MAP[key] ?? null;
};

export const getRatingConfig = (raw) => {
  const id = normalizeRatingId(raw);
  return RATINGS.find((r) => r.id === id) || null;
};
