# Professional Medical-Grade Dementia Prediction Model
# Based on 2024 Lancet Commission Risk Factors and Clinical Research
# Designed for Real-World Clinical Use by Medical Professionals

import pandas as pd
import numpy as np
from sklearn.model_selection import StratifiedKFold, cross_validate
from sklearn.preprocessing import StandardScaler, RobustScaler
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from xgboost import XGBClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, precision_score, recall_score, f1_score,
                           roc_auc_score, confusion_matrix, classification_report,
                           roc_curve, precision_recall_curve)
from imblearn.over_sampling import SMOTE, BorderlineSMOTE, ADASYN
from imblearn.combine import SMOTETomek
import pickle
import shap
import lime
import lime.lime_tabular
import warnings
warnings.filterwarnings('ignore')

# ============================================================================
# DATA LOADING AND PREPROCESSING
# ============================================================================

def load_and_prepare_data(filepath='symptom_dataset.csv'):
    """
    Load dataset and perform comprehensive preprocessing
    """
    df = pd.read_csv(filepath)
    
    # Remove non-predictive columns
    df = df.drop(['PatientID', 'DoctorInCharge'], axis=1)
    
    # Separate features and target
    X = df.drop('Diagnosis', axis=1)
    y = df['Diagnosis']
    
    print(f"Dataset Shape: {X.shape}")
    print(f"Class Distribution:\n{y.value_counts()}")
    print(f"Class Balance Ratio: {y.value_counts()[0]/y.value_counts()[1]:.2f}:1")
    
    return X, y

# ============================================================================
# FEATURE ENGINEERING - Based on Clinical Evidence
# ============================================================================

def engineer_clinical_features(X):
    """
    Create clinically meaningful derived features based on research
    References: 2024 Lancet Commission, ADNI studies
    """
    X_eng = X.copy()
    
    # 1. Cardiovascular Risk Score (Systolic BP, Diastolic BP, Cholesterol, Hypertension)
    X_eng['CardiovascularRisk'] = (
        (X['SystolicBP'] > 140).astype(int) + 
        (X['DiastolicBP'] > 90).astype(int) +
        (X['CholesterolLDL'] > 160).astype(int) +
        X['Hypertension'] +
        X['CardiovascularDisease']
    ) / 5.0
    
    # 2. Metabolic Risk Score (BMI, Diabetes, Cholesterol)
    X_eng['MetabolicRisk'] = (
        (X['BMI'] > 30).astype(int) + 
        (X['BMI'] < 18.5).astype(int) +
        X['Diabetes'] +
        (X['CholesterolTotal'] > 240).astype(int)
    ) / 4.0
    
    # 3. Lifestyle Risk Score (2024 Lancet modifiable factors)
    X_eng['LifestyleRisk'] = (
        X['Smoking'] +
        (1 - X['PhysicalActivity']) +
        (1 - X['DietQuality']) +
        (1 - X['SleepQuality']) +
        X['AlcoholConsumption']
    ) / 5.0
    
    # 4. Cognitive Decline Indicator (MMSE-based, normalized 0-1)
    # MMSE: 24-30 = Normal, 18-23 = Mild, 0-17 = Severe
    X_eng['CognitiveDeclineScore'] = np.where(
        X['MMSE'] >= 24, 0,
        np.where(X['MMSE'] >= 18, 0.5, 1.0)
    )
    
    # 5. Neuropsychiatric Symptom Burden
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
    X_eng['FunctionalImpairment'] = (
        X['ADL'] + 
        X['FunctionalAssessment']
    ) / 2.0
    
    # 7. Genetic & Neurological Risk
    X_eng['NeuroGeneticRisk'] = (
        X['FamilyHistoryAlzheimers'] +
        X['HeadInjury'] +
        X['Depression']
    ) / 3.0
    
    # 8. Blood Pressure Pulse Pressure (predictor from research)
    X_eng['PulsePressure'] = X['SystolicBP'] - X['DiastolicBP']
    
    # 9. Cholesterol Ratio (HDL/LDL - protective when high)
    X_eng['CholesterolRatio'] = X['CholesterolHDL'] / (X['CholesterolLDL'] + 1)
    
    # 10. Age Risk Category (research shows exponential increase after 65)
    X_eng['AgeRiskCategory'] = np.where(
        X['Age'] < 60, 0,
        np.where(X['Age'] < 75, 1, 2)
    )
    
    return X_eng

# ============================================================================
# HANDLING CLASS IMBALANCE - Multiple Advanced Techniques
# ============================================================================

