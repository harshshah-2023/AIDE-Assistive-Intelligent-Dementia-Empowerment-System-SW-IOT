# ESP32 Health, GPS & Motion Clinical Dashboard

A full-stack IoT monitoring system that streams live vitals, motion and GPS telemetry from a wearable ESP32 device into a real-time clinical dashboard — built for continuous dementia-care monitoring.

![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express-4.x-000000?logo=express&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.x-010101?logo=socket.io&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/TailwindCSS-3-06B6D4?logo=tailwindcss&logoColor=white)
![ESP32](https://img.shields.io/badge/ESP32-Arduino-E7352C?logo=espressif&logoColor=white)
![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux-informational)

---

## Table of Contents

- [Overview](#overview)
- [System Architecture](#system-architecture)
- [Data Flow](#data-flow)
- [Repository Structure](#repository-structure)
- [Dashboard](#dashboard)
- [Hardware](#hardware)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [API Reference](#api-reference)
- [Machine Learning Integration](#machine-learning-integration)
- [Testing the Pipeline](#testing-the-pipeline)
- [Troubleshooting](#troubleshooting)
- [Roadmap](#roadmap)
- [License](#license)

---

## Overview

An ESP32 microcontroller reads live biometric and positional data from four peripherals — a pulse oximeter, an IMU, a GPS module and an OLED status display — and streams it either over **WiFi (HTTP POST)** or **USB (serial JSON)** to a Node.js backend. The backend normalizes and rebroadcasts every reading over **Socket.IO**, driving a React dashboard that clinicians/caregivers use to monitor a patient's vitals, movement and location in real time, and to run a dementia risk screening assessment.

**Core capabilities**

- Live heart rate (BPM) and blood-oxygen (SpO₂) readings from a MAX30100 pulse oximeter
- 6-axis motion telemetry (acceleration + gyroscope) from an MPU6050, with derived g-force and posture tilt
- GPS positioning (latitude/longitude/satellites/fix status) from a NEO-6M module
- Dual telemetry transport: WiFi HTTP POST **or** USB serial JSON — both feed the same pipeline
- Real-time push updates to the browser via Socket.IO (no polling)
- A clinical-style multi-tab dashboard: overview, signal quality, mobility, data pipeline diagnostics, OLED remote messaging, patient history and raw telemetry logs
- A step-by-step dementia risk assessment form wired to a pluggable ML prediction endpoint

---

## System Architecture

```mermaid
flowchart LR
    subgraph Wearable["ESP32 Wearable Device"]
        MAX["MAX30100\nPulse Oximeter"]
        MPU["MPU6050\nAccel + Gyro"]
        GPS["NEO-6M\nGPS Module"]
        OLED["SSD1306\nOLED Display"]
        FW["ESP32 Firmware\n(Arduino / C++)"]
        MAX --- FW
        MPU --- FW
        GPS --- FW
        FW --- OLED
    end

    subgraph Backend["Node.js Backend (Express + Socket.IO)"]
        HTTP["REST API\nPOST /api/sensor-data"]
        SER["USB Serial Reader\n(SerialPort)"]
        SVC["Sensor Service\n(validate + normalize)"]
        SOCK["Socket.IO Broadcaster\nevent: sensor:data"]
        HTTP --> SVC
        SER --> SVC
        SVC --> SOCK
    end

    subgraph Frontend["React + Vite Dashboard"]
        UI["Clinical Dashboard UI\n(Tailwind CSS)"]
        SOCKC["Socket.IO Client"]
        SOCKC --> UI
    end

    subgraph ML["ML Inference Service (separate repository)"]
        PRED["Dementia Risk Model\nPOST /api/predict"]
    end

    FW -- "WiFi HTTP POST" --> HTTP
    FW -- "USB / Serial JSON" --> SER
    SOCK -- "WebSocket push" --> SOCKC
    UI -- "GET /api/latest (initial load)" --> HTTP
    UI -- "Patient risk form" --> PRED
```

The backend accepts telemetry from **either** transport at the same time: the ESP32 firmware currently sends over WiFi (`HTTPClient.POST`) to `/api/sensor-data`, while the backend also listens on a configurable COM port for line-delimited JSON — useful when the device is tethered over USB during development or WiFi is unavailable. Both paths converge on the same `sensorService`, so the frontend never needs to know which transport delivered a given reading.

---

## Data Flow

```mermaid
sequenceDiagram
    participant D as ESP32 Device
    participant B as Node Backend
    participant S as Socket.IO
    participant F as React Dashboard

    Note over D: Every 2s - read MAX30100, MPU6050, GPS
    D->>B: HTTP POST /api/sensor-data (JSON payload)
    Note over B: sensorService.saveReading()<br/>validate + coerce numeric fields
    B->>S: broadcastSensorData(reading)
    S-->>F: emit "sensor:data"
    F->>F: update state, recompute derived telemetry<br/>(g-force, tilt, quality scores)
    F->>B: GET /api/latest (on page load / reconnect)
    B-->>F: last known reading

    Note over D,B: Alternative transport
    D->>B: USB Serial line: {"bpm":..,"spo2":..,...}
    B->>B: extractJsonFromLine() + JSON.parse()
    B->>S: broadcastSensorData(reading)
```

The frontend marks the connection **offline** if no packet has arrived in the last **5 seconds** (`OFFLINE_AFTER_MS`), independent of which transport is active.

---

## Repository Structure

```text
esp32_health_gps_dashboard/
├── backend/                       Node.js + Express + Socket.IO API
│   ├── src/
│   │   ├── server.js              App bootstrap, middleware, USB serial reader
│   │   ├── routes/
│   │   │   └── sensorRoutes.js    /api/sensor-data, /api/latest
│   │   ├── controllers/
│   │   │   └── sensorController.js
│   │   ├── services/
│   │   │   └── sensorService.js   Payload validation + in-memory latest reading
│   │   └── sockets/
│   │       └── socketManager.js   Socket.IO init + broadcast
│   ├── .env.example
│   └── package.json
│
├── frontend/                      React 18 + Vite + Tailwind CSS dashboard
│   ├── src/
│   │   ├── App.jsx                 Tab shell + all dashboard pages
│   │   ├── components/
│   │   │   ├── MetricCard.jsx      Reusable KPI tile
│   │   │   ├── GpsCard.jsx         Location panel
│   │   │   ├── MotionCard.jsx      Accelerometer/gyroscope panel
│   │   │   ├── StatusPill.jsx      Online/offline indicator
│   │   │   ├── OledMessagePanel.jsx Remote OLED messaging console
│   │   │   ├── DementiaAssessment.jsx  Multi-step ML risk screening form
│   │   │   └── PatientHistory.jsx  Historical patient records view
│   │   └── utils/formatters.js
│   └── package.json
│
├── esp32/
│   └── esp32_health_gps_dashboard.ino   Arduino firmware (sensors + WiFi POST)
│
└── README.md
```

> **Note:** the dementia-risk ML model itself is maintained in a **separate repository** and is intentionally out of scope here — this project only defines and consumes the `POST /api/predict` contract described [below](#machine-learning-integration).

---

## Dashboard

The React app (`frontend/src/App.jsx`) is organized as a single-page clinical console with eight tabs:

| Tab | Purpose |
|---|---|
| **Overview** | Live KPI tiles (heart rate, SpO₂, movement, GPS), review status, and quick GPS/motion cards |
| **Signal Quality** | Confidence scoring for vitals, GPS acquisition, motion energy and socket freshness; peripheral health flags (OLED/MAX/MPU/GPS) |
| **Mobility** | Acceleration/gyroscope magnitudes, estimated posture tilt, per-axis bar charts, movement heuristics |
| **Data Pipeline** | Visual trace of the ESP32 → transport → backend → socket → UI path, plus runtime diagnostics |
| **OLED Control** | Push short priority-tagged messages to the wearable's OLED screen, with a live preview |
| **Patient History** | Historical readings/assessments view for longitudinal review |
| **Risk Assessment** | Multi-section clinical intake form (demographics, lifestyle, medical history, vitals/labs, cognitive/functional) submitted to the ML prediction endpoint |
| **Telemetry Logs** | Raw JSON packet and the frontend's derived view-model, for debugging/demos |

---

## Hardware

### Power

| Module | ESP32 Power |
|---|---|
| OLED VCC | 3V3 |
| MPU6050 VCC | 3V3 |
| MAX30100 VIN | VIN / 5V or stable power source |
| GPS VCC | VIN / 5V |
| All GND | Common GND |

### I2C Bus 1 — OLED + MAX30100

| Module Pin | ESP32 Pin |
|---|---|
| OLED SDA | GPIO21 / D21 |
| OLED SCL | GPIO22 / D22 |
| MAX30100 SDA | GPIO21 / D21 |
| MAX30100 SCL | GPIO22 / D22 |

Expected I2C addresses: OLED `0x3C`, MAX30100 `0x57`.

### I2C Bus 2 — MPU6050 (dedicated bus, raw register access)

| Module Pin | ESP32 Pin |
|---|---|
| MPU SDA | GPIO25 / D25 |
| MPU SCL | GPIO26 / D26 |

Expected address: `0x68`. This project's MPU6050 unit returns `WHO_AM_I = 0x70`, which the Adafruit_MPU6050 library rejects — the firmware talks to it via raw I2C register reads/writes instead (`esp32/esp32_health_gps_dashboard.ino`).

### GPS UART

| GPS Pin | ESP32 Pin |
|---|---|
| GPS TX | GPIO16 / RX2 |
| GPS RX | GPIO17 / TX2 |

GPS uses UART (`HardwareSerial(2)` at 9600 baud), so it will not appear on an I2C scanner.

### Required Arduino libraries

- `MAX30100lib` (OXullo Intersecans) — **not** SparkFun's MAX30105 library
- `TinyGPSPlus`
- `Adafruit SSD1306` + `Adafruit GFX Library`
- `ArduinoJson`

Do not use `Adafruit_MPU6050` — this project's chip fails its identity check and is read via raw I2C instead.

---

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- Arduino IDE (or PlatformIO) with the ESP32 board package installed
- The four sensor modules wired per [Hardware](#hardware)
- Backend and ESP32 on the **same WiFi network** (for the WiFi transport), or a USB cable (for the serial transport)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

Runs at `http://localhost:5000`. Serves the REST API, the Socket.IO server, and optionally opens a USB serial port for ESP32 JSON telemetry.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Runs at `http://localhost:5173`. Set `VITE_API_BASE_URL` (see below) if the backend isn't on `localhost:5000`.

### 3. ESP32 Firmware

Open `esp32/esp32_health_gps_dashboard.ino` in the Arduino IDE and update:

```cpp
const char* WIFI_SSID = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";
const char* SERVER_URL = "http://YOUR_LAPTOP_IP:5000/api/sensor-data";
```

Find your laptop's IPv4 address with `ipconfig` (Windows) — the ESP32 cannot reach `localhost`, since that would resolve to the device itself. Flash the sketch, then open the Serial Monitor at **115200 baud** to confirm WiFi connects and POSTs succeed.

---

## Environment Variables

**`backend/.env`**

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5000` | Backend HTTP/Socket.IO port |
| `FRONTEND_ORIGIN` | `http://localhost:5173` | Allowed CORS origin for the dashboard |
| `SERIAL_PORT` | `COM5` | COM port to read USB telemetry from |
| `SERIAL_BAUD` | `115200` | Serial baud rate, must match the ESP32 sketch |

**`frontend` (Vite env)**

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000` | Backend base URL used for REST calls and the Socket.IO connection |

---

## API Reference

### Implemented (`backend/src/routes/sensorRoutes.js`, `server.js`)

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Service liveness check |
| `POST` | `/api/sensor-data` | Ingest one telemetry reading from the ESP32 (WiFi transport) |
| `GET` | `/api/latest` | Fetch the most recent stored reading (used on dashboard load) |

Socket.IO event: **`sensor:data`** — emitted on every new reading, regardless of transport.

`POST /api/sensor-data` accepts (all numeric fields optional but at least one sensor field is required):

```json
{
  "bpm": 78, "spo2": 97,
  "ax": 0.12, "ay": -0.04, "az": 9.81,
  "gx": 0.5, "gy": 0.1, "gz": -0.2,
  "mpuTemp": 31.4,
  "latitude": 19.076, "longitude": 72.8777,
  "satellites": 6, "gpsChars": 1560,
  "gpsFixStatus": "FIX",
  "deviceTime": "2026-05-17T10:00:00Z"
}
```

### Expected by the frontend, not yet implemented in this backend

These are called from the React app but require corresponding backend routes to function:

| Method | Endpoint | Caller | Purpose |
|---|---|---|---|
| `POST` | `/api/predict` | `DementiaAssessment.jsx` | Runs the clinical intake form through the ML risk model |
| `POST` | `/api/oled-message` | `OledMessagePanel.jsx` | Queues a message for the wearable's OLED screen |
| `GET` | `/api/oled-message/latest` | ESP32 firmware (planned) | ESP32 polls for the latest queued OLED message |

---

## Machine Learning Integration

The **Risk Assessment** tab (`DementiaAssessment.jsx`) collects a 31-field clinical intake — demographics, lifestyle, medical history, vitals/labs and cognitive/functional scores — and submits it as a flattened, all-numeric JSON body to `POST {VITE_API_BASE_URL}/api/predict`:

```json
{
  "Age": 72, "Gender": 1, "Ethnicity": 0, "EducationLevel": 2, "BMI": 26.5,
  "Smoking": 0, "AlcoholConsumption": 0.2, "PhysicalActivity": 0.6,
  "DietQuality": 0.7, "SleepQuality": 0.65,
  "FamilyHistoryAlzheimers": 1, "CardiovascularDisease": 0, "Diabetes": 0,
  "Depression": 0, "HeadInjury": 0, "Hypertension": 1,
  "SystolicBP": 130, "DiastolicBP": 80, "CholesterolTotal": 200,
  "CholesterolLDL": 120, "CholesterolHDL": 55, "CholesterolTriglycerides": 150,
  "MMSE": 27, "FunctionalAssessment": 0.8, "ADL": 0.85,
  "MemoryComplaints": 0, "BehavioralProblems": 0, "Confusion": 0,
  "Disorientation": 0, "PersonalityChanges": 0,
  "DifficultyCompletingTasks": 0, "Forgetfulness": 1
}
```

Expected response shape:

```json
{
  "hasDementia": false,
  "confidence": 92.4,
  "dementiaProb": 12.1,
  "noDementiaProb": 87.9
}
```

The model that serves this endpoint is developed and versioned in a **separate repository** and is intentionally excluded from this codebase. To integrate it, stand up an inference service (or add a route in this backend) that implements the contract above and point `VITE_API_BASE_URL` at it.

---

## Testing the Pipeline

Send a sample reading without any hardware attached:

```bash
curl -X POST http://localhost:5000/api/sensor-data \
  -H "Content-Type: application/json" \
  -d '{
    "bpm": 78, "spo2": 97,
    "ax": 0.12, "ay": -0.04, "az": 9.81,
    "gx": 0.5, "gy": 0.1, "gz": -0.2,
    "mpuTemp": 31.4,
    "latitude": 19.076, "longitude": 72.8777,
    "satellites": 6, "gpsChars": 1560,
    "gpsFixStatus": "FIX",
    "deviceTime": "2026-05-17T10:00:00Z"
  }'
```

Then confirm it landed:

```bash
curl http://localhost:5000/api/latest
```

The Overview tab should update within a second via the Socket.IO push.

**Recommended order:** start backend → send curl payload → open frontend and confirm live data → flash ESP32 with the correct WiFi/IP → watch Serial Monitor → confirm live dashboard updates from the real device.

---

## Troubleshooting

| Symptom | Checks |
|---|---|
| ESP32 won't connect to WiFi | Correct SSID/password; use 2.4 GHz (many ESP32 boards don't support 5 GHz); keep device near router; disable hotspot power-saving |
| ESP32 POST fails | Backend running; ESP32 and laptop on the same WiFi; `SERVER_URL` uses the laptop's LAN IP, never `localhost`; allow Node.js through the Windows Firewall on port 5000 |
| Dashboard shows "Offline" | No packet in the last 5s — check ESP32 Serial Monitor, backend logs, browser console, and `GET /api/latest` |
| GPS has no fix | First fix can take several minutes; place the antenna facing the sky / near a window; `gpsChars` should keep increasing if NMEA data is arriving |
| MAX30100 reads 0 | Finger placed firmly and still on the sensor; stable power supply; ensure `pox.update()` runs every loop iteration |
| CORS errors | Backend already enables CORS for `FRONTEND_ORIGIN` — make sure it matches the frontend's actual URL |
| Backend can't open the serial port | Close the Arduino Serial Monitor/Plotter (only one process can hold the COM port); verify `SERIAL_PORT` in `.env` matches Device Manager |

---

## Roadmap

- [ ] Implement `POST /api/predict`, `POST /api/oled-message` and `GET /api/oled-message/latest` in the backend (or wire to the separate ML repository)
- [ ] Persist telemetry history (currently only the latest reading is kept in memory) to power the Patient History tab
- [ ] Add authentication for the clinician-facing dashboard
- [ ] Fix `MotionCard.jsx` / `PatientHistory.jsx`, which currently render duplicated OLED-panel markup instead of their intended views

---

## License

No license has been specified for this project yet. Add a `LICENSE` file before distributing or open-sourcing it publicly.
