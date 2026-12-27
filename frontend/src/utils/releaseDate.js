export const parseCalendarDate = (value) => {
  if (!value) return null;

  const match = String(value).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const [, year, month, day] = match;
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
};

// Same list as backend/src/utils/today.js
const TIME_ZONES = {
  IN: "Asia/Kolkata", US: "America/New_York", GB: "Europe/London",
  CA: "America/Toronto", AU: "Australia/Sydney", JP: "Asia/Tokyo",
  DE: "Europe/Berlin", FR: "Europe/Paris",
};

export const getRegion = () => {
  try {
    const saved = localStorage.getItem("watchhub_user_location");
    return JSON.parse(saved || "{}").countryCode || "IN";
  } catch {
    return "IN";
  }
};

// Today (YYYY-MM-DD) in the selected country, plus an optional offset in days.
export const getToday = (offset = 0) => {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONES[getRegion()] || undefined,
    year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
  const date = new Date(`${today}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};

export const getCalendarTodayTimestamp = () => parseCalendarDate(getToday());

export const getDaysUntilRelease = (releaseDate) => {
  const releaseTimestamp = parseCalendarDate(releaseDate);
  if (releaseTimestamp === null) return null;

  return Math.round(
    (releaseTimestamp - getCalendarTodayTimestamp()) / 86400000,
  );
};

export const getReleaseStatus = (releaseDate) => {
  const daysRemaining = getDaysUntilRelease(releaseDate);
  if (daysRemaining === null) return null;
  if (daysRemaining === 0) return "Releasing Today";
  if (daysRemaining === 1) return "1 Day Left";
  if (daysRemaining > 1) return `${daysRemaining} Days Left`;
  return null;
};
