import os
import json
import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

from generate_synthetic_data import generate_synthetic_nutrition_dataset

def train_calorie_model():
    data_path = 'ml-service/data/synthetic_training_data.csv'
    if not os.path.exists(data_path):
        df = generate_synthetic_nutrition_dataset()
    else:
        df = pd.read_csv(data_path)
        
    feature_cols = [
        'age', 'height_cm', 'weight_kg', 'bmi', 
        'baseline_calorie_target', 'logging_days_14d',
        'avg_daily_calories_14d', 'avg_daily_protein_14d',
        'weight_delta_14d', 'weekend_spike_flag', 'calorie_std_dev'
    ]
    
    # Encode categorical features
    df_encoded = pd.get_dummies(df[feature_cols + ['gender', 'activity_level', 'goal']], drop_first=True)
    target = df['adaptive_calorie_target']
    
    X_train, X_test, y_train, y_test = train_test_split(df_encoded, target, test_size=0.2, random_state=42)
    
    # Baseline comparison (simple Mifflin target baseline)
    baseline_preds = df.loc[X_test.index, 'baseline_calorie_target']
    baseline_mae = mean_absolute_error(y_test, baseline_preds)
    baseline_rmse = float(np.sqrt(mean_squared_error(y_test, baseline_preds)))
    baseline_r2 = r2_score(y_test, baseline_preds)
    
    # Random Forest Regressor
    pipeline = Pipeline([
        ('scaler', StandardScaler()),
        ('regressor', RandomForestRegressor(n_estimators=100, max_depth=10, random_state=42))
    ])
    
    pipeline.fit(X_train, y_train)
    preds = pipeline.predict(X_test)
    
    mae = float(mean_absolute_error(y_test, preds))
    rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
    r2 = float(r2_score(y_test, preds))
    
    os.makedirs('ml-service/saved_models', exist_ok=True)
    
    model_payload = {
        'pipeline': pipeline,
        'feature_columns': list(X_train.columns),
        'model_version': 'calorie_model_v1'
    }
    
    joblib.dump(model_payload, 'ml-service/saved_models/calorie_model_v1.joblib')
    
    metrics = {
        'model': 'Calorie Target Regressor (Random Forest)',
        'version': 'calorie_model_v1',
        'mae': round(mae, 2),
        'rmse': round(rmse, 2),
        'r2': round(r2, 4),
        'baseline_mae': round(baseline_mae, 2),
        'baseline_rmse': round(baseline_rmse, 2),
        'baseline_r2': round(baseline_r2, 4),
        'feature_importance': dict(zip(X_train.columns, [round(float(fi), 4) for fi in pipeline.named_steps['regressor'].feature_importances_]))
    }
    
    print(f"✅ Calorie Model Trained. MAE: {mae:.2f}, RMSE: {rmse:.2f}, R2: {r2:.4f} (Baseline MAE: {baseline_mae:.2f})")
    return metrics

if __name__ == '__main__':
    train_calorie_model()
