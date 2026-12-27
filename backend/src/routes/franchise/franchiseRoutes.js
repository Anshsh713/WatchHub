const express = require("express");
const { protect: authMiddleware } = require("../../middleware/protect");
const adminMiddleware = require("../../middleware/adminProtect");
const router = express.Router();

const {
  getFranchises,
  getFranchiseDetails,
  getFranchiseContent,
  createFranchise,
  updateFranchise,
  deleteFranchise,
  followFranchise,
  unfollowFranchise,
  myFranchises,
  seedFranchises,
  debugFranchiseContent,
  buildFranchiseDraft,
  saveBuiltFranchise,
  updateFranchiseSources,
  scanFranchiseReleases,
  getSuggestionsSummary,
  getFranchiseSuggestions,
  approveFranchiseSuggestion,
  ignoreFranchiseSuggestion,
  getFranchiseHealth,
} = require("../../controllers/franchise/franchiseController");

router.get("/", getFranchises);
router.post("/seed", seedFranchises);

router.get("/my/following", authMiddleware, myFranchises);
router.get("/debug/content/:slug", debugFranchiseContent);

// Admin builder, suggestions summary & health routes (must precede /:slug)
router.post("/build", authMiddleware, adminMiddleware, buildFranchiseDraft);
router.post("/build/save", authMiddleware, adminMiddleware, saveBuiltFranchise);
router.get("/suggestions/summary", authMiddleware, adminMiddleware, getSuggestionsSummary);
router.get("/health", authMiddleware, adminMiddleware, getFranchiseHealth);

router.post("/follow/:id", authMiddleware, followFranchise);

router.delete("/follow/:id", authMiddleware, unfollowFranchise);

router.post("/", authMiddleware, adminMiddleware, createFranchise);

router.put("/:id/sources", authMiddleware, adminMiddleware, updateFranchiseSources);
router.put("/:id", authMiddleware, adminMiddleware, updateFranchise);

router.delete("/:id", authMiddleware, adminMiddleware, deleteFranchise);

router.post("/:slug/scan", authMiddleware, adminMiddleware, scanFranchiseReleases);
router.get("/:slug/suggestions", authMiddleware, adminMiddleware, getFranchiseSuggestions);
router.post("/:slug/suggestions/:mediaType/:tmdbId/approve", authMiddleware, adminMiddleware, approveFranchiseSuggestion);
router.post("/:slug/suggestions/:mediaType/:tmdbId/ignore", authMiddleware, adminMiddleware, ignoreFranchiseSuggestion);

router.get("/:slug/content", getFranchiseContent);

router.get("/:slug", getFranchiseDetails);

module.exports = router;
