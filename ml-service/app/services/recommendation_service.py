import os
from datetime import date
import joblib
import pandas as pd
import numpy as np
from app.schemas.prediction_schemas import UserHistoryInput, RecommendationResponse, RecommendationItem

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

_model_payload = None

def get_model():
    global _model_payload
    path = _find_model_path('recommendation_model_v1.joblib')
    if _model_payload is None and os.path.exists(path):
        try:
            _model_payload = joblib.load(path)
        except Exception as e:
            print(f"Warning: Could not load recommendation model: {e}")
    return _model_payload

def get_category(food_name: str, diet_type: str) -> str:
    n = str(food_name).lower()
    if any(k in n for k in ['chicken', 'mutton', 'fish', 'meat', 'keema', 'prawn', 'pork']):
        return 'poultry_meat'
    if any(k in n for k in ['egg', 'omelet', 'anda']):
        return 'egg'
    if any(k in n for k in ['dal', 'lentil', 'moong', 'chana', 'rajma', 'pulse', 'sambhar', 'chhole']):
        return 'dal_pulse'
    if any(k in n for k in ['soup', 'consomme', 'broth', 'shorba']):
        return 'soup_broth'
    if any(k in n for k in ['chutney', 'achaar', 'pickle', 'sauce', 'dip']):
        return 'chutney_condiment'
    if any(k in n for k in ['salad', 'fruit', 'raita', 'cucumber', 'sprout', 'apple', 'pear', 'papaya']):
        return 'salad_fruit'
    if any(k in n for k in ['cheela', 'chilla', 'dosa', 'dhokla', 'idli', 'roti', 'paratha', 'dalia', 'oats', 'khichdi', 'poha', 'upma']):
        return 'grain_staple'
    if any(k in n for k in ['paneer', 'curd', 'dahi', 'lassi', 'chaas', 'milk', 'cheese']):
        return 'dairy'
    return 'vegetable_other'