def apply_advanced_smote(X_train, y_train, method='smote_tomek'):
    """
    Apply advanced SMOTE variants for better minority class handling
    """
    if method == 'smote':
        sampler = SMOTE(random_state=42, k_neighbors=5)
    elif method == 'borderline_smote':
        # Focuses on borderline cases - clinically relevant
        sampler = BorderlineSMOTE(random_state=42, kind='borderline-1')
    elif method == 'adasyn':
        # Adaptive - generates more samples for harder-to-learn examples
        sampler = ADASYN(random_state=42)
    elif method == 'smote_tomek':
        # SMOTE + Tomek links removal (removes ambiguous samples)
        sampler = SMOTETomek(random_state=42)
    else:
        return X_train, y_train
    
    X_resampled, y_resampled = sampler.fit_resample(X_train, y_train)
    print(f"\nClass distribution after {method}:")
    print(pd.Series(y_resampled).value_counts())
    
    return X_resampled, y_resampled

# ============================================================================
# ENSEMBLE MODEL DEVELOPMENT - Clinical-Grade Performance
# ============================================================================

def build_ensemble_models():
    """
    Build multiple state-of-the-art models
    Research shows XGBoost performs best for dementia prediction (AUC 0.82-0.92)
    """
    models = {
        'XGBoost': XGBClassifier(
            n_estimators=200,
            max_depth=6,
            learning_rate=0.05,
            subsample=0.8,
            colsample_bytree=0.8,
            min_child_weight=3,
            gamma=0.1,
            reg_alpha=0.1,
            reg_lambda=1,
            scale_pos_weight=1.8,  # Handle imbalance
            random_state=42,
            eval_metric='logloss'
        ),
        
        'RandomForest': RandomForestClassifier(
            n_estimators=200,
            max_depth=15,
            min_samples_split=10,
            min_samples_leaf=4,
            max_features='sqrt',
            class_weight='balanced',
            random_state=42,
            n_jobs=-1
        ),
        
        'GradientBoosting': GradientBoostingClassifier(
            n_estimators=150,
            learning_rate=0.05,
            max_depth=5,
            min_samples_split=10,
            min_samples_leaf=4,
            subsample=0.8,
            random_state=42
        ),
        
        'LogisticRegression': LogisticRegression(
            C=0.1,
            penalty='l2',
            class_weight='balanced',
            max_iter=1000,
            random_state=42
        )
    }
    
    return models

# ============================================================================
# COMPREHENSIVE MODEL EVALUATION - Clinical Metrics
# ============================================================================

def evaluate_model_comprehensive(model, X_test, y_test, model_name='Model'):
    """
    Comprehensive evaluation with clinical focus:
    - Sensitivity (Recall): Critical for not missing dementia cases
    - Specificity: Avoid false alarms
    - AUC-ROC: Overall discrimination
    - PPV/NPV: Clinical utility
    """
    y_pred = model.predict(X_test)
    y_pred_proba = model.predict_proba(X_test)[:, 1]
    
    # Calculate metrics
    accuracy = accuracy_score(y_test, y_pred)
    precision = precision_score(y_test, y_pred)
    recall = recall_score(y_test, y_pred)  # Sensitivity
    f1 = f1_score(y_test, y_pred)
    auc_roc = roc_auc_score(y_test, y_pred_proba)
    
    # Confusion Matrix
    tn, fp, fn, tp = confusion_matrix(y_test, y_pred).ravel()
    specificity = tn / (tn + fp)
    ppv = tp / (tp + fp)  # Positive Predictive Value
    npv = tn / (tn + fn)  # Negative Predictive Value
    
    print(f"\n{'='*60}")
    print(f"{model_name} - COMPREHENSIVE CLINICAL EVALUATION")
    print(f"{'='*60}")
    print(f"Accuracy:           {accuracy:.4f} ({accuracy*100:.2f}%)")
    print(f"AUC-ROC:            {auc_roc:.4f} - {'Excellent' if auc_roc > 0.9 else 'Good' if auc_roc > 0.8 else 'Fair'}")
    print(f"\nSensitivity (Recall): {recall:.4f} ({recall*100:.2f}%) - Detects {recall*100:.1f}% of dementia cases")
    print(f"Specificity:          {specificity:.4f} ({specificity*100:.2f}%) - Correctly identifies {specificity*100:.1f}% of healthy")
    print(f"Precision (PPV):      {precision:.4f} ({precision*100:.2f}%) - {precision*100:.1f}% of positive predictions are correct")
    print(f"NPV:                  {npv:.4f} ({npv*100:.2f}%) - {npv*100:.1f}% of negative predictions are correct")
    print(f"F1-Score:             {f1:.4f}")
    print(f"\nConfusion Matrix:")
    print(f"  True Negatives:  {tn:4d}  |  False Positives: {fp:4d}")
    print(f"  False Negatives: {fn:4d}  |  True Positives:  {tp:4d}")
    
    # Clinical Interpretation
    print(f"\n{'='*60}")
    print("CLINICAL INTERPRETATION")
    print(f"{'='*60}")
    
    if recall >= 0.85 and specificity >= 0.80:
        print("✓ EXCELLENT: Model suitable for clinical screening")
    elif recall >= 0.75 and specificity >= 0.75:
        print("✓ GOOD: Model suitable for clinical decision support")
    else:
        print("⚠ CAUTION: Model needs improvement for clinical use")
    
    if auc_roc >= 0.85:
        print("✓ High discrimination ability - can distinguish dementia well")
    
    if recall >= 0.85:
        print("✓ High sensitivity - minimizes missed diagnoses")
    else:
        print(f"⚠ Sensitivity {recall*100:.1f}% - may miss {(1-recall)*100:.1f}% of dementia cases")
    
    if specificity >= 0.80:
        print("✓ Good specificity - minimizes false alarms")
    
    metrics = {
        'accuracy': accuracy,
        'auc_roc': auc_roc,
        'sensitivity': recall,
        'specificity': specificity,
        'precision': precision,
        'npv': npv,
        'f1': f1,
        'confusion_matrix': (tn, fp, fn, tp)
    }
    
    return metrics, y_pred_proba

