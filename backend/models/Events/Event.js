const mongoose = require("mongoose");

const EventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    category: {
      type: String,
      enum: ["movie", "show", "anime", "game"],
      required: true,
    },
    mode: {
      type: String,
      enum: ["online", "offline", "hybrid"],
      required: true,
    },
    countries: { type: [String], default: [] },
    city: String,
    venue: String,
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    timezone: String,
    streamUrl: String,
    officialUrl: String,
    image: String,
    media: { tmdbId: Number, mediaType: String },
    source: { type: String, required: true },
    externalId: { type: String, required: true },
    featured: { type: Boolean, default: false },
    lastSyncedAt: Date,
  },
  { timestamps: true },
);

EventSchema.index({ source: 1, externalId: 1 }, { unique: true });
EventSchema.index({ endAt: 1, startAt: 1 });

module.exports = mongoose.model("Event", EventSchema);
