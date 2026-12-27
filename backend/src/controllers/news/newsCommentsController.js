const mongoose = require("mongoose");
const NewsComment = require("../../models/news/newsComments");

const isHttpUrl = (value = "") => /^https?:\/\//i.test(String(value).trim());

const normalizeNewsId = (rawId = "") => {
  const trimmed = String(rawId || "").trim();
  if (!isHttpUrl(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    parsed.hostname = parsed.hostname.toLowerCase();
    parsed.hash = "";
    for (const key of [...parsed.searchParams.keys()]) {
      if (key.toLowerCase().startsWith("utm_")) {
        parsed.searchParams.delete(key);
      }
    }
    return parsed.toString();
  } catch {
    return trimmed;
  }
};

exports.createComments = async (req, res) => {
  try {
    const { NewsID, comment } = req.body;
    const userId = req.user._id;
    const canonicalNewsId = normalizeNewsId(NewsID);
    const trimmedComment = typeof comment === "string" ? comment.trim() : "";

    if (!canonicalNewsId || !trimmedComment) {
      return res.status(400).json({
        message: "NewsID and non-empty comment are required",
      });
    }

    if (trimmedComment.length > 1000) {
      return res.status(400).json({
        message: "Comment must be 1000 characters or fewer",
      });
    }

    const result = await NewsComment.findOneAndUpdate(
      { NewsID: canonicalNewsId, User: userId },
      {
        $set: { comment: trimmedComment },
        $setOnInsert: { NewsID: canonicalNewsId, User: userId },
      },
      {
        new: true,
        upsert: true,
        includeResultMetadata: true,
        setDefaultsOnInsert: true,
      },
    );

    const doc = result.value;
    await doc.populate("User", "User_Name avatar");
    const isUpdate = Boolean(result.lastErrorObject?.updatedExisting);

    return res.status(isUpdate ? 200 : 201).json({
      message: isUpdate
        ? "Comment updated successfully"
        : "Comment created successfully",
      comment: {
        _id: doc._id,
        NewsID: doc.NewsID,
        User: doc.User,
        comment: doc.comment,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
        likesCount: doc.likes?.length || 0,
        repliesCount: doc.replies?.length || 0,
        isLiked: false,
      },
      isUpdate,
    });
  } catch (error) {
    console.error("createComments error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

exports.toggleLikeComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({ message: "Invalid commentId" });
    }

    // Try atomic pull first; if not present, atomic addToSet
    let updated = await NewsComment.findOneAndUpdate(
      { _id: commentId, likes: userId },
      { $pull: { likes: userId } },
      { new: true, projection: { likes: 1 } },
    ).lean();

    let isLiked = false;

    if (!updated) {
      updated = await NewsComment.findOneAndUpdate(
        { _id: commentId },
        { $addToSet: { likes: userId } },
        { new: true, projection: { likes: 1 } },
      ).lean();

      if (!updated) {
        return res.status(404).json({ message: "Comment not found" });
      }
      isLiked = true;
    }

    return res.json({
      success: true,
      likesCount: updated.likes?.length || 0,
      isLiked,
    });
  } catch (error) {
    console.error("toggleLikeComment error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

exports.addReply = async (req, res) => {
  try {
    const { commentId } = req.params;
    const { comment: replyText, replyingTo } = req.body;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({ message: "Invalid commentId" });
    }

    const trimmedReply =
      typeof replyText === "string" ? replyText.trim() : "";

    if (!trimmedReply) {
      return res.status(400).json({
        message: "Comment required",
      });
    }

    if (trimmedReply.length > 1000) {
      return res.status(400).json({
        message: "Reply must be 1000 characters or fewer",
      });
    }

    const newsComment = await NewsComment.findById(commentId);
    if (!newsComment) {
      return res.status(404).json({
        message: "Comment not found",
      });
    }

    let validatedReplyingTo = null;
    if (replyingTo !== undefined && replyingTo !== null && replyingTo !== "") {
      if (!mongoose.Types.ObjectId.isValid(replyingTo)) {
        return res.status(400).json({
          message: "Invalid replyingTo user id",
        });
      }
      const targetStr = String(replyingTo);
      const isValidTarget =
        newsComment.User?.toString() === targetStr ||
        (newsComment.replies || []).some(
          (r) =>
            r.user?.toString() === targetStr ||
            r._id?.toString() === targetStr,
        );
      if (!isValidTarget) {
        return res.status(400).json({
          message: "replyingTo must reference a participant in this thread",
        });
      }
      validatedReplyingTo = new mongoose.Types.ObjectId(targetStr);
    }

    newsComment.replies.push({
      user: userId,
      comment: trimmedReply,
      replyingTo: validatedReplyingTo,
    });

    await newsComment.save();
    await newsComment.populate("replies.user", "User_Name avatar");

    const limit = 20;
    const totalReplies = newsComment.replies.length;
    const totalPages = Math.max(Math.ceil(totalReplies / limit), 1);
    const start = (totalPages - 1) * limit;
    const pagedReplies = newsComment.replies.slice(start, start + limit);

    const repliesWithLikes = pagedReplies.map((r) => ({
      _id: r._id,
      user: r.user,
      comment: r.comment,
      replyingTo: r.replyingTo,
      createdAt: r.createdAt,
      likesCount: r.likes?.length || 0,
      isLiked: Boolean(
        r.likes?.some((id) => id.toString() === userId.toString()),
      ),
    }));

    return res.json({
      success: true,
      replies: repliesWithLikes,
      pagination: {
        currentPage: totalPages,
        limit,
        totalReplies,
        totalPages,
        hasMore: false,
      },
    });
  } catch (error) {
    console.error("addReply error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

exports.addReplyLike = async (req, res) => {
  try {
    const { commentId, replyId } = req.params;
    const userId = req.user._id;

    if (
      !mongoose.Types.ObjectId.isValid(commentId) ||
      !mongoose.Types.ObjectId.isValid(replyId)
    ) {
      return res.status(400).json({ message: "Invalid commentId or replyId" });
    }

    const replyObjectId = new mongoose.Types.ObjectId(replyId);

    // Atomic pull if user already liked this reply
    let updated = await NewsComment.findOneAndUpdate(
      {
        _id: commentId,
        replies: { $elemMatch: { _id: replyObjectId, likes: userId } },
      },
      { $pull: { "replies.$[r].likes": userId } },
      {
        arrayFilters: [{ "r._id": replyObjectId }],
        new: true,
        projection: { replies: 1 },
      },
    ).lean();

    let isLiked = false;

    if (!updated) {
      updated = await NewsComment.findOneAndUpdate(
        { _id: commentId, "replies._id": replyObjectId },
        { $addToSet: { "replies.$[r].likes": userId } },
        {
          arrayFilters: [{ "r._id": replyObjectId }],
          new: true,
          projection: { replies: 1 },
        },
      ).lean();

      if (!updated) {
        return res.status(404).json({ message: "Comment or reply not found" });
      }
      isLiked = true;
    }

    const targetReply = (updated.replies || []).find(
      (r) => r._id.toString() === replyId.toString(),
    );

    return res.json({
      success: true,
      likesCount: targetReply?.likes?.length || 0,
      isLiked,
    });
  } catch (error) {
    console.error("addReplyLike error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
};

exports.deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({ message: "Invalid commentId" });
    }

    const comment = await NewsComment.findById(commentId);
    if (!comment) {
      return res.status(404).json({
        message: "Comment not found",
      });
    }

    if (comment.User.toString() !== userId.toString()) {
      return res.status(403).json({
        message: "Not allowed",
      });
    }

    await comment.deleteOne();

    res.json({
      success: true,
      message: "Comment deleted",
    });
  } catch (error) {
    console.error("deleteComment error:", error);
    res.status(500).json({
      message: "Internal server error",
    });
  }
};

exports.getCommentsByNews = async (req, res) => {
  try {
    const rawNewsId = req.params.NewsID;
    const canonicalNewsId = normalizeNewsId(rawNewsId);
    const safePage = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
    const sort = String(req.query.sort || "mostLiked");
    const filter = String(req.query.filter || "all");
    const userId = req.user?._id || null;

    if (filter === "byMe" && !userId) {
      return res.json({
        comments: [],
        total: 0,
        currentPage: safePage,
        totalPages: 0,
      });
    }

    const skip = (safePage - 1) * limit;
    const newsIdCandidates =
      canonicalNewsId && canonicalNewsId !== rawNewsId
        ? [rawNewsId, canonicalNewsId]
        : [rawNewsId];

    const query = { NewsID: { $in: newsIdCandidates } };
    if (filter === "byMe" && userId) {
      query.User = userId;
    }

    const sortStage =
      sort === "mostLiked"
        ? { likesCount: -1, createdAt: -1, _id: -1 }
        : sort === "oldest"
          ? { createdAt: 1, _id: 1 }
          : { createdAt: -1, _id: -1 };

    const userObjectId = userId ? new mongoose.Types.ObjectId(userId) : null;

    const pipeline = [
      { $match: query },
      {
        $addFields: {
          likesCount: { $size: { $ifNull: ["$likes", []] } },
          repliesCount: { $size: { $ifNull: ["$replies", []] } },
          isLiked: userObjectId
            ? { $in: [userObjectId, { $ifNull: ["$likes", []] }] }
            : false,
        },
      },
      { $sort: sortStage },
      { $skip: skip },
      { $limit: limit },
      {
        $lookup: {
          from: "watchhub_users",
          localField: "User",
          foreignField: "_id",
          as: "User",
        },
      },
      {
        $unwind: {
          path: "$User",
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $project: {
          _id: 1,
          NewsID: 1,
          comment: 1,
          createdAt: 1,
          updatedAt: 1,
          likesCount: 1,
          repliesCount: 1,
          isLiked: 1,
          User: {
            _id: "$User._id",
            User_Name: "$User.User_Name",
            avatar: "$User.avatar",
          },
        },
      },
    ];

    const [comments, total] = await Promise.all([
      NewsComment.aggregate(pipeline),
      NewsComment.countDocuments(query),
    ]);

    res.json({
      comments,
      total,
      currentPage: safePage,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error("getCommentsByNews error:", error);
    res.status(500).json({
      message: "Internal server error",
    });
  }
};

exports.getReplies = async (req, res) => {
  try {
    const { commentId } = req.params;
    const userId = req.user?._id;
    const safePage = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 50);
    const skip = (safePage - 1) * limit;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({ message: "Invalid commentId" });
    }

    const comment = await NewsComment.findById(commentId)
      .populate("replies.user", "User_Name avatar")
      .lean();

    if (!comment) {
      return res.status(404).json({
        message: "Comment not found",
      });
    }

    const allReplies = comment.replies || [];
    const totalReplies = allReplies.length;
    const pagedReplies = allReplies.slice(skip, skip + limit);

    const replies = pagedReplies.map((reply) => ({
      _id: reply._id,
      user: reply.user,
      comment: reply.comment,
      replyingTo: reply.replyingTo,
      createdAt: reply.createdAt,
      likesCount: reply.likes?.length || 0,
      isLiked: Boolean(
        userId &&
          reply.likes?.some((id) => id.toString() === userId.toString()),
      ),
    }));

    res.json({
      replies,
      pagination: {
        currentPage: safePage,
        limit,
        totalReplies,
        totalPages: Math.ceil(totalReplies / limit),
        hasMore: skip + replies.length < totalReplies,
      },
    });
  } catch (error) {
    console.error("getReplies error:", error);
    res.status(500).json({
      message: "Internal server error",
    });
  }
};
