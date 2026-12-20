import React, { useEffect, useRef, useState } from "react";
import { useNews } from "../../Context/NewsContext";
import { useNavigate } from "react-router-dom";
import API from "../../Services/Axios_api";
import { Eye, ArrowRight } from "lucide-react";
import "./Main_News.css";

const CATEGORY_FALLBACK_IMAGES = {
  movie:
    "https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?q=80&w=600&auto=format&fit=crop",
  show:
    "https://images.unsplash.com/photo-1522869635100-9f4c5e86aa37?q=80&w=600&auto=format&fit=crop",
  anime:
    "https://images.unsplash.com/photo-1578632767115-351597cf2477?q=80&w=600&auto=format&fit=crop",
  game:
    "https://images.unsplash.com/photo-1542751371-adc38448a05e?q=80&w=600&auto=format&fit=crop",
};

const EMPTY_STATE_LABELS = {
  foryou: "For You",
  all: "All News",
  movie: "Movies",
  show: "TV Shows",
  anime: "Anime",
  game: "Gaming",
};

export default function News_Page({ category, searchQuery }) {
  const { loading, error, news, hasMore: contextHasMore, fetchNews } = useNews();
  const [accumulatedNews, setAccumulatedNews] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [fetchingMore, setFetchingMore] = useState(false);
  const [initialized, setInitialized] = useState(false);
  const fetchingMoreRef = useRef(false);
  const navigate = useNavigate();

  // Helper to deduplicate articles by URL
  const deduplicateArticles = (articles = []) => {
    const seen = new Set();
    return articles.filter((item) => {
      if (!item?.url || seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    });
  };

  // Fetch initial news when filters change
  useEffect(() => {
    const loadInitialNews = async () => {
      setInitialized(false);
      setCurrentPage(1);
      setHasMore(true);
      setAccumulatedNews([]);
      // We call the context fetchNews for page 1
      await fetchNews({ contentType: category, search: searchQuery, page: 1 });
      setInitialized(true);
    };

    loadInitialNews();
  }, [category, searchQuery, fetchNews]);

  // Sync accumulated news with context when page 1 is loaded
  useEffect(() => {
    if (news) {
      const unique = deduplicateArticles(news);
      setAccumulatedNews(unique);
      setHasMore(unique.length > 0 && Boolean(contextHasMore));
    }
  }, [news, contextHasMore]);

  // Load more pages
  const handleLoadMore = async () => {
    if (fetchingMoreRef.current || fetchingMore || !hasMore) return;

    try {
      fetchingMoreRef.current = true;
      setFetchingMore(true);
      const nextPage = currentPage + 1;

      const endpoint = category === "foryou" ? "/news/for-you" : "/news";
      const params =
        category === "foryou"
          ? { search: searchQuery, page: nextPage }
          : { contentType: category, search: searchQuery, page: nextPage };

      const { data } = await API.get(endpoint, { params });

      if (data.articles && data.articles.length > 0) {
        setAccumulatedNews((prev) =>
          deduplicateArticles([...prev, ...data.articles]),
        );
        setCurrentPage(nextPage);
        setHasMore(
          typeof data.hasMore === "boolean"
            ? data.hasMore
            : data.articles.length >= 20,
        );
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error("Error loading more news:", err);
      setHasMore(false);
    } finally {
      fetchingMoreRef.current = false;
      setFetchingMore(false);
    }
  };

  // Helper to format Date string beautifully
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
  const formatViews = (count) => {
    if (!count && count !== 0) return "0";

    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`;
    }
    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`;
    }
    return count.toString();
  };

  // Determine border and badge class by article content or category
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
    return "movie"; // Default to movie category
  };

  if ((loading || !initialized) && currentPage === 1) {
    return (
      <div className="skeleton-grid">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div className="news-card skeleton-card" key={idx}>
            <div className="skeleton-image"></div>
            <div className="skeleton-content">
              <div className="skeleton-line skeleton-title"></div>
              <div className="skeleton-line skeleton-text"></div>
              <div className="skeleton-line skeleton-text-short"></div>
              <div className="skeleton-line skeleton-meta"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error && accumulatedNews.length === 0) {
    return (
      <div className="news-error-container">
        <h2>Failed to load news</h2>
        <p>
          {error.message ||
            "An unexpected error occurred while fetching news articles."}
        </p>
        <button
          onClick={() =>
            fetchNews({ contentType: category, search: searchQuery, page: 1 })
          }
          className="retry-btn"
        >
          Retry Fetching
        </button>
      </div>
    );
  }

  if (initialized && !loading && accumulatedNews.length === 0) {
    const emptyLabel = EMPTY_STATE_LABELS[category] || category;
    return (
      <div className="news-empty-container">
        <h3>No news articles found</h3>
        <p>
          We couldn't find any news articles matching "{searchQuery || emptyLabel}
          ". Try searching for something else or clearing filters.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="news-grid">
        {accumulatedNews.map((article) => {
          const catClass = getCategoryClass(
            article.title,
            article.description,
            article.category,
          );
          const viewCount = article.views;
          const hasViews = viewCount > 0;

          return (
            <div
              className={`news-card border-${catClass}`}
              key={article.url}
              onClick={() =>
                navigate(`/news/${encodeURIComponent(article.url)}`, {
                  state: {
                    article,
                    allNews: accumulatedNews,
                  },
                })
              }
            >
              <div className="news-image-wrapper">
                <img
                  src={article.image}
                  alt={article.title}
                  className="news-image"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    e.target.onerror = null;
                    e.target.src =
                      CATEGORY_FALLBACK_IMAGES[catClass] ||
                      CATEGORY_FALLBACK_IMAGES.movie;
                  }}
                />
                <span className={`news-card-badge badge-${catClass}`}>
                  {catClass === "show" ? "TV SHOW" : catClass.toUpperCase()}
                </span>
              </div>

              <div className="news-content">
                <div className="news-meta-top">
                  <div className="news-meta-left">
                    <span className="news-source">{article.source}</span>
                    <span className="news-meta-dot" />
                    <span className="news-date">{formatDate(article.publishedAt)}</span>
                  </div>
                  <div className="news-meta-right">
                    {article.mostReactedEmoji && (
                      <span className="news-card-reaction" title="Most Reacted Emoji">
                        {article.mostReactedEmoji}
                      </span>
                    )}
                    {hasViews ? (
                      <span className="news-card-views-inline" title={`${viewCount.toLocaleString()} views`}>
                        <Eye size={12} />
                        <span className="views-inline-count">{formatViews(viewCount)}</span>
                      </span>
                    ) : (
                      <span className="news-card-views-inline-new">New</span>
                    )}
                  </div>
                </div>

                <h3 className="news-title">{article.title}</h3>

                <p className="news-description">{article.description}</p>

                <div className="news-card-footer">
                  <span className="news-author">By {article.author}</span>
                  <button
                    className="read-more-link"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate(`/news/${encodeURIComponent(article.url)}`, {
                        state: {
                          article,
                          allNews: accumulatedNews,
                        },
                      });
                    }}
                  >
                    Read Article <ArrowRight size={14} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {hasMore && (
        <div className="load-more-container">
          <button
            className="load-more-btn"
            onClick={handleLoadMore}
            disabled={fetchingMore}
          >
            {fetchingMore ? (
              <>
                <span className="loading-spinner"></span> Loading More...
              </>
            ) : (
              "Load More Scoop"
            )}
          </button>
        </div>
      )}
    </>
  );
}
