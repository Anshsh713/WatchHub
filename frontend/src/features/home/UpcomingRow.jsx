import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Sparkles } from "lucide-react";
import { useLocationContext } from "../../context/LocationContext";
import { useInterested } from "../../context/InterestedContext";
import HorizontalMediaList from "./HorizontalMediaList";

const PERIODS = [
  ["week", "This Week"],
  ["month", "This Month"],
  ["year", "This Year"],
  ["all", "All Time"],
];

function PeriodSelect({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const label = PERIODS.find(([v]) => v === value)?.[1];

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="period-dropdown" ref={ref}>
      <button
        type="button"
        className="period-select"
        onClick={() => setOpen((isOpen) => !isOpen)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Most interested during: ${label}`}
      >
        <span>{label}</span>
        <ChevronDown
          size={15}
          className={open ? "period-chevron open" : "period-chevron"}
        />
      </button>

      {open && (
        <ul className="period-menu" role="listbox">
          {PERIODS.map(([optionValue, optionLabel]) => (
            <li key={optionValue}>
              <button
                type="button"
                className={optionValue === value ? "active" : ""}
                aria-pressed={optionValue === value}
                onClick={() => {
                  onChange(optionValue);
                  setOpen(false);
                }}
              >
                {optionLabel}
                {optionValue === value && <Check size={14} />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function UpcomingRow({ type }) {
  const { userLocation } = useLocationContext();
  const {
    upcomingMap,
    upcomingLoadingMap,
    upcomingErrorMap,
    fetchUpcoming,
  } = useInterested();
  const region = userLocation.countryCode || "IN";
  const [scope, setScope] = useState(
    () => localStorage.getItem("watchhub_scope_upcoming") || "global",
  );
  const [period, setPeriod] = useState("all");
  const [attempt, setAttempt] = useState(0);
  const requestKey = `${type}_${scope}_${period}_${region}`;
  const media = upcomingMap[requestKey] || [];
  const loading = upcomingLoadingMap[requestKey] !== false &&
    upcomingMap[requestKey] === undefined;

  useEffect(() => {
    const controller = new AbortController();
    fetchUpcoming({ type, scope, period }, controller.signal);

    return () => controller.abort();
  }, [type, scope, period, region, fetchUpcoming, attempt]);

  const changeScope = (value) => {
    setScope(value);
    localStorage.setItem("watchhub_scope_upcoming", value);
  };

  const filters = (
    <>
      <PeriodSelect value={period} onChange={setPeriod} />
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
    </>
  );

  return (
    <HorizontalMediaList
      title="Upcoming"
      icon={<Sparkles size={22} className="icon-upcoming" />}
      type={type}
      headerActions={filters}
      media={media}
      loading={loading}
      error={Boolean(upcomingErrorMap[requestKey])}
      onRetry={() => setAttempt((n) => n + 1)}
    />
  );
}
