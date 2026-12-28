const express = require("express");
const router = express.Router();
const { getAwards } = require("../../controllers/media/awardsController");
const { getAwardList } = require("../../services/awardGems");
const { getTopRated } = require("../../services/watchHubTop");

const send = (load) => async (req, res) => {
  try {
    res.json({ results: await load(req.query), page: Number(req.query.page) || 1 });
  } catch (error) {
    console.error("Award list Error:", error.message);
    res.status(502).json({ message: "Failed to fetch list" });
  }
};

router.get("/media/award-gems", send((q) => getAwardList("gems", q)));
router.get("/media/most-awarded", send((q) => getAwardList("most", q)));
router.get("/media/watchhub-top", send((q) => getTopRated(q.mediaType)));
// Explore > Award Winning and Hidden Gems; other categories continue as before.
router.get("/media/explore", (req, res, next) => {
  const { category } = req.query;
  if (category !== "awards" && category !== "gems") return next();
  return send((q) => getAwardList(category, { ...q, country: undefined }))(req, res);
});
router.get("/media/:id/awards", getAwards);

module.exports = router;
