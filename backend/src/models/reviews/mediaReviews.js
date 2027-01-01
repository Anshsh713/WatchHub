const mongoose = require("mongoose");
const { normalizeRatingId } = require("../../utils/ratingConfig");

const mediaReviewSchema = new mongoose.Schema(
  {
    MediaID: {
      type: String,
      required: true,
    },

    MediaType: {
      type: String,
      enum: ["movie", "tv", "anime"],
      required: true,
    },

    User: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WatchHub_User",
      required: true,
    },

    rating: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      validate: {
        validator: (value) => normalizeRatingId(value) !== null,
        message: "Invalid rating value",
      },
    },

    isSpoiler: {
      type: Boolean,
      default: false,
    },

    isEdited: {
      type: Boolean,
      default: false,
    },

    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "WatchHub_User",
      },
    ],

    comment: {
      type: String,
      required: true,
      maxlength: 1000,
    },

    replies: [
      {
        _id: {
          type: mongoose.Schema.Types.ObjectId,
          auto: true,
        },

        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "WatchHub_User",
          required: true,
        },

        comment: {
          type: String,
          required: true,
          maxlength: 1000,
        },

        replyingTo: {
          type: mongoose.Schema.Types.ObjectId,
          default: null,
        },

        likes: [
          {
            type: mongoose.Schema.Types.ObjectId,
            ref: "WatchHub_User",
          },
        ],

        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
  },
  { timestamps: true },
);

mediaReviewSchema.index({ MediaID: 1, MediaType: 1, User: 1 }, { unique: true });

module.exports = mongoose.model("Media_Review", mediaReviewSchema);
