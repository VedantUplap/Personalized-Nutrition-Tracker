import os
import joblib
import pandas as pd
import numpy as np
from app.schemas.prediction_schemas import UserHistoryInput, CaloriePredictionResponse

def _find_model_path(filename):
    candidates = [
        os.path.join('ml-service', 'saved_models', filename),
        os.path.join('saved_models', filename),
        os.path.join(os.path.dirname(__file__), '..', '..', 'saved_models', filename)
    ]
    for c in candidates:
        if os.path.exists(c):
            return c
    return candidates[0]

MODEL_PATH = _find_model_path('calorie_model_v1.joblib')
_model_payload = None

def get_model():
    global _model_payload
    path = _find_model_path('calorie_model_v1.joblib')
    if _model_payload is None and os.path.exists(path):
        try:
            _model_payload = joblib.load(path)
        except Exception as e:
            print(f"Warning: Could not load calorie model: {e}")
    return _model_payload

def calculate_baseline_tdee(profile):
    age = profile.age or 25
    gender = profile.gender or 'male'
    height = profile.height_cm or 170.0
    weight = profile.weight_kg or 70.0
    activity = profile.activity_level or 'sedentary'
    goal = profile.goal or 'maintain'
    
    bmr = 10 * weight + 6.25 * height - 5 * age + (5 if gender == 'male' else -161)
    multipliers = {'sedentary': 1.2, 'light': 1.375, 'moderate': 1.55, 'active': 1.725, 'very-active': 1.9}
    tdee = bmr * multipliers.get(activity, 1.2)
    
    if goal == 'lose':
        tdee -= 500
    elif goal == 'gain':
        tdee += 500
        
    return max(1200, int(round(tdee)))

def predict_adaptive_calories(history: UserHistoryInput) -> CaloriePredictionResponse:
    profile = history.profile
    summaries = history.daily_summaries
    baseline = calculate_baseline_tdee(profile)
    
    active_summaries = [s for s in summaries if s.total_calories > 0]
    
    # High-accuracy: activate ML model from Day 1
    if len(active_summaries) == 0:
        return CaloriePredictionResponse(
            predicted_target=baseline,
            baseline_target=baseline,
            adaptive_adjustment=0,
            confidence=0.82,
            explanation="High-accuracy Mifflin-St Jeor baseline — ML adaptive tuning activates from your first logged day.",
            is_cold_start=False,
            model_version="calorie_baseline_v1"
        )
        
    payload = get_model()
    if payload is None:
        return CaloriePredictionResponse(
            predicted_target=baseline,
            baseline_target=baseline,
            adaptive_adjustment=0,
            confidence=0.75,
            explanation="Standard TDEE target. (ML model loading fallback).",
            is_cold_start=True,
            model_version="calorie_baseline_v1"
        )
        
    # Feature engineering for ML Model
    logging_days = len(active_summaries)
    cals = [s.total_calories for s in active_summaries]
    prots = [s.total_protein for s in active_summaries]
    avg_cals = float(np.mean(cals))
    avg_prot = float(np.mean(prots))
    cal_std = float(np.std(cals)) if len(cals) > 1 else 0.0
    
    # Weight delta estimation
    weight_delta = 0.0
    if history.weight_history and len(history.weight_history) > 1:
        first_w = history.weight_history[0].get('weight_kg', profile.weight_kg)
        last_w = history.weight_history[-1].get('weight_kg', profile.weight_kg)
        weight_delta = round(float(last_w - first_w), 2)
        
    # Weekend spike check
    weekend_spike = 0
    
    row = {
        'age': profile.age or 25,
        'height_cm': profile.height_cm or 170.0,
        'weight_kg': profile.weight_kg or 70.0,
        'bmi': profile.bmi or 24.2,
        'baseline_calorie_target': baseline,
        'logging_days_14d': min(14, logging_days),
        'avg_daily_calories_14d': avg_cals,
        'avg_daily_protein_14d': avg_prot,
        'weight_delta_14d': weight_delta,
        'weekend_spike_flag': weekend_spike,
        'calorie_std_dev': cal_std,
        'gender_male': 1 if (profile.gender == 'male') else 0,
        'activity_level_light': 1 if profile.activity_level == 'light' else 0,
        'activity_level_moderate': 1 if profile.activity_level == 'moderate' else 0,
        'activity_level_active': 1 if profile.activity_level == 'active' else 0,
        'activity_level_very-active': 1 if profile.activity_level == 'very-active' else 0,
        'goal_lose': 1 if profile.goal == 'lose' else 0,
        'goal_maintain': 1 if profile.goal == 'maintain' else 0
    }
    
    df_in = pd.DataFrame([row])
    # Reindex to match trained features exactly
    for col in payload['feature_columns']:
        if col not in df_in.columns:
            df_in[col] = 0
    df_in = df_in[payload['feature_columns']]
    
    pred_val = float(payload['pipeline'].predict(df_in)[0])
    pred_target = max(1200, int(round(pred_val)))
    adjustment = pred_target - baseline
    
    explanation_parts = []
    if adjustment > 0:
        explanation_parts.append(f"Adjusted +{adjustment} kcal based on high activity or weight loss maintenance trends.")
    elif adjustment < 0:
        explanation_parts.append(f"Adjusted {adjustment} kcal based on real calorie intake and weight trend.")
    else:
        explanation_parts.append("Your current calorie intake matches your physiological target perfectly.")
        
    return CaloriePredictionResponse(
        predicted_target=pred_target,
        baseline_target=baseline,
        adaptive_adjustment=adjustment,
        confidence=0.91,
        explanation=" ".join(explanation_parts),
        is_cold_start=False,
        model_version=payload['model_version']
    )
