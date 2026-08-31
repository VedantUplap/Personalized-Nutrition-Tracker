import os
from datetime import date
import joblib
import pandas as pd
import numpy as np
from typing import List, Dict, Any, Optional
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

# ══════════════════════════════════════════════════════════════════════════════
# DYNAMIC NUTRITIONAL GAP-FILLING RECOMMENDATION ENGINE
# ══════════════════════════════════════════════════════════════════════════════

DESSERT_KEYWORDS = [
    'ladoo', 'laddu', 'burfi', 'barfi', 'halwa', 'kheer', 'cake', 'pastry',
    'sweet', 'mithai', 'chikki', 'peda', 'jalebi', 'gulab jamun', 'rasgulla',
    'malpua', 'shrikhand', 'ice cream', 'murabba', 'jam', 'jelly', 'squash',
    'syrup', 'icing', 'frosting', 'cookie', 'biscuit', 'shortbread', 'fudge',
    'drops', 'candy', 'toffee', 'custard'
]

CATEGORY_ICONS = {
    'poultry_meat': '🍗',
    'egg': '🥚',
    'dairy': '🥛',
    'dal_pulse': '🥣',
    'grain_staple': '🌾',
    'salad_fruit': '🥗',
    'soup_broth': '🍲',
    'sweet_dessert': '🍬',
    'vegetable_other': '🥬',
    'nut_seed': '🥜',
    'rice_dish': '🍚',
    'fruit': '🍎',
}

NUTRIENT_ICONS = {
    'protein': '💪',
    'carbs': '🌾',
    'fat': '🥑',
    'calories': '🔥',
    'fibre': '🌿',
}

def get_category(food_name: str, diet_type: str) -> tuple:
    """Returns (category_key, emoji_icon) for a food item."""
    n = str(food_name).lower()
    if any(k in n for k in DESSERT_KEYWORDS):
        return ('sweet_dessert', '🍬')
    if any(k in n for k in ['chicken', 'mutton', 'fish', 'meat', 'keema', 'prawn', 'pork', 'duck', 'shrimp', 'crab']):
        return ('poultry_meat', '🍗')
    if any(k in n for k in ['egg', 'omelet', 'anda']):
        return ('egg', '🥚')
    if any(k in n for k in ['dal', 'lentil', 'moong', 'chana', 'rajma', 'pulse', 'sambhar', 'chhole', 'gram', 'urad', 'masoor']):
        return ('dal_pulse', '🥣')
    if any(k in n for k in ['soup', 'consomme', 'broth', 'shorba']):
        return ('soup_broth', '🍲')
    if any(k in n for k in ['nut', 'almond', 'cashew', 'peanut', 'walnut', 'pistachio', 'seed', 'flax']):
        return ('nut_seed', '🥜')
    if any(k in n for k in ['salad', 'raita', 'cucumber', 'sprout']):
        return ('salad_fruit', '🥗')
    if any(k in n for k in ['apple', 'pear', 'papaya', 'amla', 'guava', 'orange', 'banana', 'mango', 'grape', 'fruit']):
        return ('fruit', '🍎')
    if any(k in n for k in ['biryani', 'pulao', 'rice', 'khichdi', 'khichri']):
        return ('rice_dish', '🍚')
    if any(k in n for k in ['cheela', 'chilla', 'dosa', 'dhokla', 'idli', 'roti', 'paratha', 'dalia', 'oats', 'poha', 'upma', 'chapati', 'naan']):
        return ('grain_staple', '🌾')
    if any(k in n for k in ['paneer', 'curd', 'dahi', 'lassi', 'chaas', 'milk', 'cheese', 'yogurt']):
        return ('dairy', '🥛')
    return ('vegetable_other', '🥬')


