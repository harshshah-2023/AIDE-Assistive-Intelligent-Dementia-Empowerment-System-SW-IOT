const oledMessageService = require("../services/oledMessageService");

function receiveOledMessage(req, res) {
  const result = oledMessageService.saveMessage(req.body);

  if (!result.success) {
    return res.status(400).json(result);
  }

  return res.status(201).json({
    success: true,
    message: "OLED message received",
    data: result.data,
  });
}

function getLatestOledMessage(req, res) {
  const latest = oledMessageService.getLatestMessage();

  return res.json({
    success: true,
    hasMessage: Boolean(latest),
    data: latest,
  });
}

module.exports = {
  receiveOledMessage,
  getLatestOledMessage,
};
