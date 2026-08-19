let ioInstance = null;

function initSocket(io) {
  ioInstance = io;

  io.on("connection", (socket) => {
    console.log(`Frontend connected: ${socket.id}`);

    socket.on("disconnect", () => {
      console.log(`Frontend disconnected: ${socket.id}`);
    });
  });
}

function broadcastSensorData(data) {
  if (!ioInstance) return;
  ioInstance.emit("sensor:data", data);
}

module.exports = {
  initSocket,
  broadcastSensorData,
};
