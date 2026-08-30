import os
from datetime import datetime, date, timedelta

import joblib
import numpy as np
import pandas as pd

from app.schemas.prediction_schemas import (
    UserHistoryInput,
    WeightForecastResponse,
    WeightGoalResponse,
)

KCAL_PER_KG = 7700.0
MIN_DAILY_RATE = -0.15  # ~1.05 kg/week loss ceiling
MAX_DAILY_RATE = 0.12   # ~0.84 kg/week gain ceiling
MAX_HORIZON_DAYS = 365
GOAL_TOLERANCE_KG = 0.2

ACTIVITY_MAP = {
    'sedentary': 'Sedentary',
    'light': 'Lightly active',
    'moderate': 'Moderately active',
    'active': 'Very active',
    'very-active': 'Extra active',
}

ACTIVITY_MULTIPLIERS = {
    'sedentary': 1.2,
    'light': 1.375,
    'moderate': 1.55,
    'active': 1.725,
    'very-active': 1.9,
}

DAYS_REQUIRED = 14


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
    path = _find_model_path('weight_model_v1.joblib')
    if _model_payload is None and os.path.exists(path):
        try:
            _model_payload = joblib.load(path)
        except Exception as e:
            print(f"Warning: Could not load weight model: {e}")
    return _model_payload


def _parse_date(value):
    if value is None:
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = str(value).strip()[:10]
    try:
        return datetime.strptime(text, '%Y-%m-%d').date()
    except ValueError:
        return None


def _maintenance_tdee(profile):
    age = profile.age or 25
    gender = (profile.gender or 'male').lower()
    height = profile.height_cm or 170.0
    weight = profile.weight_kg or 70.0
    activity = profile.activity_level or 'sedentary'
    bmr = 10 * weight + 6.25 * height - 5 * age + (5 if gender == 'male' else -161)
    return bmr * ACTIVITY_MULTIPLIERS.get(activity, 1.2)


def _sorted_weights(history: UserHistoryInput):
    rows = []
    for item in history.weight_history or []:
        if not isinstance(item, dict):
            continue
        kg = item.get('weight_kg')
        recorded = _parse_date(item.get('recorded_date'))
        if kg is None or recorded is None:
            continue
        try:
            rows.append((recorded, float(kg)))
        except (TypeError, ValueError):
            continue
    rows.sort(key=lambda r: r[0])
    return rows


def _current_weight(history: UserHistoryInput):
    weights = _sorted_weights(history)
    if weights:
        return weights[-1][1]
    return float(history.profile.weight_kg or 70.0)


def _observed_daily_rate(weights):
    if len(weights) < 2:
        return None
    first_date, first_kg = weights[0]
    last_date, last_kg = weights[-1]
    span = max(1, (last_date - first_date).days)
    return (last_kg - first_kg) / float(span)


def _feature_row(history: UserHistoryInput, avg_cals: float, avg_prot: float, avg_carbs: float, avg_fats: float):
    profile = history.profile
    weight = _current_weight(history)
    height = profile.height_cm or 170.0
    bmi = profile.bmi or round(weight / ((height / 100.0) ** 2), 2)
    gender_raw = (profile.gender or 'Male').capitalize()
    if gender_raw not in ['Female', 'Male']:
        gender_val = 'Other'
    else:
        gender_val = gender_raw

    activity_label = ACTIVITY_MAP.get(profile.activity_level or 'sedentary', 'Sedentary')

    return {
        'Age': profile.age or 25,
        'Height_cm': int(round(height)),
        'Weight_kg': int(round(weight)),
        'BMI': float(bmi),
        'Caloric_Intake': int(round(avg_cals)),
        'Protein_Intake': int(round(avg_prot)),
        'Carbohydrate_Intake': int(round(avg_carbs)),
        'Fat_Intake': int(round(avg_fats)),
        'Gender': gender_val,
        'Activity_Label': activity_label,
        'Recommended_Meal_Plan': 'Balanced Diet'
    }


def _goal_prior_rate(goal: str):
    if goal == 'lose':
        return -0.5 / 7.0
    if goal == 'gain':
        return 0.25 / 7.0
    return 0.0


