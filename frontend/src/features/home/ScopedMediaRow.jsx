import React, { useEffect, useState } from "react";
import API from "../../services/axiosApi";
import { useLocationContext } from "../../context/LocationContext";
import HorizontalMediaList from "./HorizontalMediaList";

const LIVE = ["newThisWeek", "upcoming", "inTheatres", "newOnOtt"];

export default function ScopedMediaRow({
  section,
  media,
  loading,
  type,
  globalOtt,
  error,
  onRetry,
  ...props
}) {
  const { userLocation } = useLocationContext();
  const region = userLocation.countryCode || "IN";
  const storageKey = `watchhub_scope_${section}`;

  const [saved, setSaved] = useState(
    () => localStorage.getItem(storageKey) || "global",
  );
  const [local, setLocal] = useState({ key: "", items: [] });
  const [attempt, setAttempt] = useState(0);

  const isOtt = section.startsWith("ott-");
  const locationOnly =
    section === "inTheatres" || section.startsWith("seasonal-");
  const hasToggle =
    !locationOnly &&
    (!isOtt || globalOtt) &&
    (type !== "anime" || section === "newOnOtt");
  const scope = locationOnly ? "country" : hasToggle ? saved : "global";
  const needsFetch = isOtt || LIVE.includes(section) || scope === "country";
  const requestKey = `${section}_${type}_${scope}_${region}`;

  useEffect(() => {
    if (!needsFetch) return;
    const controller = new AbortController();

    API.get("/media/home-sections", {
      params: { type, region, section, scope },
      signal: controller.signal,
    })
      .then((res) => setLocal({ key: requestKey, items: res.data || [] }))
      .catch((err) => {
        if (err.code !== "ERR_CANCELED") {
          setLocal({ key: requestKey, items: [], failed: true });
        }
      });

    return () => controller.abort();
  }, [needsFetch, type, region, section, scope, requestKey, attempt]);

  const changeScope = (value) => {
    setSaved(value);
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
      error={needsFetch ? local.failed : error}
      onRetry={
        needsFetch
          ? () => {
              setLocal({ key: "", items: [] });
              setAttempt((n) => n + 1);
            }
          : onRetry
      }
      media={needsFetch ? local.items : media}
      loading={needsFetch ? local.key !== requestKey : loading}
    />
  );
}
