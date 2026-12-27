import React, { useState, useEffect, useCallback, useRef } from "react";
import { useNews } from "../NewsContext";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import VideoLoader from "../../../components/common/VideoLoader.jsx";
import {
  ArrowRight,
  Share2,
  Bookmark,
  BookmarkCheck,
  MessageSquare,
  SlidersHorizontal,
  ChevronDown,
  Pencil,
  Eye,
  Smile,
} from "lucide-react";
import "./detail.css";
import NewsComments from "../news-comments/NewsComments.jsx";

export default function Detail() {
  const location = useLocation();
  const navigate = useNavigate();
  const { articleId } = useParams();

  const [articleData, setArticleData] = useState(
    location.state?.article || (location.state?.url ? location.state : null),
  );
  const [loadingArticle, setLoadingArticle] = useState(!articleData);
  const [loadError, setLoadError] = useState(null);

  const newsDetails = articleData;
  const allNews = location.state?.allNews || [];
  const [views, setViews] = useState(0);
  const [viewsUpdated, setViewsUpdated] = useState(false);
  const [showCopiedFeedback, setShowCopiedFeedback] = useState(false);
  const [writingComment, setWritingComment] = useState(false);
  const [sort, setSort] = useState("latest");
  const [filter, setFilter] = useState("all");
  const [showSortMenu, setShowSortMenu] = useState(false);
  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const viewUpdateTimeoutRef = useRef(null);
  const reactionPickerRef = useRef(null);
  const sortMenuRef = useRef(null);

  const [localIsSaved, setLocalIsSaved] = useState(false);

  const {
    fetchNewsDetails,
    getNewsReactions,
    toggleReaction,
    checkBookmark,
    toggleBookmark,
    addView,
    getViews,
  } = useNews();

  // Load article if accessed directly via URL or on page refresh
  useEffect(() => {
    if (location.state?.article) {
      setArticleData(location.state.article);
      setLoadingArticle(false);
      return;
    }

    if (articleId) {
      setLoadingArticle(true);
      setLoadError(null);
      fetchNewsDetails(articleId)
        .then((art) => {
          if (art) {
            setArticleData(art);
          } else {
            setLoadError("Article not found");
          }
        })
        .catch((err) => {
          console.error("Error loading article:", err);
          setLoadError("Failed to load article");
        })
        .finally(() => {
          setLoadingArticle(false);
        });
    }
  }, [articleId, location.state]);

  const relatedNews = allNews
    .filter(
      (item) =>
        item.url !== newsDetails?.url &&
        item.category === newsDetails?.category,
    )
    .slice(0, 5);

  const [reactionStats, setReactionStats] = useState({
    like: 0,
    hype: 0,
    shocked: 0,
    sad: 0,
    userReaction: null,
  });

  // Reset local state when switching articles
  useEffect(() => {
    setViews(0);
    setReactionStats({
      like: 0,
      hype: 0,
      shocked: 0,
      sad: 0,
      userReaction: null,
    });
    setLocalIsSaved(false);
  }, [newsDetails?.url]);

  useEffect(() => {
    if (newsDetails?.url) {
      getNewsReactions(newsDetails.url)
        .then((data) => {
          if (data && data.reactions) setReactionStats(data.reactions);
        })
        .catch((err) => console.error("Error loading reactions:", err));
    }
  }, [newsDetails?.url]);

  useEffect(() => {
    if (newsDetails?.url) {
      checkBookmark(newsDetails.url).then((saved) => {
        setLocalIsSaved(Boolean(saved));
      });
    }
  }, [newsDetails?.url]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (
        reactionPickerRef.current &&
        !reactionPickerRef.current.contains(event.target)
      ) {
        setShowReactionPicker(false);
      }
      if (
        sortMenuRef.current &&
        !sortMenuRef.current.contains(event.target)
      ) {
        setShowSortMenu(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleReactionClick = async (type) => {
    if (!newsDetails?.url) return;

    const previousReaction = { ...reactionStats };

    setReactionStats((prev) => {
      const next = { ...prev };
      if (prev.userReaction === type) {
        next[type] = Math.max(0, next[type] - 1);
        next.userReaction = null;
      } else {
        if (prev.userReaction) {
          next[prev.userReaction] = Math.max(0, next[prev.userReaction] - 1);
        }
        next[type] = (next[type] || 0) + 1;
        next.userReaction = type;
      }
      return next;
    });

    try {
      await toggleReaction(newsDetails.url, type);
    } catch (err) {
      console.error("Failed to toggle reaction, rolling back:", err);
      setReactionStats(previousReaction);
    }
  };

  const emojiMap = { like: "👍", hype: "🔥", shocked: "😲", sad: "😢" };
  const reactionLabels = {
    like: "Like it",
    hype: "Hyped",
    shocked: "Shocked",
    sad: "Sad",
  };

  const getCategoryClass = (title = "", desc = "", explicitCategory = "") => {
    if (
      explicitCategory &&
      ["movie", "show", "anime", "game"].includes(explicitCategory.toLowerCase())
    ) {
      return explicitCategory.toLowerCase();
    }
    const text = ((title || "") + " " + (desc || "")).toLowerCase();
    if (
      text.includes("anime") ||
      text.includes("manga") ||
      text.includes("crunchyroll") ||
      text.includes("naruto")
    )
      return "anime";
    if (
      text.includes("game") ||
      text.includes("gaming") ||
      text.includes("playstation") ||
      text.includes("xbox") ||
      text.includes("nintendo") ||
      text.includes("steam")
    )
      return "game";
    if (
      text.includes("television") ||
      text.includes("series") ||
      text.includes("netflix") ||
      text.includes("hbo") ||
      text.includes("show")
    )
      return "show";
    return "movie";
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    return isNaN(date.getTime())
      ? ""
      : date.toLocaleDateString(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        });
  };

  // Format views with K/M suffixes
  const formatViews = useCallback((count) => {
    if (!count && count !== 0) return "0";

    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`;
    }
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`;
    }
    return count.toString();
  }, []);

  // Get formatted exact count for tooltip
  const getExactViews = useCallback((count) => {
    if (!count && count !== 0) return "0 views";
    return `${count.toLocaleString()} view${count !== 1 ? "s" : ""}`;
  }, []);

  const handleShare = async () => {
    if (!newsDetails?.url) return;
    const watchhubLink = `${window.location.origin}/news/${encodeURIComponent(newsDetails.url)}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: newsDetails.title,
          text: newsDetails.description,
          url: watchhubLink,
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(watchhubLink);
        setShowCopiedFeedback(true);
        setTimeout(() => setShowCopiedFeedback(false), 2000);
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Error sharing:", error);
      }
    }
  };

  useEffect(() => {
    const updateViews = async () => {
      if (!newsDetails?.url) return;

      try {
        const currentViews = await getViews(newsDetails.url);
        setViews(currentViews || 0);

        const updatedViews = await addView(newsDetails.url);
        if (updatedViews && updatedViews > (currentViews || 0)) {
          setViews(updatedViews);
          setViewsUpdated(true);

          if (viewUpdateTimeoutRef.current) {
            clearTimeout(viewUpdateTimeoutRef.current);
          }

          viewUpdateTimeoutRef.current = setTimeout(() => {
            setViewsUpdated(false);
          }, 1000);
        }
      } catch (error) {
        console.error("Error updating views:", error);
      }
    };

    updateViews();

    return () => {
      if (viewUpdateTimeoutRef.current) {
        clearTimeout(viewUpdateTimeoutRef.current);
      }
    };
  }, [newsDetails?.url]);

  const handleBookmarkToggle = async () => {
    if (!newsDetails?.url) return;
    const prev = localIsSaved;
    setLocalIsSaved(!prev);
    try {
      const res = await toggleBookmark(newsDetails);
      if (res && res.saved !== undefined) {
        setLocalIsSaved(res.saved);
      }
    } catch (err) {
      console.error("Bookmark toggle failed, rolling back:", err);
      setLocalIsSaved(prev);
    }
  };

  if (loadingArticle) {
    return (
      <div className="news-detail-container">
        <VideoLoader />
      </div>
    );
  }

  if (loadError || !newsDetails) {
    return (
      <div className="news-detail-container">
        <div style={{ textAlign: "center", padding: "80px 20px", color: "#aaa" }}>
          <h2 style={{ color: "#fff", marginBottom: "12px" }}>
            {loadError || "Article not found"}
          </h2>
          <p style={{ marginBottom: "24px" }}>
            The requested article could not be loaded or is no longer available.
          </p>
          <button
            onClick={() => navigate("/insider")}
            style={{
              padding: "10px 24px",
              background: "#e50914",
              color: "#fff",
              border: "none",
              borderRadius: "8px",
              cursor: "pointer",
            }}
          >
            Back to News
          </button>
        </div>
      </div>
    );
  }

  /* total reactions for % bar */
  const totalReactions = Object.keys(emojiMap).reduce(
    (s, k) => s + (reactionStats[k] || 0),
    0,
  );

  const categoryClassName = getCategoryClass(
    newsDetails.title,
    newsDetails.description,
    newsDetails.category,
  );

  return (
    <div className="news-detail-container">
      {/* Banner */}
      <div className="banner news-banner">
        {newsDetails?.image ? (
          <img loading="lazy" src={newsDetails.image} alt={newsDetails.title} />
        ) : (
          <div className="banner-placeholder" />
        )}
        <div className="banner-overlay news-banner-overlay" />
      </div>

      <div className="news-main-content">
        {/* Badge row */}
        <div className="nd-badge-row">
          {(newsDetails.category || categoryClassName) && (
            <span
              className={`nd-badge badge-${categoryClassName}`}
            >
              {categoryClassName === "show"
                ? "TV Show"
                : categoryClassName.toUpperCase()}
            </span>
          )}
          {newsDetails.source && (
            <span className="nd-badge badge-source">{newsDetails.source}</span>
          )}
          {newsDetails.impact && (
            <div className={`impact-badge ${newsDetails.impact.toLowerCase()}`}>
              {newsDetails.impact}
            </div>
          )}

          {/* Reactions trigger & Popover */}
          <div className="reaction-trigger-container" ref={reactionPickerRef}>
            <button
              className={`reaction-trigger-btn ${
                reactionStats.userReaction ? "has-reacted" : ""
              }`}
              onClick={() => setShowReactionPicker((prev) => !prev)}
              aria-label="React to this news"
            >
              <span className="reaction-trigger-emoji">
                {reactionStats.userReaction ? (
                  emojiMap[reactionStats.userReaction]
                ) : (
                  <Smile size={14} className="smile-icon" />
                )}
              </span>
              {totalReactions > 0 ? (
                <span className="reaction-trigger-count">{totalReactions}</span>
              ) : (
                !reactionStats.userReaction && <span className="reaction-trigger-add">+</span>
              )}
            </button>

            {showReactionPicker && (
              <div className="reaction-popover">
                {Object.entries(emojiMap).map(([key, emoji]) => {
                  const count = reactionStats[key] || 0;
                  const isActive = reactionStats.userReaction === key;
                  return (
                    <button
                      key={key}
                      className={`popover-reaction-option ${isActive ? "active" : ""}`}
                      onClick={() => {
                        handleReactionClick(key);
                        setShowReactionPicker(false);
                      }}
                      title={`${reactionLabels[key]} (${count})`}
                    >
                      <span className="popover-emoji">{emoji}</span>
                      <span className="popover-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Enhanced Views Counter */}
          <div
            className={`views-counter ${viewsUpdated ? "updated" : ""}`}
            data-tooltip={views > 999 ? getExactViews(views) : null}
          >
            <div className="views-icon-wrapper">
              <Eye size={16} />
              <span className="views-live-dot" />
            </div>
            <span
              className={`views-number ${views >= 1000 ? "formatted" : ""}`}
            >
              {formatViews(views)}
            </span>
            {viewsUpdated && <span className="views-increment">+1</span>}
          </div>

          <div className="share">
            <button
              className={`nd-share-btn ${showCopiedFeedback ? "copied" : ""}`}
              onClick={handleShare}
            >
              <Share2 size={18} />
              {showCopiedFeedback ? "Copied!" : "Share"}
            </button>
          </div>
          <div className="bookmark">
            <button
              className={`bookmark-btn ${localIsSaved ? "saved" : ""}`}
              onClick={handleBookmarkToggle}
            >
              {localIsSaved ? <BookmarkCheck size={20} /> : <Bookmark size={20} />}
            </button>
          </div>
        </div>

        {/* Rest of your component remains the same */}
        <h1 className="nd-headline">{newsDetails.title}</h1>

        <div className="nd-meta-row">
          {newsDetails.author && <span>By {newsDetails.author}</span>}
          {newsDetails.author && newsDetails.publishedAt && (
            <span className="nd-dot" />
          )}
          {newsDetails.publishedAt && (
            <span>{formatDate(newsDetails.publishedAt)}</span>
          )}
        </div>

        <div className="nd-divider" />

        <p className="nd-description">{newsDetails.description}</p>

        <a
          href={newsDetails.url}
          target="_blank"
          rel="noopener noreferrer"
          className="nd-read-btn"
        >
          Read Full Article
          <ArrowRight size={15} />
        </a>



        {/* Info strip */}
        <div className="nd-info-strip">
          <div className="nd-info-cell">
            <p className="nd-info-label">Source</p>
            <p className="nd-info-value accent">{newsDetails.source || "—"}</p>
          </div>
          <div className="nd-info-cell">
            <p className="nd-info-label">Author</p>
            <p className="nd-info-value">{newsDetails.author || "—"}</p>
          </div>
          <div className="nd-info-cell">
            <p className="nd-info-label">Published</p>
            <p className="nd-info-value">
              {formatDate(newsDetails.publishedAt) || "—"}
            </p>
          </div>
        </div>

        {/* Related News */}
        {relatedNews.length > 0 && (
          <div className="related-news-section">
            <h2 className="related-news-heading">Related News</h2>
            <div className="related-news-grid">
              {relatedNews.map((item) => {
                const catClass = getCategoryClass(item.title, item.description);
                return (
                  <div
                    key={item.url}
                    className={`related-news-card border-${catClass}`}
                    onClick={() => {
                      navigate(`/news/${encodeURIComponent(item.url)}`, {
                        state: { article: item, allNews },
                      });
                      window.scrollTo(0, 0);
                    }}
                  >
                    <div className="related-image-wrapper">
                      {item.image ? (
                        <img
                          loading="lazy"
                          src={item.image}
                          alt={item.title}
                          className="related-image"
                        />
                      ) : (
                        <div className="related-image-placeholder" />
                      )}
                      <span className={`related-badge badge-${catClass}`}>
                        {catClass === "show"
                          ? "TV SHOW"
                          : catClass.toUpperCase()}
                      </span>
                    </div>
                    <div className="related-content">
                      <div className="related-meta">
                        <span className="related-source">{item.source}</span>
                        <span className="related-date">
                          {formatDate(item.publishedAt)}
                        </span>
                      </div>
                      <h3 className="related-title">{item.title}</h3>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Community Discussion — BELOW related news ── */}
        <div className="nd-comments-section">
          <div className="nd-comments-header">
            <div className="nd-comments-title">
              <MessageSquare size={20} />
              <h3>Community Discussion</h3>
            </div>
            <div className="nd-comments-controls">
              {/* Sort */}
              <div className="nd-sort-wrapper" ref={sortMenuRef}>
                <button
                  className="nd-sort-btn"
                  onClick={() => setShowSortMenu((p) => !p)}
                >
                  <SlidersHorizontal size={15} />
                  <span>
                    {sort === "mostLiked"
                      ? "Most Liked"
                      : sort === "latest"
                        ? "Latest"
                        : "Oldest"}
                  </span>
                  <ChevronDown size={13} />
                </button>
                {showSortMenu && (
                  <div className="nd-sort-menu">
                    {[
                      { key: "mostLiked", label: "Most Liked" },
                      { key: "latest", label: "Latest" },
                      { key: "oldest", label: "Oldest" },
                    ].map((s) => (
                      <button
                        key={s.key}
                        className={`nd-sort-item ${sort === s.key ? "active" : ""}`}
                        onClick={() => {
                          setSort(s.key);
                          setShowSortMenu(false);
                        }}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Filter */}
              <div className="nd-filter-pills">
                {["all", "byMe"].map((f) => (
                  <button
                    key={f}
                    className={`nd-filter-pill ${filter === f ? "active" : ""}`}
                    onClick={() => setFilter(f)}
                  >
                    {f === "all" ? "All" : "My Comments"}
                  </button>
                ))}
              </div>

              {/* Write */}
              <button
                className="nd-write-btn"
                onClick={() => setWritingComment((p) => !p)}
              >
                <Pencil size={14} />
                {writingComment ? "Cancel" : "Write"}
              </button>
            </div>
          </div>

          <NewsComments
            newsId={newsDetails?.url}
            writingComment={writingComment}
            setWritingComment={setWritingComment}
            sort={sort}
            filter={filter}
          />
        </div>
      </div>
    </div>
  );
}
