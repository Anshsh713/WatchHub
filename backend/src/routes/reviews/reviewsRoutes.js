const router = require("express").Router();

const {
  createReview,
  getReviewsStats,
  toggleLikeReview,
  addReply,
  deleteReview,
  getReviewsByMedia,
  toggleLikeReply,
  getReplies,
  getSeasonRatings,
} = require("../../controllers/reviews/reviewController");

const { protect } = require("../../middleware/protect");
router.post("/create", protect, createReview);
router.get("/stats/:MediaID", getReviewsStats);
router.get("/:MediaID", protect, getReviewsByMedia);
router.put("/like/:reviewId", protect, toggleLikeReview);
router.put("/like-reply/:reviewId/:replyId", protect, toggleLikeReply);
router.post("/reply/:reviewId", protect, addReply);
router.delete("/:reviewId", protect, deleteReview);
router.get("/replies/:reviewId", getReplies);
router.get("/seasons/:showId", getSeasonRatings);

module.exports = router;
