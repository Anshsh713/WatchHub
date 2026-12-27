const router = require("express").Router();
const { protect } = require("../src/middleware/protect");
const {
  getUpcomingInterested,
  getInterestStatus,
  getInterestCounts,
  addInterest,
  removeInterest,
} = require("../controllers/InterestControllers");

// Public: returns totals only, never which users are interested
router.get("/upcoming", getUpcomingInterested);
router.post("/counts", getInterestCounts);

router.get("/:tmdbType/:id", protect, getInterestStatus);
router.put("/:tmdbType/:id", protect, addInterest);
router.delete("/:tmdbType/:id", protect, removeInterest);

module.exports = router;
