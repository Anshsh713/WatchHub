// "Today" as a YYYY-MM-DD date in the user's selected country.
// Countries with several time zones use their most populous one.
const TIME_ZONES = {
  IN: "Asia/Kolkata", US: "America/New_York", GB: "Europe/London",
  CA: "America/Toronto", AU: "Australia/Sydney", JP: "Asia/Tokyo",
  DE: "Europe/Berlin", FR: "Europe/Paris",
};

const dateIn = (region, date = new Date()) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONES[String(region || "IN").toUpperCase()] || "UTC",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).format(date);

const addDays = (day, offset) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
};

const todayIn = (region) => dateIn(region);

module.exports = { dateIn, todayIn, addDays };