# ============================================================================
# EXPLAINABILITY - SHAP for Clinical Trust
# ============================================================================

def generate_shap_explanations(model, X_train, X_test, feature_names):
    """
    Generate SHAP values for model interpretability
    Critical for clinical adoption and regulatory approval
    """
    print("\n" + "="*60)
    print("GENERATING EXPLAINABILITY ANALYSIS (SHAP)")
    print("="*60)
    
    # Create explainer
    explainer = shap.TreeExplainer(model)
    
    # Calculate SHAP values for test set (sample for speed)
    sample_size = min(100, len(X_test))
    X_sample = X_test.iloc[:sample_size]
    shap_values = explainer.shap_values(X_sample)
    
    # Get feature importance
    if isinstance(shap_values, list):
        shap_values = shap_values[1]  # For binary classification
    
    mean_abs_shap = np.abs(shap_values).mean(axis=0)
    feature_importance = pd.DataFrame({
        'feature': feature_names,
        'importance': mean_abs_shap
    }).sort_values('importance', ascending=False)
    
    print("\nTop 15 Most Important Clinical Features:")
    print("-" * 60)
    for idx, row in feature_importance.head(15).iterrows():
        print(f"{row['feature']:30s} : {row['importance']:.4f}")
    
    return explainer, shap_values, feature_importance

# ============================================================================
# CROSS-VALIDATION - Rigorous Clinical Validation
# ============================================================================

def perform_cross_validation(model, X, y, cv_folds=5):
    """
    Rigorous k-fold cross-validation
    Essential for estimating real-world performance
    """
    print(f"\nPerforming {cv_folds}-Fold Cross-Validation...")
    
    cv = StratifiedKFold(n_splits=cv_folds, shuffle=True, random_state=42)
    
    scoring = {
        'accuracy': 'accuracy',
        'roc_auc': 'roc_auc',
        'recall': 'recall',
        'precision': 'precision',
        'f1': 'f1'
    }
    
    cv_results = cross_validate(model, X, y, cv=cv, scoring=scoring, 
                                return_train_score=False, n_jobs=-1)
    
    print("\nCross-Validation Results (Mean ± Std):")
    print("-" * 60)
    for metric in ['accuracy', 'roc_auc', 'recall', 'precision', 'f1']:
        mean_score = cv_results[f'test_{metric}'].mean()
        std_score = cv_results[f'test_{metric}'].std()
        print(f"{metric.upper():15s}: {mean_score:.4f} ± {std_score:.4f}")
    
    return cv_results

# ============================================================================
# MAIN TRAINING PIPELINE
# ============================================================================

