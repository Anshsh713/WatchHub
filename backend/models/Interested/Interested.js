const mongoose = require("mongoose");

const interestSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WatchHub_User",
      required: true,
    },
    tmdbId: { type: Number, required: true },
    tmdbType: { type: String, enum: ["movie", "tv"], required: true },
    mediaType: { type: String, enum: ["movie", "tv", "anime"], required: true },
    title: { type: String, required: true },
    posterPath: String,
    releaseDate: String,
    region: String,
  },
  { timestamps: true },
);

interestSchema.index({ user: 1, tmdbType: 1, tmdbId: 1 }, { unique: true });

module.exports = mongoose.model("Interest", interestSchema);