def get_personalized_recommendations(history: UserHistoryInput, limit: int = 6, veg_only: bool = False) -> RecommendationResponse:
    profile = history.profile
    summaries = history.daily_summaries or []
    feedback_list = history.feedback_history or []
    
    target_cal = float(profile.recommended_calories or 2000)
    target_prot = float(profile.recommended_protein or 150)
    target_carb = float(profile.recommended_carbs or 250)
    target_fat = float(profile.recommended_fats or 65)
    target_fib = 25.0
    
    active_summaries = [s for s in summaries if (s.total_calories or 0) > 0]
    is_cold_start = len(active_summaries) < 1
    
    if active_summaries:
        today_s = active_summaries[-1]
        consumed_cal = float(today_s.total_calories or 0)
        consumed_prot = float(today_s.total_protein or 0)
        consumed_carb = float(today_s.total_carbs or 0)
        consumed_fat = float(today_s.total_fats or 0)
        consumed_fib = float(today_s.total_fibre or 0)
    else:
        consumed_cal = 0.0
        consumed_prot = 0.0
        consumed_carb = 0.0
        consumed_fat = 0.0
        consumed_fib = 0.0
        
    rem_cal = target_cal - consumed_cal
    rem_prot = target_prot - consumed_prot
    rem_carb = target_carb - consumed_carb
    rem_fat = target_fat - consumed_fat
    rem_fib = target_fib - consumed_fib
    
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
            
    payload = get_model()
    
    if payload is not None and 'foods_data' in payload:
        foods = payload['foods_data']
        scored_foods = []
        
        # Determine strict calorie threshold
        if rem_cal <= 0:
            cal_ceiling = 35.0  # Minimal calorie hydrating snack
        elif rem_cal < 100:
            cal_ceiling = rem_cal + 5.0
        elif rem_cal < 300:
            cal_ceiling = rem_cal * 1.05
        else:
            cal_ceiling = min(rem_cal, 650.0)
            
        for idx, food in enumerate(foods):
            fid = int(food.get('id', idx + 1))
            
            if fid in rejected_ids:
                continue
                
            diet = str(food.get('diet_type', '')).lower()
            if veg_only and diet != 'veg':
                continue
                
            f_cal = float(food['energy_kcal'])
            f_prot = float(food['protein_g'])
            f_carb = float(food['carb_g'])
            f_fat = float(food['fat_g'])
            f_fib = float(food['fibre_g'])
            
            # HARD CONSTRAINT: Must fit within remaining calorie budget
            if f_cal > cal_ceiling:
                continue
                
            score = 60.0
            explanations = []
            
            # Calorie Fit
            if rem_cal > 0 and f_cal <= rem_cal:
                score += 25.0
                explanations.append(f"Fits within remaining {rem_cal:.0f} kcal budget ({f_cal:.1f} kcal).")
            elif rem_cal <= 0 and f_cal <= 25.0:
                score += 30.0
                explanations.append("Minimal calorie snack to stay within your daily goal.")
            else:
                score -= (f_cal - rem_cal) * 3.0
                
            # FIBRE REWARD
            if rem_fib > 0 and f_fib >= 1.5:
                fib_boost = min(35.0, f_fib * 6.0)
                score += fib_boost
                explanations.append(f"Provides {f_fib:.1f}g fiber to bridge your remaining fiber goal.")
            elif f_fib >= 3.0:
                score += 15.0
                
            # FAT CONSTRAINT & PENALTY
            if rem_fat <= 0:
                if f_fat <= 1.0:
                    score += 25.0
                    explanations.append("Ultra-low fat (<1g) to prevent exceeding your daily fat limit.")
                elif f_fat > 2.5:
                    score -= (f_fat - 2.5) * 8.0
            elif rem_fat > 10.0 and f_fat <= rem_fat:
                score += 10.0
                
            # PROTEIN REWARD OR PENALTY
            if rem_prot <= 0:
                if f_prot > 4.0:
                    score -= (f_prot - 4.0) * 5.0
                else:
                    score += 10.0
            elif rem_prot > 15.0:
                if f_prot >= 8.0:
                    score += min(30.0, f_prot * 2.2)
                    explanations.append(f"Rich in protein ({f_prot:.1f}g) to meet your daily target.")
                elif f_prot >= 4.0:
                    score += 12.0
                    
            # CARBS REWARD
            if rem_carb > 25.0 and f_carb >= 5.0 and f_fat <= 2.0:
                score += min(20.0, f_carb * 1.2)
                
            # FEEDBACK BOOST
            if fid in accepted_ids:
                score += 35.0
                explanations.append("Saved in your favorites.")
            if fid in consumed_ids:
                score += 20.0
                
            cat = get_category(food['food_name'], diet)
            scored_foods.append((score, food, explanations[:3], fid, cat))
            
        scored_foods.sort(key=lambda x: x[0], reverse=True)
        
        # Category diversity caps to prevent mono-dish dominance (e.g. 4 chicken dishes)
        max_per_cat = {
            'poultry_meat': 1,
            'egg': 1,
            'chutney_condiment': 1,
            'dal_pulse': 2,
            'grain_staple': 2,
            'dairy': 2,
            'soup_broth': 2,
            'salad_fruit': 2,
            'vegetable_other': 2
        }
        
        cat_counts = {}
        diverse_selected = []
        for s in scored_foods:
            cat = s[4]
            lim = max_per_cat.get(cat, 2)
            if cat_counts.get(cat, 0) >= lim:
                continue
            diverse_selected.append(s)
            cat_counts[cat] = cat_counts.get(cat, 0) + 1
            if len(diverse_selected) == limit:
                break
                
        # Fill remaining slots if needed
        if len(diverse_selected) < limit:
            for s in scored_foods:
                if s not in diverse_selected:
                    diverse_selected.append(s)
                if len(diverse_selected) == limit:
                    break
                    
        items = []
        for score, f, exp, fid, cat in diverse_selected[:limit]:
            if not exp:
                exp = ["Nutritious Indian food option aligned with your remaining daily budget."]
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
            model_version=payload.get('model_version', 'recommendation_model_v1')
        )
    else:
        # Fallback list
        all_fallbacks = [
            RecommendationItem(
                food_id=142, food_code="FD0142", food_name="Gooseberry / Amla salad",
                energy_kcal=43.0, protein_g=1.4, carb_g=8.8, fat_g=0.6, fibre_g=4.6,
                serving_unit="serving", score=92.0,
                explanations=["Fits within remaining calorie budget.", "Rich in dietary fiber."]
            ),
            RecommendationItem(
                food_id=454, food_code="FD0454", food_name="Mixed vegetable clear soup",
                energy_kcal=52.0, protein_g=1.8, carb_g=9.5, fat_g=0.4, fibre_g=2.8,
                serving_unit="bowl", score=89.5,
                explanations=["Ultra-low calorie and fat.", "Rich in vitamins and minerals."]
            ),
            RecommendationItem(
                food_id=884, food_code="FD0884", food_name="Moong bean dosa (Pesarattu)",
                energy_kcal=285.96, protein_g=12.32, carb_g=31.91, fat_g=11.67, fibre_g=6.04,
                serving_unit="serving", score=88.0,
                explanations=["High protein Indian staple.", "High dietary fiber."]
            ),
            RecommendationItem(
                food_id=28, food_code="FD0028", food_name="Besan chilla with vegetables",
                energy_kcal=165.0, protein_g=8.5, carb_g=22.0, fat_g=4.5, fibre_g=4.5,
                serving_unit="serving", score=85.0,
                explanations=["Rich in plant protein and fiber.", "Moderate calories."]
            )
        ]
        filtered = [item for item in all_fallbacks if item.food_id not in rejected_ids]
        return RecommendationResponse(
            recommendations=filtered[:limit],
            is_cold_start=True,
            model_version="recommendation_fallback_v1"
        )
