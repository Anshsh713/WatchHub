const { todayIn, addDays, dateIn } = require("../../utils/today");
const Watchlist = require("../../models/watchlist/watchHubWatchlistModel");
const MediaReview = require("../../models/reviews/mediaReviews");
const {
  getWatchHubRatingMap,
  addWatchHubRatings,
} = require("../../utils/watchHubRating");
const { fetchFromTMDB } = require("../../services/tmdbService");
// Series keep their reviews: status changes there are normal as episodes air.
const isSeries = (item) => item.mediaType === "tv" || item.tmdbType === "tv";

const deleteUserReview = async (userId, mediaType, mediaId) => {
  const item = await Watchlist.findOne({
    user: userId,
    tmdbId: Number(mediaId),
    mediaType,
  }).select("mediaType tmdbType");
  if (isSeries(item || { mediaType })) return;
  await MediaReview.deleteOne({
    User: userId,
    MediaType: mediaType,
    MediaID: String(mediaId),
  });
};

// A finished show goes back to "watching" when a newer episode has aired.
const reopenIfNewEpisode = async (item) => {
  if (item?.status !== "completed" || !isSeries(item) || !item.watchedAt) return item;
  try {
    const show = await fetchFromTMDB(`/tv/${item.tmdbId}`);
    const aired = show.last_episode_to_air?.air_date;
    if (!aired || aired <= new Date(item.watchedAt).toISOString().slice(0, 10)) return item;
    await Watchlist.updateOne({ _id: item._id }, { $set: { status: "watching" } });
    return { ...item, status: "watching" };
  } catch {
    return item;
  }
};

