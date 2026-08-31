from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class UserProfileInput(BaseModel):
    user_id: int
    age: Optional[int] = 25
    gender: Optional[str] = 'male'
    height_cm: Optional[float] = 170.0
    weight_kg: Optional[float] = 70.0
    bmi: Optional[float] = 24.2
    activity_level: Optional[str] = 'sedentary'
    goal: Optional[str] = 'maintain'
    recommended_calories: Optional[int] = 2000
    recommended_protein: Optional[int] = 150
    recommended_carbs: Optional[int] = 250
    recommended_fats: Optional[int] = 65

class DailyLogSummaryItem(BaseModel):
    log_date: str
    total_calories: float
    total_protein: float
    total_carbs: float
    total_fats: float
    total_fibre: Optional[float] = 0.0
    total_calcium: Optional[float] = 0.0

class UserHistoryInput(BaseModel):
    as_of_date: Optional[str] = None
    profile: UserProfileInput
    daily_summaries: List[DailyLogSummaryItem] = []
    weight_history: List[Dict[str, Any]] = []
    feedback_history: List[Dict[str, Any]] = []

class CaloriePredictionResponse(BaseModel):
    predicted_target: int
    baseline_target: int
    adaptive_adjustment: int
    confidence: float
    explanation: str
    is_cold_start: bool
    model_version: str

class RiskItem(BaseModel):
    nutrient: str
    risk_level: str  # LOW, MEDIUM, HIGH
    probability: float
    status: str
    recommendation: str

class RiskPredictionResponse(BaseModel):
    nutritional_risks: List[RiskItem]
    is_cold_start: bool
    model_version: str
    explanation: str

class AdherenceResponse(BaseModel):
    predicted_adherence_pct: float
    adherence_risk: str  # LOW, MEDIUM, HIGH
    positive_factors: List[str]
    risk_factors: List[str]
    is_cold_start: bool
    model_version: str

class FeedbackInput(BaseModel):
    user_id: int
    food_item_id: int
    action: str  # accepted, rejected, consumed, skipped

class RecommendationItem(BaseModel):
    food_id: int
    food_code: Optional[str] = ''
    food_name: str
    energy_kcal: float
    protein_g: float
    carb_g: float
    fat_g: float
    fibre_g: float
    serving_unit: str
    score: float
    explanations: List[str]
    food_icon: Optional[str] = ''
    category: Optional[str] = ''
    gap_closure_pct: Optional[int] = None
    overshoot_warning: Optional[str] = None

class RecommendationResponse(BaseModel):
    recommendations: List[RecommendationItem]
    is_cold_start: bool
    model_version: str

class PNISScoreResponse(BaseModel):
    pnis_score: int
    grade: str
    calorie_adherence_subscore: int
    protein_adequacy_subscore: int
    fiber_adequacy_subscore: int
    diet_diversity_subscore: int
    consistency_subscore: int
    status_summary: str
    is_cold_start: bool
    logging_days: int = 0
    days_required: int = 14

class MealItem(BaseModel):
    meal_type: str  # Breakfast, Lunch, Snacks, Dinner
    food_id: int
    food_name: str
    servings: float
    serving_unit: str
    calories: float
    protein_g: float
    carb_g: float
    fat_g: float
    fibre_g: float
    reason: str

class MealPlanResponse(BaseModel):
    target_date: str
    total_calories: float
    total_protein: float
    total_carbs: float
    total_fats: float
    total_fibre: float
    target_calories: int
    target_protein: int
    target_carbs: int
    target_fats: int
    target_fibre: int
    meals: List[MealItem]
    is_cold_start: bool

class WeightForecastResponse(BaseModel):
    current_weight_kg: float
    target_date: str
    days_ahead: int
    predicted_weight_kg: float
    prediction_interval: Dict[str, float] = Field(default_factory=lambda: {"lower": 0.0, "upper": 0.0})
    daily_change_kg: float
    projected_change_kg: float
    trend: str  # losing, gaining, maintaining
    confidence: float
    explanation: str
    historical_points: Optional[List[Dict[str, Any]]] = []
    future_trajectory: Optional[List[Dict[str, Any]]] = []
    is_cold_start: bool
    model_version: str
    logging_days: int = 0
    days_required: int = 14

class WeightGoalResponse(BaseModel):
    current_weight_kg: float
    target_weight_kg: float
    weight_gap_kg: float
    estimated_days: Optional[int] = None
    estimated_date: Optional[str] = None
    daily_change_kg: float
    on_track: bool
    confidence: float
    explanation: str
    trajectory: Optional[List[Dict[str, Any]]] = []
    logging_days: int = 0
    days_required: int = 14
    is_cold_start: bool
    model_version: str

