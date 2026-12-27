const Interest = require("../../models/media-details/interested");

const { addReleaseInfo } = require("../media/mediaController");

const regionOf = (value) => String(value || "IN").toUpperCase();

const DAYS = { week: 7, month: 30, year: 365 };

const interestKey = (req) => ({
  user: req.user.id || req.user._id,
  tmdbType: req.params.tmdbType,
  tmdbId: Number(req.params.id),
});

exports.getUpcomingInterested = async (req, res) => {
  try {
    const { type = "all", scope = "global", period = "all" } = req.query;
    const today = new Date().toISOString().split("T")[0];

    const region = regionOf(req.query.region);
    const match = {};
    if (["movie", "tv", "anime"].includes(type)) {
      match.mediaType = type;
    }
    if (scope === "country") {
      match.region = region;
    }
    const rows = await Interest.aggregate([
      { $match: match },
      { $sort: { updatedAt: -1 } },
      {
        $group: {
          _id: { tmdbType: "$tmdbType", tmdbId: "$tmdbId" },
          count: { $sum: 1 },
          mediaType: { $first: "$mediaType" },
          title: { $first: "$title" },
          posterPath: { $first: "$posterPath" },
          releaseDate: { $first: "$releaseDate" },
        },
      },
      { $sort: { count: -1, releaseDate: 1, "_id.tmdbId": 1 } },
      { $limit: 60 },
    ]);

    // Saved dates belong to the country where the person clicked,
    // so look up each movie's date for the country being viewed.
    const items = await addReleaseInfo(
      rows.map(({ _id, ...row }) => ({
        ..._id,
        ...row,
        id: _id.tmdbId,
        media_type: _id.tmdbType,
        release_date: row.releaseDate,
      })),
      region,
    );

    const end = new Date();
    end.setUTCDate(end.getUTCDate() + (DAYS[period] || 0));
    const endDate = DAYS[period] ? end.toISOString().split("T")[0] : null;

    const upcoming = items
      .map((item) => ({
        tmdbType: item.tmdbType,
        tmdbId: item.tmdbId,
        count: item.count,
        mediaType: item.mediaType,
        title: item.title,
        posterPath: item.posterPath,
        releaseDate:
          item.tmdbType === "movie" ? item.release_date : item.releaseDate,
      }))
      .filter(({ releaseDate }) => {
        if (!releaseDate) return !endDate;
        return releaseDate > today && (!endDate || releaseDate <= endDate);
      })
      .slice(0, 20);

    res.json(upcoming);
  } catch (err) {
    console.error("Interest upcoming error:", err.message);
    res.status(500).json({ message: "Failed to load upcoming interest" });
  }
};

exports.getInterestStatus = async (req, res) => {
  try {
    const key = interestKey(req);
    const [interest, count] = await Promise.all([
      Interest.exists(key),
      Interest.countDocuments({
        tmdbType: key.tmdbType,
        tmdbId: key.tmdbId,
        region: regionOf(req.query.region),
      }),
    ]);

    res.json({
      interested: Boolean(interest),
      count,
    });
  } catch (err) {
    console.error("Interest status error:", err.message);
    res.status(500).json({ message: "Failed to load interest status" });
  }
};

exports.getInterestCounts = async (req, res) => {
  try {
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    const keys = [];
    const seen = new Set();

    for (const item of items) {
      const tmdbType = ["movie", "tv"].includes(item?.tmdbType)
        ? item.tmdbType
        : null;
      const tmdbId = Number(item?.tmdbId);
      if (!tmdbType || !Number.isFinite(tmdbId)) continue;

      const key = `${tmdbType}-${tmdbId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      keys.push({ tmdbType, tmdbId });
    }

    if (!keys.length) {
      return res.json({});
    }

    const rows = await Interest.aggregate([
      {
        $match: {
          region: regionOf(req.body.region),
          $or: keys.map(({ tmdbType, tmdbId }) => ({
            tmdbType,
            tmdbId,
          })),
        },
      },
      {
        $group: {
          _id: {
            tmdbType: "$tmdbType",
            tmdbId: "$tmdbId",
          },
          count: { $sum: 1 },
        },
      },
    ]);

    const counts = {};
    rows.forEach((row) => {
      counts[`${row._id.tmdbType}-${row._id.tmdbId}`] = row.count;
    });

    keys.forEach(({ tmdbType, tmdbId }) => {
      counts[`${tmdbType}-${tmdbId}`] = counts[`${tmdbType}-${tmdbId}`] || 0;
    });

    res.json(counts);
  } catch (err) {
    console.error("Interest counts error:", err.message);
    res.status(500).json({ message: "Failed to load interested counts" });
  }
};

exports.addInterest = async (req, res) => {
  try {
    const { mediaType, title, posterPath, releaseDate, region } = req.body;

    await Interest.updateOne(
      interestKey(req),
      {
        $set: {
          mediaType,
          title,
          posterPath,
          releaseDate,
          region: regionOf(region),
        },
      },
      { upsert: true, runValidators: true },
    );

    res.json({ interested: true });
  } catch (err) {
    console.error("Add interest error:", err.message);
    res.status(500).json({ message: "Failed to save interest" });
  }
};

exports.removeInterest = async (req, res) => {
  try {
    await Interest.deleteOne(interestKey(req));
    res.json({ interested: false });
  } catch (err) {
    console.error("Remove interest error:", err.message);
    res.status(500).json({ message: "Failed to remove interest" });
  }
};
