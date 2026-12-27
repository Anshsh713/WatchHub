const MediaReview = require("../models/reviews/mediaReviews");
const {
  RATINGS,
  normalizeRatingId,
  getRatingConfig,
} = require("./ratingConfig");

const getWatchHubRatingMap = async (items) => {
  const mediaIds = Array.from(
    new Set((items || []).map((item) => item.id?.toString()).filter(Boolean)),
  );

  if (mediaIds.length === 0) {
    return {};
  }

  try {
    const aggregation = await MediaReview.aggregate([
      { $match: { MediaID: { $in: mediaIds } } },
      {
        $group: {
          _id: { mediaId: "$MediaID", rating: "$rating" },
          count: { $sum: 1 },
        },
      },
      {
        $group: {
          _id: "$_id.mediaId",
          ratings: {
            $push: {
              rating: "$_id.rating",
              count: "$count",
            },
          },
          total: { $sum: "$count" },
        },
      },
    ]);

    return aggregation.reduce((ratingMap, item) => {
      const total = item.total || 0;
      if (total === 0) {
        return ratingMap;
      }

      const bucketCounts = {};
      RATINGS.forEach((r) => {
        bucketCounts[r.id] = 0;
      });

      (item.ratings || []).forEach((entry) => {
        const id = normalizeRatingId(entry.rating);
        if (id !== null) {
          bucketCounts[id] += entry.count;
        }
      });

      let highestId = RATINGS[RATINGS.length - 1].id;
      let highestCount = -1;

      RATINGS.forEach((r) => {
        if (bucketCounts[r.id] >= highestCount && bucketCounts[r.id] > 0) {
          highestCount = bucketCounts[r.id];
          highestId = r.id;
        }
      });

      if (highestCount <= 0) {
        return ratingMap;
      }

      const dominantConfig = getRatingConfig(highestId) || RATINGS[RATINGS.length - 1];

      ratingMap[item._id] = {
        total,
        dominantRatingId: dominantConfig.id,
        dominantRating: dominantConfig.label,
        dominantIcon: dominantConfig.icon,
        dominantPercent: Math.round((highestCount / total) * 100),
        color: dominantConfig.color,
      };

      return ratingMap;
    }, {});
  } catch (error) {
    console.error("Error aggregating WatchHub ratings:", error.message);
    return {};
  }
};

const addWatchHubRatings = async (items) => {
  const ratingMap = await getWatchHubRatingMap(items);

  return (items || []).map((item) => ({
    ...item,
    watchhub_rating: ratingMap[item.id?.toString()] || null,
  }));
};

module.exports = {
  getWatchHubRatingMap,
  addWatchHubRatings,
};
