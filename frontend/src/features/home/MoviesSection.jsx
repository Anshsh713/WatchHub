import React, { useEffect, useRef } from "react";
import { useMedia } from "../../context/MediaContext";
import { useWatchList } from "../../context/WatchListContext";
import { useLocationContext } from "../../context/LocationContext";
import { getSeason } from "../../utils/season";
import HorizontalMediaList from "./HorizontalMediaList";
import UpcomingRow from "./UpcomingRow";
import ScopedMediaRow from "./ScopedMediaRow";
import OttRows from "./OttRows";
import { motion, AnimatePresence } from "framer-motion";
import {
  Flame,
  Star,
  TrendingUp,
  Gem,
  Film,
  Tv,
  Bookmark,
  Eye,
  Wand2,
} from "lucide-react";
import "./home.css";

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
    planToWatchError,
    stillWatchingError,
    recommendationsError,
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
  const homeFailed = error === "Failed to load home sections";
  const targetCount = homeSections?.trending?.length || 20;
  useEffect(() => {
    fetchPlanToWatch(currentType);
    fetchStillWatching(currentType);
    fetchRecommendations(targetCount, currentType);
  }, [
    currentType,
    targetCount,
    userLocation.countryCode,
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
                error={stillWatchingError}
                onRetry={() => fetchStillWatching(currentType)}
              />
            )}
            {/* 0. Continue Plan to Watch */}
            <HorizontalMediaList
              title={planToWatchConfig.title}
              icon={planToWatchConfig.icon}
              media={plannedMedia}
              type={currentType}
              loading={loadingPlanToWatch}
              error={planToWatchError}
              onRetry={() => fetchPlanToWatch(currentType)}
            />
            <HorizontalMediaList
              title={recommendationsTitle}
              icon={<Wand2 size={22} className="icon-recommended" />}
              media={recommendations.slice(0, targetCount)}
              type={currentType}
              loading={loadingRecommendations}
              error={recommendationsError}
              onRetry={() => fetchRecommendations(targetCount, currentType)}
            />
            {(currentType === "all" || currentType === "movie") && (
              <ScopedMediaRow
                section="inTheatres"
                title="In Theatres Now"
                icon={<Film size={22} className="icon-movies" />}
                type={currentType}
              />
            )}
            {/* Upcoming is shown directly below In Theatres Now */}
            <UpcomingRow type={currentType} />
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
              error={homeFailed}
              onRetry={() => fetchHomeSections(currentType)}
            />
            {/* 2. Top Rated */}
            <ScopedMediaRow
              section="topRated"
              title="Top Rated"
              icon={<Star size={22} className="icon-top-rated" />}
              media={homeSections?.topRated}
              type={currentType}
              loading={homeLoading}
              error={homeFailed}
              onRetry={() => fetchHomeSections(currentType)}
            />
            {/* 3. New This Week */}
            <ScopedMediaRow
              section="newThisWeek"
              title="New This Week"
              icon={<TrendingUp size={22} className="icon-popular" />}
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
              error={homeFailed}
              onRetry={() => fetchHomeSections(currentType)}
            />
            {/* 6-9. OTT platform rows */}
            <OttRows type={currentType} />
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
