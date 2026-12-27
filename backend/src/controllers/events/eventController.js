const Event = require("../../models/events/event");

const CATEGORIES = ["movie", "show", "anime", "game"];
// A hybrid event can be attended either way, so it matches both filters
const MODE_FILTERS = {
  online: ["online", "hybrid"],
  offline: ["offline", "hybrid"],
  hybrid: ["hybrid"],
};

exports.getEvents = async (req, res) => {
  try {
    const country = String(req.query.country || "")
      .toUpperCase()
      .slice(0, 2);
    const { category, mode } = req.query;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(
      Math.max(parseInt(req.query.limit, 10) || 20, 1),
      50,
    );
    const now = new Date();

    const and = [{ endAt: { $gte: now } }]; // hide finished events

    const placeRules = [{ mode: "online" }, { countries: { $size: 0 } }];
    if (country) placeRules.push({ countries: country });
    and.push({ $or: placeRules });

    if (CATEGORIES.includes(category)) and.push({ category });
    if (Object.hasOwn(MODE_FILTERS, mode)) {
      and.push({ mode: { $in: MODE_FILTERS[mode] } });
    }

    const docs = await Event.find({ $and: and })
      .sort({ startAt: 1, _id: 1 }) // _id keeps paging stable on equal dates
      .skip((page - 1) * limit)
      .limit(limit + 1) // fetch one extra to know if there is a next page
      .lean();

    const hasMore = docs.length > limit;
    const events = docs.slice(0, limit).map((e) => ({
      ...e,
      liveNow: e.startAt <= now && now <= e.endAt,
    }));

    res.json({ success: true, page, hasMore, events });
  } catch (error) {
    console.error("getEvents error:", error);
    res.status(500).json({ success: false, message: "Could not load events" });
  }
};
