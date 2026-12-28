import React, { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useScroll,
} from "framer-motion";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Flame } from "lucide-react";
import WatchHubRatingPill from "../../components/common/WatchHubRatingPill";
import { getDaysUntilRelease, getReleaseStatus } from "../../utils/releaseDate";
import { useInterested } from "../../context/InterestedContext";
import "./home.css";

const left = "0%";
const right = "100%";
const leftInset = "4%";
const rightInset = "96%";
const transparent = "#0000";
const opaque = "#000";

function useScrollOverflowMask(scrollXProgress) {
  const maskImage = useMotionValue(
    `linear-gradient(90deg, ${opaque}, ${opaque} ${left}, ${opaque} ${rightInset}, ${transparent})`,
  );
  const stateRef = useRef("start");

  useMotionValueEvent(scrollXProgress, "change", (value) => {
    let nextState = "middle";
    if (value <= 0.02) nextState = "start";
    else if (value >= 0.98) nextState = "end";

    if (stateRef.current === nextState) return;
    stateRef.current = nextState;

    if (nextState === "start") {
      animate(
        maskImage,
        `linear-gradient(90deg, ${opaque}, ${opaque} ${left}, ${opaque} ${rightInset}, ${transparent})`,
      );
    } else if (nextState === "end") {
      animate(
        maskImage,
        `linear-gradient(90deg, ${transparent}, ${opaque} ${leftInset}, ${opaque} ${right}, ${opaque})`,
      );
    } else {
      animate(
        maskImage,
        `linear-gradient(90deg, ${transparent}, ${opaque} ${leftInset}, ${opaque} ${rightInset}, ${transparent})`,
      );
    }
  });

  return maskImage;
}

const isAnimeItem = (item) => {
  if (!item) return false;
  if (item.media_type === "anime") return true;
  const isAnimation =
    Array.isArray(item.genre_ids) && item.genre_ids.includes(16);
  const isJapanese =
    item.original_language === "ja" ||
    (Array.isArray(item.origin_country) && item.origin_country.includes("JP"));
  return isAnimation && isJapanese;
};

