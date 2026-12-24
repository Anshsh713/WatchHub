import React, { useEffect, useRef } from "react";
import { useMedia } from "../../Context/MediaContext";
import { useWatchList } from "../../Context/WatchListContext";
import { useLocationContext } from "../../Context/LocationContext";
import { getSeason } from "../../utils/season";
import HorizontalMediaList from "./HorizontalMediaList";
import ScopedMediaRow from "./ScopedMediaRow";
import { motion, AnimatePresence } from "framer-motion";
import {
  Flame,
  Star,
  TrendingUp,
  Sparkles,
  Gem,
  Film,
  Tv,
  Bookmark,
  Eye,
  Wand2,
} from "lucide-react";
import { SiNetflix, SiPrimevideo, SiCrunchyroll } from "react-icons/si";
import "./Home.css";

const JioHotstarLogo = ({ size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
  >
    <defs>
      <linearGradient id="hotstarGradIcon" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#00d6fe" />
        <stop offset="60%" stopColor="#0077ff" />
        <stop offset="100%" stopColor="#0033aa" />
      </linearGradient>
    </defs>
    <path
      d="M12 2l2.4 5.8 6.2.5-4.7 4.2 1.4 6.1L12 15.5 6.7 18.6l1.4-6.1-4.7-4.2 6.2-.5L12 2z"
      fill="url(#hotstarGradIcon)"
    />
    <circle cx="12" cy="11.8" r="2.2" fill="#ffffff" />
  </svg>
);

export default function Movies_Section() {
  const {
    homeSections,
    homeLoading,
    error,
    setCurrentType,
    currentType,
    fetchHomeSections,
  } = useMedia();
  const { userLocation } = useLocationContext();
  const season = getSeason(userLocation.countryCode);
  const lastCountry = useRef(userLocation.countryCode);

  const {
    planToWatch,
    loadingPlanToWatch,
    fetchPlanToWatch,
    stillWatching,
    loadingStillWatching,
    fetchStillWatching,
    recommendations,
    loadingRecommendations,
    fetchRecommendations,
    statusCounts,
  } = useWatchList();

  const mapWatchlistItem = (item) => ({
    id: item.tmdbId,
    media_type: item.mediaType,
    title: item.title,
    poster_path: item.posterPath,
    release_date: item.releaseDate,
    watchlist_status: item.status,
    watchhub_rating: item.watchhub_rating || null,
  });

  const plannedMedia = planToWatch.map(mapWatchlistItem);
  const watchingMedia = stillWatching.map(mapWatchlistItem);
  const targetCount = homeSections?.trending?.length || 20;
  useEffect(() => {
    fetchPlanToWatch(currentType);
    fetchStillWatching(currentType);
    fetchRecommendations(targetCount, currentType);
  }, [
    currentType,
    targetCount,
    fetchPlanToWatch,
    fetchStillWatching,
    fetchRecommendations,
  ]);

  useEffect(() => {
    const savedType = localStorage.getItem("mediaType") || "all";
    handleChange(savedType);
  }, []);

  useEffect(() => {
    if (lastCountry.current === userLocation.countryCode) return;
    lastCountry.current = userLocation.countryCode;
    fetchHomeSections(currentType);
  }, [userLocation.countryCode]);

  const handleChange = (type) => {
    setCurrentType(type);
  };

  const tabs = [
    { label: "All", value: "all" },
    { label: "Movies", value: "movie" },
    { label: "TV Shows", value: "tv" },
    { label: "Anime", value: "anime" },
  ];

  const planToWatchConfig = {
    all: {
      title: "Any Plans to Watch",
      icon: <Bookmark size={22} className="icon-plan-watch" />,
    },
    movie: {
      title: "Any Plans to Watch these Movies",
      icon: <Film size={22} className="icon-movies" />,
    },
    tv: {
      title: "Any Plans to Watch these Shows",
      icon: <Tv size={22} className="icon-tv" />,
    },
    anime: {
      title: "Any Plans to Watch these Anime",
      icon: <Bookmark size={22} className="icon-anime" />,
    },
  }[currentType] || {
    title: "Any Plans to Watch",
    icon: <Bookmark size={22} className="icon-plan-watch" />,
  };

  const recommendationsTitle =
    {
      all: "Recommended for You",
      movie: "Recommended Movies",
      tv: "Recommended Shows",
      anime: "Recommended Anime",
    }[currentType] || "Recommended for You";

  return (
    <div className="Movie-Section">
      <div className="Main-filter">
        {tabs.map((tab) => (
          <motion.button
            key={tab.value}
            onClick={() => handleChange(tab.value)}
            className={`filter-tab ${currentType === tab.value ? "active" : ""}`}
            initial={false}
            animate={{
              color: currentType === tab.value ? "#fff" : "#aaa",
            }}
          >
            {tab.label}
            {currentType === tab.value && (
              <motion.div
                className="underline"
                layoutId="underline"
                transition={{ type: "spring", stiffness: 500, damping: 35 }}
              />
            )}
          </motion.button>
        ))}
      </div>
      <div className="home-sections-container">
        {error && <p className="error-text">{error}</p>}

        <AnimatePresence mode="wait">
          <motion.div
            key={currentType}
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
            transition={{ duration: 0.3 }}
            className="home-sections-list"
          >
            <ScopedMediaRow
              section={`seasonal-${season.key}`}
              title={season.title}
              type={currentType}
            />
            {(currentType === "tv" || currentType === "anime") && (
              <HorizontalMediaList
                title={
                  currentType === "anime"
                    ? "Still Watching Anime"
                    : "Still Watching Shows"
                }
                icon={<Eye size={22} className="icon-watching" />}
                media={watchingMedia}
                type={currentType}
                loading={loadingStillWatching}
              />
            )}
            {/* 0. Continue Plan to Watch */}
            <HorizontalMediaList
              title={planToWatchConfig.title}
              icon={planToWatchConfig.icon}
              media={plannedMedia}
              type={currentType}
              loading={loadingPlanToWatch}
            />
            <HorizontalMediaList
              title={recommendationsTitle}
              icon={<Wand2 size={22} className="icon-recommended" />}
              media={recommendations.slice(0, targetCount)}
              type={currentType}
              loading={loadingRecommendations}
            />
            {(currentType === "all" || currentType === "movie") && (
              <ScopedMediaRow
                section="inTheatres"
                title="In Theatres Now"
                icon={<Film size={22} className="icon-movies" />}
                type={currentType}
              />
            )}
            {currentType !== "movie" && (
              <ScopedMediaRow
                section="newOnOtt"
                title="New on OTT"
                icon={<Tv size={22} className="icon-tv" />}
                type={currentType}
              />
            )}
            {/* 1. Trending Now */}
            <ScopedMediaRow
              section="trending"
              title="Trending Now"
              icon={<Flame size={22} className="icon-trending" />}
              media={homeSections?.trending}
              type={currentType}
              loading={homeLoading}
            />
            {/* 2. Top Rated */}
            <ScopedMediaRow
              section="topRated"
              title="Top Rated"
              icon={<Star size={22} className="icon-top-rated" />}
              media={homeSections?.topRated}
              type={currentType}
              loading={homeLoading}
            />
            {/* 3. New This Week */}
            <ScopedMediaRow
              section="newThisWeek"
              title="New This Week"
              icon={<TrendingUp size={22} className="icon-popular" />}
              type={currentType}
              showCountdown
            />
            {/* 4. Upcoming */}
            <ScopedMediaRow
              section="upcoming"
              title="Upcoming"
              icon={<Sparkles size={22} className="icon-upcoming" />}
              type={currentType}
              showCountdown
            />
            {/* 5. Hidden Gems */}
            <ScopedMediaRow
              section="hiddenGems"
              title="Hidden Gems"
              icon={<Gem size={22} className="icon-hidden-gems" />}
              media={homeSections?.hiddenGems}
              type={currentType}
              loading={homeLoading}
            />
            {/* 6. Don't Miss These on Netflix */}
            <ScopedMediaRow
              section="netflix"
              title="Don't Miss These on Netflix"
              icon={
                <div className="platform-icon-wrap netflix-wrap">
                  <SiNetflix size={18} color="#E50914" />
                </div>
              }
              media={homeSections?.netflix}
              type={currentType}
              loading={homeLoading}
            />
            {/* 7. Don't Miss These on JioHotstar */}
            <ScopedMediaRow
              section="jiohotstar"
              title="Don't Miss These on JioHotstar"
              icon={
                <div className="platform-icon-wrap jiohotstar-wrap">
                  <JioHotstarLogo size={18} />
                </div>
              }
              media={homeSections?.jiohotstar}
              type={currentType}
              loading={homeLoading}
            />
            {/* 8. Don't Miss These on Prime */}
            <ScopedMediaRow
              section="prime"
              title="Don't Miss These on Prime"
              icon={
                <div className="platform-icon-wrap prime-wrap">
                  <SiPrimevideo size={22} color="#00A8E1" />
                </div>
              }
              media={homeSections?.prime}
              type={currentType}
              loading={homeLoading}
            />
            {/* 9. Don't Miss These on Crunchyroll */}
            <HorizontalMediaList
              title="Don't Miss These on Crunchyroll"
              icon={
                <div className="platform-icon-wrap crunchyroll-wrap">
                  <SiCrunchyroll size={18} color="#F47521" />
                </div>
              }
              media={homeSections?.crunchyroll}
              type={currentType}
              loading={homeLoading}
            />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
