import { useEffect, useState } from "react";
import { ChevronRight, Ticket } from "lucide-react";
import API from "../../services/axiosApi";
import { getDaysUntilRelease } from "../../utils/releaseDate";

const SEARCH_LINKS = [
  ["netflix", (q) => `https://www.netflix.com/search?q=${q}`],
  [
    "prime",
    (q) => `https://www.primevideo.com/search/ref=atv_sr_sug_l?phrase=${q}`,
  ],
  ["hotstar", (q) => `https://www.hotstar.com/in/explore?q=${q}`],
  ["apple", (q) => `https://tv.apple.com/search?term=${q}`],
  ["zee5", (q) => `https://www.zee5.com/search?q=${q}`],
  ["sony", (q) => `https://www.sonyliv.com/search?query=${q}`],
  ["crunchyroll", (q) => `https://www.crunchyroll.com/search?q=${q}`],
];

const platformLink = (name, title, fallback) => {
  const match = SEARCH_LINKS.find(([key]) => name.toLowerCase().includes(key));
  return match ? match[1](encodeURIComponent(title)) : fallback;
};

const ticketSite = (region, title, country) => {
  if (region === "IN") return ["BookMyShow", "https://in.bookmyshow.com/"];
  if (region === "US")
    return [
      "Fandango",
      `https://www.fandango.com/search?q=${encodeURIComponent(title)}`,
    ];
  return [
    "Find showtimes",
    `https://www.google.com/search?q=${encodeURIComponent(`${title} showtimes ${country}`)}`,
  ];
};

function Option({ href, logo, label }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="whaton">
      <div className="logo-show">{logo}</div>
      <span>{label}</span>
      <ChevronRight />
    </a>
  );
}

export default function WatchOptions({
  title,
  platforms,
  theatre,
  region,
  country,
}) {
  const [providers, setProviders] = useState({ region: null, list: [] });

  // Same platform list per country as the home page rows.
  useEffect(() => {
    let active = true;
    API.get("/media/ott-providers", { params: { region } })
      .then((res) => active && setProviders({ region, list: res.data }))
      .catch(() => active && setProviders({ region, list: [], failed: true }));
    return () => {
      active = false;
    };
  }, [region]);

  const offered = [
    ...(platforms?.flatrate || []),
    ...(platforms?.free || []),
    ...(platforms?.ads || []),
  ];
  const offeredIds = offered.map((p) => String(p.provider_id));
  const main = providers.list.filter((p) =>
    p.ids.split("|").some((id) => offeredIds.includes(id)),
  );
  // Also show services outside the main list, such as Amazon Channels.
  const mainIds = main.flatMap((p) => p.ids.split("|"));
  const others = [
    ...new Map(offered.map((p) => [String(p.provider_id), p])).values(),
  ]
    .filter((p) => !mainIds.includes(String(p.provider_id)))
    .map((p) => ({ name: p.provider_name, logo: p.logo_path }));
  const available = [...main, ...others];
  const loading = providers.region !== region;

  // Same window as "In Theatres Now" on the home page: the last 45 days.
  const days = getDaysUntilRelease(theatre?.releaseDate);
  const cinema = theatre?.hasCinemaRelease && days !== null;
  const showTickets = cinema && days <= 7 && days >= -45;
  const [site, siteLink] = ticketSite(region, title, country);

  return (
    <>
      {showTickets && (
        <div className="theatre">
          <h3>Tickets On</h3>
          <Option href={siteLink} logo={<Ticket />} label={site} />
          <p className="watch-source">
            {days > 0
              ? `Releases in ${country} soon`
              : `In theatres in ${country}`}
            . Showtimes in your city may differ.
          </p>
        </div>
      )}
      <div className="theatre">
        <h3>Watch On</h3>
        {available.map((p) => (
          <Option
            key={p.name}
            href={platformLink(p.name, title, platforms.link)}
            logo={
              <img src={`https://image.tmdb.org/t/p/w200${p.logo}`} alt="" />
            }
            label={p.name}
          />
        ))}
        {!available.length && (
          <p>
            {loading
              ? "Checking platforms…"
              : providers.failed
                ? "Couldn’t load platforms."
                : `No streaming listing found for ${country}.`}
          </p>
        )}
        {platforms?.link && (
          <a
            className="watch-source"
            href={platforms.link}
            target="_blank"
            rel="noopener noreferrer"
          >
            All watch options · By WatchHub
          </a>
        )}
      </div>
    </>
  );
}
