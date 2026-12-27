import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link, useNavigate } from "react-router-dom";
import {
  Bookmark,
  Search,
  SlidersHorizontal,
  ChevronDown,
  Clock,
  Eye,
  CheckCircle2,
  PauseCircle,
  XCircle,
  History,
  Star,
  ArrowUpDown,
  X,
  RotateCcw,
  Trash2,
  Edit3,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

import { useWatchList } from "../../context/WatchListContext";
import WatchListStats from "./WatchListStats";
import WatchListCard from "./WatchListCard";
import EmptyWatchList from "./EmptyWatchList";
import WatchHubRatingPill from "../../components/common/WatchHubRatingPill";
import { formatCompactNumber } from "../../utils/formatters";
import "./watchList.css";

const SORT_OPTIONS = [
  { id: "recent", label: "Recently Added" },
  { id: "oldest", label: "Oldest Added" },
  { id: "title_asc", label: "Title (A - Z)" },
  { id: "title_desc", label: "Title (Z - A)" },
  { id: "release_date", label: "Release Date" },
  { id: "rating_high", label: "Highest Rating" },
  { id: "rating_low", label: "Lowest Rating" },
];

const MEDIA_TYPE_TABS = [
  { id: "all", label: "All Items" },
  { id: "movie", label: "Movies" },
  { id: "tv", label: "Shows" },
  { id: "anime", label: "Anime" },
];

export default function WatchList() {
  const navigate = useNavigate();
  const {
    watchlist,
    stats,
    typeCounts,
    upcoming,
    history,
    loading,
    loadingUpcoming,
    loadingHistory,
    page,
    totalPages,
    totalCount,
    mediaType,
    statusFilter,
    searchQuery,
    sortOption,
    setMediaType,
    setStatusFilter,
    setSearchQuery,
    setSortOption,
    setPage,
    fetchWatchlist,
    fetchUpcoming,
    fetchHistory,
    updateRating,
    updateStatus,
    markAsUnwatched,
    clearHistory,
  } = useWatchList();

  // Local UI state
  const [searchInput, setSearchInput] = useState(searchQuery);
  const [sortOpen, setSortOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [editModalItem, setEditModalItem] = useState(null);
  const [modalRating, setModalRating] = useState(0);
  const [modalNotes, setModalNotes] = useState("");
  const [modalStatus, setModalStatus] = useState("want_to_watch");
  const [savingModal, setSavingModal] = useState(false);

  const sortRef = useRef(null);
  const upcomingScrollRef = useRef(null);

  const scrollUpcoming = (direction) => {
    upcomingScrollRef.current?.scrollBy({
      left: direction === "left" ? -720 : 720,
      behavior: "smooth",
    });
  };

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      if (searchInput !== searchQuery) {
        setSearchQuery(searchInput);
        setPage(1);
        fetchWatchlist({ search: searchInput, page: 1 });
      }
    }, 400);

    return () => clearTimeout(handler);
  }, [searchInput]);

  // Click outside for sort dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sortRef.current && !sortRef.current.contains(e.target)) {
        setSortOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (!historyOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === "Escape") setHistoryOpen(false);
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [historyOpen]);

  const handleMediaTypeChange = (type) => {
    setMediaType(type);
    setPage(1);
    fetchWatchlist({ type, page: 1 });
  };

  const handleStatusSelect = (status) => {
    setStatusFilter(status);
    setPage(1);
    fetchWatchlist({ status, page: 1 });
  };

  const handleSortSelect = (sortId) => {
    setSortOption(sortId);
    setSortOpen(false);
    fetchWatchlist({ sort: sortId, page: 1 });
  };

  const handlePageChange = (newPage) => {
    if (newPage < 1 || newPage > totalPages) return;
    setPage(newPage);
    fetchWatchlist({ page: newPage });
    window.scrollTo({ top: 400, behavior: "smooth" });
  };

  const toggleHistory = () => {
    const next = !historyOpen;
    setHistoryOpen(next);
    if (next && !historyLoaded) {
      fetchHistory();
      setHistoryLoaded(true);
    }
  };

  // Build visible page numbers with ellipsis
  const buildPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages = [];
    pages.push(1);
    if (page > 3) pages.push("...");
    for (
      let i = Math.max(2, page - 1);
      i <= Math.min(totalPages - 1, page + 1);
      i++
    ) {
      pages.push(i);
    }
    if (page < totalPages - 2) pages.push("...");
    pages.push(totalPages);
    return pages;
  };

  // Open Edit Rating / Notes Modal
  const openEditModal = (item) => {
    setEditModalItem(item);
    setModalRating(item.personalRating || 0);
    setModalNotes(item.notes || "");
    setModalStatus(item.status || "want_to_watch");
  };

  const closeEditModal = () => {
    setEditModalItem(null);
  };

  const handleSaveModal = async () => {
    if (!editModalItem) return;
    try {
      setSavingModal(true);
      await updateRating(
        editModalItem.tmdbId,
        editModalItem.mediaType,
        modalRating > 0 ? modalRating : null,
        modalNotes,
      );
      if (modalStatus !== editModalItem.status) {
        await updateStatus(
          editModalItem.tmdbId,
          editModalItem.mediaType,
          modalStatus,
        );
      }
      closeEditModal();
    } catch (err) {
      console.error("Save modal error:", err);
    } finally {
      setSavingModal(false);
    }
  };

  const activeSortLabel =
    SORT_OPTIONS.find((s) => s.id === sortOption)?.label || "Recently Added";

  return (
    <div className="watchlist-page">
      {/* 1. HERO & STATS HEADER */}
      <div className="watchlist-hero">
        <div className="watchlist-hero-content">
          <div className="watchlist-title-wrap">
            <h2>My WatchList</h2>
          </div>
          <div className="watchlist-hero-actions">
            <button
              className={`watchlist-history-btn ${historyOpen ? "active" : ""}`}
              onClick={toggleHistory}
              aria-expanded={historyOpen}
              aria-haspopup="dialog"
            >
              <History size={17} />
              <span>Watch History</span>
              {history.total > 0 && (
                <span className="history-count-badge">{history.total}</span>
              )}
            </button>
          </div>
        </div>

        {/* Status Count Pills Overview */}
        <WatchListStats
          activeStatus={statusFilter}
          onSelectStatus={handleStatusSelect}
        />
      </div>

      {/* 2. WATCH HISTORY DIALOG */}
      <AnimatePresence>
        {historyOpen && (
          <motion.div
            className="watch-history-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setHistoryOpen(false)}
          >
            <motion.section
              className="watch-history-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="history-dialog-title"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.98 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              onClick={(event) => event.stopPropagation()}
            >
              <div className="history-panel-header">
                <div className="history-title-group">
                  <History size={20} className="history-icon" />
                  <h3 id="history-dialog-title">Recently Watched History</h3>
                </div>

                <div className="history-actions">
                  {history.total > 0 && (
                    <button
                      className="clear-history-btn"
                      onClick={clearHistory}
                    >
                      <Trash2 size={15} /> Clear All History
                    </button>
                  )}
                  <button
                    className="close-history-btn"
                    onClick={() => setHistoryOpen(false)}
                    aria-label="Close watch history"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {loadingHistory ? (
                <div className="history-loading">Loading watch history...</div>
              ) : history.total === 0 ? (
                <div className="history-empty">
                  <p>No completed or watched items in your history yet.</p>
                </div>
              ) : (
                <div className="history-groups">
                  {history.today.length > 0 && (
                    <div className="history-group">
                      <span className="history-group-tag">TODAY</span>
                      <div className="history-items-row">
                        {history.today.map((item) => (
                          <HistoryItemCard
                            key={item._id}
                            item={item}
                            onUnwatch={markAsUnwatched}
                            onNavigate={() =>
                              navigate(
                                `/media/${item.mediaType}/${item.tmdbId}`,
                              )
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {history.yesterday.length > 0 && (
                    <div className="history-group">
                      <span className="history-group-tag">YESTERDAY</span>
                      <div className="history-items-row">
                        {history.yesterday.map((item) => (
                          <HistoryItemCard
                            key={item._id}
                            item={item}
                            onUnwatch={markAsUnwatched}
                            onNavigate={() =>
                              navigate(
                                `/media/${item.mediaType}/${item.tmdbId}`,
                              )
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}

                  {history.older.length > 0 && (
                    <div className="history-group">
                      <span className="history-group-tag">
                        PREVIOUSLY WATCHED
                      </span>
                      <div className="history-items-row">
                        {history.older.map((item) => (
                          <HistoryItemCard
                            key={item._id}
                            item={item}
                            onUnwatch={markAsUnwatched}
                            onNavigate={() =>
                              navigate(
                                `/media/${item.mediaType}/${item.tmdbId}`,
                              )
                            }
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="watchlist-content-container">
        {/* 4. CONTROLS & FILTER BAR */}
        <div className="watchlist-controls-bar">
          {/* Media Type Tabs */}
          <div className="watchlist-type-tabs">
            {MEDIA_TYPE_TABS.map((tab) => {
              const isActive = mediaType === tab.id;
              const count = typeCounts[tab.id] ?? 0;
              return (
                <motion.button
                  key={tab.id}
                  className={`type-tab-btn ${isActive ? "active" : ""}`}
                  onClick={() => handleMediaTypeChange(tab.id)}
                  aria-pressed={isActive}
                  initial={false}
                  animate={{ color: isActive ? "#fff" : "#aaa" }}
                  transition={{ color: { duration: 0.3, ease: "easeOut" } }}
                  whileTap={{ scale: 0.98 }}
                >
                  {isActive && (
                    <motion.span
                      className={`watchlist-filter-highlight ${tab.id}`}
                      layoutId="watchlist-filter-highlight"
                      transition={{
                        type: "spring",
                        stiffness: 400,
                        damping: 30,
                      }}
                    />
                  )}
                  <span>{tab.label}</span>
                  {count > 0 && (
                    <span className="type-tab-count">
                      {formatCompactNumber(count)}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </div>

          <div className="watchlist-filters-right">
            {/* Search Input */}
            <div className="watchlist-search-wrap">
              <Search size={16} className="search-icon" />
              <input
                type="text"
                placeholder="Search within your WatchList..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
              {searchInput && (
                <button
                  className="clear-search-btn"
                  onClick={() => setSearchInput("")}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Sort Dropdown */}
            <div className="watchlist-sort-dropdown" ref={sortRef}>
              <button
                className="sort-dropdown-trigger"
                onClick={() => setSortOpen(!sortOpen)}
              >
                <ArrowUpDown size={15} />
                <span>{activeSortLabel}</span>
                <ChevronDown size={14} />
              </button>

              <AnimatePresence>
                {sortOpen && (
                  <motion.div
                    className="sort-dropdown-menu"
                    initial={{ opacity: 0, scale: 0.95, y: 5 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 5 }}
                    transition={{ duration: 0.15 }}
                  >
                    <div className="sort-menu-header">Sort By</div>
                    {SORT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        className={`sort-menu-item ${sortOption === opt.id ? "active" : ""}`}
                        onClick={() => handleSortSelect(opt.id)}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* 3. UPCOMING WATCHLIST SECTION */}
        {upcoming.length > 0 && (
          <section className="upcoming-watchlist-section">
            <div className="section-header-row">
              <div className="section-title-wrap">
                <div>
                  <h2>Upcoming in Your WatchList</h2>
                  <p>
                    Saved titles scheduled to release soon — get ready for
                    premiere day.
                  </p>
                </div>
              </div>

              <div className="upcoming-section-actions">
                <Link to="/discover" className="discover-link-chip">
                  Discover More Releases
                </Link>
                <div className="upcoming-scroll-controls">
                  <button
                    type="button"
                    className="upcoming-scroll-btn"
                    onClick={() => scrollUpcoming("left")}
                    aria-label="Scroll upcoming titles left"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    className="upcoming-scroll-btn"
                    onClick={() => scrollUpcoming("right")}
                    aria-label="Scroll upcoming titles right"
                  >
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>
            </div>

            <div className="upcoming-watchlist-grid" ref={upcomingScrollRef}>
              {upcoming.map((item) => (
                <motion.div
                  key={`${item.mediaType}-${item.tmdbId}`}
                  className="watchlist-card upcoming-watchlist-card"
                  whileHover={{ y: -5, scale: 1.02 }}
                  transition={{ duration: 0.3 }}
                >
                  <Link
                    to={`/media/${item.mediaType}/${item.tmdbId}`}
                    className="upcoming-media-card-link"
                  >
                    <div className="watchlist-poster-container upcoming-media-card">
                      {item.posterPath ? (
                        <img
                          src={`https://image.tmdb.org/t/p/w500${item.posterPath}`}
                          alt={item.title}
                          loading="lazy"
                        />
                      ) : (
                        <div className="watchlist-poster-placeholder">
                          <span>🎬</span>
                          <p>{item.title}</p>
                        </div>
                      )}

                      {item.watchhub_rating && (
                        <WatchHubRatingPill item={item} />
                      )}

                      <span className="upcoming-release-badge">
                        {item.releaseStatus || "Release TBA"}
                      </span>

                      <div className="watchlist-card-overlay upcoming-media-info">
                        <h4>{item.title}</h4>
                        <div className="watchlist-card-meta">
                          <div className="watchlist-card-meta-details">
                            {item.releaseDate && (
                              <span>{item.releaseDate.split("-")[0]}</span>
                            )}
                            <span className="watchlist-media-type-tag">
                              {item.mediaType === "movie"
                                ? "Movie"
                                : item.mediaType === "anime"
                                  ? "Anime"
                                  : "Series"}
                            </span>
                          </div>
                          {item.releaseDate && (
                            <span className="upcoming-exact-date">
                              {new Date(
                                `${String(item.releaseDate).slice(0, 10)}T00:00:00`,
                              ).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                              })}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          </section>
        )}

        {/* 5. MAIN WATCHLIST GRID */}
        {loading ? (
          <div
            className="watchlist-grid"
            role="status"
            aria-label="Loading watchlist"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <div
                key={i}
                className="watchlist-skeleton-card"
                aria-hidden="true"
              />
            ))}
          </div>
        ) : watchlist.length === 0 ? (
          <EmptyWatchList
            type={
              searchQuery
                ? "search"
                : statusFilter !== "all"
                  ? statusFilter
                  : "default"
            }
            searchQuery={searchQuery}
            onClearFilter={() => {
              setSearchInput("");
              setSearchQuery("");
              setStatusFilter("all");
              fetchWatchlist({ search: "", status: "all", page: 1 });
            }}
          />
        ) : (
          <>
            <div className="watchlist-grid">
              {watchlist.map((item) => (
                <WatchListCard
                  key={`${item.mediaType}-${item.tmdbId}`}
                  item={item}
                  onOpenEditModal={openEditModal}
                />
              ))}
            </div>

            {/* 6. PAGINATION */}
            {totalPages > 1 && (
              <div className="watchlist-pagination">
                <button
                  className="page-btn prev"
                  disabled={page <= 1}
                  onClick={() => handlePageChange(page - 1)}
                >
                  <ChevronLeft size={16} /> Prev
                </button>

                {buildPageNumbers().map((p, idx) =>
                  p === "..." ? (
                    <span key={`ellipsis-${idx}`} className="page-ellipsis">
                      …
                    </span>
                  ) : (
                    <button
                      key={p}
                      className={`page-number-btn ${p === page ? "active" : ""}`}
                      onClick={() => handlePageChange(p)}
                    >
                      {p}
                    </button>
                  ),
                )}

                <button
                  className="page-btn next"
                  disabled={page >= totalPages}
                  onClick={() => handlePageChange(page + 1)}
                >
                  Next <ChevronRight size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* 7. EDIT RATING & NOTES MODAL */}
      <AnimatePresence>
        {editModalItem && (
          <motion.div
            className="watchlist-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeEditModal}
          >
            <motion.div
              className="watchlist-modal-box"
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-header">
                <h3>Edit WatchList Entry</h3>
                <button className="modal-close-icon" onClick={closeEditModal}>
                  <X size={20} />
                </button>
              </div>

              <div className="modal-media-preview">
                {editModalItem.posterPath ? (
                  <img
                    src={`https://image.tmdb.org/t/p/w200${editModalItem.posterPath}`}
                    alt={editModalItem.title}
                  />
                ) : (
                  <div className="placeholder-poster" />
                )}
                <div>
                  <h4>{editModalItem.title}</h4>
                  <span className="modal-type-tag">
                    {editModalItem.mediaType?.toUpperCase()}
                  </span>
                </div>
              </div>

              {/* Status Select */}
              <div className="modal-field-group">
                <label>Status</label>
                <div className="modal-status-buttons">
                  {[
                    { id: "want_to_watch", label: "Want to Watch" },
                    { id: "watching", label: "Watching" },
                    { id: "completed", label: "Completed" },
                    { id: "on_hold", label: "On Hold" },
                    { id: "dropped", label: "Dropped" },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`modal-status-btn ${modalStatus === s.id ? "active" : ""}`}
                      onClick={() => setModalStatus(s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Personal Rating (1-10 Stars) */}
              <div className="modal-field-group">
                <div className="rating-label-row">
                  <label>Your Personal Rating</label>
                  <span className="rating-score-display">
                    {modalRating > 0 ? `${modalRating} / 10 Stars` : "Unrated"}
                  </span>
                </div>

                <div className="stars-input-row">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((starVal) => (
                    <button
                      key={starVal}
                      type="button"
                      className={`star-btn ${starVal <= modalRating ? "filled" : ""}`}
                      onClick={() =>
                        setModalRating(modalRating === starVal ? 0 : starVal)
                      }
                    >
                      <Star
                        size={20}
                        fill={starVal <= modalRating ? "#facc15" : "none"}
                      />
                    </button>
                  ))}
                </div>
              </div>

              {/* Personal Notes */}
              <div className="modal-field-group">
                <label>Personal Notes & Thoughts</label>
                <textarea
                  placeholder="Add private notes, reminders, season thoughts..."
                  value={modalNotes}
                  maxLength={1000}
                  onChange={(e) => setModalNotes(e.target.value)}
                  rows={4}
                />
                <span className="char-counter">{modalNotes.length} / 1000</span>
              </div>

              <div className="modal-footer-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={closeEditModal}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-save"
                  onClick={handleSaveModal}
                  disabled={savingModal}
                >
                  {savingModal ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/*
|--------------------------------------------------------------------------
| HISTORY ITEM CARD
|--------------------------------------------------------------------------
*/
function HistoryItemCard({ item, onUnwatch, onNavigate }) {
  return (
    <div className="history-card" onClick={onNavigate}>
      <div className="history-card-poster">
        {item.posterPath ? (
          <img
            src={`https://image.tmdb.org/t/p/w200${item.posterPath}`}
            alt={item.title}
          />
        ) : (
          <div className="placeholder-poster" />
        )}
      </div>

      <div className="history-card-info">
        <h4>{item.title}</h4>
        <span className="history-card-type">
          {item.mediaType?.toUpperCase()}
        </span>
        <button
          className="history-unwatch-btn"
          onClick={(e) => {
            e.stopPropagation();
            onUnwatch(item.tmdbId, item.mediaType);
          }}
          title="Mark as unwatched"
        >
          <RotateCcw size={13} /> Unwatch
        </button>
      </div>
    </div>
  );
}
