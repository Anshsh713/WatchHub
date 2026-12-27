const mongoose = require("mongoose");

const FranchiseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    slug: {
      type: String,
      unique: true,
      required: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
    },

    logo: {
      type: String,
      default: "",
    },

    banner: {
      type: String,
      default: "",
    },

    // Primary source shown in the UI
    sourceType: {
      type: String,
      enum: ["collection", "company", "keyword", "curated"],
      required: true,
    },

    // Existing fields
    tmdbCollectionId: {
      type: Number,
      default: null,
    },

    tmdbCompanyId: {
      type: Number,
      default: null,
    },

    tmdbCompanyIds: {
      type: [Number],
      default: [],
    },

    keywords: {
      type: [String],
      default: [],
    },

    tmdbCollectionIds: {
      type: [Number],
      default: [],
    },

    tmdbKeywordIds: {
      type: [Number],
      default: [],
    },

    tmdbMovieIds: {
      type: [Number],
      default: [],
    },

    tmdbTvIds: {
      type: [Number],
      default: [],
    },

    includeTitlePatterns: {
      type: [String],
      default: [],
    },

    excludeTitlePatterns: {
      type: [String],
      default: [],
    },

    requireKeywordWithCompany: {
      type: Boolean,
      default: false,
    },

    excludeIds: {
      type: [String],
      default: [],
    },

    // Tracks IDs explicitly removed by an admin so merge seeding does not re-add them.
    // Manually re-adding an ID clears it from the matching array.
    removedDefaultIds: {
      tmdbCollectionIds: { type: [Number], default: [] },
      tmdbKeywordIds: { type: [Number], default: [] },
      tmdbCompanyIds: { type: [Number], default: [] },
      tmdbMovieIds: { type: [Number], default: [] },
      tmdbTvIds: { type: [Number], default: [] },
      excludeIds: { type: [String], default: [] },
      keywords: { type: [String], default: [] },
      includeTitlePatterns: { type: [String], default: [] },
      excludeTitlePatterns: { type: [String], default: [] },
    },

    pendingSuggestions: {
      type: [
        {
          mediaType: { type: String, enum: ["movie", "tv"], required: true },
          tmdbId: { type: Number, required: true },
          title: { type: String, default: "" },
          year: { type: String, default: "" },
          posterPath: { type: String, default: null },
          releaseDate: { type: String, default: "" },
          foundAt: { type: Date, default: Date.now },
          source: { type: String, default: "" },
        },
      ],
      default: [],
    },

    ignoredSuggestionIds: {
      type: [String],
      default: [],
    },

    status: {
      type: String,
      enum: ["draft", "active"],
      default: "active",
    },

    lastScanAt: {
      type: Date,
      default: null,
    },

    lastHealthCheckAt: {
      type: Date,
      default: null,
    },

    healthIssues: {
      type: [
        {
          type: { type: String, default: "" },
          id: { type: mongoose.Schema.Types.Mixed },
          error: { type: String, default: "" },
        },
      ],
      default: [],
    },

    followers: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

module.exports = mongoose.model("Franchise", FranchiseSchema);
