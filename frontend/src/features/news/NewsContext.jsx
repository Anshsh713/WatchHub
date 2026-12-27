import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useMemo,
} from "react";
import API from "../../Services/Axios_api";

const NewsContext = createContext();

const normalizeSavedArticle = (doc = {}) => ({
  title: doc.Title ?? doc.title ?? "",
  description: doc.Description ?? doc.description ?? "",
  image: doc.Image ?? doc.image ?? "",
  source: doc.Source ?? doc.source ?? "",
  url: doc.Url ?? doc.url ?? doc.NewsID ?? "",
  publishedAt: doc.PublishedAt ?? doc.publishedAt ?? "",
  category: doc.Category ?? doc.category ?? "movie",
});

export const NewsProvider = ({ children }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [detailsError, setDetailsError] = useState(null);
  const [news, setNews] = useState([]);
  const [hasMore, setHasMore] = useState(true);
  const [newsDetails, setNewsDetails] = useState(null);
  const [page, setPage] = useState(1);
  const [reactions, setReactions] = useState([]);
  const [savedNews, setSavedNews] = useState([]);
  const [isSaved, setIsSaved] = useState(false);

  const latestKeyRef = useRef(null);
  const pendingNewsRequestsRef = useRef(new Map());

  const fetchNews = useCallback(
    async ({ contentType = "all", search = "", page = 1 } = {}) => {
      const requestKey = JSON.stringify({ contentType, search, page });
      latestKeyRef.current = requestKey;
      setLoading(true);
      setError(null);

      const pendingRequest = pendingNewsRequestsRef.current.get(requestKey);
      if (pendingRequest) {
        return pendingRequest.then(
          (result) => {
            if (requestKey === latestKeyRef.current) {
              setNews(result.articles);
              setHasMore(result.hasMore);
              setError(null);
              setLoading(false);
            }
            return result;
          },
          (err) => {
            if (requestKey === latestKeyRef.current) {
              setNews([]);
              setHasMore(false);
              setError(err);
              setLoading(false);
            }
          },
        );
      }

      const request = (async () => {
        const endpoint = contentType === "foryou" ? "/news/for-you" : "/news";
        const params =
          contentType === "foryou"
            ? { search, page }
            : { contentType, search, page };

        const { data } = await API.get(endpoint, { params });
        const articles = data.articles || [];
        const serverHasMore =
          typeof data.hasMore === "boolean"
            ? data.hasMore
            : articles.length >= 20;
        return { articles, hasMore: serverHasMore };
      })();

      pendingNewsRequestsRef.current.set(requestKey, request);
      const clearPendingRequest = () => {
        if (pendingNewsRequestsRef.current.get(requestKey) === request) {
          pendingNewsRequestsRef.current.delete(requestKey);
        }
      };
      request.then(clearPendingRequest, clearPendingRequest);

      try {
        const result = await request;
        if (requestKey === latestKeyRef.current) {
          setNews(result.articles);
          setHasMore(result.hasMore);
        }
        return result;
      } catch (err) {
        if (requestKey === latestKeyRef.current) {
          setNews([]);
          setHasMore(false);
          setError(err);
        }
      } finally {
        if (requestKey === latestKeyRef.current) {
          setLoading(false);
        }
      }
    },
    [],
  );

  const fetchNewsDetails = useCallback(async (articleUrl) => {
    try {
      setDetailsLoading(true);
      setDetailsError(null);
      setNewsDetails(null);
      const res = await API.get(`/news/${encodeURIComponent(articleUrl)}`);

      setNewsDetails(res.data.article);
      return res.data.article;
    } catch (err) {
      setDetailsError(err);
      throw err;
    } finally {
      setDetailsLoading(false);
    }
  }, []);

  const getNewsReactions = useCallback(async (articleUrl) => {
    try {
      const res = await API.get(
        `/news/${encodeURIComponent(articleUrl)}/reactions`,
      );
      setReactions(res.data);
      return res.data;
    } catch (err) {
      console.error("Error fetching news reactions:", err);
      throw err;
    }
  }, []);

  const toggleReaction = useCallback(async (newsId, reactionType) => {
    try {
      const res = await API.post("/news/toggle-reaction", {
        newsId,
        reactionType,
      });

      return res.data;
    } catch (err) {
      console.error(err);
      throw err;
    }
  }, []);

  const toggleBookmark = useCallback(async (article) => {
    try {
      const normalized = normalizeSavedArticle(article);
      const { data } = await API.post("/news/save", {
        NewsID: normalized.url,
        Title: normalized.title,
        Description: normalized.description,
        Image: normalized.image,
        Source: normalized.source,
        Url: normalized.url,
        PublishedAt: normalized.publishedAt,
        Category: normalized.category,
      });

      setIsSaved(data.saved);

      if (data.saved) {
        setSavedNews((prev) => [
          normalized,
          ...prev.filter((item) => item.url !== normalized.url),
        ]);
      } else {
        setSavedNews((prev) =>
          prev.filter((item) => item.url !== normalized.url),
        );
      }

      return data;
    } catch (err) {
      console.error(err);
      throw err;
    }
  }, []);

  const checkBookmark = useCallback(async (newsId) => {
    try {
      const { data } = await API.get(
        `/news/saved/${encodeURIComponent(newsId)}`,
      );

      setIsSaved(data.saved);

      return data.saved;
    } catch (err) {
      console.error(err);
      setIsSaved(false);
      return false;
    }
  }, []);

  const fetchSavedNews = useCallback(async () => {
    try {
      const { data } = await API.get("/news/saved");
      const normalizedList = Array.isArray(data)
        ? data.map(normalizeSavedArticle)
        : [];

      setSavedNews(normalizedList);

      return normalizedList;
    } catch (err) {
      console.error(err);
      return [];
    }
  }, []);

  const addView = useCallback(async (NewsID) => {
    try {
      const res = await API.post(
        "/news/view",
        { NewsID },
        {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        },
      );
      return res.data?.views;
    } catch (err) {
      console.error("Error adding view:", err);
      return null;
    }
  }, []);

  const getViews = useCallback(async (NewsID) => {
    try {
      const res = await API.get(`/news/view/${encodeURIComponent(NewsID)}`);

      return res.data.views;
    } catch (err) {
      console.error(err);
      return 0;
    }
  }, []);

  const value = useMemo(
    () => ({
      loading,
      error,
      detailsLoading,
      detailsError,
      news,
      hasMore,
      newsDetails,
      page,
      setPage,
      reactions,
      fetchNews,
      fetchNewsDetails,
      getNewsReactions,
      toggleReaction,
      toggleBookmark,
      checkBookmark,
      fetchSavedNews,
      savedNews,
      isSaved,
      addView,
      getViews,
    }),
    [
      loading,
      error,
      detailsLoading,
      detailsError,
      news,
      hasMore,
      newsDetails,
      page,
      reactions,
      fetchNews,
      fetchNewsDetails,
      getNewsReactions,
      toggleReaction,
      toggleBookmark,
      checkBookmark,
      fetchSavedNews,
      savedNews,
      isSaved,
      addView,
      getViews,
    ],
  );

  return (
    <NewsContext.Provider value={value}>{children}</NewsContext.Provider>
  );
};

export const useNews = () => useContext(NewsContext);
