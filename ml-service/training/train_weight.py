import os
import json
import joblib
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import Ridge
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.pipeline import Pipeline
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score


def _find_dataset():
    candidates = [
        'magic.csv',
        'magic (1).csv',
        'ml-service/data/magic.csv',
        os.path.join(os.path.dirname(__file__), '..', 'data', 'magic.csv'),
        os.path.join(os.path.dirname(__file__), '..', '..', 'magic.csv'),
        os.path.join(os.path.dirname(__file__), '..', '..', 'magic (1).csv'),
    ]
    for c in candidates:
        if os.path.exists(c):
            return c
    raise FileNotFoundError("magic.csv dataset not found in workspace.")


def train_weight_model():
    dataset_path = _find_dataset()
    print(f"📂 Loading training dataset strictly from: {dataset_path}")
    df = pd.read_csv(dataset_path)

    print(f"📊 Dataset Shape: {df.shape[0]} rows, {df.shape[1]} columns")
    print(f"👥 Unique Patients: {df['Patient_ID'].nunique()}")

    # Feature definitions strictly from magic.csv columns
    feature_cols = [
        'Age', 'Height_cm', 'Weight_kg', 'BMI',
        'Caloric_Intake', 'Protein_Intake', 'Carbohydrate_Intake', 'Fat_Intake',
        'Gender', 'Activity_Label', 'Recommended_Meal_Plan'
    ]
    target_col = 'Recommended_Calories'

    # One-hot encoding of categorical features
    df_features = pd.get_dummies(df[feature_cols], drop_first=True)
    target = df[target_col]

    X_train, X_test, y_train, y_test = train_test_split(
        df_features, target, test_size=0.2, random_state=42
    )

    models = {
        'Ridge Regression': Ridge(alpha=1.0),
        'Random Forest': RandomForestRegressor(n_estimators=150, max_depth=12, random_state=42),
        'Gradient Boosting': GradientBoostingRegressor(n_estimators=150, max_depth=5, learning_rate=0.08, random_state=42)
    }

    eval_results = {}
    best_name = None
    best_r2 = -float('inf')
    best_pipeline = None
    best_mae = 0
    best_rmse = 0

    for name, reg in models.items():
        pipe = Pipeline([
            ('scaler', StandardScaler()),
            ('regressor', reg)
        ])
        pipe.fit(X_train, y_train)
        preds = pipe.predict(X_test)

        mae = float(mean_absolute_error(y_test, preds))
        rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
        r2 = float(r2_score(y_test, preds))

        eval_results[name] = {
            'mae': round(mae, 4),
            'rmse': round(rmse, 4),
            'r2': round(r2, 4)
        }
        print(f"  🔹 {name:20s} | MAE: {mae:.3f} kcal | RMSE: {rmse:.3f} | R²: {r2:.4f}")

        if r2 > best_r2:
            best_r2 = r2
            best_name = name
            best_pipeline = pipe
            best_mae = mae
            best_rmse = rmse

    print(f"\n🏆 Best Model Selected: {best_name} (R² = {best_r2:.4f}, MAE = {best_mae:.3f})")

    # Save model artifact
    save_dir = os.path.join(os.path.dirname(__file__), '..', 'saved_models')
    os.makedirs(save_dir, exist_ok=True)
    model_save_path = os.path.join(save_dir, 'weight_model_v1.joblib')
    metrics_save_path = os.path.join(save_dir, 'weight_metrics_v1.json')

    feature_columns = list(X_train.columns)

    model_payload = {
        'pipeline': best_pipeline,
        'model_name': best_name,
        'feature_columns': feature_columns,
        'model_version': 'weight_magic_v1',
        'dataset_source': 'magic.csv',
        'dataset_rows': len(df),
        'unique_patients': df['Patient_ID'].nunique(),
        'target_variable': target_col
    }

    joblib.dump(model_payload, model_save_path)

    # Feature importances / coefficients
    importances = {}
    reg_step = best_pipeline.named_steps['regressor']
    if hasattr(reg_step, 'feature_importances_'):
        importances = dict(zip(feature_columns, [round(float(v), 4) for v in reg_step.feature_importances_]))
    elif hasattr(reg_step, 'coef_'):
        importances = dict(zip(feature_columns, [round(float(v), 4) for v in reg_step.coef_]))

    metrics_payload = {
        'model_name': best_name,
        'model_version': 'weight_magic_v1',
        'dataset_source': 'magic.csv',
        'dataset_rows': len(df),
        'unique_patients': df['Patient_ID'].nunique(),
        'target_variable': target_col,
        'mae': round(best_mae, 4),
        'rmse': round(best_rmse, 4),
        'r2': round(best_r2, 4),
        'all_models_compared': eval_results,
        'feature_importance_or_coefs': importances
    }

    with open(metrics_save_path, 'w') as f:
        json.dump(metrics_payload, f, indent=2)

    print(f"💾 Model artifact saved to: {model_save_path}")
    print(f"📈 Evaluation metrics saved to: {metrics_save_path}")
    return metrics_payload


if __name__ == '__main__':
    train_weight_model()
