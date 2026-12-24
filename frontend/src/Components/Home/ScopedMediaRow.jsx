import React, { useEffect, useState } from "react";
import API from "../../Services/Axios_api";
import { useLocationContext } from "../../Context/LocationContext";
import HorizontalMediaList from "./HorizontalMediaList";

export default function ScopedMediaRow({
  section,
  media,
  loading,
  type,
  ...props
}) {
  const { userLocation } = useLocationContext();
  const region = userLocation.countryCode || "IN";
  const storageKey = `watchhub_scope_${section}`;

  const [scope, setScope] = useState(
    () => localStorage.getItem(storageKey) || "global",
  );
  const [local, setLocal] = useState({ key: "", items: [] });

  const hasToggle = type !== "anime";
  const isCountry = hasToggle && scope === "country";
  const requestKey = `${type}_${region}`;

  useEffect(() => {
    if (!isCountry) return;
    const controller = new AbortController();

    API.get("/media/home-sections", {
      params: { type, region, section, scope: "country" },
      signal: controller.signal,
    })
      .then((res) => setLocal({ key: requestKey, items: res.data || [] }))
      .catch((err) => {
        if (err.code !== "ERR_CANCELED") {
          setLocal({ key: requestKey, items: [] });
        }
      });

    return () => controller.abort();
  }, [isCountry, type, region, section, requestKey]);

  const changeScope = (value) => {
    setScope(value);
    localStorage.setItem(storageKey, value);
  };

  const toggle = hasToggle && (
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
          onClick={() => changeScope(value)}
        >
          {label}
        </button>
      ))}
    </div>
  );

  return (
    <HorizontalMediaList
      key={scope}
      {...props}
      type={type}
      headerActions={toggle}
      media={isCountry ? local.items : media}
      loading={isCountry ? local.key !== requestKey : loading}
    />
  );
}