/*
|--------------------------------------------------------------------------
| 1. GET USER WATCHLIST (with filters, search, sorting & pagination)
|--------------------------------------------------------------------------
*/
exports.getWatchlist = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      type = "all",
      status = "all",
      search = "",
      sort = "recent",
      page = 1,
      limit = 24,
    } = req.query;

    const filter = { user: userId };

    if (type && type !== "all") {
      filter.mediaType = type;
    }

    let statuses = [];
    if (status && status !== "all") {
      statuses = String(status)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      filter.status = statuses.length > 1 ? { $in: statuses } : statuses[0];
    }

    if (search && search.trim() !== "") {
      filter.title = { $regex: search.trim(), $options: "i" };
    }

    // Sort mappings
    let sortQuery = { addedAt: -1 };
    if (sort === "oldest") {
      sortQuery = { addedAt: 1 };
    } else if (sort === "title_asc" || sort === "title") {
      sortQuery = { title: 1 };
    } else if (sort === "title_desc") {
      sortQuery = { title: -1 };
    } else if (sort === "release_date") {
      sortQuery = { releaseDate: -1 };
    } else if (sort === "rating_high" || sort === "rating") {
      sortQuery = { personalRating: -1, addedAt: -1 };
    } else if (sort === "rating_low") {
      sortQuery = { personalRating: 1, addedAt: -1 };
    }

    const skip = (Number(page) - 1) * Number(limit);

    const [items, totalFiltered, allUserItems] = await Promise.all([
      Watchlist.find(filter)
        .sort(sortQuery)
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Watchlist.countDocuments(filter),
      Watchlist.find({ user: userId })
        .select("status mediaType personalRating")
        .lean(),
    ]);

    // Aggregate overall status counters for user's entire watchlist
    const statusCounts = {
      all: allUserItems.length,
      want_to_watch: 0,
      watching: 0,
      completed: 0,
      on_hold: 0,
      dropped: 0,
    };

    const typeCounts = {
      all: 0,
      movie: 0,
      tv: 0,
      anime: 0,
    };

    allUserItems.forEach((item) => {
      if (statusCounts[item.status] !== undefined) {
        statusCounts[item.status]++;
      }

      if (status === "all" || statuses.includes(item.status)) {
        typeCounts.all++;
        if (typeCounts[item.mediaType] !== undefined) {
          typeCounts[item.mediaType]++;
        }
      }
    });

    const ratingMap = await getWatchHubRatingMap(
      items.map((item) => ({ id: item.tmdbId })),
    );
    const targetRegion = (
      req.query.region ||
      req.query.countryCode ||
      "IN"
    ).toUpperCase();
    const enrichedItems = await Promise.all(
      items.map(async (item) => {
        let releaseDate = item.releaseDate || null;

        if (item.mediaType === "movie" || item.mediaType === "anime") {
          try {
            const mediaType = item.mediaType === "anime" ? "tv" : "movie";
            if (mediaType === "movie") {
              const releaseDates = await fetchFromTMDB(
                `/movie/${item.tmdbId}/release_dates`,
              );
              const targetRelease =
                releaseDates.results?.find(
                  (entry) => entry.iso_3166_1 === targetRegion,
                ) ||
                releaseDates.results?.find(
                  (entry) => entry.iso_3166_1 === "IN",
                ) ||
                releaseDates.results?.find(
                  (entry) => entry.iso_3166_1 === "US",
                ) ||
                releaseDates.results?.[0];
              const theatricalDate =
                targetRelease?.release_dates?.find(
                  (release) => [1, 2, 3].includes(release.type),
                )?.release_date?.split("T")[0] || null;
              if (theatricalDate) releaseDate = theatricalDate;
            }
          } catch {}
        }

        return {
          ...item,
          releaseDate,
          watchhub_rating: ratingMap[String(item.tmdbId)] || null,
        };
      }),
    );

    res.json({
      success: true,
      results: enrichedItems,
      total: totalFiltered,
      page: Number(page),
      limit: Number(limit),
      totalPages: Math.ceil(totalFiltered / Number(limit)) || 1,
      statusCounts,
      typeCounts,
    });
  } catch (error) {
    console.error("Get Watchlist Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch watchlist",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 2. GET SINGLE WATCHLIST ITEM STATUS
|--------------------------------------------------------------------------
*/
exports.getWatchlistItem = async (req, res) => {
  try {
    const userId = req.user._id;
    const { mediaType, mediaId } = req.params;

    const item = await reopenIfNewEpisode(
      await Watchlist.findOne({
        user: userId,
        tmdbId: Number(mediaId),
        mediaType,
      }).lean(),
    );

    res.json({
      success: true,
      inWatchlist: Boolean(item),
      item: item || null,
    });
  } catch (error) {
    console.error("Get Watchlist Item Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch watchlist item",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 3. ADD TO WATCHLIST (or Upsert)
|--------------------------------------------------------------------------
*/
exports.addToWatchlist = async (req, res) => {
  try {
    const userId = req.user._id;
    const {
      tmdbId,
      mediaType,
      title,
      posterPath,
      backdropPath,
      releaseDate,
      tmdbType,
      status = "want_to_watch",
      personalRating = null,
      notes = "",
    } = req.body;

    if (!tmdbId || !mediaType || !title) {
      return res.status(400).json({
        success: false,
        message: "tmdbId, mediaType, and title are required",
      });
    }

    const watchedAt = status === "completed" ? new Date() : null;

    const item = await Watchlist.findOneAndUpdate(
      {
        user: userId,
        tmdbId: Number(tmdbId),
        mediaType,
      },
      {
        $set: {
          title: title.trim(),
          posterPath: posterPath || null,
          backdropPath: backdropPath || null,
          releaseDate: releaseDate || null,
          tmdbType:
            mediaType === "anime"
              ? ["movie", "tv"].includes(tmdbType)
                ? tmdbType
                : null
              : ["movie", "tv"].includes(mediaType)
                ? mediaType
                : null,
          status,
          personalRating: personalRating ? Number(personalRating) : null,
          notes: notes ? notes.trim() : "",
          ...(watchedAt ? { watchedAt } : {}),
        },
        $setOnInsert: {
          user: userId,
          addedAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true },
    );

    res.status(201).json({
      success: true,
      message: "Added to watchlist successfully",
      item,
    });
  } catch (error) {
    console.error("Add Watchlist Error:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to add to watchlist",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 4. UPDATE WATCHLIST STATUS
|--------------------------------------------------------------------------
*/
exports.updateWatchlistStatus = async (req, res) => {
  try {
    const userId = req.user._id;
    const { mediaType, mediaId } = req.params;
    const { status } = req.body;

    const validStatuses = [
      "want_to_watch",
      "watching",
      "completed",
      "on_hold",
      "dropped",
    ];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid status value",
      });
    }

    const currentItem = await Watchlist.findOne({
      user: userId,
      tmdbId: Number(mediaId),
      mediaType,
    }).select("status");

    const updateFields = { status };
    if (status === "completed") {
      updateFields.watchedAt = new Date();
    } else {
      updateFields.watchedAt = null;
    }

    const item = await Watchlist.findOneAndUpdate(
      {
        user: userId,
        tmdbId: Number(mediaId),
        mediaType,
      },
      { $set: updateFields },
      { new: true },
    );

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Item not found in watchlist",
      });
    }

    if (
      (currentItem?.status === "completed" && status !== "completed") ||
      status === "want_to_watch"
    ) {
      await deleteUserReview(userId, mediaType, mediaId);
    }

    res.json({
      success: true,
      message: `Status updated to ${status.replace(/_/g, " ")}`,
      item,
    });
  } catch (error) {
    console.error("Update Status Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update status",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 5. UPDATE PERSONAL RATING & NOTES
|--------------------------------------------------------------------------
*/
exports.updateWatchlistRating = async (req, res) => {
  try {
    const userId = req.user._id;
    const { mediaType, mediaId } = req.params;
    const { rating, notes } = req.body;

    const updateFields = {};
    if (rating !== undefined) {
      updateFields.personalRating = rating !== null ? Number(rating) : null;
    }
    if (notes !== undefined) {
      updateFields.notes = String(notes).trim();
    }

    const item = await Watchlist.findOneAndUpdate(
      {
        user: userId,
        tmdbId: Number(mediaId),
        mediaType,
      },
      { $set: updateFields },
      { new: true },
    );

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Item not found in watchlist",
      });
    }

    res.json({
      success: true,
      message: "Rating and notes updated",
      item,
    });
  } catch (error) {
    console.error("Update Rating Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update rating",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 6. UPDATE FULL WATCHLIST ITEM
|--------------------------------------------------------------------------
*/
exports.updateWatchlistItem = async (req, res) => {
  try {
    const userId = req.user._id;
    const { mediaType, mediaId } = req.params;
    const { status, personalRating, notes, watchedAt, progress } = req.body;

    const updateFields = {};
    if (status) updateFields.status = status;
    if (personalRating !== undefined)
      updateFields.personalRating = personalRating;
    if (notes !== undefined) updateFields.notes = String(notes).trim();
    if (watchedAt !== undefined) updateFields.watchedAt = watchedAt;
    if (progress !== undefined) updateFields.progress = progress;

    const currentItem =
      status && status !== "completed"
        ? await Watchlist.findOne({
            user: userId,
            tmdbId: Number(mediaId),
            mediaType,
          }).select("status")
        : null;

    const item = await Watchlist.findOneAndUpdate(
      {
        user: userId,
        tmdbId: Number(mediaId),
        mediaType,
      },
      { $set: updateFields },
      { new: true },
    );

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Item not found in watchlist",
      });
    }

    if (currentItem?.status === "completed" || status === "want_to_watch") {
      await deleteUserReview(userId, mediaType, mediaId);
    }

    res.json({
      success: true,
      message: "Watchlist item updated",
      item,
    });
  } catch (error) {
    console.error("Update Watchlist Item Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update item",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 7. REMOVE FROM WATCHLIST
|--------------------------------------------------------------------------
*/
exports.removeFromWatchlist = async (req, res) => {
  try {
    const userId = req.user._id;
    const { mediaType, mediaId } = req.params;

    const item = await Watchlist.findOneAndDelete({
      user: userId,
      tmdbId: Number(mediaId),
      mediaType,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Item not found in watchlist",
      });
    }

    await deleteUserReview(userId, mediaType, mediaId);

    res.json({
      success: true,
      message: "Removed from watchlist",
      deletedId: item._id,
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
    });
  } catch (error) {
    console.error("Remove Watchlist Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to remove from watchlist",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 8. GET WATCH HISTORY (Grouped by Today, Yesterday, Older)
|--------------------------------------------------------------------------
*/
exports.getWatchHistory = async (req, res) => {
  try {
    const userId = req.user._id;

    const watchedItems = await Watchlist.find({
      user: userId,
      $or: [{ watchedAt: { $ne: null } }, { status: "completed" }],
    })
      .sort({ watchedAt: -1, updatedAt: -1 })
      .lean();

    const region = req.query.region;
    const today = todayIn(region);
    const yesterday = addDays(today, -1);

    const history = {
      today: [],
      yesterday: [],
      older: [],
      total: watchedItems.length,
    };

    watchedItems.forEach((item) => {
      const watchedDate = new Date(item.watchedAt || item.updatedAt);
      const day = dateIn(region, watchedDate);
      if (day >= today) {
        history.today.push(item);
      } else if (day >= yesterday) {
        history.yesterday.push(item);
      } else {
        history.older.push(item);
      }
    });

    res.json({
      success: true,
      history,
    });
  } catch (error) {
    console.error("Get Watch History Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch watch history",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 9. REMOVE / MARK AS UNWATCHED
|--------------------------------------------------------------------------
*/
exports.removeFromHistory = async (req, res) => {
  try {
    const userId = req.user._id;
    const { mediaType, mediaId } = req.params;

    const item = await Watchlist.findOneAndUpdate(
      {
        user: userId,
        tmdbId: Number(mediaId),
        mediaType,
      },
      {
        $set: {
          watchedAt: null,
          status: "want_to_watch",
        },
      },
      { new: true },
    );

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Item not found in history",
      });
    }

    await deleteUserReview(userId, mediaType, mediaId);

    res.json({
      success: true,
      message: "Marked as unwatched",
      item,
    });
  } catch (error) {
    console.error("Remove From History Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update history",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 10. CLEAR WATCH HISTORY
|--------------------------------------------------------------------------
*/
exports.clearWatchHistory = async (req, res) => {
  try {
    const userId = req.user._id;

    const historyItems = await Watchlist.find({
      user: userId,
      $or: [{ watchedAt: { $ne: null } }, { status: "completed" }],
    })
      .select("tmdbId mediaType tmdbType")
      .lean();

    await Watchlist.updateMany(
      {
        user: userId,
        $or: [{ watchedAt: { $ne: null } }, { status: "completed" }],
      },
      { $set: { watchedAt: null, status: "want_to_watch" } },
    );

    const films = historyItems.filter((item) => !isSeries(item));
    if (films.length > 0) {
      await MediaReview.deleteMany({
        User: userId,
        $or: films.map(({ tmdbId, mediaType }) => ({
          MediaID: String(tmdbId),
          MediaType: mediaType,
        })),
      });
    }

    res.json({
      success: true,
      message: "Watch history cleared successfully",
    });
  } catch (error) {
    console.error("Clear Watch History Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to clear watch history",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 11. GET UPCOMING WATCHLIST TITLES
|--------------------------------------------------------------------------
*/
exports.getUpcomingWatchlist = async (req, res) => {
  try {
    const userId = req.user._id;
    const todayStr = todayIn(req.query.region || req.query.countryCode);

    const targetRegion = (
      req.query.region ||
      req.query.countryCode ||
      "IN"
    ).toUpperCase();
    const storedItems = await Watchlist.find({
      user: userId,
      status: { $ne: "completed" },
    })
      .sort({ releaseDate: 1 })
      .limit(100)
      .lean();

    const toUtcDate = (value) => {
      if (!value) return null;
      const [year, month, day] = String(value).slice(0, 10).split("-").map(Number);
      if (!year || !month || !day) return null;
      return new Date(Date.UTC(year, month - 1, day));
    };
    const todayDate = toUtcDate(todayStr);

    const enrichedAll = await Promise.all(
      storedItems.map(async (item) => {
      let daysRemaining = null;
      let statusText = "Release date TBA";
      let resolvedReleaseDate = item.releaseDate || null;

      if (item.mediaType === "movie") {
        try {
          const releaseDates = await fetchFromTMDB(
            `/movie/${item.tmdbId}/release_dates`,
          );
          const targetRelease =
            releaseDates.results?.find(
              (entry) => entry.iso_3166_1 === targetRegion,
            ) ||
            releaseDates.results?.find(
              (entry) => entry.iso_3166_1 === "IN",
            ) ||
            releaseDates.results?.find(
              (entry) => entry.iso_3166_1 === "US",
            ) ||
            releaseDates.results?.[0];
          const theatricalDate =
            targetRelease?.release_dates?.find(
              (release) => [1, 2, 3].includes(release.type),
            )?.release_date?.split("T")[0] || null;
          if (theatricalDate) resolvedReleaseDate = theatricalDate;
        } catch {}
      }

      if (resolvedReleaseDate) {
        const releaseD = toUtcDate(resolvedReleaseDate);
        if (releaseD && todayDate) {
          const diffDays = Math.round(
            (releaseD.getTime() - todayDate.getTime()) / (1000 * 60 * 60 * 24),
          );
          daysRemaining = diffDays;
          if (diffDays === 0) statusText = "Releases Today";
          else if (diffDays === 1) statusText = "Releasing Tomorrow";
          else if (diffDays > 0) statusText = `${diffDays} days left`;
          else statusText = "Released";
        }
      }

      return {
        ...item,
        releaseDate: resolvedReleaseDate,
        daysRemaining,
        releaseStatus: statusText,
      };
      }),
    );
    const enriched = enrichedAll
      .filter((item) => item.releaseDate && item.daysRemaining >= 0)
      .sort((a, b) => String(a.releaseDate).localeCompare(String(b.releaseDate)));

    res.json({
      success: true,
      results: enriched,
      count: enriched.length,
    });
  } catch (error) {
    console.error("Get Upcoming Watchlist Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch upcoming watchlist",
    });
  }
};

/*
|--------------------------------------------------------------------------
| 12. GET WATCHLIST STATS & BREAKDOWN
|--------------------------------------------------------------------------
*/
exports.getWatchlistStats = async (req, res) => {
  try {
    const userId = req.user._id;
    const items = await Watchlist.find({ user: userId }).lean();

    const stats = {
      total: items.length,
      want_to_watch: 0,
      watching: 0,
      completed: 0,
      on_hold: 0,
      dropped: 0,
      movieCount: 0,
      tvCount: 0,
      animeCount: 0,
      ratedCount: 0,
      averageRating: 0,
    };

    let totalRatingSum = 0;

    items.forEach((item) => {
      if (stats[item.status] !== undefined) stats[item.status]++;
      if (item.mediaType === "movie") stats.movieCount++;
      if (item.mediaType === "tv") stats.tvCount++;
      if (item.mediaType === "anime") stats.animeCount++;

      if (item.personalRating) {
        stats.ratedCount++;
        totalRatingSum += item.personalRating;
      }
    });

    if (stats.ratedCount > 0) {
      stats.averageRating = Number(
        (totalRatingSum / stats.ratedCount).toFixed(1),
      );
    }

    res.json({
      success: true,
      stats,
    });
  } catch (error) {
    console.error("Watchlist Stats Error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch watchlist stats",
    });
  }
};

const isAnimeItem = (item) => {
  if (!item) return false;
  if (item.media_type === "anime") return true;
  const isAnimation =
    Array.isArray(item.genre_ids) && item.genre_ids.includes(16);
  const isJapanese =
    item.original_language === "ja" ||
    (Array.isArray(item.origin_country) && item.origin_country.includes("JP"));
  return isAnimation && isJapanese;
};

const getWatchHubCategory = (item) => {
  if (isAnimeItem(item)) return "anime";
  return item.media_type === "tv" ? "tv" : "movie";
};

const interleaveByCategory = (items = [], limit = 20) => {
  const buckets = {
    movie: [],
    tv: [],
    anime: [],
  };

  items.forEach((item) => {
    const cat = getWatchHubCategory(item);
    buckets[cat].push(item);
  });

  Object.values(buckets).forEach((list) => {
    list.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
  });

  const order = ["movie", "tv", "anime"];
  const mixed = [];
  let added = true;

  while (added && mixed.length < limit) {
    added = false;
    for (const cat of order) {
      if (buckets[cat].length > 0 && mixed.length < limit) {
        mixed.push(buckets[cat].shift());
        added = true;
      }
    }
  }

  return mixed;
};

const pickSeedsFairly = (seedItems = [], maxSeeds = 12) => {
  const buckets = {
    movie: [],
    tv: [],
    anime: [],
  };

  seedItems.forEach((seed) => {
    if (buckets[seed.mediaType]) {
      buckets[seed.mediaType].push(seed);
    }
  });

  const order = ["movie", "tv", "anime"];
  const picked = [];
  let added = true;

  while (added && picked.length < maxSeeds) {
    added = false;
    for (const cat of order) {
      if (buckets[cat].length > 0 && picked.length < maxSeeds) {
        picked.push(buckets[cat].shift());
        added = true;
      }
    }
  }

  return picked;
};

/*
|--------------------------------------------------------------------------
| GET PERSONALIZED RECOMMENDATIONS
|--------------------------------------------------------------------------
*/
exports.getRecommendations = async (req, res) => {
  try {
    const userId = req.user._id;
    const requestedType = String(req.query.type || "all").toLowerCase();
    const activeType = ["all", "movie", "tv", "anime"].includes(requestedType)
      ? requestedType
      : "all";
    const parsedLimit = parseInt(req.query.limit, 10);
    const limit = Math.min(Math.max(parsedLimit || 20, 1), 40);

    const allWatchlistItems = await Watchlist.find({
      user: userId,
    })
      .select("tmdbId mediaType tmdbType status title personalRating updatedAt addedAt")
      .sort({ updatedAt: -1, addedAt: -1 })
      .lean();

    const allSeedItems = allWatchlistItems.filter((item) =>
      ["completed", "watching", "want_to_watch"].includes(item.status),
    );

    const seedItems = allSeedItems
      .filter((item) =>
        activeType === "all" ? true : item.mediaType === activeType,
      )
      .filter((item) =>
        item.personalRating == null
          ? true
          : Number(item.personalRating) >= 6,
      );

    const watchlistKeys = new Set();
    allWatchlistItems.forEach((item) => {
      watchlistKeys.add(`${item.mediaType}-${item.tmdbId}`);
      if (item.tmdbType) {
        watchlistKeys.add(`${item.tmdbType}-${item.tmdbId}`);
      }
      if (item.mediaType === "anime") {
        watchlistKeys.add(`movie-${item.tmdbId}`);
        watchlistKeys.add(`tv-${item.tmdbId}`);
      }
    });

    const selectedSeeds =
      activeType === "all"
        ? pickSeedsFairly(seedItems, 12)
        : seedItems.slice(0, 12);

    const normalizeTitle = (value) =>
      String(value || "")
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();

    const titleMatches = (savedTitle, detail) => {
      const saved = normalizeTitle(savedTitle);
      const candidates = [
        detail?.title,
        detail?.name,
        detail?.original_title,
        detail?.original_name,
      ].map(normalizeTitle).filter(Boolean);
      return (
        saved &&
        candidates.some(
          (candidate) =>
            candidate === saved ||
            (saved.length >= 8 &&
              (candidate.includes(saved) || saved.includes(candidate))),
        )
      );
    };

    const resolveAnimeSeedType = async (seed) => {
      if (seed.tmdbType === "movie" || seed.tmdbType === "tv") {
        return seed.tmdbType;
      }
      const details = await Promise.allSettled([
        fetchFromTMDB(`/movie/${seed.tmdbId}`),
        fetchFromTMDB(`/tv/${seed.tmdbId}`),
      ]);
      if (
        details[0].status === "fulfilled" &&
        titleMatches(seed.title, details[0].value)
      ) {
        if (seed._id) {
          await Watchlist.updateOne(
            { _id: seed._id },
            { $set: { tmdbType: "movie" } },
          );
        }
        return "movie";
      }
      if (
        details[1].status === "fulfilled" &&
        titleMatches(seed.title, details[1].value)
      ) {
        if (seed._id) {
          await Watchlist.updateOne(
            { _id: seed._id },
            { $set: { tmdbType: "tv" } },
          );
        }
        return "tv";
      }
      return null;
    };

    const fetchSeedRecommendations = async (tmdbType, tmdbId) => {
      try {
        const data = await fetchFromTMDB(
          `/${tmdbType}/${tmdbId}/recommendations`,
          {
            language: "en-US",
            page: 1,
          },
        );
        return (data.results || []).map((item, position) => ({
          ...item,
          media_type: tmdbType,
          _position: position,
        }));
      } catch {
        return [];
      }
    };

    const resolvedSeeds = [];
    for (const seed of selectedSeeds) {
      let tmdbType =
        seed.mediaType === "movie"
          ? "movie"
          : seed.mediaType === "tv"
            ? "tv"
            : await resolveAnimeSeedType(seed);
      if (tmdbType) resolvedSeeds.push({ ...seed, tmdbType });
    }

    const candidates = new Map();
    for (const seed of resolvedSeeds) {
      const statusWeight =
        seed.status === "completed"
          ? 3
          : seed.status === "watching"
            ? 2.5
            : 1.8;
      const seedDate = new Date(seed.updatedAt || seed.addedAt || Date.now());
      const ageDays = Math.max(
        0,
        (Date.now() - seedDate.getTime()) / 86400000,
      );
      const recencyWeight =
        1 + Math.max(0, 0.5 - (ageDays / 365) * 0.5);
      const rating = Number(seed.personalRating || 0);
      const ratingWeight =
        rating >= 6 ? 1 + (rating - 5) * 0.12 : 1;
      const seedWeight = statusWeight * recencyWeight * ratingWeight;

      const results = await fetchSeedRecommendations(
        seed.tmdbType,
        seed.tmdbId,
      );
      let contributed = 0;
      for (const item of results) {
        if (contributed >= 8) break;
        if (!item.id || !item.poster_path) continue;

        const itemCategory = getWatchHubCategory(item);
        if (activeType !== "all" && itemCategory !== activeType) continue;
        if (
          watchlistKeys.has(`${itemCategory}-${item.id}`) ||
          watchlistKeys.has(`${item.media_type}-${item.id}`)
        ) continue;

        const key = `${item.media_type}-${item.id}`;
        const positionBoost =
          1 + Math.max(0, 20 - item._position) * 0.035;
        const contribution = seedWeight * positionBoost;

        if (!candidates.has(key)) {
          candidates.set(key, {
            item,
            score: contribution,
            popularity: item.popularity || 0,
            seedTitle: seed.title,
            seedStatus: seed.status,
            seedScore: contribution,
          });
        } else {
          const candidate = candidates.get(key);
          candidate.score += contribution;
          candidate.popularity = Math.max(
            candidate.popularity,
            item.popularity || 0,
          );
          if (contribution > candidate.seedScore) {
            candidate.seedTitle = seed.title;
            candidate.seedStatus = seed.status;
            candidate.seedScore = contribution;
          }
        }
        contributed += 1;
      }
    }

    let ranked = Array.from(candidates.values())
      .sort(
        (a, b) =>
          b.score - a.score ||
          b.popularity - a.popularity,
      )
      .slice(0, limit);

    if (ranked.length === 0 || ranked.length < Math.ceil(limit / 2)) {
      const endpoint =
        activeType === "movie"
          ? "/trending/movie/week"
          : activeType === "tv"
            ? "/trending/tv/week"
            : activeType === "anime"
              ? "/discover/tv"
              : "/trending/all/week";
      const params =
        activeType === "anime"
          ? {
              with_genres: 16,
              with_original_language: "ja",
              sort_by: "popularity.desc",
            }
          : {};
      try {
        const trending = await fetchFromTMDB(endpoint, params);
        for (const item of trending.results || []) {
          if (ranked.length >= limit) break;
          if (!item.id || !item.poster_path) continue;

          const itemCategory = getWatchHubCategory(item);
          if (activeType !== "all" && itemCategory !== activeType) continue;
          if (
            watchlistKeys.has(`${itemCategory}-${item.id}`) ||
            watchlistKeys.has(`${item.media_type}-${item.id}`)
          ) continue;

          const key = `${item.media_type || itemCategory}-${item.id}`;
          if (
            ranked.some(
              (entry) =>
                `${entry.item.media_type}-${entry.item.id}` === key,
            )
          ) continue;

          ranked.push({
            item: {
              ...item,
              media_type: item.media_type || itemCategory,
            },
            score: 0,
            popularity: item.popularity || 0,
            seedTitle: null,
            seedStatus: null,
            fallback: true,
          });
        }
      } catch {}
    }

    let recommendations = ranked.map((entry) => {
      let becauseOf = "Trending";
      if (!entry.fallback && entry.seedTitle) {
        if (entry.seedStatus === "completed") {
          becauseOf = `Because you completed ${entry.seedTitle}`;
        } else if (entry.seedStatus === "watching") {
          becauseOf = `Because you're watching ${entry.seedTitle}`;
        } else {
          becauseOf = `Because ${entry.seedTitle} is in your Plan to Watch`;
        }
      }
      return {
        ...entry.item,
        becauseOf,
        fallbackReason: entry.fallback ? "Trending" : null,
      };
    });

    recommendations = await addWatchHubRatings(recommendations);

    res.json({
      success: true,
      type: activeType,
      results: recommendations,
      count: recommendations.length,
    });
  } catch (error) {
    console.error("Get Recommendations Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch recommendations",
    });
  }
};
