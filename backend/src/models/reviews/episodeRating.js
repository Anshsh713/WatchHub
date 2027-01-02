const mongoose = require("mongoose");

// Rating only (no text) for one episode. Scale 1-4, same as reviews.
const schema = new mongoose.Schema(
  {
    ShowID: { type: String, required: true },
    Season: { type: Number, required: true },
    Episode: { type: Number, required: true },
    User: { type: mongoose.Schema.Types.ObjectId, ref: "WatchHub_User", required: true },
    rating: { type: Number, min: 1, max: 4, required: true },
  },
  { timestamps: true },
);
schema.index({ ShowID: 1, Season: 1, Episode: 1, User: 1 }, { unique: true });

module.exports = mongoose.model("Episode_Rating", schema);
