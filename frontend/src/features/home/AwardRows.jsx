import { useEffect, useState } from "react";
import { Gem, Star, Trophy } from "lucide-react";
import API from "../../services/axiosApi";
import { useLocationContext } from "../../context/LocationContext";
import HorizontalMediaList from "./HorizontalMediaList";

function Row({ endpoint, type, country, ...props }) {
  const key = `${endpoint}-${type}-${country || "all"}`;
  const [result, setResult] = useState({ key: null, items: [] });

  useEffect(() => {
    let active = true;
    API.get(endpoint, { params: { mediaType: type, country } })
      .then((res) => active && setResult({ key, items: res.data.results }))
      .catch((err) => {
        console.error(endpoint, err);
        if (active) setResult({ key, items: [] });
      });
    return () => {
      active = false;
    };
  }, [endpoint, type, country, key]);

  return (
    <HorizontalMediaList
      {...props}
      type={type}
      media={result.key === key ? result.items : []}
      loading={result.key !== key}
    />
  );
}

export function MostAwardedRow({ type }) {
  const { userLocation } = useLocationContext();
  const [scope, setScope] = useState("country");
  const toggle = (
    <div className="scope-toggle">
      {[
        ["country", userLocation.country || "India"],
        ["global", "Global"],
      ].map(([value, label]) => (
        <button
          key={value}
          type="button"
          className={scope === value ? "active" : ""}
          aria-pressed={scope === value}
          onClick={() => setScope(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <Row
      endpoint="/media/most-awarded"
      title="Most Awarded"
      icon={<Trophy size={22} />}
      type={type}
      country={scope === "country" ? userLocation.countryCode || "IN" : undefined}
      headerActions={toggle}
    />
  );
}

export const TopRatedRow = ({ type }) => (
  <Row endpoint="/media/watchhub-top" title="Top Rated on WatchHub" icon={<Star size={22} />} type={type} />
);

export const AwardGemsRow = ({ type }) => (
  <Row
    endpoint="/media/award-gems"
    title="Hidden Gems"
    icon={<Gem size={22} className="icon-hidden-gems" />}
    type={type}
  />
);
