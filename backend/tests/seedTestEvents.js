require("dotenv").config();
const mongoose = require("mongoose");
const Event = require("../src/models/events/event");

async function run() {
  const mongoUrl = (
    process.env.MONGO_URL ||
    process.env.MONGO_URI ||
    "mongodb://127.0.0.1:27017/WatchHub"
  ).replace("localhost", "127.0.0.1");

  if (!/^mongodb:\/\/(127\.0\.0\.1|\[::1\]|localhost)/.test(mongoUrl)) {
    throw new Error("Refusing to seed a non-local MongoDB");
  }

  await mongoose.connect(mongoUrl);
  const hour = 60 * 60 * 1000;
  const day = 24 * hour;
  const now = Date.now();

  await Event.deleteMany({ source: "test" });
  await Event.insertMany([
    {
      title: "Test Online Premiere Stream",
      description: "A live test stream for the WatchHub events feed.",
      category: "game",
      mode: "online",
      countries: [],
      venue: "WatchHub Live",
      startAt: new Date(now - hour),
      endAt: new Date(now + 2 * hour),
      timezone: "UTC",
      streamUrl: "https://example.com/watchhub-live",
      source: "test",
      externalId: "t1",
    },
    {
      title: "Test Convention India",
      description: "A sample anime convention in Delhi.",
      category: "anime",
      mode: "offline",
      countries: ["IN"],
      city: "Delhi",
      venue: "Delhi Convention Centre",
      startAt: new Date(now + 30 * day),
      endAt: new Date(now + 32 * day),
      timezone: "Asia/Kolkata",
      officialUrl: "https://example.com/watchhub-india",
      source: "test",
      externalId: "t2",
    },
    {
      title: "Test Convention USA",
      description: "A sample movie convention in San Diego.",
      category: "movie",
      mode: "offline",
      countries: ["US"],
      city: "San Diego",
      venue: "San Diego Convention Center",
      startAt: new Date(now + 40 * day),
      endAt: new Date(now + 43 * day),
      timezone: "America/Los_Angeles",
      officialUrl: "https://example.com/watchhub-usa",
      source: "test",
      externalId: "t3",
    },
  ]);
  console.log("Seeded");
  await mongoose.disconnect();
}
run();
