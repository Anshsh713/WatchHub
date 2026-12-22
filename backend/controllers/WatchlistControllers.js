const Watchlist = require("../models/WatchHub_Watchlist_model");
const MediaReview = require("../models/Media_Reviews");
const {
  getWatchHubRatingMap,
  addWatchHubRatings,
} = require("../ultils/watchHubRating");
const { fetchFromTMDB } = require("../ultils/tmdbService");
const deleteUserReview = (userId, mediaType, mediaId) =>
  MediaReview.deleteOne({
    User: userId,
    MediaType: mediaType,
    MediaID: String(mediaId),
  });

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
    const enrichedItems = items.map((item) => ({
      ...item,
      watchhub_rating: ratingMap[String(item.tmdbId)] || null,
    }));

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

    const item = await Watchlist.findOne({
      user: userId,
      tmdbId: Number(mediaId),
      mediaType,
    }).lean();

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

    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    const history = {
      today: [],
      yesterday: [],
      older: [],
      total: watchedItems.length,
    };

    watchedItems.forEach((item) => {
      const watchedDate = new Date(item.watchedAt || item.updatedAt);
      if (watchedDate >= todayStart) {
        history.today.push(item);
      } else if (watchedDate >= yesterdayStart) {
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
      .select("tmdbId mediaType")
      .lean();

    await Watchlist.updateMany(
      {
        user: userId,
        $or: [{ watchedAt: { $ne: null } }, { status: "completed" }],
      },
      { $set: { watchedAt: null, status: "want_to_watch" } },
    );

    if (historyItems.length > 0) {
      await MediaReview.deleteMany({
        User: userId,
        $or: historyItems.map(({ tmdbId, mediaType }) => ({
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
    const todayStr = new Date().toISOString().split("T")[0];

    const upcomingItems = await Watchlist.find({
      user: userId,
      releaseDate: { $gte: todayStr },
      status: { $ne: "completed" },
    })
      .sort({ releaseDate: 1 })
      .lean();

    const todayDate = new Date();
    todayDate.setHours(0, 0, 0, 0);

    const enriched = upcomingItems.map((item) => {
      let daysRemaining = null;
      let statusText = "Release date TBA";

      if (item.releaseDate) {
        const releaseD = new Date(item.releaseDate);
        if (!isNaN(releaseD.getTime())) {
          const diffDays = Math.ceil(
            (releaseD - todayDate) / (1000 * 60 * 60 * 24),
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
        daysRemaining,
        releaseStatus: statusText,
      };
    });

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

    // 1. Get all user's watchlist items (most recent first for better seeds)
    const allWatchlistItems = await Watchlist.find({
      user: userId,
    })
      .select("tmdbId mediaType status title updatedAt addedAt")
      .sort({ updatedAt: -1, addedAt: -1 })
      .lean();

    // 2. Only completed and want_to_watch are recommendation seeds
    const allSeedItems = allWatchlistItems.filter((item) =>
      ["completed", "want_to_watch"].includes(item.status),
    );

    const seedItems =
      activeType === "all"
        ? allSeedItems
        : allSeedItems.filter((item) => item.mediaType === activeType);

    if (seedItems.length === 0) {
      return res.json({
        success: true,
        type: activeType,
        results: [],
        count: 0,
        message: "Add or complete titles to receive recommendations",
      });
    }

    // Exclude every title already in the user's watchlist (matched by category/media_type + tmdbId)
    const watchlistKeys = new Set(
      allWatchlistItems.map((item) => `${item.mediaType}-${item.tmdbId}`),
    );

    // Limit seeds fairly across types on "all", or recent seeds for a single type
    const selectedSeeds =
      activeType === "all"
        ? pickSeedsFairly(seedItems, 12)
        : seedItems.slice(0, 12);

    const fetchTMDB = async (tmdbType, tmdbId) => {
      try {
        const data = await fetchFromTMDB(
          `/${tmdbType}/${tmdbId}/recommendations`,
          {
            language: "en-US",
            page: 1,
          },
        );
        return (data.results || []).map((item) => ({
          ...item,
          media_type: tmdbType,
        }));
      } catch (err) {
        console.error(
          `TMDB recommendation error: ${tmdbType}/${tmdbId}`,
          err.message,
        );
        return [];
      }
    };

    // 3. Fetch recommendations for each seed
    const recommendationRequests = selectedSeeds.flatMap((seed) => {
      if (activeType === "movie") {
        return [fetchTMDB("movie", seed.tmdbId)];
      }
      if (activeType === "tv") {
        return [fetchTMDB("tv", seed.tmdbId)];
      }
      if (seed.mediaType === "anime") {
        // Anime may be stored as either a movie or a TV show in TMDB
        return [fetchTMDB("movie", seed.tmdbId), fetchTMDB("tv", seed.tmdbId)];
      }
      return [fetchTMDB(seed.mediaType, seed.tmdbId)];
    });

    const recommendationResponses = await Promise.all(recommendationRequests);

    // 4. Combine all results
    const combinedResults = recommendationResponses.flat();

    // 5. Filter by requested category, remove duplicates and watchlist items
    const uniqueResults = new Map();

    combinedResults.forEach((item) => {
      if (!item.id || !item.poster_path) return;

      const itemCategory = getWatchHubCategory(item);

      // Strictly enforce the active tab category
      if (activeType !== "all" && itemCategory !== activeType) return;

      // Exclude anything already present in the user's watchlist
      if (
        watchlistKeys.has(`${itemCategory}-${item.id}`) ||
        watchlistKeys.has(`${item.media_type}-${item.id}`)
      ) {
        return;
      }

      const key = `${item.media_type}-${item.id}`;

      if (!uniqueResults.has(key)) {
        uniqueResults.set(key, item);
      }
    });

    const candidates = Array.from(uniqueResults.values());

    // 6. Mix movies, TV shows, and anime on "all"; sort by popularity on single tabs
    let recommendations =
      activeType === "all"
        ? interleaveByCategory(candidates, limit)
        : candidates
            .sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
            .slice(0, limit);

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
