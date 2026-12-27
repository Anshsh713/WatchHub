import React from "react";
import { getRatingConfig } from "../../utils/ratingConfig";

export const getWatchHubRating = (item) => {
  if (item?.watchhub_rating && item.watchhub_rating.total > 0) {
    return item.watchhub_rating;
  }
  return null;
};

export default function WatchHubRatingPill({ item }) {
  if (!item) return null;
  const rating = getWatchHubRating(item);
  if (!rating || !rating.total) return null;

  const cfg = getRatingConfig(rating.dominantRatingId ?? rating.dominantRating);
  const emoji = cfg ? cfg.icon : rating.dominantIcon || "🔥";
  const label = cfg ? cfg.label : rating.dominantRating;
  const ratingColor = cfg ? cfg.cssVar : rating.color || "var(--rate-4)";
  const ratingClass = cfg ? `is-rating-${cfg.id}` : "";

  return (
    <div
      className={`watchhub-rating-pill ${ratingClass}`}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      style={{
        "--rating-color": ratingColor,
      }}
      title={`${rating.dominantPercent}% ${label}`}
      aria-label={`${rating.dominantPercent}% ${label}`}
    >
      <span className="rating-emoji-inner" aria-hidden="true">
        {emoji}
      </span>
      <span className="rating-text-expanded">
        {rating.dominantPercent}% · {label}
      </span>
    </div>
  );
}
