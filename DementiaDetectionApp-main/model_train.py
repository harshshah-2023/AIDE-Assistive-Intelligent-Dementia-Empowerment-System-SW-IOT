import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import accuracy_score, confusion_matrix, classification_report, roc_auc_score
import pickle

# Load dataset
df = pd.read_csv("symptom_dataset.csv")

# Clean column names
df.columns = df.columns.str.strip()
print("✅ Columns Loaded:", df.columns.tolist())
print("🔹 Dataset shape before cleaning:", df.shape)

# Drop unnecessary or text columns
drop_cols = ['PatientID', 'DoctorInCharge', 'Ethnicity', 'EducationLevel']
df = df.drop(columns=[col for col in drop_cols if col in df.columns])

# Replace Yes/No/etc with 1/0
df = df.replace({'Yes': 1, 'No': 0, 'Mild': 1, 'Severe': 1, 'None': 0, 'Present': 1, 'Absent': 0})

# Convert Gender to numeric if not already
if 'Gender' in df.columns:
    df['Gender'] = df['Gender'].replace({'Male': 1, 'Female': 0})

# Handle non-numeric issues safely (but do NOT drop all)
for col in df.columns:
    if df[col].dtype == 'object':
        df[col] = pd.to_numeric(df[col], errors='coerce')

# Fill missing numeric values with column mean
df = df.fillna(df.mean(numeric_only=True))
print("🔹 Dataset shape after cleaning:", df.shape)

# Separate features & target
X = df.drop('Diagnosis', axis=1)
y = df['Diagnosis']

# Encode target if text
if y.dtype == 'object':
    le = LabelEncoder()
    y = le.fit_transform(y)

# Sanity check
print("✅ Final dataset ready for training.")
print("Feature columns:", X.columns.tolist())
print("Target unique values:", set(y))

# Split
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# Train model
model = RandomForestClassifier(n_estimators=200, random_state=42)
model.fit(X_train, y_train)

# Evaluate
y_pred = model.predict(X_test)
y_proba = model.predict_proba(X_test)[:, 1]

accuracy = accuracy_score(y_test, y_pred)
print(f"\n✅ Model trained successfully! Accuracy: {accuracy * 100:.2f}%")
print("\n🔬 Detailed Metrics:")
print("Confusion Matrix:")
print(confusion_matrix(y_test, y_pred))
print("\nClassification Report:")
print(classification_report(y_test, y_pred, digits=3))
print(f"ROC-AUC Score: {roc_auc_score(y_test, y_proba):.3f}")

# Save
with open('dementia_model.pkl', 'wb') as file:
    pickle.dump(model, file)
print("💾 Model saved as dementia_model.pkl")
