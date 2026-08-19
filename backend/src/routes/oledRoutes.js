const express = require("express");
const { receiveOledMessage, getLatestOledMessage } = require("../controllers/oledMessageController");

const router = express.Router();

router.post("/oled-message", receiveOledMessage);
router.get("/oled-message/latest", getLatestOledMessage);

module.exports = router;
