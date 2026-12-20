const mongoose = require("mongoose");

const NewsReactionSchema = new mongoose.Schema(
  {
    NewsID: {
      type: String,
      required: true,
    },

    User: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WatchHub_User",
      required: true,
    },

    ReactionType: {
      type: String,
      enum: ["like", "hype", "shocked", "sad"],
      required: true,
    },
  },
  { timestamps: true },
);

NewsReactionSchema.index({ NewsID: 1 });
NewsReactionSchema.index({ NewsID: 1, User: 1 }, { unique: true });

module.exports = mongoose.model("NewsReaction", NewsReactionSchema);
