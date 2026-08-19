#include <Wire.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <TinyGPSPlus.h>
#include <MAX30100_PulseOximeter.h>
#include <Adafruit_GFX.h>
#include <Adafruit_SSD1306.h>

// ===================== USER CONFIG =====================
const char* WIFI_SSID = "YOUR_WIFI_NAME";
const char* WIFI_PASSWORD = "YOUR_WIFI_PASSWORD";

// IMPORTANT: Use your laptop IP. Do not use localhost here.
// Example: http://192.168.1.10:5000/api/sensor-data
const char* SERVER_URL = "http://YOUR_LAPTOP_IP:5000/api/sensor-data";
// =======================================================

// I2C Bus 1: OLED + MAX30100
#define I2C_MAIN_SDA 21
#define I2C_MAIN_SCL 22

// I2C Bus 2: MPU6050 raw I2C
#define I2C_MPU_SDA 25
#define I2C_MPU_SCL 26
#define MPU_ADDR 0x68

// GPS UART
#define GPS_RX_PIN 16
#define GPS_TX_PIN 17
#define GPS_BAUD 9600

#define SCREEN_WIDTH 128
#define SCREEN_HEIGHT 64
#define OLED_RESET -1

TwoWire I2C_MPU = TwoWire(1);
Adafruit_SSD1306 display(SCREEN_WIDTH, SCREEN_HEIGHT, &Wire, OLED_RESET);
PulseOximeter pox;
TinyGPSPlus gps;
HardwareSerial GPSSerial(2);

float bpm = 0;
float spo2 = 0;
float ax = 0;
float ay = 0;
float az = 0;
float gx = 0;
float gy = 0;
float gz = 0;
float mpuTemp = 0;

double latitude = 0;
double longitude = 0;
int satellites = 0;
unsigned long gpsChars = 0;
String gpsFixStatus = "NO_FIX";

// Peripheral health, reported to the dashboard so the Signal Quality tab can
// flag a module that failed to initialize or stopped responding.
bool oledOk = false;
bool maxOk = false;
bool mpuOk = false;
bool gpsOk = false;

unsigned long lastSendMs = 0;
unsigned long lastOledMs = 0;
unsigned long lastMpuMs = 0;

const unsigned long SEND_INTERVAL_MS = 2000;
const unsigned long OLED_INTERVAL_MS = 700;
const unsigned long MPU_INTERVAL_MS = 200;

// A NEO-6M streams NMEA continuously even without a fix, so a gap this long
// means the module is unplugged or dead rather than merely still searching.
const unsigned long GPS_SILENCE_TIMEOUT_MS = 5000;

unsigned long lastGpsCharCount = 0;
unsigned long lastGpsDataMs = 0;

void onBeatDetected() {
  Serial.println("Beat detected");
}

void writeMpuRegister(uint8_t reg, uint8_t value) {
  I2C_MPU.beginTransmission(MPU_ADDR);
  I2C_MPU.write(reg);
  I2C_MPU.write(value);
  I2C_MPU.endTransmission(true);
}

int16_t readMpuWord(uint8_t reg) {
  I2C_MPU.beginTransmission(MPU_ADDR);
  I2C_MPU.write(reg);
  I2C_MPU.endTransmission(false);
  I2C_MPU.requestFrom(MPU_ADDR, (uint8_t)2, (uint8_t)true);

  if (I2C_MPU.available() < 2) return 0;

  int16_t high = I2C_MPU.read();
  int16_t low = I2C_MPU.read();
  return (high << 8) | low;
}

bool initMpuRaw() {
  I2C_MPU.begin(I2C_MPU_SDA, I2C_MPU_SCL, 100000);
  delay(100);

  I2C_MPU.beginTransmission(MPU_ADDR);
  byte error = I2C_MPU.endTransmission();

  if (error != 0) {
    Serial.println("MPU6050 not found on I2C bus 2");
    return false;
  }

  // Wake up MPU6050
  writeMpuRegister(0x6B, 0x00);
  delay(100);

  // Accelerometer range +/-2g
  writeMpuRegister(0x1C, 0x00);

  // Gyroscope range +/-250 deg/s
  writeMpuRegister(0x1B, 0x00);

  Serial.println("MPU6050 initialized using raw I2C");
  return true;
}

void readMpuRaw() {
  int16_t rawAx = readMpuWord(0x3B);
  int16_t rawAy = readMpuWord(0x3D);
  int16_t rawAz = readMpuWord(0x3F);
  int16_t rawTemp = readMpuWord(0x41);
  int16_t rawGx = readMpuWord(0x43);
  int16_t rawGy = readMpuWord(0x45);
  int16_t rawGz = readMpuWord(0x47);

  // +/-2g scale: 16384 LSB/g. Multiply by 9.80665 to convert g to m/s^2.
  ax = (rawAx / 16384.0) * 9.80665;
  ay = (rawAy / 16384.0) * 9.80665;
  az = (rawAz / 16384.0) * 9.80665;

  // +/-250 deg/s scale: 131 LSB per deg/s.
  gx = rawGx / 131.0;
  gy = rawGy / 131.0;
  gz = rawGz / 131.0;

  // MPU6050 temperature formula.
  mpuTemp = (rawTemp / 340.0) + 36.53;
}

void connectWiFi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

  Serial.print("Connecting to WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println();
  Serial.print("WiFi connected. ESP32 IP: ");
  Serial.println(WiFi.localIP());
}