export default function HorizontalMediaList({
  media = [],
  type = "all",
  title,
  icon,
  badge,
  badgeClass,
  loading = false,
  headerActions,
  showCountdown = true,
  error = false,
  onRetry,
}) {
  const ref = useRef(null);
  const { interestCountMap, fetchInterestCounts } = useInterested();
  const { scrollXProgress } = useScroll({ container: ref });
  const maskImage = useScrollOverflowMask(scrollXProgress);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  useMotionValueEvent(scrollXProgress, "change", (value) => {
    setCanScrollLeft(value > 0.02);
    setCanScrollRight(value < 0.98);
  });

  useEffect(() => {
    if (!media?.length) return undefined;
    const controller = new AbortController();
    const items = media.filter(Boolean).map((item) => {
      const tmdbType =
        item.media_type === "movie" ||
        (isAnimeItem(item) &&
          (item.media_type === "movie" ||
            (!item.first_air_date && Boolean(item.release_date))))
          ? "movie"
          : "tv";
      return { tmdbType, tmdbId: Number(item.id) };
    });

    fetchInterestCounts(items, controller.signal);
    return () => controller.abort();
  }, [media, fetchInterestCounts]);

  const handleScroll = (direction) => {
    if (ref.current) {
      const scrollAmount =
        direction === "left"
          ? -ref.current.clientWidth * 0.75
          : ref.current.clientWidth * 0.75;
      ref.current.scrollBy({ left: scrollAmount, behavior: "smooth" });
    }
  };

  if (!loading && !media?.length && !headerActions && !error) {
    return null;
  }

  return (
    <section className="home-section-row">
      {title && (
        <div className="section-header">
          <div className="section-title-wrapper">
            {icon && <span className="section-icon">{icon}</span>}
            <h3 className="section-title">{title}</h3>
            {badge && (
              <span className={`section-badge ${badgeClass || ""}`}>
                {badge}
              </span>
            )}
          </div>
          <div className="section-controls">
            {headerActions}
            <button
              className={`scroll-arrow-btn prev ${!canScrollLeft ? "disabled" : ""}`}
              onClick={() => handleScroll("left")}
              disabled={!canScrollLeft}
              aria-label="Scroll left"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              className={`scroll-arrow-btn next ${!canScrollRight ? "disabled" : ""}`}
              onClick={() => handleScroll("right")}
              disabled={!canScrollRight}
              aria-label="Scroll right"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      )}

      {!loading && !media?.length && (
        <div className="scope-empty">
          {error ? (
            <>
              <span>Couldn’t load these titles.</span>{" "}
              <button type="button" className="retry-btn" onClick={onRetry}>
                Retry
              </button>
            </>
          ) : (
            "No titles found here yet."
          )}
        </div>
      )}

      <div className="scroll-linked-container">
        <motion.ul ref={ref} style={{ maskImage }} className="media-list">
          {loading
            ? Array.from({ length: 8 }).map((_, index) => (
                <li key={index} className="media-card-wrapper skeleton-card">
                  <div className="media-card skeleton-pulse" />
                </li>
              ))
            : media.map((item, index) => {
                if (!item) return null;
                const isAnime = isAnimeItem(item);
                const targetType = isAnime
                  ? "anime"
                  : item.media_type ||
                    (type === "all"
                      ? item.first_air_date
                        ? "tv"
                        : "movie"
                      : type);
                const isAnimeMovie =
                  targetType === "anime" &&
                  (item.media_type === "movie" ||
                    (!item.first_air_date && Boolean(item.release_date)));
                const detailUrl = isAnimeMovie
                  ? `/media/${targetType}/${item.id}?format=movie`
                  : `/media/${targetType}/${item.id}`;
                const year = String(
                  item.release_date || item.first_air_date || "",
                ).split("-")[0];
                const releaseDate =
                  item.release_date || item.first_air_date || "";
                const countdownDate = item.next_episode_date || releaseDate;
                const daysRemaining = getDaysUntilRelease(countdownDate);
                const isUpcoming =
                  showCountdown && daysRemaining !== null && daysRemaining >= 0;
                const releaseStatus = getReleaseStatus(countdownDate);
                const cardTmdbType =
                  isAnimeMovie || item.media_type === "movie" ? "movie" : "tv";
                const interestedCount =
                  Number(interestCountMap[`${cardTmdbType}-${item.id}`]) || 0;
                const interestedLabel = `${Intl.NumberFormat("en", { notation: "compact" }).format(interestedCount)} ${interestedCount === 1 ? "interested" : "interested"}`;

                return (
                  <li
                    key={`${item.id}-${index}`}
                    className="media-card-wrapper"
                  >
                    <Link to={detailUrl} className="media-card-link">
                      <div className="media-card">
                        {item.poster_path ? (
                          <img
                            src={`https://image.tmdb.org/t/p/w500${item.poster_path}`}
                            alt={item.title || item.name}
                            loading="lazy"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.style.display = "none";
                            }}
                          />
                        ) : (
                          <div className="media-placeholder">No Image</div>
                        )}

                        {isUpcoming && (
                          <span className="upcoming-release-badge">
                            {releaseStatus}
                          </span>
                        )}

                        {/* WatchHub Perfection Rating Expanding Dot */}
                        <WatchHubRatingPill item={item} />

                        <div className="media-info">
                          {(item.becauseOf &&
                            item.becauseOf.endsWith(" interested")) ||
                          interestedCount > 0 ? (
                            <span className="upcoming-interest-badge">
                              <Flame
                                size={12}
                                fill="currentColor"
                                aria-hidden="true"
                              />
                              <span>
                                {item.becauseOf &&
                                item.becauseOf.endsWith(" interested")
                                  ? item.becauseOf
                                  : interestedLabel}
                              </span>
                            </span>
                          ) : null}
                          <h4>{item.title || item.name}</h4>
                          <div className="media-meta">
                            {year && <span>{year}</span>}
                            {targetType && (
                              <span className="media-type-tag">
                                {targetType === "movie"
                                  ? "Movie"
                                  : targetType === "anime"
                                    ? "Anime"
                                    : "Series"}
                              </span>
                            )}
                            {isUpcoming && countdownDate && (
                              <span className="upcoming-exact-date">
                                {new Date(
                                  `${countdownDate}T00:00:00`,
                                ).toLocaleDateString("en-US", {
                                  month: "short",
                                  day: "numeric",
                                })}
                              </span>
                            )}
                          </div>
                          {item.becauseOf?.startsWith("Because") && (
                            <p className="because-text" title={item.becauseOf}>
                              {item.becauseOf}
                            </p>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
        </motion.ul>
      </div>
    </section>
  );
}
