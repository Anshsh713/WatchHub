const express = require("express");
const router = express.Router();
const { getAwards } = require("../../controllers/media/awardsController");

const {
  getMedia,
  getMediaDetails,
  getAllGenres,
  getAllCountries,
  getAllLanguages,
  getMediaByGenre,
  getMediaByCountry,
  getMediaByLanguage,
  getExploreCategories,
  searchMedia,
  getHomeSections,
} = require("../../controllers/media/mediaController");
const { getOttProviders } = require("../../controllers/media/ottController");

router.get("/media/ott-providers", getOttProviders);
router.get("/media/home-sections", getHomeSections);
router.get("/media/genres", getAllGenres);
router.get("/media/countries", getAllCountries);
router.get("/media/languages", getAllLanguages);
router.get("/media/genre", getMediaByGenre);
router.get("/media/country", getMediaByCountry);
router.get("/media/language", getMediaByLanguage);
router.get("/media/explore", getExploreCategories);
router.get("/media/search", searchMedia);
router.get("/media", getMedia);
router.get("/media/:id/awards", getAwards);
router.get("/media/:id", getMediaDetails);

module.exports = router;