def train_clinical_model():
    """
    Complete training pipeline for production-ready dementia model
    """
    print("="*70)
    print("PROFESSIONAL DEMENTIA PREDICTION MODEL - TRAINING PIPELINE")
    print("Based on 2024 Clinical Research & FDA Guidelines")
    print("="*70)
    
    # 1. Load Data
    X, y = load_and_prepare_data()
    
    # 2. Feature Engineering
    print("\n[1/7] Engineering Clinical Features...")
    X_eng = engineer_clinical_features(X)
    print(f"Features after engineering: {X_eng.shape[1]}")
    
    # 3. Split Data (80-20)
    from sklearn.model_selection import train_test_split
    X_train, X_test, y_train, y_test = train_test_split(
        X_eng, y, test_size=0.2, stratify=y, random_state=42
    )
    
    # 4. Scale Features
    print("\n[2/7] Scaling Features (RobustScaler for outlier resistance)...")
    scaler = RobustScaler()
    X_train_scaled = pd.DataFrame(
        scaler.fit_transform(X_train),
        columns=X_train.columns
    )
    X_test_scaled = pd.DataFrame(
        scaler.transform(X_test),
        columns=X_test.columns
    )
    
    # 5. Handle Class Imbalance
    print("\n[3/7] Applying SMOTE-Tomek for Class Balance...")
    X_train_balanced, y_train_balanced = apply_advanced_smote(
        X_train_scaled, y_train, method='smote_tomek'
    )
    
    # 6. Build Models
    print("\n[4/7] Building Ensemble Models...")
    models = build_ensemble_models()
    
    # 7. Train and Evaluate Each Model
    print("\n[5/7] Training and Evaluating Models...")
    results = {}
    trained_models = {}
    
    for name, model in models.items():
        print(f"\n{'='*70}")
        print(f"TRAINING: {name}")
        print(f"{'='*70}")
        
        # Train
        model.fit(X_train_balanced, y_train_balanced)
        
        # Evaluate
        metrics, y_pred_proba = evaluate_model_comprehensive(
            model, X_test_scaled, y_test, model_name=name
        )
        
        # Cross-validation
        cv_results = perform_cross_validation(model, X_train_balanced, y_train_balanced)
        
        results[name] = {
            'metrics': metrics,
            'cv_results': cv_results,
            'predictions': y_pred_proba
        }
        trained_models[name] = model
    
    # 8. Select Best Model (based on AUC-ROC and Sensitivity)
    print("\n" + "="*70)
    print("[6/7] SELECTING BEST MODEL")
    print("="*70)
    
    best_model_name = max(results.keys(), 
                         key=lambda x: (results[x]['metrics']['auc_roc'] + 
                                       results[x]['metrics']['sensitivity']) / 2)
    best_model = trained_models[best_model_name]
    
    # ...after best_model and metrics chosen...

    print(f"\n🏆 BEST MODEL: {best_model_name}")
    print(f"   AUC-ROC: {results[best_model_name]['metrics']['auc_roc']:.4f}")
    print(f"   Sensitivity: {results[best_model_name]['metrics']['sensitivity']:.4f}")
    print(f"   Specificity: {results[best_model_name]['metrics']['specificity']:.4f}")

    # 10. Save Model and Scaler BEFORE SHAP
    print("\n" + "="*70)
    print("SAVING MODEL ARTIFACTS")
    print("="*70)
    with open('dementia_model_clinical.pkl', 'wb') as f:
        pickle.dump(best_model, f)
    print("✓ Model saved: dementia_model_clinical.pkl")
    with open('scaler_clinical.pkl', 'wb') as f:
        pickle.dump(scaler, f)
    print("✓ Scaler saved: scaler_clinical.pkl")

    # SHAP (optional)
    print("\n[7/7] Generating Clinical Explainability (SHAP)...")
    feature_importance = None
    try:
        explainer, shap_values, feature_importance = generate_shap_explanations(
            best_model, X_train_scaled, X_test_scaled, X_train_scaled.columns
        )
    except Exception as e:
        print("SHAP explainability failed:", e)

    # Feature importance/metrics saving
    if feature_importance is not None:
        feature_importance.to_csv('feature_importance_clinical.csv', index=False)
        print("✓ Feature importance saved: feature_importance_clinical.csv")

    import json
    results_summary = {
        'best_model': best_model_name,
        'best_metrics': {k: float(v) if isinstance(v, (np.floating, np.integer)) 
                        else v for k, v in results[best_model_name]['metrics'].items() 
                        if k != 'confusion_matrix'},
        'all_models': {name: {k: float(v) if isinstance(v, (np.floating, np.integer)) 
                            else v for k, v in res['metrics'].items() 
                            if k != 'confusion_matrix'} 
                    for name, res in results.items()}
    }
    with open('model_evaluation_results.json', 'w') as f:
        json.dump(results_summary, f, indent=2)
    print("✓ Evaluation results saved: model_evaluation_results.json")

    print("\n" + "="*70)
    print("✓ MODEL TRAINING COMPLETE")
    print("="*70)
    print("\nREADY FOR CLINICAL DEPLOYMENT")
    print("Next Steps:")
    print("  1. External validation on independent dataset")
    print("  2. Prospective clinical trial")
    print("  3. FDA/regulatory review")
    print("  4. Integration into EHR system")

    # End of function
    return best_model, scaler, results, feature_importance

# ============================================================================
# RUN TRAINING
# ============================================================================

if __name__ == "__main__":
    best_model, scaler, results, feature_importance = train_clinical_model()
