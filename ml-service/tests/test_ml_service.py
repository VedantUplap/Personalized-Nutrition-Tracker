import pytest
from app.schemas.prediction_schemas import UserProfileInput, UserHistoryInput, DailyLogSummaryItem
from app.services.calorie_service import predict_adaptive_calories
from app.services.risk_service import predict_nutritional_risk
from app.services.adherence_service import predict_goal_adherence
from app.services.recommendation_service import get_personalized_recommendations
from app.services.pnis_service import calculate_pnis_score
from app.services.meal_planner_service import generate_adaptive_meal_plan
from app.services.weight_service import predict_weight_on_date, predict_days_to_target

@pytest.fixture
def sample_profile():
    return UserProfileInput(
        user_id=1,
        age=30,
        gender='male',
        height_cm=175.0,
        weight_kg=75.0,
        bmi=24.5,
        activity_level='moderate',
        goal='lose',
        recommended_calories=2100,
        recommended_protein=158,
        recommended_carbs=262,
        recommended_fats=70
    )

@pytest.fixture
def cold_start_history(sample_profile):
    return UserHistoryInput(
        profile=sample_profile,
        daily_summaries=[],
        weight_history=[]
    )

@pytest.fixture
def full_history(sample_profile):
    summaries = [
        DailyLogSummaryItem(
            log_date=f"2026-08-{d:02d}",
            total_calories=2050.0 + (d % 3)*50,
            total_protein=140.0 + d,
            total_carbs=240.0,
            total_fats=65.0,
            total_fibre=18.0 + (d % 4),
            total_calcium=500.0
        ) for d in range(1, 11)
    ]
    return UserHistoryInput(
        profile=sample_profile,
        daily_summaries=summaries,
        weight_history=[
            {'recorded_date': '2026-08-01', 'weight_kg': 76.0},
            {'recorded_date': '2026-08-10', 'weight_kg': 75.0}
        ],
        feedback_history=[
            {'food_item_id': 5, 'action': 'rejected'},
            {'food_item_id': 10, 'action': 'accepted'}
        ]
    )

def test_calorie_prediction_cold_start(cold_start_history):
    res = predict_adaptive_calories(cold_start_history)
    assert res.is_cold_start is True
    assert res.predicted_target > 1200
    assert res.adaptive_adjustment == 0

def test_calorie_prediction_full_history(full_history):
    res = predict_adaptive_calories(full_history)
    assert isinstance(res.predicted_target, int)
    assert res.predicted_target >= 1200

def test_risk_prediction(full_history):
    res = predict_nutritional_risk(full_history)
    assert len(res.nutritional_risks) >= 3
    assert res.nutritional_risks[0].risk_level in ['LOW', 'MEDIUM', 'HIGH']

def test_adherence_prediction(full_history):
    res = predict_goal_adherence(full_history)
    assert 0 <= res.predicted_adherence_pct <= 100
    assert res.adherence_risk in ['LOW', 'MEDIUM', 'HIGH']
    assert len(res.positive_factors) > 0

def test_recommendations_with_feedback(full_history):
    res = get_personalized_recommendations(full_history, limit=5)
    assert len(res.recommendations) == 5
    food_ids = [r.food_id for r in res.recommendations]
    # Food ID 5 was rejected, so it should not be at top 1 position
    if food_ids:
        assert food_ids[0] != 5

def test_pnis_score(full_history):
    res = calculate_pnis_score(full_history)
    assert 0 <= res.pnis_score <= 100
    assert res.grade in ['A+', 'A', 'B', 'C']

def test_meal_planner(full_history):
    res = generate_adaptive_meal_plan(full_history)
    assert len(res.meals) == 4
    assert res.total_calories > 0

def test_weight_forecast_future_date(full_history):
    res = predict_weight_on_date(full_history, "2099-12-31")
    assert res.days_ahead >= 1
    assert 35.0 <= res.predicted_weight_kg <= 200.0
    assert res.trend in ['losing', 'gaining', 'maintaining']
    assert res.target_date >= "2026-01-01"

def test_weight_goal_already_there(full_history):
    current = full_history.profile.weight_kg
    res = predict_days_to_target(full_history, current)
    assert res.estimated_days == 0
    assert res.on_track is True

def test_weight_goal_returns_days_or_off_track(full_history):
    res = predict_days_to_target(full_history, 70.0)
    assert res.target_weight_kg == 70.0
    if res.on_track:
        assert res.estimated_days is not None
        assert res.estimated_days >= 0
    else:
        assert res.estimated_days is None
