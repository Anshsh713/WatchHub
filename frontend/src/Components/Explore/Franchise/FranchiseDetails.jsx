import React, { useEffect, useRef, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ChevronLeft,
  Heart,
  Search as SearchIcon,
  Film,
  Sparkles,
  Layers,
  Building,
  Key,
  Flame,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useFranchise } from "../../../Context/FranchiseContext";
import VideoLoader from "../../Common/VideoLoader";
import Search from "../../Common/Search";
import AddToCollectionModal from "../../../features/collections/AddToCollectionModal";
import WatchHubRatingPill from "../../Common/WatchHubRatingPill";
import { getDaysUntilRelease, getReleaseStatus } from "../../../utils/releaseDate";
import "../../../features/home/home.css";
import "./Franchise.css";

export default function FranchiseDetails() {
  const [sortOpen, setSortOpen] = useState(false);
  const { slug } = useParams();
  const navigate = useNavigate();
  const {
    currentFranchise,
    franchiseContent,
    loading,
    contentLoading,
    followingIds,
    fetchFranchiseDetails,
    fetchFranchiseContent,
    fetchAllFranchiseContent,
    contentCounts,
    followFranchise,
    unfollowFranchise,
    contentPage,
    hasMoreContent,
    loadingMoreContent,
  } = useFranchise();

  const [filterType, setFilterType] = useState("all"); // 'all', 'movie', 'tv'
  const [sortBy, setSortBy] = useState("release"); // 'release', 'title', 'rating'
  const [imageErrors, setImageErrors] = useState({});
  const [logoError, setLogoError] = useState(false);
  const [franchiseModalOpen, setFranchiseModalOpen] = useState(false);
  const [allFranchiseItems, setAllFranchiseItems] = useState([]);
  const [loadingAllForCollection, setLoadingAllForCollection] = useState(false);
  const [collectionLoadError, setCollectionLoadError] = useState("");
  const prevSlugRef = useRef(slug);

  useEffect(() => {
    setImageErrors({});
    setLogoError(false);
    setAllFranchiseItems([]);
    setCollectionLoadError("");
    if (slug) {
      fetchFranchiseDetails(slug);
    }
  }, [slug, fetchFranchiseDetails]);

  useEffect(() => {
    if (!slug) return;
    if (prevSlugRef.current !== slug) {
      prevSlugRef.current = slug;
      if (filterType !== "all" || sortBy !== "release") {
        setFilterType("all");
        setSortBy("release");
        return;
      }
    }
    fetchFranchiseContent(slug, {
      page: 1,
      type: filterType,
      sort: sortBy,
      append: false,
    });
  }, [slug, filterType, sortBy, fetchFranchiseContent]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (!event.target.closest(".sort-selector")) {
        setSortOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const isFollowing = currentFranchise
    ? followingIds.includes(currentFranchise._id || currentFranchise.id)
    : false;

  const handleToggleFollow = async () => {
    if (!currentFranchise) return;
    const id = currentFranchise._id || currentFranchise.id;
    try {
      if (isFollowing) {
        await unfollowFranchise(id);
      } else {
        await followFranchise(id);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleImageError = (id) => {
    setImageErrors((prev) => ({ ...prev, [id]: true }));
  };

  const handleOpenAddAllModal = async () => {
    if (!slug || loadingAllForCollection) return;
    try {
      setLoadingAllForCollection(true);
      setCollectionLoadError("");
      const allItems = await fetchAllFranchiseContent(slug, {
        type: "all",
        sort: sortBy,
      });
      setAllFranchiseItems(allItems);
      setFranchiseModalOpen(true);
    } catch (err) {
      console.error("Failed to load full franchise list:", err);
      setCollectionLoadError("Failed to load all franchise titles.");
    } finally {
      setLoadingAllForCollection(false);
    }
  };

  // Filtered & sorted directly by the server across all pages
  const filteredContent = franchiseContent;

  if (loading || (currentFranchise && currentFranchise.slug !== slug)) {
    return (
      <div className="FranchiseSection">
        <VideoLoader />
      </div>
    );
  }

  if (!currentFranchise && !loading) {
    return (
      <div className="FranchiseSection flex flex-col items-center justify-center min-h-screen">
        <h2>Franchise Not Found</h2>
        <p className="text-muted mt-sm">
          The requested franchise was not found.
        </p>
        <button
          className="btn-primary mt-md flex items-center gap-sm"
          onClick={() => navigate("/explore/franchise")}
        >
          <ChevronLeft size={20} /> Back to Franchises
        </button>
      </div>
    );
  }

  return (
    <div className="FranchiseSection franchise-detail-page">
      {/* Dynamic Detail Hero Header */}
      <div
        className="detail-hero"
        style={{
          backgroundImage: currentFranchise.banner
            ? `linear-gradient(to bottom, rgba(15,15,15,0.4) 0%, rgba(15,15,15,0.95) 100%), url(${currentFranchise.banner})`
            : undefined,
        }}
      >
        <button
          className="back-btn"
          onClick={() => navigate("/explore/franchise")}
        >
          <ChevronLeft size={24} /> Back to Franchises
        </button>

        <div className="detail-hero-content flex flex-col md:flex-row items-start justify-between gap-lg">
          <div className="info-main">
            {currentFranchise.logo && !logoError && (
              <img
                src={currentFranchise.logo}
                alt=""
                className="detail-logo"
                onError={() => setLogoError(true)}
              />
            )}
            <div className="hero-right-actions">
              <h1 className="detail-title">{currentFranchise.name}</h1>
              <motion.button
                className={`follow-main-btn ${isFollowing ? "following" : ""}`}
                onClick={handleToggleFollow}
                whileHover={{ scale: 1.12 }}
                whileTap={{ scale: 0.82 }}
                transition={{
                  type: "spring",
                  stiffness: 400,
                  damping: 17,
                }}
              >
                <Heart
                  size={20}
                  fill={isFollowing ? "#fff" : "none"}
                  color="#fff"
                />
              </motion.button>
            </div>
            <p className="detail-description">{currentFranchise.description}</p>

            <div className="detail-meta flex items-center gap-md">
              <span className="followers-badge flex items-center gap-xs">
                <Flame size={14} fill="#e50914" color="#e50914" />
                {currentFranchise.followers || 0} Followers
              </span>

              <span className="content-count flex items-center gap-xs">
                <Film size={14} />
                {contentCounts.total} Titles
              </span>

              {(currentFranchise.pendingSuggestions?.length || 0) > 0 && (
                <Link
                  to="/explore/franchise/admin"
                  className="followers-badge flex items-center gap-xs"
                  style={{ background: "#e50914", color: "#fff", textDecoration: "none" }}
                >
                  <Sparkles size={14} />
                  {currentFranchise.pendingSuggestions.length} Pending Suggestions
                </Link>
              )}

              {(currentFranchise.healthIssues?.length || 0) > 0 && (
                <Link
                  to="/explore/franchise/admin"
                  className="followers-badge flex items-center gap-xs"
                  style={{ background: "#991b1b", color: "#fecaca", textDecoration: "none" }}
                >
                  {currentFranchise.healthIssues.length} Health Issue(s)
                </Link>
              )}

              {contentCounts.total > 0 && (
                <button
                  type="button"
                  className="btn-add-to-collection"
                  disabled={loadingAllForCollection}
                  style={{
                    padding: "5px 12px",
                    fontSize: "0.8rem",
                    marginLeft: "8px",
                  }}
                  onClick={handleOpenAddAllModal}
                >
                  <Layers size={14} />{" "}
                  {loadingAllForCollection
                    ? "Loading all titles..."
                    : "Add Franchise to Collection"}
                </button>
              )}
              {collectionLoadError && (
                <span style={{ color: "#f87171", fontSize: "0.8rem" }}>
                  {collectionLoadError}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content Controls: Search within franchise, type tabs, sorting */}
      <div className="detail-controls">
        <Search
          placeholder={`Search titles in ${currentFranchise.name}...`}
          franchiseSlug={slug}
        />

        <div className="filter-tabs flex gap-sm">
          <button
            className={`tab-btn ${filterType === "all" ? "active" : ""}`}
            onClick={() => setFilterType("all")}
          >
            All Titles ({contentCounts.total})
          </button>
          <button
            className={`tab-btn ${filterType === "movie" ? "active" : ""}`}
            onClick={() => setFilterType("movie")}
          >
            Movies ({contentCounts.movies})
          </button>
          <button
            className={`tab-btn ${filterType === "tv" ? "active" : ""}`}
            onClick={() => setFilterType("tv")}
          >
            TV Series ({contentCounts.tvShows})
          </button>
        </div>

        <div className="sort-selector">
          <div className="sort-dropdown">
            <button
              className="sort-dropdown-button"
              onClick={() => setSortOpen((prev) => !prev)}
              type="button"
            >
              {sortBy === "release" && "Latest Release"}
              {sortBy === "rating" && "Highest Rated"}
              {sortBy === "title" && "Title A-Z"}
            </button>

            <AnimatePresence>
              {sortOpen && (
                <motion.ul
                  initial={{ opacity: 0, y: -8, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="sort-dropdown-menu"
                >
                  <li
                    className={sortBy === "release" ? "active" : ""}
                    onClick={() => {
                      setSortBy("release");
                      setSortOpen(false);
                    }}
                  >
                    Latest Release
                  </li>

                  <li
                    className={sortBy === "rating" ? "active" : ""}
                    onClick={() => {
                      setSortBy("rating");
                      setSortOpen(false);
                    }}
                  >
                    Highest Rated
                  </li>

                  <li
                    className={sortBy === "title" ? "active" : ""}
                    onClick={() => {
                      setSortBy("title");
                      setSortOpen(false);
                    }}
                  >
                    Title A-Z
                  </li>
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Media Grid */}
      {contentLoading ? (
        <div className="content-loader-container">
          <VideoLoader />
        </div>
      ) : filteredContent.length === 0 ? (
        <div className="empty-content glass-panel">
          <Film size={40} className="empty-icon" />
          <h3>No Titles Found</h3>
          <p>
            Fetching titles or no items available for this franchise source.
          </p>
        </div>
      ) : (
        <div className="media-items-grid">
          {filteredContent.map((item) => {
            const mediaType = item.media_type || (item.title ? "movie" : "tv");
            const title = item.title || item.name;
            const releaseDate = item.release_date || item.first_air_date || "";
            const year = releaseDate ? releaseDate.split("-")[0] : "";
            const posterPath = item.poster_path;
            const hasErr = imageErrors[item.id];
            const daysRemaining = getDaysUntilRelease(releaseDate);
            const isUpcoming = daysRemaining !== null && daysRemaining >= 0;

            return (
              <motion.div
                key={`${item.id}-${mediaType}`}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: "easeOut" }}
              >
                <Link
                  to={`/media/${mediaType}/${item.id}`}
                  className="media-card franchise-home-card"
                >
                  {!hasErr && posterPath ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w500${posterPath}`}
                      alt={title}
                      loading="lazy"
                      onError={() => handleImageError(item.id)}
                    />
                  ) : (
                    <div className="media-placeholder">No Image</div>
                  )}

                  <WatchHubRatingPill item={item} />
                  {isUpcoming && (
                    <span className="upcoming-release-badge">
                      {getReleaseStatus(releaseDate)}
                    </span>
                  )}

                  <div className="media-info">
                    <h4>{title}</h4>
                    <div className="media-meta">
                      {year && <span>{year}</span>}
                      <span className="media-type-tag">
                        {mediaType === "movie"
                          ? "Movie"
                          : mediaType === "anime"
                            ? "Anime"
                            : "Series"}
                      </span>
                      {isUpcoming && releaseDate && (
                        <span className="upcoming-exact-date">
                          {new Date(`${releaseDate}T00:00:00`).toLocaleDateString(
                            "en-US",
                            { month: "short", day: "numeric" },
                          )}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}

      {hasMoreContent && (
        <div className="franchise-load-more-wrap">
          <button
            type="button"
            className="load-more-btn franchise-load-more-btn"
            disabled={loadingMoreContent}
            onClick={() =>
              fetchFranchiseContent(slug, {
                page: contentPage + 1,
                type: filterType,
                sort: sortBy,
                append: true,
              })
            }
          >
            {loadingMoreContent ? "Loading..." : "Load More"}
          </button>
        </div>
      )}

      {/* Bulk Add Franchise Modal (all titles across all pages) */}
      <AddToCollectionModal
        isOpen={franchiseModalOpen}
        mediaItems={allFranchiseItems.map((item) => ({
          tmdbId: item.id,
          mediaType: item.media_type || (item.title ? "movie" : "tv"),
          title: item.title || item.name,
          posterPath: item.poster_path,
          backdropPath: item.backdrop_path,
          releaseDate: item.release_date || item.first_air_date,
          voteAverage: item.vote_average,
        }))}
        onClose={() => setFranchiseModalOpen(false)}
      />
    </div>
  );
}
