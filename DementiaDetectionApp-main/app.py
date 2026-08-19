"""
Flask Backend for Clinical Dementia Risk Assessment
Medical-Grade ML Model API
"""

import sys

# Windows terminals often default stdout/stderr to a legacy codepage
# (e.g. cp1252) that cannot encode the emoji used in the log/banner
# output below, which crashes the process before app.run() is reached.
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")

from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import numpy as np
import pandas as pd
import logging
import os
from datetime import datetime
import json

class NumpyEncoder(json.JSONEncoder):
    """Custom JSON encoder for NumPy types"""
    def default(self, obj):
        if isinstance(obj, (np.floating, np.integer)):
            return float(obj)
        return super().default(obj)

# Initialize Flask app
app = Flask(__name__)
CORS(app)  # Enable CORS for React frontend

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ============================================================================
# LOAD TRAINED MODEL AND SCALER
# ============================================================================

try:
    model = pickle.load(open('dementia_model_clinical.pkl', 'rb'))
    scaler = pickle.load(open('scaler_clinical.pkl', 'rb'))
    logger.info("✓ Model and scaler loaded successfully")
except FileNotFoundError as e:
    logger.error(f"❌ Model files not found: {e}")
    raise
except Exception as e:
    logger.error(f"❌ Error loading model: {e}")
    raise

# ============================================================================
# FEATURE CONFIGURATION
# ============================================================================

# Exact feature order as during training (CRITICAL - DO NOT CHANGE ORDER)
REQUIRED_FEATURE_ORDER = [
    'Age', 'Gender', 'Ethnicity', 'EducationLevel', 'BMI',
    'Smoking', 'AlcoholConsumption', 'PhysicalActivity', 'DietQuality', 'SleepQuality',
    'FamilyHistoryAlzheimers', 'CardiovascularDisease', 'Diabetes', 'Depression', 'HeadInjury', 'Hypertension',
    'SystolicBP', 'DiastolicBP', 'CholesterolTotal', 'CholesterolLDL', 'CholesterolHDL', 'CholesterolTriglycerides',
    'MMSE', 'FunctionalAssessment', 'MemoryComplaints', 'BehavioralProblems', 'ADL', 'Confusion', 'Disorientation',
    'PersonalityChanges', 'DifficultyCompletingTasks', 'Forgetfulness'
]

# ============================================================================
# CLINICAL FEATURE ENGINEERING
# ============================================================================

def engineer_clinical_features(X):
    """
    Create clinically meaningful derived features based on 2024 Lancet Commission
    and clinical research guidelines.
    
    Args:
        X (pd.DataFrame): Input features in standard order
        
    Returns:
        pd.DataFrame: Original + engineered features (42 total)
    """
    X_eng = X.copy()
    
    # 1. Cardiovascular Risk Score (0-1)
    X_eng['CardiovascularRisk'] = (
        (X['SystolicBP'] > 140).astype(int) +
        (X['DiastolicBP'] > 90).astype(int) +
        (X['CholesterolLDL'] > 160).astype(int) +
        X['Hypertension'] +
        X['CardiovascularDisease']
    ) / 5.0
    
    # 2. Metabolic Risk Score (0-1)
    X_eng['MetabolicRisk'] = (
        (X['BMI'] > 30).astype(int) +
        (X['BMI'] < 18.5).astype(int) +
        X['Diabetes'] +
        (X['CholesterolTotal'] > 240).astype(int)
    ) / 4.0
    
    # 3. Lifestyle Risk Score (0-1)
    X_eng['LifestyleRisk'] = (
        X['Smoking'] +
        (1 - X['PhysicalActivity']) +
        (1 - X['DietQuality']) +
        (1 - X['SleepQuality']) +
        X['AlcoholConsumption']
    ) / 5.0
    
    # 4. Cognitive Decline Indicator based on MMSE
    X_eng['CognitiveDeclineScore'] = np.where(
        X['MMSE'] >= 24, 0,        # Normal
        np.where(X['MMSE'] >= 18, 0.5, 1.0)  # Mild/Severe
    )
    
    # 5. Neuropsychiatric Symptom Burden (0-1)
    X_eng['NeuropsychSymptoms'] = (
        X['MemoryComplaints'] +
        X['BehavioralProblems'] +
        X['Confusion'] +
        X['Disorientation'] +
        X['PersonalityChanges'] +
        X['DifficultyCompletingTasks'] +
        X['Forgetfulness']
    ) / 7.0
    
    # 6. Functional Impairment Composite
    X_eng['FunctionalImpairment'] = (X['ADL'] + X['FunctionalAssessment']) / 2.0
    
    # 7. Genetic & Neurological Risk
    X_eng['NeuroGeneticRisk'] = (
        X['FamilyHistoryAlzheimers'] +
        X['HeadInjury'] +
        X['Depression']
    ) / 3.0
    
    # 8. Pulse Pressure (predictor of vascular dementia)
    X_eng['PulsePressure'] = X['SystolicBP'] - X['DiastolicBP']
    
    # 9. Cholesterol Ratio (HDL/LDL - protective when high)
    X_eng['CholesterolRatio'] = X['CholesterolHDL'] / (X['CholesterolLDL'] + 1)
    
    # 10. Age Risk Category (exponential increase after 65)
    X_eng['AgeRiskCategory'] = np.where(
        X['Age'] < 60, 0,
        np.where(X['Age'] < 75, 1, 2)
    )
    
    return X_eng

# ============================================================================
# INPUT VALIDATION
# ============================================================================

