export function getSeason(country = "IN", date = new Date()) {
  const m = date.getMonth() + 1;
  const md = m * 100 + date.getDate();
  const ymd = date.getFullYear() * 10000 + md;
  const between = (value, from, to) => value >= from && value <= to;
  const pick = (key, title) => ({ key, title });

  if (between(md, 1201, 1225)) return pick("christmas", "🎄 Christmas Picks");
  if (md >= 1226 || md <= 102) return pick("newyear", "🎉 New Year Picks");
  if (between(md, 207, 214)) return pick("valentine", "❤️ Valentine Picks");

  if (country === "IN") {
    if (between(ymd, 20270315, 20270323)) return pick("holi", "🎨 Holi Fun Picks");
    if (between(ymd, 20271022, 20271031)) return pick("diwali", "🪔 Diwali Family Picks");
  } else if (between(md, 1024, 1031)) {
    return pick("halloween", "🎃 Halloween Picks");
  }

  const winter = pick("winter", "❄️ Cozy Winter Watches");
  const spring = pick("spring", "🌸 Spring Feel-Good");
  const summer = pick("summer", "☀️ Summer Blockbusters");
  const monsoon = pick("monsoon", "🌧️ Rainy Day Watches");
  const autumn = pick("autumn", "🍂 Autumn Mysteries");

  if (country === "IN") {
    if (m === 12 || m <= 2) return winter;
    if (m === 3) return spring;
    if (m <= 6) return summer;
    if (m <= 9) return monsoon;
    return autumn;
  }

  if (country === "AU") {
    if (m >= 12 || m <= 2) return summer;
    if (m <= 5) return autumn;
    if (m <= 8) return winter;
    return spring;
  }

  if (m >= 12 || m <= 2) return winter;
  if (m <= 5) return spring;
  if (m <= 8) return summer;
  return autumn;
}
