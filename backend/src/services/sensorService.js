let latestReading = null;

const numericFields = [
  "bpm",
  "spo2",
  "ax",
  "ay",
  "az",
  "gx",
  "gy",
  "gz",
  "mpuTemp",
  "latitude",
  "longitude",
  "satellites",
  "gpsChars",
];

function toNumberOrNull(value) {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function validatePayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return "Payload must be a JSON object";
  }

  const hasAnyUsefulField = numericFields.some((field) => payload[field] !== undefined) || payload.gpsFixStatus !== undefined;

  if (!hasAnyUsefulField) {
    return "Payload does not contain sensor fields";
  }

  return null;
}

function saveReading(payload) {
  const validationError = validatePayload(payload);

  if (validationError) {
    return { success: false, message: validationError };
  }

  const reading = {
    bpm: toNumberOrNull(payload.bpm),
    spo2: toNumberOrNull(payload.spo2),
    ax: toNumberOrNull(payload.ax),
    ay: toNumberOrNull(payload.ay),
    az: toNumberOrNull(payload.az),
    gx: toNumberOrNull(payload.gx),
    gy: toNumberOrNull(payload.gy),
    gz: toNumberOrNull(payload.gz),
    mpuTemp: toNumberOrNull(payload.mpuTemp),
    latitude: toNumberOrNull(payload.latitude),
    longitude: toNumberOrNull(payload.longitude),
    satellites: toNumberOrNull(payload.satellites),
    gpsChars: toNumberOrNull(payload.gpsChars),
    gpsFixStatus: typeof payload.gpsFixStatus === "string" ? payload.gpsFixStatus : "UNKNOWN",
    deviceTime: payload.deviceTime || payload.timestamp || null,
    serverReceivedAt: new Date().toISOString(),
  };

  latestReading = reading;

  return { success: true, data: reading };
}

function getLatestReading() {
  return latestReading;
}

module.exports = {
  saveReading,
  getLatestReading,
};
