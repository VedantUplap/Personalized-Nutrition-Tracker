import os
import joblib
import pandas as pd
import numpy as np
from app.schemas.prediction_schemas import UserHistoryInput, RiskPredictionResponse, RiskItem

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

MODEL_PATH = _find_model_path('risk_model_v1.joblib')
_model_payload = None

def get_model():
    global _model_payload
    path = _find_model_path('risk_model_v1.joblib')
    if _model_payload is None and os.path.exists(path):
        try:
            _model_payload = joblib.load(path)
        except Exception as e:
            print(f"Warning: Could not load risk model: {e}")
    return _model_payload

NUTRIENT_ADVICE = {
    'Protein': "Add protein-rich foods such as Paneer, Moong Dal, Sprouts, Chana, or Eggs to your meals.",
    'Fiber': "Increase dietary fiber by eating whole grains, legumes, chia seeds, oats, or leafy vegetables.",
    'Calcium': "Boost calcium intake with curd, milk, sesame seeds, almonds, or ragi (finger millet).",
    'Iron': "Include iron sources like spinach, beetroot, lentils, pomegranate, and dates.",
    'B12': "Consider dairy, fortified cereals, or discussing vitamin B12 supplementation with your nutritionist.",
    'Vit_d': "Spend 15-20 minutes in morning sunlight and include mushroom or fortified dairy foods.",
    'Magnesium': "Eat pumpkin seeds, dark leafy greens, almonds, and whole wheat foods.",
    'Zinc': "Include nuts, chickpeas, lentils, and seeds in your daily routine.",
    'Potassium': "Incorporate bananas, coconut water, sweet potatoes, and leafy greens."
}

