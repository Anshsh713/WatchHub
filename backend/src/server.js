require("dotenv").config();
const express = require("express");
const cron = require("node-cron");
const WatchHub_Connect = require("./config/database");
const {
  runWeeklyReleaseScan,
  runWeeklyHealthCheck,
} = require("./controllers/franchise/franchiseController");
const cors = require("cors");
const UserRoutes = require("./routes/auth/userRoutes");
const MediaRoutes = require("./routes/media/mediaRoutes");
const ReviewsRoutes = require("./routes/reviews/reviewsRoutes");
const NewsRoutes = require("./routes/news/newsRoutes");
const CommentsRoutes = require("./routes/news/commentsRoutes");
const Franchiseroutes = require("./routes/franchise/franchiseRoutes");
const DiscoverRoutes = require("./routes/discover/discoverRoutes");
const WatchlistRoutes = require("./routes/watchlist/watchlistRoutes");
const CollectionRoutes = require("./routes/collections/collectionRoutes");
const ClubRoutes = require("./routes/clubs/clubRoutes");
const NotificationRoutes = require("./routes/notifications/notificationRoutes");
const EventRoutes = require("./routes/events/eventRoutes");
const InterestRoutes = require("./routes/media-details/interestRoutes");
const { initializeAI } = require("./services/spoilerDetector"); // Import AI Init
const WatchHub = express();

// Middlewares
WatchHub.use(
  cors({
    origin: process.env.FRONTEND_URL || "*",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  }),
);
WatchHub.use(express.json({ limit: "10mb" }));
WatchHub.use(express.urlencoded({ extended: true }));

// Routes
WatchHub.use("/api/user", UserRoutes);
WatchHub.use("/api", MediaRoutes);
WatchHub.use("/api/reviews", ReviewsRoutes);
WatchHub.use("/api/news", NewsRoutes);
WatchHub.use("/api/comments", CommentsRoutes);
WatchHub.use("/api/franchises", Franchiseroutes);
WatchHub.use("/api", DiscoverRoutes);
WatchHub.use("/api/watchlist", WatchlistRoutes);
WatchHub.use("/api/collections", CollectionRoutes);
WatchHub.use("/api/clubs", ClubRoutes);
WatchHub.use("/api/notifications", NotificationRoutes);
WatchHub.use("/api/events", EventRoutes);
WatchHub.use("/api/interested", InterestRoutes);

// Global Error Handler
WatchHub.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || "Internal Server Error",
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    // 1. Connect Database
    await WatchHub_Connect();
    console.log("✅ MongoDB Connected");

    // 2. Init AI (In API mode, this is instant)
    await initializeAI();

    // 3. Start Server
    const server = WatchHub.listen(PORT, () => {
      console.log(`🚀 Server running on port ${PORT}`);
    });

    // 4. Daily franchise release watcher & weekly health check (03:00 daily & Sundays 04:00)
    cron.schedule("0 3 * * *", () => {
      runWeeklyReleaseScan().catch((err) =>
        console.error("Daily franchise scan failed:", err.message),
      );
    });
    cron.schedule("0 4 * * 0", () => {
      runWeeklyHealthCheck().catch((err) =>
        console.error("Weekly franchise health check failed:", err.message),
      );
    });

    process.on("SIGINT", () => {
      server.close(() => process.exit(0));
    });
  } catch (error) {
    console.error("❌ Server start failed:", error);
    process.exit(1);
  }
};

startServer();