void updateGps() {
  while (GPSSerial.available() > 0) {
    gps.encode(GPSSerial.read());
  }

  gpsChars = gps.charsProcessed();
  satellites = gps.satellites.isValid() ? gps.satellites.value() : 0;

  if (gpsChars > lastGpsCharCount) {
    lastGpsCharCount = gpsChars;
    lastGpsDataMs = millis();
  }

  gpsOk = lastGpsDataMs > 0 && (millis() - lastGpsDataMs) < GPS_SILENCE_TIMEOUT_MS;

  if (gps.location.isValid()) {
    latitude = gps.location.lat();
    longitude = gps.location.lng();
    gpsFixStatus = "FIX";
  } else {
    gpsFixStatus = "NO_FIX";
  }
}

String buildDeviceTime() {
  if (gps.date.isValid() && gps.time.isValid()) {
    char buffer[32];
    snprintf(
      buffer,
      sizeof(buffer),
      "%04d-%02d-%02dT%02d:%02d:%02dZ",
      gps.date.year(),
      gps.date.month(),
      gps.date.day(),
      gps.time.hour(),
      gps.time.minute(),
      gps.time.second()
    );
    return String(buffer);
  }

  return String("");
}

void sendDataToBackend() {
  if (WiFi.status() != WL_CONNECTED) {
    Serial.println("WiFi disconnected. Reconnecting...");
    WiFi.reconnect();
    return;
  }

  HTTPClient http;
  http.begin(SERVER_URL);
  http.addHeader("Content-Type", "application/json");

  StaticJsonDocument<768> doc;
  doc["bpm"] = bpm;
  doc["spo2"] = spo2;
  doc["ax"] = ax;
  doc["ay"] = ay;
  doc["az"] = az;
  doc["gx"] = gx;
  doc["gy"] = gy;
  doc["gz"] = gz;
  doc["mpuTemp"] = mpuTemp;
  doc["latitude"] = latitude;
  doc["longitude"] = longitude;
  doc["satellites"] = satellites;
  doc["gpsChars"] = gpsChars;
  doc["gpsFixStatus"] = gpsFixStatus;

  doc["oledOk"] = oledOk;
  doc["maxOk"] = maxOk;
  doc["mpuOk"] = mpuOk;
  doc["gpsOk"] = gpsOk;
  doc["source"] = "ESP32_WIFI";

  String deviceTime = buildDeviceTime();
  if (deviceTime.length() > 0) {
    doc["deviceTime"] = deviceTime;
  }

  String payload;
  serializeJson(doc, payload);

  int httpResponseCode = http.POST(payload);

  Serial.print("POST code: ");
  Serial.println(httpResponseCode);
  Serial.println(payload);

  if (httpResponseCode <= 0) {
    Serial.print("POST failed: ");
    Serial.println(http.errorToString(httpResponseCode));
  }

  http.end();
}

void updateOled() {
  if (!oledOk) return;

  display.clearDisplay();
  display.setTextColor(SSD1306_WHITE);
  display.setTextSize(1);

  display.setCursor(0, 0);
  display.print("ESP32 Health GPS");

  display.setCursor(0, 12);
  display.print("BPM:");
  display.print(bpm, 0);
  display.print(" SpO2:");
  display.print(spo2, 0);

  display.setCursor(0, 24);
  display.print("AX:");
  display.print(ax, 1);
  display.print(" AY:");
  display.print(ay, 1);

  display.setCursor(0, 36);
  display.print("GPS:");
  display.print(gpsFixStatus);
  display.print(" S:");
  display.print(satellites);

  display.setCursor(0, 48);
  if (WiFi.status() == WL_CONNECTED) {
    display.print("WiFi OK ");
  } else {
    display.print("WiFi OFF ");
  }
  display.print(WiFi.localIP());

  display.display();
}

void setup() {
  Serial.begin(115200);
  delay(1000);

  Serial.println("Starting ESP32 Health GPS Motion Project...");

  // Main I2C: OLED + MAX30100
  Wire.begin(I2C_MAIN_SDA, I2C_MAIN_SCL);
  Wire.setClock(100000);

  oledOk = display.begin(SSD1306_SWITCHCAPVCC, 0x3C);

  if (!oledOk) {
    Serial.println("OLED initialization failed");
  } else {
    display.clearDisplay();
    display.setTextColor(SSD1306_WHITE);
    display.setTextSize(1);
    display.setCursor(0, 0);
    display.println("Booting...");
    display.display();
  }

  maxOk = pox.begin();

  if (!maxOk) {
    Serial.println("MAX30100 initialization failed");
  } else {
    Serial.println("MAX30100 initialized");
    pox.setIRLedCurrent(MAX30100_LED_CURR_7_6MA);
    pox.setOnBeatDetectedCallback(onBeatDetected);
  }

  mpuOk = initMpuRaw();

  GPSSerial.begin(GPS_BAUD, SERIAL_8N1, GPS_RX_PIN, GPS_TX_PIN);
  Serial.println("GPS UART started");

  connectWiFi();
}

void loop() {
  // MAX30100 requires frequent updates. Keep this at the top of loop.
  pox.update();

  updateGps();

  unsigned long now = millis();

  if (now - lastMpuMs >= MPU_INTERVAL_MS) {
    lastMpuMs = now;
    readMpuRaw();

    bpm = pox.getHeartRate();
    spo2 = pox.getSpO2();
  }

  if (now - lastOledMs >= OLED_INTERVAL_MS) {
    lastOledMs = now;
    updateOled();
  }

  if (now - lastSendMs >= SEND_INTERVAL_MS) {
    lastSendMs = now;
    sendDataToBackend();
  }
}