def validate_input(data):
    """
    Validate incoming data from frontend
    
    Args:
        data (dict): JSON data from frontend
        
    Returns:
        tuple: (is_valid: bool, error_message: str or None)
    """
    # Check for missing features
    missing_features = [f for f in REQUIRED_FEATURE_ORDER if f not in data]
    if missing_features:
        return False, f"Missing required fields: {', '.join(missing_features)}"
    
    # Check for valid numeric values
    for feature in REQUIRED_FEATURE_ORDER:
        try:
            float(data[feature])
        except (ValueError, TypeError):
            return False, f"Invalid value for {feature}: must be numeric"
    
    return True, None

# ============================================================================
# API ENDPOINTS
# ============================================================================

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'model_loaded': model is not None,
        'scaler_loaded': scaler is not None,
        'timestamp': datetime.now().isoformat()
    })

@app.route('/api/predict', methods=['POST'])
def predict():
    """
    Main prediction endpoint for dementia risk assessment
    
    Expected Input (JSON):
        All 32 clinical features in any order
        
    Returns (JSON):
        - prediction: int (0 or 1)
        - hasDementia: bool
        - dementiaProb: float (0-100)
        - noDementiaProb: float (0-100)
        - confidence: float (0-100)
    """
    try:
        # 1. Get JSON data from request
        data = request.get_json()
        
        if not data:
            return jsonify({'error': 'No data provided'}), 400
        
        # 2. Validate input
        is_valid, error_msg = validate_input(data)
        if not is_valid:
            logger.warning(f"Invalid input: {error_msg}")
            return jsonify({'error': error_msg}), 400
        
        # 3. Create DataFrame from input
        input_df = pd.DataFrame([data])
        
        # 4. Convert all columns to numeric (handle string inputs from frontend)
        for col in input_df.columns:
            input_df[col] = pd.to_numeric(input_df[col], errors='coerce')
        
        # 5. Check for NaN values after conversion
        if input_df.isnull().any().any():
            nan_cols = input_df.columns[input_df.isnull().any()].tolist()
            return jsonify({'error': f'Invalid numeric values in: {", ".join(nan_cols)}'}), 400
        
        # 6. CRITICAL: Reorder columns to match training order
        input_df = input_df[REQUIRED_FEATURE_ORDER]
        
        # 7. Apply clinical feature engineering (32 → 42 features)
        input_features = engineer_clinical_features(input_df)
        
        # 8. Scale features using trained scaler
        scaled_features = scaler.transform(input_features)
        
        # 9. Make prediction
        prediction = model.predict(scaled_features)[0]
        probabilities = model.predict_proba(scaled_features)[0]
        
        # 10. Calculate result metrics
        dementia_prob = float(probabilities[1]) * 100
        no_dementia_prob = float(probabilities[0]) * 100
        confidence = dementia_prob if prediction == 1 else no_dementia_prob
        
        # 11. Prepare response
        result = {
            'prediction': int(prediction),
            'hasDementia': bool(prediction == 1),
            'dementiaProb': round(float(dementia_prob), 2),
            'noDementiaProb': round(float(no_dementia_prob), 2),
            'confidence': round(float(confidence), 2),
            'timestamp': datetime.now().isoformat()
        }
        
        logger.info(f"Prediction successful: {result['hasDementia']} (confidence: {result['confidence']}%)")
        
        return jsonify(result), 200
        
    except Exception as e:
        logger.error(f"Prediction error: {str(e)}", exc_info=True)
        return jsonify({
            'error': f'Internal server error: {str(e)}',
            'timestamp': datetime.now().isoformat()
        }), 500

@app.route('/api/model-info', methods=['GET'])
def model_info():
    """
    Return information about the loaded model
    """
    try:
        return jsonify({
            'model_type': 'XGBoost Classifier',
            'accuracy': 0.9465,
            'auc_roc': 0.9433,
            'sensitivity': 0.9276,
            'specificity': 0.9568,
            'features_required': len(REQUIRED_FEATURE_ORDER),
            'feature_list': REQUIRED_FEATURE_ORDER,
            'version': '1.0.0',
            'training_date': '2024-10-27'
        }), 200
    except Exception as e:
        return jsonify({'error': str(e)}), 500

# ============================================================================
# ERROR HANDLERS
# ============================================================================

@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Endpoint not found'}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': 'Internal server error'}), 500

# ============================================================================
# RUN APPLICATION
# ============================================================================

if __name__ == '__main__':
    # NOTE: port defaults to 8000, NOT 5000 - the Node/Express backend
    # (esp32_health_gps_dashboard/backend) already listens on 5000 and
    # proxies POST /api/predict here. Running both on 5000 would collide.
    host = os.environ.get('ML_HOST', '127.0.0.1')
    port = int(os.environ.get('ML_PORT', 8000))

    print("\n" + "="*70)
    print("🧠 DEMENTIA RISK ASSESSMENT API")
    print("Medical-Grade ML Model Backend")
    print("="*70)
    print(f"✓ Model loaded: XGBoost Classifier")
    print(f"✓ Accuracy: 94.65% | AUC-ROC: 0.943 | Sensitivity: 92.76%")
    print(f"✓ Features required: {len(REQUIRED_FEATURE_ORDER)}")
    print(f"\n🌐 Server starting on http://{host}:{port}")
    print(f"📡 Endpoints:")
    print(f"   • POST /api/predict - Make predictions")
    print(f"   • GET  /api/health - Health check")
    print(f"   • GET  /api/model-info - Model information")
    print("="*70 + "\n")

    # Run Flask development server
    # For production, use: gunicorn -w 4 -b 0.0.0.0:8000 app:app
    app.run(
        debug=True,
        host=host,
        port=port,
        threaded=True,
        use_reloader=False
    )
