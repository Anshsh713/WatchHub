export const parseCalendarDate = (value) => {
  if (!value) return null;

  const match = String(value).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;

  const [, year, month, day] = match;
  return Date.UTC(Number(year), Number(month) - 1, Number(day));
};

export const getCalendarTodayTimestamp = () => {
  const now = new Date();
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
};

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
