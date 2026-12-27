const express = require("express");
const router = express.Router();
const { getEvents } = require("../../controllers/events/eventController");

router.get("/", getEvents);

module.exports = router;
