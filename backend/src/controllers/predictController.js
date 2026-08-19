const ML_SERVICE_URL = process.env.ML_SERVICE_URL || "http://localhost:8000";
const ML_PREDICT_PATH = process.env.ML_PREDICT_PATH || "/api/predict";
const ML_TIMEOUT_MS = Number(process.env.ML_TIMEOUT_MS || 10000);

async function predictDementiaRisk(req, res) {
  const targetUrl = `${ML_SERVICE_URL.replace(/\/$/, "")}${ML_PREDICT_PATH}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), ML_TIMEOUT_MS);

  try {
    const response = await fetch(targetUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req.body),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return res.status(response.status).json({
        success: false,
        error: data.error || "ML service returned an error",
      });
    }

    return res.json(data);
  } catch (error) {
    const timedOut = error.name === "AbortError";
    console.error(`ML service request to ${targetUrl} failed:`, error.message);

    return res.status(502).json({
      success: false,
      error: timedOut
        ? `ML service at ${targetUrl} timed out after ${ML_TIMEOUT_MS}ms`
        : `Could not reach ML service at ${targetUrl}. Is it running?`,
    });
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  predictDementiaRisk,
};
