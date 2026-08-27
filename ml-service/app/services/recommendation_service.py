import os
import joblib
import pandas as pd
import numpy as np
from app.schemas.prediction_schemas import UserHistoryInput, RecommendationResponse, RecommendationItem

MODEL_PATH = 'ml-service/saved_models/recommendation_model_v1.joblib'
_model_payload = None

def get_model():
    global _model_payload
    if _model_payload is None and os.path.exists(MODEL_PATH):
        try:
            _model_payload = joblib.load(MODEL_PATH)
        except Exception as e:
            print(f"Warning: Could not load recommendation model: {e}")
    return _model_payload

def get_personalized_recommendations(history: UserHistoryInput, limit: int = 6) -> RecommendationResponse:
    profile = history.profile
    summaries = history.daily_summaries
    feedback_list = history.feedback_history or []
    
    payload = get_model()
    
    # Calculate user state & nutritional gaps
    target_cal = profile.recommended_calories or 2000
    target_prot = profile.recommended_protein or 150
    target_carb = profile.recommended_carbs or 250
    target_fat = profile.recommended_fats or 65
    
    active_summaries = [s for s in summaries if s.total_calories > 0]
    is_cold_start = len(active_summaries) < 3
    
    if active_summaries:
        recent_s = active_summaries[-1]
        rem_cal = max(200.0, target_cal - recent_s.total_calories)
        avg_prot = float(np.mean([s.total_protein for s in active_summaries]))
        avg_fib = float(np.mean([s.total_fibre or 0 for s in active_summaries]))
    else:
        rem_cal = target_cal / 3.0  # approximate single meal budget
        avg_prot = target_prot * 0.5
        avg_fib = 12.0
        
    prot_gap = avg_prot < target_prot * 0.8
    fib_gap = avg_fib < 20.0
    
    # User feedback maps for penalty/boost
    rejected_ids = set()
    accepted_ids = set()
    consumed_ids = set()
    
    for fb in feedback_list:
        fid_raw = fb.get('food_item_id')
        act = fb.get('action')
        if fid_raw is not None:
            try:
                fid = int(fid_raw)
                if act == 'rejected':
                    rejected_ids.add(fid)
                elif act == 'accepted':
                    accepted_ids.add(fid)
                elif act == 'consumed':
                    consumed_ids.add(fid)
            except Exception:
                pass
            
    if payload is not None:
        foods = payload['foods_data']
        scored_foods = []
        
        for idx, food in enumerate(foods):
            fid = int(food.get('id', idx + 1))
            
            # Filter out rejected foods completely so they are never recommended again
            if fid in rejected_ids:
                continue
                
            f_cal = food['energy_kcal']
            f_prot = food['protein_g']
            f_carb = food['carb_g']
            f_fat = food['fat_g']
            f_fib = food['fibre_g']
            
            # Base suitability score
            score = 50.0
            explanations = []
            
            # 1. Calorie Budget fit
            if f_cal <= rem_cal:
                score += 20.0
                explanations.append("Fits today's remaining calorie budget.")
            elif f_cal <= rem_cal * 1.3:
                score += 5.0
            else:
                score -= 15.0
                
            # 2. Nutritional Gap Addressing
            if prot_gap and f_prot >= 8.0:
                score += 25.0
                explanations.append("High protein to address your recent intake gap.")
            elif f_prot >= 12.0:
                score += 15.0
                explanations.append("Excellent protein source.")
                
            if fib_gap and f_fib >= 3.0:
                score += 20.0
                explanations.append("High fiber content to meet your daily goal.")
            elif f_fib >= 4.0:
                score += 10.0
                
            # 3. Macro Balance Ratio
            macro_tot = f_prot * 4 + f_carb * 4 + f_fat * 9
            if macro_tot > 0:
                prot_ratio = (f_prot * 4) / macro_tot
                if prot_ratio >= 0.25:
                    score += 10.0
                    
            # 4. User Interaction Feedback Weighting (Adaptive Learning Loop)
            if fid in rejected_ids:
                score -= 100.0  # Strongly penalize previously rejected items
            if fid in accepted_ids:
                score += 35.0   # Boost accepted items
                explanations.append("Previously saved in your favorites.")
            if fid in consumed_ids:
                score += 20.0   # Boost consumed items
                explanations.append("Matches your historical consumption pattern.")
                
            scored_foods.append((score, food, explanations[:3], fid))
            
        scored_foods.sort(key=lambda x: x[0], reverse=True)
        
        items = []
        for score, f, exp, fid in scored_foods[:limit]:
            if not exp:
                exp = ["Nutritious Indian food option aligned with your dietary goals."]
            items.append(RecommendationItem(
                food_id=fid,
                food_code=f.get('food_code', ''),
                food_name=f['food_name'],
                energy_kcal=float(f['energy_kcal']),
                protein_g=float(f['protein_g']),
                carb_g=float(f['carb_g']),
                fat_g=float(f['fat_g']),
                fibre_g=float(f['fibre_g']),
                serving_unit=f.get('serving_unit', 'serving'),
                score=round(score, 1),
                explanations=exp
            ))
            
        return RecommendationResponse(
            recommendations=items,
            is_cold_start=is_cold_start,
            model_version=payload['model_version']
        )
    else:
        # Fallback list if recommendation binary not loaded
        fallback_items = [
            RecommendationItem(
                food_id=101, food_code="FD0101", food_name="Moong Dal Chilla",
                energy_kcal=180.0, protein_g=12.0, carb_g=24.0, fat_g=4.0, fibre_g=5.0,
                serving_unit="piece", score=88.5,
                explanations=["High protein Indian staple.", "Fits remaining calorie budget."]
            ),
            RecommendationItem(
                food_id=102, food_code="FD0102", food_name="Paneer Bhurji",
                energy_kcal=240.0, protein_g=16.0, carb_g=6.0, fat_g=17.0, fibre_g=1.5,
                serving_unit="bowl", score=85.0,
                explanations=["Rich protein content.", "Low carb profile."]
            ),
            RecommendationItem(
                food_id=103, food_code="FD0103", food_name="Sprouts Chaat",
                energy_kcal=150.0, protein_g=9.0, carb_g=22.0, fat_g=2.0, fibre_g=6.5,
                serving_unit="bowl", score=82.0,
                explanations=["High dietary fiber.", "Low fat snack option."]
            )
        ]
        return RecommendationResponse(
            recommendations=fallback_items,
            is_cold_start=True,
            model_version="recommendation_fallback_v1"
        )
