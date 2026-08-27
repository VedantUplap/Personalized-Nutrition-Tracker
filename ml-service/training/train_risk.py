import os
import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.multioutput import MultiOutputClassifier
from sklearn.ensemble import GradientBoostingClassifier, RandomForestClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score

from generate_synthetic_data import generate_synthetic_nutrition_dataset

NUTRIENT_TARGETS = [
    'risk_protein', 'risk_fiber', 'risk_calcium', 'risk_iron',
    'risk_b12', 'risk_vit_d', 'risk_magnesium', 'risk_zinc', 'risk_potassium'
]

def train_risk_model():
    data_path = 'ml-service/data/synthetic_training_data.csv'
    if not os.path.exists(data_path):
        df = generate_synthetic_nutrition_dataset()
    else:
        df = pd.read_csv(data_path)
        
    feature_cols = [
        'age', 'height_cm', 'weight_kg', 'bmi',
        'logging_days_14d', 'avg_daily_calories_14d',
        'avg_daily_protein_14d', 'avg_daily_fibre_14d',
        'avg_daily_calcium_14d', 'avg_daily_iron_14d',
        'avg_daily_b12_14d', 'avg_daily_vit_d_14d',
        'avg_daily_magnesium_14d', 'avg_daily_zinc_14d',
        'avg_daily_potassium_14d'
    ]
    
    df_encoded = pd.get_dummies(df[feature_cols + ['gender', 'activity_level', 'goal']], drop_first=True)
    Y = df[NUTRIENT_TARGETS]
    
    X_train, X_test, Y_train, Y_test = train_test_split(df_encoded, Y, test_size=0.2, random_state=42)
    
    pipeline = Pipeline([
        ('scaler', StandardScaler()),
        ('classifier', MultiOutputClassifier(RandomForestClassifier(n_estimators=100, max_depth=10, random_state=42)))
    ])
    
    pipeline.fit(X_train, Y_train)
    Y_pred = pipeline.predict(X_test)
    
    # Calculate probability metrics
    nutrient_metrics = {}
    total_acc, total_prec, total_rec, total_f1 = [], [], [], []
    
    for idx, nutrient in enumerate(NUTRIENT_TARGETS):
        y_true = Y_test[nutrient]
        y_p = Y_pred[:, idx]
        
        acc = float(accuracy_score(y_true, y_p))
        prec = float(precision_score(y_true, y_p, zero_division=0))
        rec = float(recall_score(y_true, y_p, zero_division=0))
        f1 = float(f1_score(y_true, y_p, zero_division=0))
        
        try:
            # Predict proba for estimator
            prob = pipeline.named_steps['classifier'].estimators_[idx].predict_proba(pipeline.named_steps['scaler'].transform(X_test))[:, 1]
            auc = float(roc_auc_score(y_true, prob))
        except Exception:
            auc = 0.5
            
        nutrient_name = nutrient.replace('risk_', '').capitalize()
        nutrient_metrics[nutrient_name] = {
            'accuracy': round(acc, 4),
            'precision': round(prec, 4),
            'recall': round(rec, 4),
            'f1': round(f1, 4),
            'roc_auc': round(auc, 4)
        }
        
        total_acc.append(acc)
        total_prec.append(prec)
        total_rec.append(rec)
        total_f1.append(f1)
        
    avg_metrics = {
        'model': 'Nutritional Risk Predictor (Multi-output Gradient Boosting)',
        'version': 'risk_model_v1',
        'mean_accuracy': round(float(np.mean(total_acc)), 4),
        'mean_precision': round(float(np.mean(total_prec)), 4),
        'mean_recall': round(float(np.mean(total_rec)), 4),
        'mean_f1': round(float(np.mean(total_f1)), 4),
        'nutrient_breakdown': nutrient_metrics
    }
    
    os.makedirs('ml-service/saved_models', exist_ok=True)
    model_payload = {
        'pipeline': pipeline,
        'feature_columns': list(X_train.columns),
        'nutrient_targets': NUTRIENT_TARGETS,
        'model_version': 'risk_model_v1'
    }
    joblib.dump(model_payload, 'ml-service/saved_models/risk_model_v1.joblib')
    
    print(f"✅ Nutritional Risk Model Trained. Mean Acc: {avg_metrics['mean_accuracy']:.4f}, Mean F1: {avg_metrics['mean_f1']:.4f}")
    return avg_metrics

if __name__ == '__main__':
    train_risk_model()
