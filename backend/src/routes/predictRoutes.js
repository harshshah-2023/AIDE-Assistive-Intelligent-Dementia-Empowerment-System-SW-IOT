const express = require("express");
const { predictDementiaRisk } = require("../controllers/predictController");

const router = express.Router();

router.post("/predict", predictDementiaRisk);

module.exports = router;
