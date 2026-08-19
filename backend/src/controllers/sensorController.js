const sensorService = require("../services/sensorService");
const { broadcastSensorData } = require("../sockets/socketManager");

function receiveSensorData(req, res) {
  const result = sensorService.saveReading(req.body);

  if (!result.success) {
    return res.status(400).json(result);
  }

  broadcastSensorData(result.data);

  return res.status(201).json({
    success: true,
    message: "Sensor data received",
    data: result.data,
  });
}

function getLatestSensorData(req, res) {
  const latest = sensorService.getLatestReading();

  return res.json({
    success: true,
    hasData: Boolean(latest),
    data: latest,
  });
}

module.exports = {
  receiveSensorData,
  getLatestSensorData,
};
