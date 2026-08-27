import os
import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor, RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.metrics import mean_absolute_error, r2_score, accuracy_score, precision_score, recall_score, f1_score

from generate_synthetic_data import generate_synthetic_nutrition_dataset

def train_adherence_model():
    data_path = 'ml-service/data/synthetic_training_data.csv'
    if not os.path.exists(data_path):
        df = generate_synthetic_nutrition_dataset()
    else:
        df = pd.read_csv(data_path)
        
    feature_cols = [
        'logging_days_14d', 'avg_daily_calories_14d', 'avg_daily_protein_14d',
        'weekend_spike_flag', 'calorie_std_dev', 'bmi', 'baseline_calorie_target'
    ]
    
    df_encoded = pd.get_dummies(df[feature_cols + ['activity_level', 'goal']], drop_first=True)
    y_reg = df['adherence_pct']
    y_cls = df['adherence_risk']
    
    X_train, X_test, y_train_reg, y_test_reg, y_train_cls, y_test_cls = train_test_split(
        df_encoded, y_reg, y_cls, test_size=0.2, random_state=42
    )
    
    reg_pipeline = Pipeline([
        ('scaler', StandardScaler()),
        ('regressor', RandomForestRegressor(n_estimators=80, max_depth=8, random_state=42))
    ])
    reg_pipeline.fit(X_train, y_train_reg)
    preds_reg = reg_pipeline.predict(X_test)
    
    cls_pipeline = Pipeline([
        ('scaler', StandardScaler()),
        ('classifier', RandomForestClassifier(n_estimators=80, max_depth=8, random_state=42))
    ])
    cls_pipeline.fit(X_train, y_train_cls)
    preds_cls = cls_pipeline.predict(X_test)
    
    mae = float(mean_absolute_error(y_test_reg, preds_reg))
    r2 = float(r2_score(y_test_reg, preds_reg))
    
    acc = float(accuracy_score(y_test_cls, preds_cls))
    prec = float(precision_score(y_test_cls, preds_cls, average='macro', zero_division=0))
    rec = float(recall_score(y_test_cls, preds_cls, average='macro', zero_division=0))
    f1 = float(f1_score(y_test_cls, preds_cls, average='macro', zero_division=0))
    
    metrics = {
        'model': 'Goal Adherence Predictor (Random Forest)',
        'version': 'adherence_model_v1',
        'adherence_pct_mae': round(mae, 2),
        'adherence_pct_r2': round(r2, 4),
        'accuracy': round(acc, 4),
        'precision': round(prec, 4),
        'recall': round(rec, 4),
        'f1': round(f1, 4)
    }
    
    os.makedirs('ml-service/saved_models', exist_ok=True)
    model_payload = {
        'reg_pipeline': reg_pipeline,
        'cls_pipeline': cls_pipeline,
        'feature_columns': list(X_train.columns),
        'model_version': 'adherence_model_v1'
    }
    joblib.dump(model_payload, 'ml-service/saved_models/adherence_model_v1.joblib')
    
    print(f"✅ Adherence Model Trained. Pct MAE: {mae:.2f}%, Risk Acc: {acc:.4f}, F1: {f1:.4f}")
    return metrics

if __name__ == '__main__':
    train_adherence_model()
