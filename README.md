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

## Demo

<p align="center">
  <img src="docs/media/dashboard-overview.jpg" alt="Clinical dashboard overview showing live heart rate, SpO2, movement and GPS telemetry" width="100%">
</p>

<p align="center">
  <em>The clinician console with a live ESP32 stream — vitals, movement resultants, GPS fix and signal-confidence bars, pushed over Socket.IO.</em>
</p>

<p align="center">
  <img src="docs/media/oled-live-demo.gif" alt="ESP32 OLED display showing live MAX30100 heart rate and SpO2 readings" width="260">
</p>

<p align="center">
  <em>The other end of the pipeline — the wearable's 0.96" OLED as the MAX30100 acquires a fingertip and reports BPM and SpO₂.</em>
</p>

---

## Table of Contents

- [Demo](#demo)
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
- [Contributors](#contributors)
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

    subgraph ML["ML Service (DementiaDetectionApp-main, run separately)"]
        PRED["Flask API\nPOST /api/predict\nXGBoost model + RobustScaler"]
    end

    FW -- "WiFi HTTP POST" --> HTTP
    FW -- "USB / Serial JSON" --> SER
    SOCK -- "WebSocket push" --> SOCKC
    UI -- "GET /api/latest (initial load)" --> HTTP
    UI -- "Patient risk form" --> HTTP
    HTTP -- "proxied POST /api/predict" --> PRED
```

The backend accepts telemetry from **either** transport at the same time: the ESP32 firmware currently sends over WiFi (`HTTPClient.POST`) to `/api/sensor-data`, while the backend also listens on a configurable COM port for line-delimited JSON — useful when the device is tethered over USB during development or WiFi is unavailable. Both paths converge on the same `sensorService`, so the frontend never needs to know which transport delivered a given reading.

The frontend never talks to the ML service directly — it only ever calls the Node backend's `/api/predict`, which proxies the request to the Flask service (`ML_SERVICE_URL`/`ML_PREDICT_PATH`) and forwards the response back unchanged. This keeps CORS, timeouts and error handling in one place.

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
├── DementiaDetectionApp-main/     Flask ML service (run as its own process, port 8000)
│   ├── app.py                     JSON API: /api/predict, /api/health, /api/model-info
│   ├── dementia_model_clinical.pkl  Trained XGBoost classifier (94.65% accuracy)
│   ├── scaler_clinical.pkl        RobustScaler fit on the 42 engineered features
│   ├── dementia_model_prod.py     Training pipeline that produced the .pkl files above
│   ├── model_evaluation_results.json  Metrics for the trained model
│   └── requirements.txt
│
└── README.md
```

> **Note:** `DementiaDetectionApp-main/` is a standalone Flask service, not part of the Node/React app — it must be started as its own process (see [Getting Started](#getting-started)). The Node backend only knows how to reach it as an HTTP peer via `ML_SERVICE_URL`.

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

### Screens

<table>
  <tr>
    <td width="50%"><img src="docs/media/dashboard-signal-quality.jpg" alt="Signal Quality tab" width="100%"></td>
    <td width="50%"><img src="docs/media/dashboard-mobility.jpg" alt="Mobility tab" width="100%"></td>
  </tr>
  <tr>
    <td><em><b>Signal Quality</b> — per-channel confidence scores, peripheral health flags and a raw-to-meaning interpretation table.</em></td>
    <td><em><b>Mobility</b> — acceleration/gyroscope resultants, estimated posture tilt and per-axis distribution bars.</em></td>
  </tr>
  <tr>
    <td><img src="docs/media/dashboard-pipeline.jpg" alt="Data Pipeline tab" width="100%"></td>
    <td><img src="docs/media/dashboard-oled-control.jpg" alt="OLED Control tab" width="100%"></td>
  </tr>
  <tr>
    <td><em><b>Data Pipeline</b> — the live path from firmware to UI, stage by stage, with runtime diagnostics.</em></td>
    <td><em><b>OLED Control</b> — compose a priority-tagged message for the wearable, with a preview of the 0.96" display.</em></td>
  </tr>
  <tr>
    <td><img src="docs/media/dashboard-patient-history.jpg" alt="Patient History tab" width="100%"></td>
    <td><img src="docs/media/dashboard-telemetry-logs.jpg" alt="Telemetry Logs tab" width="100%"></td>
  </tr>
  <tr>
    <td><em><b>Patient History</b> — a rolling session log of the last 50 packets, newest first.</em></td>
    <td><em><b>Telemetry Logs</b> — the raw JSON packet beside the frontend's derived view-model.</em></td>
  </tr>
  <tr>
    <td><img src="docs/media/dashboard-risk-assessment-form.jpg" alt="Risk Assessment intake form" width="100%"></td>
    <td><img src="docs/media/dashboard-risk-assessment-result.jpg" alt="Risk Assessment result" width="100%"></td>
  </tr>
  <tr>
    <td><em><b>Risk Assessment</b> — the 32-field clinical intake, split into five guided sections.</em></td>
    <td><em><b>Risk Assessment result</b> — live output from the XGBoost model, with probabilities and a clinical risk band.</em></td>
  </tr>
</table>

---

## Hardware

### Assembled Prototype

<table>
  <tr>
    <td width="50%"><img src="docs/media/hardware-breadboard-overview.jpg" alt="Full breadboard build with ESP32 and all four peripherals wired" width="100%"></td>
    <td width="50%"><img src="docs/media/hardware-esp32-mpu6050.jpg" alt="ESP32 DevKit on the breadboard next to the MPU6050 module" width="100%"></td>
  </tr>
  <tr>
    <td><em>Full build — ESP32 with the MAX30100, MPU6050, GPS and OLED on a shared breadboard.</em></td>
    <td><em>ESP32 DevKit powered up, with the MPU6050 on its dedicated second I2C bus (GPIO25/26).</em></td>
  </tr>
  <tr>
    <td><img src="docs/media/hardware-oled-max30100.jpg" alt="MAX30100 pulse oximeter and OLED display showing live MPU raw data" width="100%"></td>
    <td valign="top"><br><em>The MAX30100 (IR LED lit) alongside the OLED rendering live MPU raw data — accelerometer axes and sensor temperature — straight from the firmware's <code>updateOled()</code> loop.</em></td>
  </tr>
</table>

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
- Python 3.10+ (for the ML service)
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

### 3. ML Service (Risk Assessment tab)

```bash
cd DementiaDetectionApp-main
python -m venv .venv
.venv\Scripts\activate        # Windows; use `source .venv/bin/activate` on macOS/Linux
pip install -r requirements.txt
python app.py
```

Runs at `http://localhost:8000`. Loads `dementia_model_clinical.pkl` (XGBoost) and `scaler_clinical.pkl` (RobustScaler) and serves `POST /api/predict`. The Node backend proxies to it — if this isn't running, the Risk Assessment tab still works but returns a clear "could not reach ML service" error instead of a raw 404. Override the port with the `ML_PORT` env var if 8000 is taken (and update `ML_SERVICE_URL` in `backend/.env` to match).

### 4. ESP32 Firmware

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
| `ML_SERVICE_URL` | `http://localhost:8000` | Base URL of the `DementiaDetectionApp-main` Flask service |
| `ML_PREDICT_PATH` | `/api/predict` | Path appended to `ML_SERVICE_URL` for the proxy request |
| `ML_TIMEOUT_MS` | `10000` | Abort the proxied request if the ML service doesn't respond in time |

**`DementiaDetectionApp-main` (process env, optional)**

| Variable | Default | Description |
|---|---|---|
| `ML_HOST` | `127.0.0.1` | Interface the Flask dev server binds to |
| `ML_PORT` | `8000` | Port the Flask dev server listens on — **must not be 5000**, that's the Node backend |

**`frontend` (Vite env)**

| Variable | Default | Description |
|---|---|---|
| `VITE_API_BASE_URL` | `http://localhost:5000` | Backend base URL used for REST calls and the Socket.IO connection |

---

## API Reference

### Implemented

| Method | Endpoint | Source | Description |
|---|---|---|---|
| `GET` | `/health` | `server.js` | Service liveness check |
| `POST` | `/api/sensor-data` | `sensorRoutes.js` | Ingest one telemetry reading from the ESP32 (WiFi transport) |
| `GET` | `/api/latest` | `sensorRoutes.js` | Fetch the most recent stored reading (used on dashboard load) |
| `POST` | `/api/predict` | `predictRoutes.js` | Proxies the clinical intake form to the ML service and returns its response verbatim |
| `POST` | `/api/oled-message` | `oledRoutes.js` | Store the latest message queued for the wearable's OLED screen |
| `GET` | `/api/oled-message/latest` | `oledRoutes.js` | ESP32 (or anyone) polls this for the latest queued OLED message |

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
  "oledOk": true, "maxOk": true, "mpuOk": true, "gpsOk": true,
  "source": "ESP32_WIFI",
  "deviceTime": "2026-05-17T10:00:00Z"
}
```

`oledOk` / `maxOk` / `mpuOk` / `gpsOk` are the firmware's peripheral health flags, shown on the dashboard's **Signal Quality** tab. The firmware sets the first three from each module's `begin()` result at boot; `gpsOk` tracks whether NMEA characters are still arriving (a NEO-6M streams continuously even without a fix, so a 5s silence means the module is unplugged rather than still searching). The backend also accepts `1`/`0` and `"true"`/`"false"`, and stores `null` when a flag is absent — an older payload without them renders as "Check" rather than a false "OK". `source` labels the transport and falls back to the serial reader's `transport` field.

### Not yet implemented

| Method | Endpoint | Caller | Purpose |
|---|---|---|---|
| — | ESP32 polling `GET /api/oled-message/latest` | ESP32 firmware | The route exists, but `esp32_health_gps_dashboard.ino` doesn't poll it yet — OLED remote messaging currently only works through the dashboard's own preview, not the physical display |

---

## Machine Learning Integration

The **Risk Assessment** tab (`DementiaAssessment.jsx`) collects a 32-field clinical intake — demographics, lifestyle, medical history, vitals/labs and cognitive/functional scores — and submits it as a flattened, all-numeric JSON body to `POST {VITE_API_BASE_URL}/api/predict`, which the Node backend proxies unchanged to the Flask ML service in `DementiaDetectionApp-main/`.

**Model:** an `XGBClassifier` trained in `dementia_model_prod.py` on `symptom_dataset.csv`, selected as the best of four candidates (XGBoost/RandomForest/GradientBoosting/LogisticRegression) by mean AUC-ROC + sensitivity. The 32 raw fields are expanded to 42 features by `engineer_clinical_features()` (cardiovascular/metabolic/lifestyle risk scores, MMSE-derived cognitive decline score, pulse pressure, etc.), scaled with a `RobustScaler`, and classified. Reported metrics (`model_evaluation_results.json`): **94.65% accuracy, 0.943 AUC-ROC, 92.76% sensitivity, 95.68% specificity**.

Request body:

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

Run the model with the [ML Service setup](#3-ml-service-risk-assessment-tab) above. If it isn't running, the tab still submits normally but surfaces a clear error (`Could not reach ML service at http://localhost:8000/api/predict. Is it running?`) instead of a silent failure.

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

Smoke-test the OLED message queue:

```bash
curl -X POST http://localhost:5000/api/oled-message \
  -H "Content-Type: application/json" \
  -d '{"message":"Patient Alert","priority":"WARNING","durationSeconds":10}'

curl http://localhost:5000/api/oled-message/latest
```

Smoke-test the ML proxy (with the Flask service from [step 3](#3-ml-service-risk-assessment-tab) running):

```bash
curl -X POST http://localhost:5000/api/predict \
  -H "Content-Type: application/json" \
  -d '{
    "Age":72,"Gender":1,"Ethnicity":0,"EducationLevel":2,"BMI":26.5,
    "Smoking":0,"AlcoholConsumption":0.2,"PhysicalActivity":0.6,"DietQuality":0.7,"SleepQuality":0.65,
    "FamilyHistoryAlzheimers":1,"CardiovascularDisease":0,"Diabetes":0,"Depression":0,"HeadInjury":0,"Hypertension":1,
    "SystolicBP":130,"DiastolicBP":80,"CholesterolTotal":200,"CholesterolLDL":120,"CholesterolHDL":55,"CholesterolTriglycerides":150,
    "MMSE":27,"FunctionalAssessment":0.8,"ADL":0.85,"MemoryComplaints":0,"BehavioralProblems":0,"Confusion":0,
    "Disorientation":0,"PersonalityChanges":0,"DifficultyCompletingTasks":0,"Forgetfulness":1
  }'
```

Expect a JSON body with `hasDementia`, `dementiaProb`, `noDementiaProb` and `confidence`.

**Recommended order:** start the ML service → start backend → start frontend → send curl payloads above → open the dashboard and confirm live data + a working Risk Assessment submission → flash ESP32 with the correct WiFi/IP → watch Serial Monitor → confirm live dashboard updates from the real device.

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
| Risk Assessment tab shows "Could not reach ML service" | The Flask app (`DementiaDetectionApp-main`) isn't running, or `ML_SERVICE_URL`/`ML_PORT` don't match — start it with `python app.py` and confirm `curl http://localhost:8000/api/health` returns `"model_loaded": true` |
| ML service crashes immediately on Windows with `UnicodeEncodeError` | Fixed by reconfiguring stdout/stderr to UTF-8 at the top of `app.py` — if you still hit this, your Python build predates `TextIOWrapper.reconfigure` (need 3.7+) |
| `ModuleNotFoundError: No module named 'xgboost'` when starting the ML service | `pip install -r requirements.txt` — `xgboost` is required to unpickle `dementia_model_clinical.pkl` |

---

## Roadmap

- [ ] Have the ESP32 firmware poll `GET /api/oled-message/latest` so OLED remote messaging reaches the physical display, not just the dashboard preview
- [ ] Persist telemetry history server-side (currently only the latest reading is kept in memory backend-side; `PatientHistory.jsx` accumulates its own client-side session buffer over the socket instead)
- [ ] Add authentication for the clinician-facing dashboard
- [ ] Re-export `dementia_model_clinical.pkl` under the currently-installed XGBoost/scikit-learn versions to clear the `InconsistentVersionWarning` / serialization warning logged at load time

---

## Contributors

Built as a two-person Software/Systems Engineering project:

- **Harsh Shah** — [@harshshah-2023](https://github.com/harshshah-2023)
- **Aditi Bhoir** — [@Aditibhoir](https://github.com/Aditibhoir)

---

## License

No license has been specified for this project yet. Add a `LICENSE` file before distributing or open-sourcing it publicly.