def _generate_explanation(
    gap_closures: Dict[str, float],
    deficits: list,
    f_vals: Dict[str, float],
    is_all_complete: bool = False,
) -> str:
    """Generate a dynamic, multi-nutrient explanation with emoji icons."""
    if is_all_complete:
        return "☀️ Light, low-impact option that fits within today's completed goals."

    if not deficits:
        return "⚖️ Balanced option for your current nutritional profile."

    # Rank which deficit nutrients this food meaningfully contributes to
    # Use a lower threshold (0.05 = 5% gap closure) so fewer foods get generic fallback
    contributions = []
    for name, _field, rem, target, _pen_w, _rew_m in deficits:
        gc = gap_closures.get(name, 0.0)
        fv = f_vals.get(name, 0.0)
        # Consider meaningful if closes ≥5% of gap AND provides a non-trivial amount
        min_abs = {'protein': 2.0, 'carbs': 5.0, 'fat': 1.5, 'fibre': 1.0, 'calories': 20.0}
        if gc >= 0.05 and fv >= min_abs.get(name, 1.0):
            contributions.append((name, gc))

    # Sort by gap closure descending
    contributions.sort(key=lambda x: x[1], reverse=True)

    if len(contributions) == 0:
        return "⚖️ Balanced option for your remaining nutritional gaps."

    # Build explanation based on top 1-2 contributing nutrients
    top = contributions[:2]
    icons = ''.join(NUTRIENT_ICONS.get(c[0], '') for c in top)
    nutrient_names = [c[0] for c in top]

    if len(top) == 1:
        n = nutrient_names[0]
        gc_pct = int(top[0][1] * 100)
        if gc_pct >= 40:
            return f"{icons} Strong match for your remaining {n} needs."
        elif gc_pct >= 20:
            return f"{icons} Great match for your remaining {n} needs."
        else:
            return f"{icons} Helps cover your remaining {n} gap."
    else:
        n1, n2 = nutrient_names[0], nutrient_names[1]
        total_gc = top[0][1] + top[1][1]
        if total_gc >= 0.50:
            return f"{icons} Strong match for your {n1} and {n2} needs."
        elif total_gc >= 0.25:
            return f"{icons} Helps cover your {n1} and {n2} gaps."
        else:
            return f"{icons} Good fit for your {n1} and {n2} targets."

    # Multi-nutrient coverage (3+)
    if len(contributions) >= 3:
        return "🎯 Strong overall match for your remaining needs."

    return "⚖️ Balanced match with minimal excess."


