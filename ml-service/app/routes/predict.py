import os
import json
from typing import Optional
from fastapi import APIRouter, HTTPException, Query
from app.schemas.prediction_schemas import (
    UserHistoryInput, CaloriePredictionResponse,
    RiskPredictionResponse, AdherenceResponse,
    RecommendationResponse, PNISScoreResponse, MealPlanResponse,
    WeightForecastResponse, WeightGoalResponse
)
from app.services.calorie_service import predict_adaptive_calories
from app.services.risk_service import predict_nutritional_risk
from app.services.adherence_service import predict_goal_adherence
from app.services.recommendation_service import get_personalized_recommendations
from app.services.pnis_service import calculate_pnis_score
from app.services.meal_planner_service import generate_adaptive_meal_plan
from app.services.weight_service import predict_weight_on_date, predict_days_to_target

router = APIRouter()

METRICS_PATH = 'ml-service/saved_models/metrics_v1.json'

@router.post("/calorie", response_model=CaloriePredictionResponse)
def get_calorie_prediction(history: UserHistoryInput):
    try:
        return predict_adaptive_calories(history)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/risk", response_model=RiskPredictionResponse)
def get_risk_prediction(history: UserHistoryInput):
    try:
        return predict_nutritional_risk(history)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/adherence", response_model=AdherenceResponse)
def get_adherence_prediction(history: UserHistoryInput):
    try:
        return predict_goal_adherence(history)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/recommendations", response_model=RecommendationResponse)
def get_recommendations(
    history: UserHistoryInput,
    limit: int = Query(6, ge=1, le=20),
    veg_only: bool = False,
    mode: Optional[str] = Query("max"),
    target_macro: Optional[str] = Query(None),
):
    try:
        return get_personalized_recommendations(
            history, limit=limit, veg_only=veg_only,
            mode=mode, target_macro=target_macro
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/pnis", response_model=PNISScoreResponse)
def get_pnis(history: UserHistoryInput):
    try:
        return calculate_pnis_score(history)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/meal-plan", response_model=MealPlanResponse)
def get_meal_plan(history: UserHistoryInput, date: str = ""):
    try:
        return generate_adaptive_meal_plan(history, target_date=date)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/weight-forecast", response_model=WeightForecastResponse)
def get_weight_forecast(history: UserHistoryInput, target_date: str = Query("", description="ISO date YYYY-MM-DD")):
    try:
        return predict_weight_on_date(history, target_date)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/weight-goal", response_model=WeightGoalResponse)
def get_weight_goal(history: UserHistoryInput, target_weight: float = Query(..., ge=35.0, le=200.0)):
    try:
        return predict_days_to_target(history, target_weight)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/metrics")
def get_model_evaluation_metrics():
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, 'r') as f:
            return json.load(f)
    raise HTTPException(status_code=404, detail="Model evaluation metrics not found. Run training script first.")
