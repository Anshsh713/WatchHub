import React, { useState, useEffect, useCallback } from "react";
import "./reply.css";

import { motion, AnimatePresence } from "framer-motion";

import { CircleUser, Heart, MessageCircle } from "lucide-react";

import { useMediaReviews } from "../../../context/MediaReviewsContext";
import { useSelector } from "react-redux";
import { getRatingConfig } from "../../../utils/ratingConfig";

import {
  formatRelativeTime,
  formatCompactNumber,
} from "../../../utils/formatters";

// Loads one page at a time and never shows the same reply twice.
function useReplyPages(reviewId, parent) {
  const { fetchReplies } = useMediaReviews();
  const [items, setItems] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState("idle");
  const [total, setTotal] = useState(null);

  const add = useCallback(
    (reply, atStart) =>
      setItems((prev) => {
        const rest = prev.filter((r) => r._id !== reply._id);
        return atStart ? [reply, ...rest] : [...rest, reply];
      }),
    [],
  );

  const load = useCallback(
    async (next) => {
      setStatus("loading");
      try {
        const data = await fetchReplies(reviewId, { parent, page: next });
        setItems((prev) => {
          const fresh = new Map(data.replies.map((r) => [r._id, r]));
          return [...prev.filter((r) => !fresh.has(r._id)), ...fresh.values()];
        });
        setPage(next);
        setHasMore(data.hasMore);
        setTotal(data.totalReplies);
        setStatus("done");
      } catch (error) {
        console.error("Failed to load replies:", error);
        setStatus("error");
      }
    },
    [fetchReplies, reviewId, parent],
  );

  return { items, page, hasMore, status, total, load, add, setTotal };
}

