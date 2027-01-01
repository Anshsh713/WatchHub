import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
} from "react";
import API from "../services/axiosApi";

const MediaReviewsContext = createContext();

export const MediaReviewsProvider = ({ children }) => {
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState(null);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  // Lets us ignore slow answers that belong to a title already left.
  const latestList = useRef(0);
  const shownTitle = useRef("");
  const statsTitle = useRef("");

  const fetchReviews = useCallback(
    async (mediaId, page = 1, sort = "mostLiked", filter = "all", type) => {
      const request = ++latestList.current;
      const title = `${type}-${mediaId}`;
      if (shownTitle.current !== title) {
        shownTitle.current = title;
        setReviews([]);
        setTotalPages(1);
      }
      try {
        setLoading(true);
        setError(null);
        const res = await API.get(`/reviews/${mediaId}`, {
          params: { page, sort, filter, type },
        });
        if (request !== latestList.current) return;
        setReviews((prev) => {
          if (page === 1) return res.data.reviews;
          const seen = new Set(prev.map((r) => r._id));
          return [...prev, ...res.data.reviews.filter((r) => !seen.has(r._id))];
        });
        setTotalPages(res.data.totalPages);
        setCurrentPage(res.data.currentPage);
      } catch (error) {
        if (request === latestList.current) setError(error);
      } finally {
        if (request === latestList.current) setLoading(false);
      }
    },
    [],
  );

  const fetchStats = useCallback(async (mediaId, type) => {
    const title = `${type}-${mediaId}`;
    if (statsTitle.current !== title) setStats(null);
    statsTitle.current = title;
    try {
      const res = await API.get(`/reviews/stats/${mediaId}`, { params: { type } });
      if (statsTitle.current === title) setStats(res.data);
    } catch (error) {
      console.error("Review stats:", error);
    }
  }, []);

  const CreateReview = async (data) => {
    try {
      setCreating(true);
      const res = await API.post("/reviews/create", data, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (res.data.isUpdate) {
        setReviews((prev) => {
          const existing = prev.find(
            (review) => String(review._id) === String(res.data.review._id),
          );
          const updatedReview = existing
            ? { ...existing, ...res.data.review }
            : res.data.review;

          return [
            updatedReview,
            ...prev.filter(
              (review) =>
                String(review._id) !== String(res.data.review._id),
            ),
          ];
        });
      } else {
        setReviews((prev) => [
          res.data.review,
          ...prev.filter(
            (review) =>
              String(review._id) !== String(res.data.review._id),
          ),
        ]);
      }

      return res.data;
    } catch (error) {
      console.error(
        "Create Review Error:",
        error.response?.data || error.message,
      );
      throw error;
    } finally {
      setCreating(false);
    }
  };

  const toggleLike = async (reviewId) => {
    try {
      const res = await API.put(
        `/reviews/like/${reviewId}`,
        {},
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        },
      );

      setReviews((prev) =>
        prev.map((review) =>
          review._id === reviewId
            ? {
                ...review,
                likesCount: res.data.likesCount,
                isLiked: res.data.isLiked,
              }
            : review,
        ),
      );
    } catch (error) {
      console.error(error);
    }
  };

  const addReply = useCallback(async (reviewId, comment, replyingTo = null) => {
    const res = await API.post(`/reviews/reply/${reviewId}`, { comment, replyingTo });
    setReviews((prev) =>
      prev.map((r) =>
        r._id === reviewId ? { ...r, repliesCount: res.data.totalReplies } : r,
      ),
    );
    return res.data.reply;
  }, []);

  const toggleLikeReply = useCallback(async (reviewId, replyId) => {
    const res = await API.put(`/reviews/like-reply/${reviewId}/${replyId}`);
    return res.data;
  }, []);

  const fetchReplies = useCallback(async (reviewId, params) => {
    const res = await API.get(`/reviews/replies/${reviewId}`, { params });
    return res.data;
  }, []);

  const deleteReview = useCallback(async (reviewId) => {
    await API.delete(`/reviews/${reviewId}`);
    setReviews((prev) => prev.filter((r) => r._id !== reviewId));
  }, []);

  return (
    <MediaReviewsContext.Provider
      value={{
        totalPages,
        currentPage,
        reviews,
        stats,
        loading,
        creating,
        error,
        fetchReviews,
        fetchStats,
        CreateReview,
        toggleLike,
        addReply,
        toggleLikeReply,
        fetchReplies,
        deleteReview,
      }}
    >
      {children}
    </MediaReviewsContext.Provider>
  );
};

export const useMediaReviews = () => useContext(MediaReviewsContext);