def estimate_daily_rate(history: UserHistoryInput):
    """Blend 14-day weight trend, energy-balance physics, and the magic.csv-trained regressor."""
    profile = history.profile
    completed = [s for s in (history.daily_summaries or []) if s.log_date != history.as_of_date]
    active = [s for s in completed if (s.total_calories or 0) > 0]
    logging_days = len(active)

    tdee = _maintenance_tdee(profile)
    avg_cals = float(np.mean([s.total_calories for s in active])) if active else tdee
    avg_prot = float(np.mean([s.total_protein for s in active])) if active else (profile.recommended_protein or 150)
    avg_carbs = float(np.mean([s.total_carbs for s in active])) if active else (profile.recommended_carbs or 250)
    avg_fats = float(np.mean([s.total_fats for s in active])) if active else (profile.recommended_fats or 65)

    weights = _sorted_weights(history)
    observed = _observed_daily_rate(weights)

    cold_start = logging_days < DAYS_REQUIRED and len(weights) < 2

    # Predict baseline maintenance energy using model trained on magic.csv
    payload = get_model()
    model_tdee = tdee
    if payload is not None:
        try:
            raw_row = _feature_row(history, avg_cals, avg_prot, avg_carbs, avg_fats)
            df_raw = pd.DataFrame([raw_row])
            df_encoded = pd.get_dummies(df_raw, drop_first=True)
            for col in payload['feature_columns']:
                if col not in df_encoded.columns:
                    df_encoded[col] = 0
            df_in = df_encoded[payload['feature_columns']]
            model_tdee = float(payload['pipeline'].predict(df_in)[0])
        except Exception as e:
            model_tdee = tdee

    # Effective energy rate from magic.csv model
    surplus = avg_cals - model_tdee
    energy_rate = surplus / KCAL_PER_KG

    if observed is not None and logging_days >= 3:
        rate = 0.55 * observed + 0.45 * energy_rate
    elif observed is not None:
        rate = 0.70 * observed + 0.30 * energy_rate
    elif logging_days >= 3:
        rate = energy_rate
    else:
        rate = _goal_prior_rate(profile.goal or 'maintain')

    rate = float(np.clip(rate, MIN_DAILY_RATE, MAX_DAILY_RATE))

    if abs(rate) < 0.005:
        confidence = 0.65 if cold_start else 0.82
    elif logging_days >= 10 and len(weights) >= 3:
        confidence = 0.92
    elif logging_days >= 3 or len(weights) >= 2:
        confidence = 0.84
    else:
        confidence = 0.60

    return {
        'rate': rate,
        'tdee': model_tdee,
        'avg_cals': avg_cals,
        'logging_days': logging_days,
        'weight_points': len(weights),
        'cold_start': cold_start,
        'confidence': round(confidence, 2),
        'current_weight': round(_current_weight(history), 1),
        'model_loaded': payload is not None,
    }


def _trend_label(rate: float):
    if rate <= -0.01:
        return 'losing'
    if rate >= 0.01:
        return 'gaining'
    return 'maintaining'


def _adapted_weight(current: float, rate: float, days: int):
    """Slight metabolic slowdown on long horizons so projections stay conservative."""
    if days <= 0:
        return current
    adaptation = max(0.55, 1.0 - 0.0015 * days)
    predicted = current + rate * days * adaptation
    return round(max(35.0, min(200.0, predicted)), 1)


