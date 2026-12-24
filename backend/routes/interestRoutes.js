const router = require("express").Router();
const Interest = require("../models/Interested/Interested");
const { protect } = require("../middleware/Protect");

const keyOf = (req) => ({
  user: req.user.id || req.user._id,
  tmdbType: req.params.tmdbType,
  tmdbId: Number(req.params.id),
});

const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    console.error("Interest error:", err.message);
    res.status(500).json({ message: "Failed to update interest" });
  }
};

router.get(
  "/:tmdbType/:id",
  protect,
  handle(async (req, res) => {
    res.json({ interested: Boolean(await Interest.exists(keyOf(req))) });
  }),
);

router.put(
  "/:tmdbType/:id",
  protect,
  handle(async (req, res) => {
    const { mediaType, title, posterPath, releaseDate } = req.body;
    await Interest.updateOne(
      keyOf(req),
      { $set: { mediaType, title, posterPath, releaseDate } },
      { upsert: true, runValidators: true },
    );
    res.json({ interested: true });
  }),
);

router.delete(
  "/:tmdbType/:id",
  protect,
  handle(async (req, res) => {
    await Interest.deleteOne(keyOf(req));
    res.json({ interested: false });
  }),
);

module.exports = router;