def predict_nutritional_risk(history: UserHistoryInput) -> RiskPredictionResponse:
    profile = history.profile
    summaries = history.daily_summaries
    active_summaries = [s for s in summaries if s.total_calories > 0]
    
    # Cold-start / fallback rule-based analysis if < 3 active days
    if len(active_summaries) < 3:
        # Rule-based baseline evaluation
        rec_prot = profile.recommended_protein or 150
        risks = [
            RiskItem(
                nutrient="Fiber",
                risk_level="MEDIUM",
                probability=0.55,
                status="Potential nutritional gap",
                recommendation=NUTRIENT_ADVICE['Fiber']
            ),
            RiskItem(
                nutrient="Protein",
                risk_level="LOW" if rec_prot < 100 else "MEDIUM",
                probability=0.35,
                status="Nutritional risk within target",
                recommendation=NUTRIENT_ADVICE['Protein']
            ),
            RiskItem(
                nutrient="Calcium",
                risk_level="LOW",
                probability=0.20,
                status="Nutritional risk low",
                recommendation=NUTRIENT_ADVICE['Calcium']
            )
        ]
        return RiskPredictionResponse(
            nutritional_risks=risks,
            is_cold_start=True,
            model_version="risk_baseline_v1",
            explanation="Initial baseline risk estimation based on your profile targets. Log meals for 7+ days for full predictive coverage."
        )
        
    payload = get_model()
    
    cals = [s.total_calories for s in active_summaries]
    prots = [s.total_protein for s in active_summaries]
    fibres = [s.total_fibre or 0 for s in active_summaries]
    calciums = [s.total_calcium or 0 for s in active_summaries]
    
    avg_cal = float(np.mean(cals))
    avg_prot = float(np.mean(prots))
    avg_fib = float(np.mean(fibres))
    avg_calc = float(np.mean(calciums)) if any(calciums) else 450.0
    
    # Estimation for unlogged micros
    avg_iron = 12.0
    avg_b12 = 1.2 if (profile.gender == 'female') else 1.8
    avg_vit_d = 220.0
    avg_mag = 210.0
    avg_zinc = 8.0
    avg_pot = 2000.0
    
    if payload is not None:
        row = {
            'age': profile.age or 25,
            'height_cm': profile.height_cm or 170.0,
            'weight_kg': profile.weight_kg or 70.0,
            'bmi': profile.bmi or 24.2,
            'logging_days_14d': min(14, len(active_summaries)),
            'avg_daily_calories_14d': avg_cal,
            'avg_daily_protein_14d': avg_prot,
            'avg_daily_fibre_14d': avg_fib,
            'avg_daily_calcium_14d': avg_calc,
            'avg_daily_iron_14d': avg_iron,
            'avg_daily_b12_14d': avg_b12,
            'avg_daily_vit_d_14d': avg_vit_d,
            'avg_daily_magnesium_14d': avg_mag,
            'avg_daily_zinc_14d': avg_zinc,
            'avg_daily_potassium_14d': avg_pot,
            'gender_male': 1 if (profile.gender == 'male') else 0,
            'activity_level_light': 1 if profile.activity_level == 'light' else 0,
            'activity_level_moderate': 1 if profile.activity_level == 'moderate' else 0,
            'activity_level_active': 1 if profile.activity_level == 'active' else 0,
            'activity_level_very-active': 1 if profile.activity_level == 'very-active' else 0,
            'goal_lose': 1 if profile.goal == 'lose' else 0,
            'goal_maintain': 1 if profile.goal == 'maintain' else 0
        }
        df_in = pd.DataFrame([row])
        for col in payload['feature_columns']:
            if col not in df_in.columns:
                df_in[col] = 0
        df_in = df_in[payload['feature_columns']]
        
        clf = payload['pipeline'].named_steps['classifier']
        scaler = payload['pipeline'].named_steps['scaler']
        scaled_in = scaler.transform(df_in)
        
        risks = []
        for idx, target_col in enumerate(payload['nutrient_targets']):
            prob = float(clf.estimators_[idx].predict_proba(scaled_in)[0][1])
            nutrient_name = target_col.replace('risk_', '').capitalize()
            
            if prob >= 0.65:
                level = "HIGH"
                status = "Potential nutritional gap detected"
            elif prob >= 0.35:
                level = "MEDIUM"
                status = "Moderate nutritional gap probability"
            else:
                level = "LOW"
                status = "Nutritional intake currently adequate"
                
            risks.append(RiskItem(
                nutrient=nutrient_name,
                risk_level=level,
                probability=round(prob, 2),
                status=status,
                recommendation=NUTRIENT_ADVICE.get(nutrient_name, "Ensure balanced meal diversity.")
            ))
            
        # Sort by highest risk probability
        risks.sort(key=lambda r: r.probability, reverse=True)
        return RiskPredictionResponse(
            nutritional_risks=risks,
            is_cold_start=False,
            model_version=payload['model_version'],
            explanation="Risk probabilities evaluated over a 14-day rolling historical diet window."
        )
    else:
        # Fallback if model binary is missing
        fiber_prob = 0.78 if avg_fib < 20 else 0.25
        prot_prob = 0.65 if avg_prot < (profile.recommended_protein or 150) * 0.75 else 0.18
        
        risks = [
            RiskItem(
                nutrient="Fiber",
                risk_level="HIGH" if fiber_prob > 0.6 else "LOW",
                probability=fiber_prob,
                status="Potential nutritional gap detected" if fiber_prob > 0.6 else "Adequate",
                recommendation=NUTRIENT_ADVICE['Fiber']
            ),
            RiskItem(
                nutrient="Protein",
                risk_level="HIGH" if prot_prob > 0.6 else "LOW",
                probability=prot_prob,
                status="Potential nutritional gap detected" if prot_prob > 0.6 else "Adequate",
                recommendation=NUTRIENT_ADVICE['Protein']
            )
        ]
        return RiskPredictionResponse(
            nutritional_risks=risks,
            is_cold_start=True,
            model_version="risk_fallback_v1",
            explanation="Calculated from rolling average daily intake."
        )