def predict_weight_on_date(history: UserHistoryInput, target_date: str) -> WeightForecastResponse:
    stats = estimate_daily_rate(history)
    today = date.today()
    parsed = _parse_date(target_date)
    if parsed is None:
        parsed = today + timedelta(days=30)
    if parsed <= today:
        parsed = today + timedelta(days=1)

    days_ahead = min(MAX_HORIZON_DAYS, (parsed - today).days)
    current_w = stats['current_weight']
    predicted = _adapted_weight(current_w, stats['rate'], days_ahead)
    change = round(predicted - current_w, 1)
    trend = _trend_label(stats['rate'])
    version = 'weight_magic_v1' if stats['model_loaded'] and not stats['cold_start'] else 'weight_baseline_v1'

    # Prediction Interval / Range (e.g. ± 0.015 kg/day uncertainty margin)
    uncertainty = round(min(3.5, max(0.5, 0.02 * days_ahead * (1.1 - stats['confidence']))), 1)
    lower_w = round(max(35.0, predicted - uncertainty), 1)
    upper_w = round(min(200.0, predicted + uncertainty), 1)

    # Historical points (last 14 days)
    weights = _sorted_weights(history)
    historical_points = []
    if weights:
        for d, kg in weights[-14:]:
            historical_points.append({"date": d.isoformat(), "weight": round(kg, 1), "type": "actual"})
    else:
        historical_points.append({"date": today.isoformat(), "weight": current_w, "type": "actual"})

    # Forward Trajectory points
    future_trajectory = []
    step = max(1, days_ahead // 15)
    for day_i in range(0, days_ahead + 1, step):
        step_date = today + timedelta(days=day_i)
        step_w = _adapted_weight(current_w, stats['rate'], day_i)
        future_trajectory.append({
            "date": step_date.isoformat(),
            "days_ahead": day_i,
            "weight": step_w,
            "type": "predicted"
        })

    if future_trajectory[-1]["days_ahead"] != days_ahead:
        future_trajectory.append({
            "date": parsed.isoformat(),
            "days_ahead": days_ahead,
            "weight": predicted,
            "type": "predicted"
        })

    if stats['cold_start']:
        explanation = (
            f"Limited 14-day history; using profile prior & magic.csv energy model. "
            f"At approximately {stats['rate']:+.3f} kg/day, estimated weight is {predicted} kg on {parsed.isoformat()}."
        )
    else:
        surplus = stats['avg_cals'] - stats['tdee']
        explanation = (
            f"Evaluated over your last {min(14, max(stats['logging_days'], stats['weight_points']))} days "
            f"with intake at {surplus:+.0f} kcal vs model baseline. "
            f"Estimated change is {change:+.1f} kg by {parsed.isoformat()} ({stats['rate']:+.3f} kg/day)."
        )

    return WeightForecastResponse(
        current_weight_kg=current_w,
        target_date=parsed.isoformat(),
        days_ahead=days_ahead,
        predicted_weight_kg=predicted,
        prediction_interval={"lower": lower_w, "upper": upper_w},
        daily_change_kg=round(stats['rate'], 4),
        projected_change_kg=change,
        trend=trend,
        confidence=stats['confidence'],
        explanation=explanation,
        historical_points=historical_points,
        future_trajectory=future_trajectory,
        is_cold_start=stats['cold_start'],
        logging_days=min(stats['logging_days'], DAYS_REQUIRED),
        days_required=DAYS_REQUIRED,
        model_version=version
    )


def predict_days_to_target(history: UserHistoryInput, target_weight_kg: float) -> WeightGoalResponse:
    stats = estimate_daily_rate(history)
    current = stats['current_weight']
    try:
        target = float(target_weight_kg)
    except (TypeError, ValueError):
        target = current
    target = round(max(35.0, min(200.0, target)), 1)
    gap = round(target - current, 1)
    rate = stats['rate']
    version = 'weight_magic_v1' if stats['model_loaded'] and not stats['cold_start'] else 'weight_baseline_v1'

    # Edge Case 1 & 2: Goal already reached / within tolerance
    if abs(gap) <= GOAL_TOLERANCE_KG:
        return WeightGoalResponse(
            current_weight_kg=current,
            target_weight_kg=target,
            weight_gap_kg=gap,
            estimated_days=0,
            estimated_date=date.today().isoformat(),
            daily_change_kg=round(rate, 4),
            on_track=True,
            confidence=stats['confidence'],
            explanation="You have already achieved this target weight.",
            trajectory=[{"date": date.today().isoformat(), "weight": current}],
            logging_days=min(stats['logging_days'], DAYS_REQUIRED),
            days_required=DAYS_REQUIRED,
            is_cold_start=stats['cold_start'],
            model_version=version
        )

    # Edge Case 8: Target direction opposes current rate
    same_direction = (gap < 0 and rate < -0.005) or (gap > 0 and rate > 0.005)
    if not same_direction:
        needed = 'deficit / weight loss' if gap < 0 else 'surplus / weight gain'
        explanation = (
            f"Your current trajectory is {stats['rate']:+.3f} kg/day ({_trend_label(rate)}). "
            f"To reach {target} kg ({abs(gap):.1f} kg gap), a sustained {needed} dietary adjustment is needed."
        )
        return WeightGoalResponse(
            current_weight_kg=current,
            target_weight_kg=target,
            weight_gap_kg=gap,
            estimated_days=None,
            estimated_date=None,
            daily_change_kg=round(rate, 4),
            on_track=False,
            confidence=stats['confidence'],
            explanation=explanation,
            trajectory=[],
            logging_days=min(stats['logging_days'], DAYS_REQUIRED),
            days_required=DAYS_REQUIRED,
            is_cold_start=stats['cold_start'],
            model_version=version
        )

    # Simulate forward trajectory up to target
    raw_days = abs(gap) / abs(rate)
    days = int(np.ceil(raw_days / max(0.55, 1.0 - 0.0015 * raw_days)))
    days = max(1, min(MAX_HORIZON_DAYS, days))
    eta = date.today() + timedelta(days=days)

    trajectory = []
    step = max(1, days // 12)
    today = date.today()
    for d_idx in range(0, days + 1, step):
        t_date = today + timedelta(days=d_idx)
        w = _adapted_weight(current, rate, d_idx)
        trajectory.append({"date": t_date.isoformat(), "days": d_idx, "weight": w})

    if trajectory[-1]["days"] != days:
        trajectory.append({"date": eta.isoformat(), "days": days, "weight": target})

    if days >= MAX_HORIZON_DAYS:
        explanation = (
            f"At {rate:+.3f} kg/day, reaching {target} kg is estimated to take over 365 days. "
            "A slightly larger calorie adjustment will accelerate progress."
        )
    else:
        explanation = (
            f"At {rate:+.3f} kg/day based on magic.csv energy modeling and intake history, "
            f"{target} kg is estimated in {days} days (around {eta.isoformat()})."
        )

    return WeightGoalResponse(
        current_weight_kg=current,
        target_weight_kg=target,
        weight_gap_kg=gap,
        estimated_days=days,
        estimated_date=eta.isoformat(),
        daily_change_kg=round(rate, 4),
        on_track=True,
        confidence=stats['confidence'],
        explanation=explanation,
        trajectory=trajectory,
        logging_days=min(stats['logging_days'], DAYS_REQUIRED),
        days_required=DAYS_REQUIRED,
        is_cold_start=stats['cold_start'],
        model_version=version
    )
