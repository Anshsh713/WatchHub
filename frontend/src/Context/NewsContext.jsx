import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
} from "react";
import API from "../Services/Axios_api";

const NewsContext = createContext();

export const NewsProvider = ({ children }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [news, setNews] = useState([]);
  const [newsDetails, setNewsDetails] = useState(null);
  const [page, setPage] = useState(1);
  const [reactions, setReactions] = useState([]);
  const [savedNews, setSavedNews] = useState([]);
  const [isSaved, setIsSaved] = useState(false);
  const latestNewsRequestRef = useRef(0);

  const fetchNews = useCallback(
    async ({ contentType = "all", search = "", page = 1 } = {}) => {
      const requestId = ++latestNewsRequestRef.current;
      try {
        setLoading(true);
        setError(null);

        const { data } = await API.get("/news", {
          params: {
            contentType,
            search,
            page,
          },
        });
        if (requestId === latestNewsRequestRef.current) {
          setNews(data.articles || []);
        }
      } catch (error) {
        if (requestId === latestNewsRequestRef.current) {
          setNews([]);
          setError(error);
        }
      } finally {
        if (requestId === latestNewsRequestRef.current) {
          setLoading(false);
        }
      }
    },
    [],
  );

  const fetchNewsDetails = useCallback(async (articleUrl) => {
    try {
      setLoading(true);
      setError(null);
      setNewsDetails(null);
      const res = await API.get(`/news/${encodeURIComponent(articleUrl)}`);

      setNewsDetails(res.data.article);
      return res.data.article;
    } catch (error) {
      setError(error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  const getNewsReactions = useCallback(async (articleUrl) => {
    try {
      const res = await API.get(
        `/news/${encodeURIComponent(articleUrl)}/reactions`,
      );
      setReactions(res.data);
      return res.data;
    } catch (error) {
      console.error("Error fetching news reactions:", error);
      throw error;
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

  const toggleBookmark = async (article) => {
    try {
      const { data } = await API.post("/news/save", {
        NewsID: article.url,
        Title: article.title,
        Description: article.description,
        Image: article.image,
        Source: article.source,
        Url: article.url,
        PublishedAt: article.publishedAt,
        Category: article.category,
      });

      setIsSaved(data.saved);

      if (data.saved) {
        setSavedNews((prev) => [...prev, article]);
      } else {
        setSavedNews((prev) => prev.filter((item) => item.url !== article.url));
      }

      return data;
    } catch (error) {
      console.error(error);
      throw error;
    }
  };

  const checkBookmark = useCallback(async (newsId) => {
    try {
      const { data } = await API.get(
        `/news/saved/${encodeURIComponent(newsId)}`,
      );

      setIsSaved(data.saved);

      return data.saved;
    } catch (error) {
      console.error(error);
      setIsSaved(false);
      return false;
    }
  }, []);

  const fetchSavedNews = useCallback(async () => {
    try {
      const { data } = await API.get("/news/saved");

      setSavedNews(data);

      return data;
    } catch (error) {
      console.error(error);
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
    } catch (error) {
      console.error("Error adding view:", error);
      return null;
    }
  }, []);

  const getViews = useCallback(async (NewsID) => {
    try {
      const res = await API.get(`/news/view/${encodeURIComponent(NewsID)}`);

      return res.data.views;
    } catch (error) {
      console.error(error);
      return 0;
    }
  }, []);

  return (
    <NewsContext.Provider
      value={{
        loading,
        error,
        news,
        newsDetails,
        page,
        setPage,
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
      }}
    >
      {children}
    </NewsContext.Provider>
  );
};

export const useNews = () => useContext(NewsContext);
