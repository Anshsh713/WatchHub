const mongoose = require("mongoose");
const MediaReview = require("../models/Media_Reviews");
const User = require("../models/WatchHub_User_model");
const { detectSpoilerAI } = require("../AI_ultils/spoilerDetector");
const { RATINGS, normalizeRatingId } = require("../ultils/ratingConfig");
const { invalidateHomeRatingCaches } = require("./MediaControllers");

exports.createReview = async (req, res) => {
  try {
    let { MediaID, MediaType, rating, comment, isSpoiler } = req.body;
    const userId = req.user._id;

    if (!MediaID || !MediaType || !rating || !comment) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const normalizedRating = normalizeRatingId(rating);
    if (!normalizedRating) {
      return res.status(400).json({ message: "Invalid rating value" });
    }

    // Run AI if the user didn't manually check the spoiler box
    if (isSpoiler === false || isSpoiler === undefined) {
      console.log("Analyzing review for spoilers...");
      const aiDetected = await detectSpoilerAI(comment);

      if (aiDetected) {
        isSpoiler = true;
        console.log("✅ RESULT: AI flagged as Spoiler");
      } else {
        console.log("❌ RESULT: AI flagged as Safe");
      }
    }

    const existingReview = await MediaReview.findOne({ MediaID, User: userId });

    if (existingReview) {
      existingReview.rating = normalizedRating;
      existingReview.comment = comment;
      existingReview.isSpoiler = isSpoiler;
      existingReview.isEdited = true;

      await existingReview.save();
      await existingReview.populate("User", "User_Name");
      invalidateHomeRatingCaches();

      return res.json({
        message: "Review updated successfully",
        review: {
          ...existingReview.toObject(),
          likesCount: existingReview.likes?.length || 0,
          repliesCount: existingReview.replies?.length || 0,
          isLiked:
            existingReview.likes?.some(
              (id) => id.toString() === userId.toString(),
            ) || false,
        },
        isUpdate: true,
      });
    }

    const newReview = new MediaReview({
      MediaID,
      MediaType,
      User: userId,
      rating: normalizedRating,
      isSpoiler,
      isEdited: false,
      comment,
    });

    await newReview.save();
    invalidateHomeRatingCaches();
    return res.status(201).json({
      message: "Review created successfully",
      review: newReview,
      isUpdate: false,
    });
  } catch (error) {
    console.error("Controller Error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

exports.getReviewsStats = async (req, res) => {
  try {
    const { MediaID } = req.params;
    const total = await MediaReview.countDocuments({ MediaID });

    const counts = {};
    const stats = {};
    RATINGS.forEach((r) => {
      counts[r.id] = 0;
      stats[r.id] = 0;
    });

    if (total === 0) {
      return res.json({ total: 0, counts, stats });
    }

    const aggregation = await MediaReview.aggregate([
      { $match: { MediaID } },
      { $group: { _id: "$rating", count: { $sum: 1 } } },
    ]);

    aggregation.forEach((entry) => {
      const id = normalizeRatingId(entry._id);
      if (id !== null) {
        counts[id] = (counts[id] || 0) + entry.count;
      }
    });

    RATINGS.forEach((r) => {
      stats[r.id] = Math.round((counts[r.id] / total) * 100);
    });

    res.json({ total, counts, stats });
  } catch (error) {
    console.error("getReviewsStats error:", error);
    res
      .status(500)
      .json({ message: "Internal server error", error: error.message });
  }
};

exports.toggleLikeReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user._id;

    const review = await MediaReview.findById(reviewId);
    if (!review) {
      return res.status(404).json({ message: "Review not found" });
    }

    const alreadyLiked = review.likes.some(
      (id) => id.toString() === userId.toString(),
    );

    if (alreadyLiked) {
      review.likes = review.likes.filter(
        (id) => id.toString() !== userId.toString(),
      );
    } else {
      review.likes.push(userId);
    }

    await review.save();
    res.json({
      success: true,
      likesCount: review.likes.length,
      isLiked: review.likes.some((id) => id.toString() === userId.toString()),
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

// =========================
// ADD REPLY — fixed
// Was: pushed the reply, then sent back review.replies (the WHOLE
// array) on every single post. That's why the frontend only ever
// showed anything right after posting — it was replacing repliesMap
// with a full dump each time, and nothing populated it beforehand.
// Now: sends back just the one reply that was created.
// =========================
exports.addReply = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const { comment, replyingTo } = req.body;
    const userId = req.user._id;

    if (!comment || comment.trim() === "") {
      return res.status(400).json({ message: "Comment required" });
    }

    const review = await MediaReview.findById(reviewId);
    if (!review) {
      return res.status(404).json({ message: "Review not found" });
    }

    review.replies.push({
      user: userId,
      comment,
      replyingTo: replyingTo || null,
    });

    const newReply = review.replies[review.replies.length - 1];

    await review.save();
    await review.populate("replies.user", "User_Name");

    const populatedReply = review.replies.id(newReply._id).toObject();

    res.json({
      success: true,
      reply: {
        ...populatedReply,
        likesCount: 0,
        isLiked: false,
      },
      totalReplies: review.replies.length,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.toggleLikeReply = async (req, res) => {
  try {
    const { reviewId, replyId } = req.params;
    const userId = req.user._id;

    const review = await MediaReview.findById(reviewId);
    if (!review) {
      return res.status(404).json({ message: "Review not found" });
    }

    const reply = review.replies.id(replyId);
    if (!reply) {
      return res.status(404).json({ message: "Reply not found" });
    }

    const alreadyLiked = reply.likes.some(
      (id) => id.toString() === userId.toString(),
    );

    if (alreadyLiked) {
      reply.likes = reply.likes.filter(
        (id) => id.toString() !== userId.toString(),
      );
    } else {
      reply.likes.push(userId);
    }

    await review.save();

    res.json({
      success: true,
      likesCount: reply.likes.length,
      isLiked: reply.likes.some((id) => id.toString() === userId.toString()),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteReview = async (req, res) => {
  try {
    const { reviewId } = req.params;
    const userId = req.user._id;

    const review = await MediaReview.findById(reviewId);
    if (!review) {
      return res.status(404).json({ message: "Review not found" });
    }

    if (review.User.toString() !== userId.toString()) {
      return res.status(403).json({ message: "Not allowed" });
    }

    await review.deleteOne();

    res.json({ success: true, message: "Review deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getReviewsByMedia = async (req, res) => {
  try {
    const { MediaID } = req.params;
    const { page = 1, sort = "mostLiked", filter = "all" } = req.query;
    const userId = req.user?._id;

    const limit = 10;
    const skip = (page - 1) * limit;

    let query = { MediaID };
    if (filter === "byMe" && userId) {
      query.User = userId;
    }

    let pipeline = [
      { $match: query },
      { $addFields: { likesCount: { $size: { $ifNull: ["$likes", []] } } } },
      {
        $addFields: { repliesCount: { $size: { $ifNull: ["$replies", []] } } },
      },
      { $project: { replies: 0 } },
    ];

    if (sort === "mostLiked") {
      pipeline.push({ $sort: { likesCount: -1 } });
    } else if (sort === "latest") {
      pipeline.push({ $sort: { createdAt: -1 } });
    } else if (sort === "oldest") {
      pipeline.push({ $sort: { createdAt: 1 } });
    }

    pipeline.push({ $skip: skip }, { $limit: limit });

    pipeline.push(
      {
        $lookup: {
          from: "watchhub_users",
          localField: "User",
          foreignField: "_id",
          as: "User",
        },
      },
      { $unwind: { path: "$User", preserveNullAndEmptyArrays: true } },
    );

    let reviews = await MediaReview.aggregate(pipeline);

    reviews = reviews.map((review) => ({
      ...review,
      rating: normalizeRatingId(review.rating) ?? review.rating,
      isLiked:
        userId && review.likes
          ? review.likes.some((id) => id.toString() === userId.toString())
          : false,
    }));

    const total = await MediaReview.countDocuments(query);

    res.json({
      reviews,
      total,
      currentPage: Number(page),
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("getReviewsByMedia error:", error);
    res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};

// =========================
// GET REPLIES — fixed
// Was: used `mongoose.Types.ObjectId` without importing mongoose
// anywhere in this file → ReferenceError → 500 on every call.
// This is why nothing loaded on open.
// =========================
exports.getReplies = async (req, res) => {
  try {
    const { reviewId } = req.params;

    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = 20;
    const skip = (page - 1) * limit;

    const result = await MediaReview.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(reviewId) } },
      {
        $project: {
          totalReplies: { $size: { $ifNull: ["$replies", []] } },
          replies: { $slice: [{ $ifNull: ["$replies", []] }, skip, limit] },
        },
      },
      { $unwind: { path: "$replies", preserveNullAndEmptyArrays: false } },
      {
        $lookup: {
          from: "watchhub_users",
          localField: "replies.user",
          foreignField: "_id",
          as: "replyUser",
        },
      },
      { $unwind: { path: "$replyUser", preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: "$_id",
          totalReplies: { $first: "$totalReplies" },
          replies: {
            $push: {
              _id: "$replies._id",
              user: {
                _id: "$replyUser._id",
                User_Name: "$replyUser.User_Name",
              },
              comment: "$replies.comment",
              replyingTo: "$replies.replyingTo",
              likes: "$replies.likes",
              createdAt: "$replies.createdAt",
              likesCount: { $size: { $ifNull: ["$replies.likes", []] } },
            },
          },
        },
      },
    ]);

    if (!result.length) {
      return res.status(404).json({ message: "Review not found" });
    }

    const data = result[0];

    const replies = data.replies.map((reply) => ({
      ...reply,
      isLiked:
        reply.likes?.some(
          (id) => id.toString() === req.user?._id?.toString(),
        ) || false,
    }));

    res.json({
      replies,
      pagination: {
        currentPage: page,
        limit,
        totalReplies: data.totalReplies,
        totalPages: Math.ceil(data.totalReplies / limit),
        hasMore: skip + replies.length < data.totalReplies,
      },
    });
  } catch (error) {
    console.error("getReplies error:", error);
    res.status(500).json({
      message: "Internal server error",
      error: error.message,
    });
  }
};
