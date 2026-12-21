const express = require("express");
const router = express.Router();
const { getEvents } = require("../controllers/Event_controller");

router.get("/", getEvents);

module.exports = router;
