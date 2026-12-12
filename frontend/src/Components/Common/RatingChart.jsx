import React, { useEffect, useState } from "react";
import { RATINGS, normalizeRatingId } from "../../utils/ratingConfig";
import "./RatingChart.css";

const DISPLAY_LABELS = {
  1: "Pass",
  2: "Streaming Night",
  3: "Big Screen",
  4: "All-Time Great",
};

const CHART_COLORS = {
  1: "#9CA3AF",
  2: "#FACC15",
  3: "#22C55E",
  4: "#EC4899",
};

export default function RatingChart({ stats = {}, counts = {}, total = 0 }) {
  const [hoveredId, setHoveredId] = useState(null);
  const [hoveredLegendId, setHoveredLegendId] = useState(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const safeTotal = Number(total) || 0;

  const items = RATINGS.map((rating) => {
    let count = 0;

    if (counts && typeof counts[rating.id] === "number") {
      count = counts[rating.id];
    } else if (stats && safeTotal > 0) {
      let pct = stats[rating.id] || 0;
      if (!pct) {
        Object.entries(stats).forEach(([key, value]) => {
          if (normalizeRatingId(key) === rating.id) {
            pct += Number(value) || 0;
          }
        });
      }
      count = Math.round((pct / 100) * safeTotal);
    }

    const percent = safeTotal > 0 ? Math.round((count / safeTotal) * 100) : 0;
    const rawShare = safeTotal > 0 ? (count / safeTotal) * 100 : 0;

    return {
      ...rating,
      count,
      percent,
      rawShare,
    };
  });

  const activeSegments = items.filter((item) => item.count > 0);
  const activeFocusId = hoveredId ?? hoveredLegendId;
  const highestItem = items.reduce(
    (highest, item) => (item.count > highest.count ? item : highest),
    items[0],
  );
  const focusedItem =
    items.find((item) => item.id === activeFocusId) || highestItem;
  const centerPercent = safeTotal > 0 ? focusedItem.percent : 0;
  const centerVotes =
    safeTotal > 0 ? `${focusedItem.count}/${safeTotal} Votes` : "0/0 Votes";

  let segmentOffset = 0;

  return (
    <section
      className="rating-bar-container"
      aria-label="Audience rating breakdown"
    >
      {safeTotal === 0 || activeSegments.length === 0 ? (
        <div className="rating-semicircle is-empty" role="status">
          <svg viewBox="0 0 420 230" aria-hidden="true">
            <path
              className="rating-semicircle-track"
              d="M 30 210 A 180 180 0 0 1 390 210"
              pathLength="100"
            />
          </svg>
          <div className="rating-semicircle-center">
            <strong>0%</strong>
            <span>0/0 Votes</span>
          </div>
        </div>
      ) : (
        <div className="rating-semicircle">
          <svg
            viewBox="0 0 420 230"
            role="img"
            aria-label={activeSegments
              .map(
                (segment) =>
                  `${DISPLAY_LABELS[segment.id]}: ${segment.count} votes (${segment.percent}%)`,
              )
              .join(", ")}
          >
            <path
              className="rating-semicircle-track"
              d="M 30 210 A 180 180 0 0 1 390 210"
              pathLength="100"
            />
            {activeSegments.map((segment) => {
              const isHovered = activeFocusId === segment.id;
              const isDimmed = activeFocusId !== null && !isHovered;
              const segmentLength = mounted
                ? Math.max(segment.rawShare - 1, 0)
                : 0;
              const dashOffset = -segmentOffset;
              segmentOffset += segment.rawShare;

              return (
                <path
                  key={segment.id}
                  className={`rating-semicircle-segment ${
                    isHovered ? "is-hovered" : ""
                  } ${isDimmed ? "is-dimmed" : ""}`}
                  d="M 30 210 A 180 180 0 0 1 390 210"
                  pathLength="100"
                  fill="none"
                  stroke={CHART_COLORS[segment.id]}
                  strokeWidth="34"
                  strokeLinecap="butt"
                  strokeDasharray={`${segmentLength} ${100 - segmentLength}`}
                  strokeDashoffset={dashOffset}
                  onMouseEnter={() => setHoveredId(segment.id)}
                  onMouseLeave={() => setHoveredId(null)}
                />
              );
            })}
          </svg>
          <div className="rating-semicircle-center" aria-live="polite">
            <strong
              style={{ color: CHART_COLORS[focusedItem.id] }}
            >
              {centerPercent}%
            </strong>
            <span>{centerVotes}</span>
          </div>
        </div>
      )}

      <div className="rating-legend">
        {items.map((item) => {
          const isActive = activeFocusId === item.id;
          const isFaded = activeFocusId !== null && !isActive;

          return (
            <div
              key={item.id}
              className={`rating-legend-item ${isActive ? "is-active" : ""} ${
                isFaded ? "is-faded" : ""
              }`}
              onMouseEnter={() => setHoveredLegendId(item.id)}
              onMouseLeave={() => setHoveredLegendId(null)}
            >
              <span
                className="rating-legend-dot"
                style={{
                  backgroundColor: CHART_COLORS[item.id],
                  boxShadow: isActive
                    ? `0 0 10px ${CHART_COLORS[item.id]}`
                    : "none",
                }}
              />
              <span className="rating-legend-text">
                {DISPLAY_LABELS[item.id]}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
