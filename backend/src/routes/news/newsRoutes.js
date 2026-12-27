const router = require("express").Router();
const {
  getNews,
  getForYouNews,
  getNewsDetails,
  ToggleNewsReaction,
  getNewsReactions,
  ToggleSaveNews,
  GetSavedNews,
  CheckSavedNews,
  addView,
  getViews,
} = require("../../controllers/news/newsController");
const { protect, optionalProtect } = require("../../middleware/protect");

router.get("/", getNews);
router.get("/for-you", optionalProtect, getForYouNews);

router.post("/toggle-reaction", protect, ToggleNewsReaction);
router.get("/:newsId/reactions", optionalProtect, getNewsReactions);

router.post("/save", protect, ToggleSaveNews);
router.get("/saved", protect, GetSavedNews);
router.get("/saved/:NewsID", protect, CheckSavedNews);

router.post("/view", protect, addView);
router.get("/view/:NewsID", getViews);

// LAST
router.get("/:articleUrl", getNewsDetails);
module.exports = router;
