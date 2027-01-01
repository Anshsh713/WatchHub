// Run once: node scripts/updateReviewIndex.js
// Lets one user review a movie and a show that share the same TMDB number.
require("dotenv").config({ path: require("path").join(__dirname, "../.env") });
const mongoose = require("mongoose");
const connect = require("../src/config/database");
const MediaReview = require("../src/models/reviews/mediaReviews");

(async () => {
  await connect();
  await mongoose.connection.asPromise();
  console.log("Removed indexes:", await MediaReview.syncIndexes());
  await mongoose.disconnect();
})().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
