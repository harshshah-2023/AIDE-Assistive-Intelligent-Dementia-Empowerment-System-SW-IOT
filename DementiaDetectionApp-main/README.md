# Dementia Risk Assessment — ML Service

A standalone Flask JSON API that serves an XGBoost dementia-risk classifier. It is consumed by the [ESP32 Health, GPS & Motion Clinical Dashboard](../README.md)'s **Risk Assessment** tab, proxied through the Node backend's `POST /api/predict` — see that repository's README for the full system architecture and the request/response contract.

This service does not render any HTML itself (the `templates/` and `static/` folders are unused legacy assets from an earlier form-based prototype); it is a pure JSON API.

## Model

- **Algorithm:** `XGBClassifier`, selected as the best of four candidates (XGBoost, RandomForest, GradientBoosting, LogisticRegression) trained in `dementia_model_prod.py` on `symptom_dataset.csv`
- **Feature engineering:** 32 raw clinical fields are expanded to 42 features by `engineer_clinical_features()` (cardiovascular/metabolic/lifestyle risk scores, MMSE-derived cognitive decline score, pulse pressure, cholesterol ratio, age risk category, etc.), based on 2024 Lancet Commission dementia risk-factor guidance
- **Scaling:** `RobustScaler` (`scaler_clinical.pkl`)
- **Reported metrics** (`model_evaluation_results.json`): 94.65% accuracy · 0.943 AUC-ROC · 92.76% sensitivity · 95.68% specificity

`dementia_model.pkl` and `model_train.py` are an earlier iteration of the model/training script, kept for reference; the API only loads `dementia_model_clinical.pkl` and `scaler_clinical.pkl`.

## Run it

```bash
python -m venv .venv
.venv\Scripts\activate        # Windows; use `source .venv/bin/activate` on macOS/Linux
pip install -r requirements.txt
python app.py
```

Starts on `http://127.0.0.1:8000` (override with the `ML_HOST` / `ML_PORT` env vars). `requirements.txt` covers what's needed to **run** the API; retraining the model via `dementia_model_prod.py` additionally needs `imbalanced-learn`, `shap` and `lime`, which aren't pinned here.

## Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | `{ status, model_loaded, scaler_loaded, timestamp }` |
| `POST` | `/api/predict` | Body: all 32 fields in `REQUIRED_FEATURE_ORDER` (see `app.py`), any order, all numeric. Returns `{ prediction, hasDementia, dementiaProb, noDementiaProb, confidence, timestamp }` |
| `GET` | `/api/model-info` | Model type, metrics, feature list, version |

```bash
curl http://127.0.0.1:8000/api/health
```

## Known warnings

- **`InconsistentVersionWarning`** at startup — the pickled model/scaler were exported under an older scikit-learn/XGBoost version than what's installed in `.venv`. Predictions still work; re-export the `.pkl` files under the current library versions to clear it.
- On Windows, `app.py` reconfigures stdout/stderr to UTF-8 at import time — without that, the emoji in the startup banner crash the process with a `UnicodeEncodeError` under the default `cp1252` console codepage.
