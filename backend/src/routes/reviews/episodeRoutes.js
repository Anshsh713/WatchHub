const router = require("express").Router();
const { getSeason, rate } = require("../../controllers/reviews/episodeController");
const { protect, optionalProtect } = require("../../middleware/protect");

router.get("/:showId/:season", optionalProtect, getSeason);
router.put("/:showId/:season/:episode", protect, rate);

module.exports = router;
