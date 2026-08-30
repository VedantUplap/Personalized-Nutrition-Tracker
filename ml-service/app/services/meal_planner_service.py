import os
import joblib
import numpy as np
from app.schemas.prediction_schemas import UserHistoryInput, MealPlanResponse, MealItem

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
            print(f"Warning: Could not load recommendation model for meal planning: {e}")
    return _model_payload

DEFAULT_MEAL_TEMPLATES = [
    {
        "meal_type": "Breakfast",
        "food_id": 1,
        "food_name": "Hot tea (Garam Chai) & Oats Porridge",
        "servings": 1.0,
        "serving_unit": "bowl",
        "calories": 320.0,
        "protein_g": 12.0,
        "carb_g": 48.0,
        "fat_g": 6.0,
        "fibre_g": 5.5,
        "reason": "Provides steady morning energy and fiber."
    },
    {
        "meal_type": "Lunch",
        "food_id": 2,
        "food_name": "Dal Makhani & Chapati with Sprouts Salad",
        "servings": 1.0,
        "serving_unit": "plate",
        "calories": 580.0,
        "protein_g": 24.0,
        "carb_g": 78.0,
        "fat_g": 14.0,
        "fibre_g": 9.0,
        "reason": "High protein and complex carbohydrates to power your afternoon."
    },
    {
        "meal_type": "Snacks",
        "food_id": 3,
        "food_name": "Roasted Chana & Fruit Punch",
        "servings": 1.0,
        "serving_unit": "portion",
        "calories": 210.0,
        "protein_g": 9.0,
        "carb_g": 32.0,
        "fat_g": 3.5,
        "fibre_g": 4.0,
        "reason": "Light protein-dense snack to prevent evening cravings."
    },
    {
        "meal_type": "Dinner",
        "food_id": 4,
        "food_name": "Paneer Tikka with Brown Rice",
        "servings": 1.0,
        "serving_unit": "plate",
        "calories": 540.0,
        "protein_g": 28.0,
        "carb_g": 52.0,
        "fat_g": 18.0,
        "fibre_g": 4.5,
        "reason": "Rich in protein and easy to digest before sleep."
    }
]

def generate_adaptive_meal_plan(history: UserHistoryInput, target_date: str = "") -> MealPlanResponse:
    profile = history.profile
    target_cal = profile.recommended_calories or 2000
    target_prot = profile.recommended_protein or 150
    target_carb = profile.recommended_carbs or 250
    target_fat = profile.recommended_fats or 65
    target_fib = 25
    
    active_summaries = [s for s in history.daily_summaries if s.total_calories > 0]
    is_cold_start = len(active_summaries) < 3
    
    # Load candidate foods if available
    foods = []
    payload = get_model()
    if payload:
        foods = payload.get('foods_data', [])
            
    meals = []
    
    if foods and len(foods) > 20:
        # Split target calories across meals: Breakfast 25%, Lunch 35%, Snacks 15%, Dinner 25%
        meal_splits = [
            ("Breakfast", 0.25),
            ("Lunch", 0.35),
            ("Snacks", 0.15),
            ("Dinner", 0.25)
        ]
        
        for m_type, fraction in meal_splits:
            m_target_cal = target_cal * fraction
            
            # Find best matching food item in candidate foods
            best_food = None
            best_diff = 999999
            
            for f in foods:
                f_cal = f['energy_kcal']
                if f_cal > 0:
                    diff = abs(f_cal - m_target_cal)
                    if diff < best_diff:
                        best_diff = diff
                        best_food = f
                        
            if best_food:
                servings = round(max(0.8, m_target_cal / max(1.0, best_food['energy_kcal'])), 1)
                meals.append(MealItem(
                    meal_type=m_type,
                    food_id=best_food.get('id', 1),
                    food_name=best_food['food_name'],
                    servings=servings,
                    serving_unit=best_food.get('serving_unit', 'serving'),
                    calories=round(best_food['energy_kcal'] * servings, 1),
                    protein_g=round(best_food['protein_g'] * servings, 1),
                    carb_g=round(best_food['carb_g'] * servings, 1),
                    fat_g=round(best_food['fat_g'] * servings, 1),
                    fibre_g=round(best_food['fibre_g'] * servings, 1),
                    reason=f"Optimized for {m_type.lower()} calorie budget ({int(m_target_cal)} kcal)."
                ))
            else:
                tmpl = [t for t in DEFAULT_MEAL_TEMPLATES if t['meal_type'] == m_type][0]
                meals.append(MealItem(**tmpl))
    else:
        for tmpl in DEFAULT_MEAL_TEMPLATES:
            meals.append(MealItem(**tmpl))
            
    tot_cal = sum(m.calories for m in meals)
    tot_prot = sum(m.protein_g for m in meals)
    tot_carb = sum(m.carb_g for m in meals)
    tot_fat = sum(m.fat_g for m in meals)
    tot_fib = sum(m.fibre_g for m in meals)
    
    return MealPlanResponse(
        target_date=target_date or "Today",
        total_calories=round(tot_cal, 1),
        total_protein=round(tot_prot, 1),
        total_carbs=round(tot_carb, 1),
        total_fats=round(tot_fat, 1),
        total_fibre=round(tot_fib, 1),
        target_calories=target_cal,
        target_protein=target_prot,
        target_carbs=target_carb,
        target_fats=target_fat,
        target_fibre=target_fib,
        meals=meals,
        is_cold_start=is_cold_start
    )
