const express = require("express");
const { receiveSensorData, getLatestSensorData } = require("../controllers/sensorController");

const router = express.Router();

router.post("/sensor-data", receiveSensorData);
router.get("/latest", getLatestSensorData);

module.exports = router;