def score_dynamic_recommendations(
    foods: List[Dict[str, Any]],
    rem_cal: float,
    rem_prot: float,
    rem_carb: float,
    rem_fat: float,
    rem_fib: float,
    target_cal: float,
    target_prot: float,
    target_carb: float,
    target_fat: float,
    target_fib: float,
    limit: int = 6,
    veg_only: bool = False,
    mode: str = "max",
    feedback_history: List[Dict[str, Any]] = None,
    is_cold_start: bool = False,
    model_version: str = "recommendation_model_v1"
) -> RecommendationResponse:
    accepted_ids = {
        int(f.get('food_item_id')) for f in (feedback_history or [])
        if f.get('action') == 'accepted' and f.get('food_item_id') is not None
    }
    rejected_ids = {
        int(f.get('food_item_id')) for f in (feedback_history or [])
        if f.get('action') == 'rejected' and f.get('food_item_id') is not None
    }

    # Nutrients definitions: (name, field, rem, target, pen_w, rew_m)
    nutrients = [
        ('calories', 'energy_kcal', rem_cal, target_cal, 35.0, 1.0),
        ('protein',  'protein_g',  rem_prot, target_prot, 35.0, 1.4),
        ('carbs',    'carb_g',     rem_carb, target_carb, 30.0, 1.0),
        ('fat',      'fat_g',      rem_fat,  target_fat,  45.0, 0.9),
        ('fibre',    'fibre_g',    rem_fib,  target_fib,  15.0, 1.1),
    ]

    deficits = [n for n in nutrients if n[2] > 0]
    total_def_weight = sum(((n[2] / max(1.0, n[3])) * n[5]) for n in deficits) if deficits else 0.0
    is_min_mode = (mode or '').lower() in ('min', 'save', 'saver')

    scored = []

    for food in foods:
        fid = int(food.get('food_id') or food.get('id') or 0)
        if fid in rejected_ids:
            continue

        diet = str(food.get('diet_type', '')).lower()
        if veg_only and diet != 'veg':
            continue

        f_cal = float(food.get('energy_kcal', 0) or 0)
        f_prot = float(food.get('protein_g', 0) or 0)
        f_carb = float(food.get('carb_g', 0) or 0)
        f_fat = float(food.get('fat_g', 0) or 0)
        f_fib = float(food.get('fibre_g', 0) or 0)

        f_vals = {
            'calories': f_cal,
            'protein': f_prot,
            'carbs': f_carb,
            'fat': f_fat,
            'fibre': f_fib
        }

        cat_key, cat_icon = get_category(food.get('food_name', ''), diet)

        if deficits and total_def_weight > 0:
            # 1. Deficit Gap Closure Reward
            reward = 0.0
            gap_closures = {}
            contributing_count = 0

            for name, field, rem, target, pen_w, rew_m in deficits:
                w_k = ((rem / max(1.0, target)) * rew_m) / total_def_weight
                val = f_vals[name]
                useful = min(val, rem)
                g_k = useful / rem if rem > 0 else 0.0
                reward += 100.0 * w_k * g_k
                gap_closures[name] = g_k
                if g_k >= 0.10:
                    contributing_count += 1

            # Wholesome multi-nutrient coverage bonus
            if len(deficits) > 1 and contributing_count >= 2:
                reward += 10.0 * (contributing_count / len(deficits))

            # Mode adjustments: MAX amplifies closure of key deficits, MIN favors gentle fit
            if is_min_mode:
                pen_multiplier = 1.35
            else:
                reward *= 1.15
                pen_multiplier = 0.95

            # Meal staple preference over pure desserts/sweets
            if cat_key == 'sweet_dessert':
                reward -= 18.0

            # 2. Progressive Soft Excess Penalty for overfilling deficits or adding to saturated nutrients
            total_penalty = 0.0
            for name, field, rem, target, pen_w, rew_m in nutrients:
                val = f_vals[name]
                excess = max(0.0, val - max(0.0, rem))
                ratio = excess / max(1.0, target)
                pen = (pen_w * pen_multiplier) * (ratio + 2.0 * (ratio ** 2))
                total_penalty += pen

            score = reward - total_penalty
        else:
            # All nutrients complete: favor light, low calorie/fat, hydrating foods
            score = 50.0
            gap_closures = {}
            pen_multiplier = 1.4 if is_min_mode else 1.0
            for name, field, rem, target, pen_w, rew_m in nutrients:
                val = f_vals[name]
                ratio = val / max(1.0, target)
                score -= (pen_w * pen_multiplier) * (ratio + 1.5 * (ratio ** 2))
            if cat_key == 'sweet_dessert':
                score -= 20.0

        # Feedback bonus
        if fid in accepted_ids:
            score += 15.0

        # Dynamic human-readable explanation generation
        is_all_complete = (not deficits or total_def_weight == 0)
        exp_text = _generate_explanation(
            gap_closures=gap_closures if not is_all_complete else {},
            deficits=deficits,
            f_vals=f_vals,
            is_all_complete=is_all_complete,
        )

        scored.append((score, food, [exp_text], fid, cat_key, cat_icon))

    scored.sort(key=lambda x: x[0], reverse=True)

    # Category diversity caps to prevent mono-dish dominance (e.g. 5 identical chicken items)
    max_per_cat = {
        'poultry_meat': 2,
        'egg': 1,
        'dal_pulse': 2,
        'grain_staple': 2,
        'dairy': 2,
        'soup_broth': 2,
        'salad_fruit': 2,
        'vegetable_other': 2,
        'sweet_dessert': 1,
        'nut_seed': 2,
        'rice_dish': 2,
        'fruit': 2,
    }

    cat_counts = {}
    diverse_selected = []
    for s in scored:
        c = s[4]
        if cat_counts.get(c, 0) >= max_per_cat.get(c, 2):
            continue
        diverse_selected.append(s)
        cat_counts[c] = cat_counts.get(c, 0) + 1
        if len(diverse_selected) == limit:
            break

    # Fill remaining slots if needed
    if len(diverse_selected) < limit:
        for s in scored:
            if s not in diverse_selected:
                diverse_selected.append(s)
            if len(diverse_selected) == limit:
                break

    items = []
    for score, f, exp, fid, cat_key, cat_icon in diverse_selected[:limit]:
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
            explanations=exp,
            food_icon=cat_icon,
            category=cat_key,
        ))

    return RecommendationResponse(
        recommendations=items,
        is_cold_start=is_cold_start,
        model_version=model_version
    )


