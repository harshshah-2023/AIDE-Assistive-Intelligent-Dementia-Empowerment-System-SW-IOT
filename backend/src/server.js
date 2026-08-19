require("dotenv").config();

const express = require("express");
const http = require("http");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const { Server } = require("socket.io");

const { SerialPort } = require("serialport");
const { ReadlineParser } = require("@serialport/parser-readline");

const sensorRoutes = require("./routes/sensorRoutes");
const oledRoutes = require("./routes/oledRoutes");
const predictRoutes = require("./routes/predictRoutes");
const sensorService = require("./services/sensorService");
const { initSocket, broadcastSensorData } = require("./sockets/socketManager");

const app = express();
const server = http.createServer(app);

const PORT = Number(process.env.PORT || 5000);
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

const SERIAL_PORT = process.env.SERIAL_PORT || "COM5";
const SERIAL_BAUD = Number(process.env.SERIAL_BAUD || 115200);

app.use(helmet());
app.use(cors({ origin: FRONTEND_ORIGIN, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(morgan("dev"));

const io = new Server(server, {
  cors: {
    origin: FRONTEND_ORIGIN,
    methods: ["GET", "POST"],
  },
});

initSocket(io);

// ===================== SERIAL READER =====================

function extractJsonFromLine(rawLine) {
  const raw = rawLine.trim();

  if (!raw) return null;

  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");

  if (start === -1 || end === -1 || end <= start) {
    return null;
  }

  return raw.slice(start, end + 1);
}

function startSerialReader() {
  const port = new SerialPort({
    path: SERIAL_PORT,
    baudRate: SERIAL_BAUD,
    autoOpen: false,
  });

  const parser = port.pipe(new ReadlineParser({ delimiter: "\n" }));

  port.open((err) => {
    if (err) {
      console.error(`Failed to open ${SERIAL_PORT}:`, err.message);
      console.error("Close Arduino Serial Monitor / Serial Plotter and restart backend.");
      return;
    }

    console.log(`Serial connected on ${SERIAL_PORT} at ${SERIAL_BAUD}`);
  });

  parser.on("data", (line) => {
    const raw = line.trim();

    if (!raw) return;

    const jsonText = extractJsonFromLine(raw);

    if (!jsonText) {
      console.log("ESP32:", raw);
      return;
    }

    try {
      const parsed = JSON.parse(jsonText);

      const payload = {
        ...parsed,
        transport: "USB_SERIAL",
        timestamp: new Date().toISOString(),
      };

      const result = sensorService.saveReading(payload);

      if (!result.success) {
        console.error("Invalid sensor payload:", result.message);
        console.error("Payload:", payload);
        return;
      }

      console.log("USB sensor data:", result.data);

      broadcastSensorData(result.data);

      // Optional fallback event name if any frontend code uses this
      io.emit("sensorData", result.data);
    } catch (error) {
      console.error("Invalid JSON from ESP32:", jsonText);
      console.error(error.message);
    }
  });

  port.on("error", (err) => {
    console.error("Serial error:", err.message);
  });

  port.on("close", () => {
    console.log(`Serial port ${SERIAL_PORT} closed`);
  });
}

// ===================== ROUTES =====================

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "esp32-iot-live-backend",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api", sensorRoutes);
app.use("/api", oledRoutes);
app.use("/api", predictRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

app.use((err, req, res, next) => {
  console.error("Unhandled error:", err);

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

// ===================== START SERVER =====================

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Backend running at http://localhost:${PORT}`);
  console.log(`Socket.IO enabled for ${FRONTEND_ORIGIN}`);
  startSerialReader();
});