export default function Reply({ review, closing }) {
  const [newReply, setNewReply] = useState("");
  const [sending, setSending] = useState(false);
  const { user } = useSelector((state) => state.auth);
  const { addReply } = useMediaReviews();
  const { items, page, hasMore, status, total, load, add, setTotal } = useReplyPages(review._id);

  useEffect(() => {
    load(1);
  }, [load]);

  useEffect(() => {
    const close = (event) => event.key === "Escape" && closing(null);
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [closing]);

  const refreshCount = () => setTotal((n) => (n || 0) + 1);

  const handlePostReply = async () => {
    if (!newReply.trim() || sending) return;
    setSending(true);
    try {
      const reply = await addReply(review._id, newReply.trim());
      add({ ...reply, childCount: 0 }, true);
      refreshCount();
      setNewReply("");
    } catch (error) {
      console.error("Failed to post reply:", error);
    } finally {
      setSending(false);
    }
  };

  const reviewUsername =
    review.User?.User_Name ||
    review.user?.User_Name ||
    user?.User_Name ||
    "User";
  const ratingConfig = getRatingConfig(review.rating);

  const totalReplies = total ?? review.repliesCount ?? 0;

  return (
    <motion.div
      className="reply-section"
      onClick={() => closing(false)}
      initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
      animate={{ opacity: 1, backdropFilter: "blur(8px)" }}
      exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
      transition={{ duration: 0.3 }}
    >
      <motion.div
        className="reply-container"
        initial={{ opacity: 0, scale: 0.9, y: 30 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 30 }}
        transition={{ type: "spring", damping: 28, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="left-review">
          <div className="review-reply-header">
            <CircleUser size={46} className="user-avatar" />

            <div>
              <h3>
                {reviewUsername}
              </h3>
              <p>{formatRelativeTime(review.createdAt)}</p>
            </div>

            <div className="review-of">
              <span
                className="rating-badge"
                style={{
                  color: ratingConfig?.cssVar || "#8b5cf6",
                }}
              >
                {ratingConfig ? (
                  <span
                    className="rating-badge-emoji"
                    aria-hidden="true"
                  >
                    {ratingConfig.icon}
                  </span>
                ) : (
                  review.rating
                )}
              </span>
            </div>
          </div>

          <div className="review-text">{review.comment}</div>
        </div>

        <div className="right-replies">
          <div className="replies-header">
            <h4>
              Replies <span>({formatCompactNumber(totalReplies)})</span>
            </h4>
          </div>

          <div className="replies-list">
            {status === "loading" && !items.length ? (
              <div className="no-replies">
                <p>Loading replies...</p>
              </div>
            ) : items.length > 0 ? (
              items.map((reply) => (
                <ReplyItem key={reply._id} reply={reply} reviewId={review._id} onPosted={refreshCount} />
              ))
            ) : (
              status === "done" && (
                <div className="no-replies">
                  <MessageCircle size={40} opacity={0.3} />
                  <p>No replies yet. Be the first to reply!</p>
                </div>
              )
            )}
            {(hasMore || status === "error") && (
              <div className="load-more-container">
                <button
                  type="button"
                  className="load-more-btn"
                  disabled={status === "loading"}
                  onClick={() => load(status === "error" && !items.length ? 1 : page + 1)}
                >
                  {status === "loading"
                    ? "Loading..."
                    : status === "error"
                      ? "Couldn’t load. Retry"
                      : "Load more replies"}
                </button>
              </div>
            )}
          </div>

          <div className="reply-input-wrapper">
            <div className="reply-input">
              <CircleUser size={35} className="current-user-avatar" />

              <input
                type="text"
                placeholder="Add a reply..."
                value={newReply}
                onChange={(e) => setNewReply(e.target.value)}
                maxLength={1000}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handlePostReply();
                  }
                }}
              />

              <button
                onClick={handlePostReply}
                className={newReply.trim() ? "active" : ""}
                disabled={!newReply.trim() || sending}
              >
                Post
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}

// One comment. Its sub-replies load only when asked, a few at a time.
const ReplyItem = ({ reply, reviewId, onPosted, onChildPosted, isNested = false }) => {
  const { addReply, toggleLikeReply } = useMediaReviews();
  const thread = useReplyPages(reviewId, reply._id);
  const [open, setOpen] = useState(false);
  const [showInput, setShowInput] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [like, setLike] = useState({ isLiked: reply.isLiked, likesCount: reply.likesCount || 0 });
  const [childCount, setChildCount] = useState(reply.childCount || 0);

  const username = reply.user?.User_Name || "Deleted user";
  const mention = reply.replyingToUsername ? `@${reply.replyingToUsername} ` : null;
  const hasMention = mention && reply.comment?.startsWith(mention);
  const remaining = childCount - thread.items.length;

  const toggleLike = async () => {
    try {
      const data = await toggleLikeReply(reviewId, reply._id);
      setLike({ isLiked: data.isLiked, likesCount: data.likesCount });
    } catch (error) {
      console.error("Failed to like reply:", error);
    }
  };

  // A sub-reply joins the thread of the top comment.
  const addToThread = (child) => {
    thread.add(child);
    setChildCount((n) => n + 1);
    setOpen(true);
  };

  const handleReply = async () => {
    if (!text.trim() || sending) return;
    setSending(true);
    try {
      const saved = await addReply(reviewId, text.trim(), reply._id);
      const child = { ...saved, replyingToUsername: username };
      if (isNested) onChildPosted(child);
      else addToThread(child);
      onPosted();
      setText("");
      setShowInput(false);
    } catch (error) {
      console.error("Failed to add reply:", error);
    } finally {
      setSending(false);
    }
  };

  const showThread = () => {
    setOpen(true);
    if (remaining > 0 && thread.status !== "loading") {
      // A failed request leaves the page unchanged, so this also retries it.
      thread.load(thread.page + 1);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`reply-card ${isNested ? "is-nested" : ""}`}
    >
      <CircleUser size={isNested ? 26 : 32} className="reply-avatar" />
      <div className="reply-body">
        <div className="reply-main">
          <p className="reply-comment">
            <span className="reply-username">{username}</span>{" "}
            {hasMention ? (
              <>
                <span className="reply-mention">{mention}</span>
                {reply.comment.slice(mention.length)}
              </>
            ) : (
              reply.comment
            )}
          </p>
          <button type="button" className="reply-like-btn" aria-label="Like reply" onClick={toggleLike}>
            <Heart size={14} className={like.isLiked ? "liked" : ""} />
          </button>
        </div>

        <div className="reply-meta">
          <span className="reply-time">{formatRelativeTime(reply.createdAt)}</span>
          {like.likesCount > 0 && (
            <span className="reply-likes-count">
              {formatCompactNumber(like.likesCount)} {like.likesCount === 1 ? "like" : "likes"}
            </span>
          )}
          <button
            type="button"
            className={`reply-btn-text ${showInput ? "active" : ""}`}
            onClick={() => {
              setShowInput(!showInput);
              setText(showInput ? "" : `@${username} `);
            }}
          >
            Reply
          </button>
        </div>

        {showInput && (
          <div className="nested-input-container">
            <div className="nested-input">
              <input
                type="text"
                placeholder={`Reply to ${username}`}
                value={text}
                maxLength={1000}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleReply()}
                autoFocus
              />
              <button
                type="button"
                onClick={handleReply}
                disabled={!text.trim() || sending}
                className={text.trim() ? "active" : ""}
              >
                Post
              </button>
            </div>
          </div>
        )}

        {open && thread.items.length > 0 && (
          <div className="nested-replies">
            {thread.items.map((child) => (
              <ReplyItem
                key={child._id}
                reply={child}
                reviewId={reviewId}
                onPosted={onPosted}
                onChildPosted={addToThread}
                isNested
              />
            ))}
          </div>
        )}

        {childCount > 0 && (
          <button
            type="button"
            className="toggle-replies-btn"
            disabled={thread.status === "loading"}
            onClick={open && remaining <= 0 ? () => setOpen(false) : showThread}
          >
            <span className="line"></span>
            {thread.status === "loading"
              ? "Loading..."
              : open && remaining <= 0
                ? "Hide replies"
                : `View ${open ? remaining : childCount} ${open ? "more " : ""}${
                    (open ? remaining : childCount) === 1 ? "reply" : "replies"
                  }`}
          </button>
        )}
      </div>
    </motion.div>
  );
};