def get_personalized_recommendations(
    history: UserHistoryInput,
    limit: int = 6,
    veg_only: bool = False,
    mode: str = "max",
    target_macro: str = None,
) -> RecommendationResponse:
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

    payload = get_model()

    if payload is not None and 'foods_data' in payload:
        foods = payload['foods_data']
        return score_dynamic_recommendations(
            foods=foods,
            rem_cal=rem_cal, rem_prot=rem_prot, rem_carb=rem_carb, rem_fat=rem_fat, rem_fib=rem_fib,
            target_cal=target_cal, target_prot=target_prot, target_carb=target_carb, target_fat=target_fat, target_fib=target_fib,
            veg_only=veg_only,
            limit=limit,
            mode=mode,
            feedback_history=feedback_list,
            is_cold_start=is_cold_start,
            model_version=payload.get('model_version', 'recommendation_model_v1')
        )
    else:
        # Fallback list if ML model file is not available
        all_fallbacks = [
            RecommendationItem(
                food_id=540, food_code="FD0540", food_name="Roast chicken",
                energy_kcal=199.9, protein_g=20.49, carb_g=0.1, fat_g=13.06, fibre_g=0.03,
                serving_unit="serving", score=92.0,
                explanations=["💪 Great match for your remaining protein needs."],
                food_icon="🍗", category="poultry_meat"
            ),
            RecommendationItem(
                food_id=931, food_code="FD0931", food_name="Maa chaane ki dal",
                energy_kcal=344.67, protein_g=19.8, carb_g=43.11, fat_g=9.5, fibre_g=13.45,
                serving_unit="bowl", score=90.0,
                explanations=["💪🌾 Great match for your protein and carbohydrate needs."],
                food_icon="🥣", category="dal_pulse"
            ),
            RecommendationItem(
                food_id=455, food_code="FD0455", food_name="Paneer stuffed cheela/chilla",
                energy_kcal=205.19, protein_g=11.44, carb_g=19.16, fat_g=8.89, fibre_g=4.03,
                serving_unit="serving", score=88.5,
                explanations=["⚖️ Balanced option for your remaining nutritional gaps."],
                food_icon="🌾", category="grain_staple"
            ),
            RecommendationItem(
                food_id=884, food_code="FD0884", food_name="Moong bean dosa (Pesarattu)",
                energy_kcal=285.96, protein_g=12.32, carb_g=31.91, fat_g=11.67, fibre_g=6.04,
                serving_unit="serving", score=88.0,
                explanations=["💪 High protein Indian staple aligned with remaining targets."],
                food_icon="🌾", category="grain_staple"
            ),
            RecommendationItem(
                food_id=454, food_code="FD0454", food_name="Mixed vegetable clear soup",
                energy_kcal=52.0, protein_g=1.8, carb_g=9.5, fat_g=0.4, fibre_g=2.8,
                serving_unit="bowl", score=85.0,
                explanations=["☀️ Light, low-impact option with minimal excess."],
                food_icon="🍲", category="soup_broth"
            )
        ]
        filtered = [item for item in all_fallbacks if item.food_id not in rejected_ids]
        if veg_only:
            filtered = [item for item in filtered if 'chicken' not in item.food_name.lower()]
        return RecommendationResponse(
            recommendations=filtered[:limit],
            is_cold_start=True,
            model_version="recommendation_fallback_v1"
        )

