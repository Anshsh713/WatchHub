import React, { useEffect, useState } from "react";
import { useMediaReviews } from "../../context/MediaReviewsContext";
import { useSelector } from "react-redux";
import { motion, AnimatePresence } from "framer-motion";
import {
  CircleUser,
  User,
  ThumbsUp,
  MessageCircle,
} from "lucide-react";
import "./mediaReviews.css";
import Reply from "./media-review-reply/Reply";
import {
  formatRelativeTime,
  formatCompactNumber,
} from "../../utils/formatters";
import { RATINGS, getRatingConfig } from "../../utils/ratingConfig";

export default function MediaReviews({
  mediaID,
  mediaType,
  writingReview,
  setWritingReview,
  sort,
  filter,
  showSpoiler,
}) {
  const {
    reviews,
    loading,
    creating,
    error,
    fetchReviews,
    CreateReview,
    toggleLike,
    totalPages,
    currentPage,
    fetchStats,
    deleteReview,
  } = useMediaReviews();
  const { user } = useSelector((state) => state.auth);
  const [selectedRating, setSelectedRating] = React.useState(null);
  const [animKey, setAnimKey] = React.useState(0);
  const [justPostedReviewId, setJustPostedReviewId] = React.useState(null);
  const [limit, setLimit] = React.useState("");
  const [isspoiler, setIsSpoiler] = React.useState(false);
  const [revealedSpoilers, setRevealedSpoilers] = React.useState({});
  const [revealReply, setRevealReply] = React.useState(null);
  const [expanded, setExpanded] = useState({});
  const [postError, setPostError] = useState("");

  const handleSelectRating = (id) => {
    if (selectedRating !== id) {
      setAnimKey((prev) => prev + 1);
      setSelectedRating(id);
    }
  };

  const toggleSpoiler = (id) => {
    setRevealedSpoilers((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const CreatingReview = async () => {
    if (!selectedRating || !limit.trim() || creating) return;
    setPostError("");

    try {
      const createdRes = await CreateReview({
        MediaID: mediaID,
        MediaType: mediaType,
        rating: selectedRating,
        isSpoiler: isspoiler,
        comment: limit,
      });

      if (createdRes?.review?._id) {
        setJustPostedReviewId(createdRes.review._id);
      }

      // Update the rating graph
      await fetchStats(mediaID, mediaType);

      setLimit("");
      setSelectedRating(null);
      setIsSpoiler(false);
      setWritingReview(false);
    } catch (error) {
      console.error("Error creating/updating review:", error);
      setPostError(
        error.response?.status === 401
          ? "Log in to post a review."
          : "Couldn’t post your review. Your text is still here.",
      );
    }
  };

  useEffect(() => {
    if (mediaID) {
      fetchReviews(mediaID, 1, sort, filter, mediaType);
    }
  }, [mediaID, mediaType, sort, filter, fetchReviews]);

  const removeReview = async (reviewId) => {
    if (!window.confirm("Delete your review?")) return;
    try {
      await deleteReview(reviewId);
      fetchStats(mediaID, mediaType);
    } catch (error) {
      console.error("Delete review:", error);
    }
  };
  const myId = user?._id || user?.id;

  return (
    <motion.div layout className="Review-container">
      <AnimatePresence>
        {writingReview && (
          <motion.div
            layout
            className="writing-reviews"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3 }}
            style={{ overflow: "hidden" }}
          >
            <div className="user-rating">
              <div className="user">
                <CircleUser size={24} />
                <span>{user ? user.User_Name : "Guest"}</span>
              </div>
              <div
                className="rating"
                role="radiogroup"
                aria-label="Select a rating"
              >
                {RATINGS.map((item) => {
                  const isSelected = selectedRating === item.id;
                  const animName = item.animation?.name;
                  const particleCount = item.animation?.particles || 0;
                  const playAnim = isSelected && animKey > 0;

                  return (
                    <motion.button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      aria-label={`${item.icon} ${item.label}`}
                      onClick={() => handleSelectRating(item.id)}
                      className={`rating-btn ${isSelected ? "selected" : ""}`}
                      style={{
                        position: "relative",
                        "--particle-color": item.cssVar,
                      }}
                    >
                      {isSelected && (
                        <motion.div
                          layoutId="ratingHighlight"
                          className="rating-highlight"
                          style={{ background: item.cssVar }}
                          transition={{
                            type: "spring",
                            stiffness: 400,
                            damping: 30,
                          }}
                        />
                      )}
                      <span
                        className="rating-btn-content"
                        style={{
                          color: isSelected ? item.textColor : "#b3b3bd",
                        }}
                      >
                        <span className="rating-icon-wrap" aria-hidden="true">
                          <span
                            key={playAnim ? `anim-${item.id}-${animKey}` : `idle-${item.id}`}
                            className={`rating-icon ${playAnim ? `anim-${animName}` : ""}`}
                            style={{
                              animationDuration: item.animation?.durationMs
                                ? `${item.animation.durationMs}ms`
                                : undefined,
                            }}
                          >
                            {item.icon}
                          </span>
                          {playAnim && particleCount > 0 && (
                            <span
                              key={`particles-${item.id}-${animKey}`}
                              className={`rating-particles particles-${animName}`}
                              aria-hidden="true"
                            >
                              {Array.from({ length: particleCount }).map((_, idx) => (
                                <span
                                  key={idx}
                                  className={`rating-particle particle-${idx + 1}`}
                                />
                              ))}
                            </span>
                          )}
                        </span>
                        <span className="rating-label-text">{item.label}</span>
                      </span>
                    </motion.button>
                  );
                })}
              </div>
            </div>
            <div className="write-area">
              <textarea
                placeholder="Write your review here..."
                value={limit}
                maxLength={1000}
                onChange={(e) => setLimit(e.target.value)}
              />
            </div>
            <div className="limit">{limit.length}/1000</div>
            {postError && <p role="alert">{postError}</p>}
            <div className="posting">
              {limit.trim() !== "" && selectedRating && (
                <div className="spoiler-button">
                  <input
                    type="checkbox"
                    id="spoiler-checkbox"
                    checked={isspoiler}
                    onChange={(e) => setIsSpoiler(e.target.checked)}
                  />
                  <label htmlFor="spoiler-checkbox">Mark as spoiler</label>
                </div>
              )}

              <button onClick={CreatingReview}>
                {creating ? "Posting..." : "Post Review"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="reviews-list" style={{ minHeight: "70vh" }}>
        {loading && reviews.length === 0 && (
          <div className="notfound">
            <p
              style={{ textAlign: "center", color: "#aaa", fontSize: "1.1rem" }}
            >
              Loading reviews...
            </p>
          </div>
        )}
        {error && (
          <div className="notfound">
            <p>Couldn’t load reviews.</p>
            <button
              type="button"
              className="more-reviews"
              onClick={() => fetchReviews(mediaID, 1, sort, filter, mediaType)}
            >
              Retry
            </button>
          </div>
        )}
        {!error && !loading && reviews.filter((r) => showSpoiler || !r.isSpoiler).length === 0 && (
          <div className="notfound">
            <video
              src="/notreviews.mp4"
              autoPlay
              loop
              muted
              playsInline
              style={{
                width: "40%",
                height: "40%",
                objectFit: "cover",
              }}
            />
          </div>
        )}
        {reviews
          .filter((review) => (showSpoiler ? true : !review.isSpoiler))
          .map((review) => {
            const isLiked = review.isLiked;
            const isBlurred = review.isSpoiler && !revealedSpoilers[review._id];

            return (
              <motion.div
                key={review._id}
                layout
                className="review-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.25 }}
              >
                <div className="review-header">
                  <div className="user">
                    <CircleUser size={24} />
                    <div className="user-date">
                      <div className="username">
                        <h4>{review.User?.User_Name || "Deleted user"}</h4>
                        <p>{review.isEdited && " (Edited)"}</p>
                      </div>
                      <p>{formatRelativeTime(review.updatedAt)}</p>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                    {review.isSpoiler && (
                      <span
                        className="spoiler-indicator-badge"
                        style={{
                          background: "rgba(239, 68, 68, 0.15)",
                          color: "#f87171",
                          border: "1px solid rgba(239, 68, 68, 0.35)",
                          padding: "2px 8px",
                          borderRadius: "8px",
                          fontSize: "11px",
                          fontWeight: 600,
                        }}
                      >
                        Spoiler
                      </span>
                    )}

                    {(() => {
                      const ratingCfg = getRatingConfig(review.rating);
                      const isJustPosted =
                        justPostedReviewId && review._id === justPostedReviewId;
                      return (
                        <span
                          className="rating-badge"
                          style={{
                            background: ratingCfg ? ratingCfg.cssVar : "#6366F1",
                            color: ratingCfg ? ratingCfg.textColor : "#ffffff",
                          }}
                        >
                          {ratingCfg ? (
                            <>
                              <span
                                className={`rating-badge-emoji ${
                                  isJustPosted && ratingCfg.animation?.name
                                    ? `anim-${ratingCfg.animation.name}`
                                    : ""
                                }`}
                                aria-hidden="true"
                              >
                                {ratingCfg.icon}
                              </span>
                              <span>{ratingCfg.label}</span>
                            </>
                          ) : (
                            review.rating
                          )}
                        </span>
                      );
                    })()}
                  </div>
                </div>

                <div
                  className="review-content-wrap"
                  style={{ position: "relative", cursor: review.isSpoiler ? "pointer" : "default" }}
                  onClick={() => {
                    if (review.isSpoiler) toggleSpoiler(review._id);
                  }}
                >
                  <div className={`review-content${isBlurred ? " spoiler" : ""}`}>
                    <p>
                      {expanded[review._id] ? review.comment : review.comment.slice(0, 400)}
                      {review.comment.length > 400 && (
                        <button
                          type="button"
                          className="read-more"
                          onClick={(event) => {
                            event.stopPropagation();
                            setExpanded((prev) => ({ ...prev, [review._id]: !prev[review._id] }));
                          }}
                        >
                          {expanded[review._id] ? " Show less" : "… Read more"}
                        </button>
                      )}
                    </p>
                  </div>

                  {isBlurred && (
                    <div
                      className="spoiler-blur-overlay-hint"
                      style={{
                        position: "absolute",
                        top: "50%",
                        left: "50%",
                        transform: "translate(-50%, -50%)",
                        background: "rgba(0, 0, 0, 0.8)",
                        color: "#f87171",
                        border: "1px solid rgba(239, 68, 68, 0.4)",
                        padding: "4px 12px",
                        borderRadius: "6px",
                        fontSize: "12px",
                        fontWeight: 500,
                        pointerEvents: "none",
                        whiteSpace: "nowrap",
                        backdropFilter: "blur(4px)",
                      }}
                    >
                      ⚠️ Spoiler • Click to reveal
                    </div>
                  )}
                </div>

                <div className="rev-section">
                  <div className="review-actions">
                    <button
                      className={`action-btn ${isLiked ? "liked" : ""}`}
                      onClick={() => toggleLike(review._id)}
                    >
                      <ThumbsUp size={18} />
                      <span>{formatCompactNumber(review.likesCount || 0)}</span>
                    </button>

                    <button
                      className="action-btn"
                      onClick={() =>
                        setRevealReply(revealReply === review._id ? null : review._id)
                      }
                    >
                      <MessageCircle size={18} />
                      <span>{formatCompactNumber(review.repliesCount || 0)}</span>
                    </button>
                  </div>
                  {myId && String(review.User?._id) === String(myId) && (
                    <button
                      type="button"
                      className="action-btn"
                      onClick={() => removeReview(review._id)}
                    >
                      Delete
                    </button>
                  )}
                </div>

                {revealReply === review._id && (
                  <Reply
                    review={review}
                    closing={setRevealReply}
                  />
                )}
              </motion.div>
            );
          })}
      </div>
      {currentPage < totalPages && (
        <button
          type="button"
          className="more-reviews"
          disabled={loading}
          onClick={() => fetchReviews(mediaID, currentPage + 1, sort, filter, mediaType)}
        >
          {loading ? "Loading…" : "Load more reviews"}
        </button>
      )}
    </motion.div>
  );
}
