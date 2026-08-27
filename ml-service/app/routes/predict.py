import os
import json
from fastapi import APIRouter, HTTPException, Query
from app.schemas.prediction_schemas import (
    UserHistoryInput, CaloriePredictionResponse,
    RiskPredictionResponse, AdherenceResponse,
    RecommendationResponse, PNISScoreResponse, MealPlanResponse
)
from app.services.calorie_service import predict_adaptive_calories
from app.services.risk_service import predict_nutritional_risk
from app.services.adherence_service import predict_goal_adherence
from app.services.recommendation_service import get_personalized_recommendations
from app.services.pnis_service import calculate_pnis_score
from app.services.meal_planner_service import generate_adaptive_meal_plan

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
def get_recommendations(history: UserHistoryInput, limit: int = Query(6, ge=1, le=20)):
    try:
        return get_personalized_recommendations(history, limit=limit)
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

@router.get("/metrics")
def get_model_evaluation_metrics():
    if os.path.exists(METRICS_PATH):
        with open(METRICS_PATH, 'r') as f:
            return json.load(f)
    raise HTTPException(status_code=404, detail="Model evaluation metrics not found. Run training script first.")
