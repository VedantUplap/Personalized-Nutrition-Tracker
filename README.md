# NutriTrack AI — Adaptive & Predictive Personalized Nutrition Intelligence System

NutriTrack AI is a production-quality, machine-learning-powered personalized nutrition intelligence system. It transforms standard diet tracking into an adaptive intelligence system that learns from longitudinal dietary behavior, predicts future nutritional gaps, estimates goal adherence, dynamically personalizes Indian food recommendations with human feedback learning loops, and calculates a transparent **Personalized Nutrition Intelligence Score (PNIS)**.

---

## 1. System Architecture

```mermaid
graph TD
    Client["Frontend Dashboard (HTML5 / Vanilla JS / CSS)"]
    NodeServer["Node.js / Express Backend (Port 3000)"]
    MySQL["MySQL Database (nutritrack)"]
    FastAPI["Python FastAPI ML Service (Port 8000)"]
    
    Client -->|REST APIs + JWT| NodeServer
    NodeServer -->|SQL Queries| MySQL
    NodeServer -->|REST / HTTP Proxy| FastAPI
    
    subgraph "ML Intelligence Pipeline"
        FastAPI --> CalorieModel["Model 1: Adaptive Calorie Regressor (Random Forest)"]
        FastAPI --> RiskModel["Model 2: Nutritional Risk Classifier (Multi-output)"]
        FastAPI --> AdherenceModel["Model 3: Goal Adherence Predictor"]
        FastAPI --> RecEngine["Model 4: Content + Hybrid Recommendation Engine"]
        FastAPI --> PNIS["Personalized Nutrition Intelligence Score (PNIS)"]
        FastAPI --> MealPlanner["Adaptive AI Meal Planner"]
    end
```

---

## 2. Key Features & Innovations

1. **Personalized Nutrition Intelligence Score (PNIS)**:
   - Transparent 0–100 score evaluating Calorie Adherence (25%), Protein Adequacy (20%), Fiber Adequacy (15%), Diet Diversity (15%), Consistency (15%), and Adherence Risk (10%).
2. **Adaptive Calorie Target Predictor (Model 1)**:
   - Starts from Mifflin-St Jeor baseline, dynamically adapting calorie targets based on 14-day intake trends and physiological weight changes.
3. **Nutritional Gap & Risk Predictor (Model 2)**:
   - Multi-output predictive classifier estimating probabilities for 9 micronutrient/macronutrient gaps (Protein, Fiber, Calcium, Iron, Vitamin B12, Vitamin D, Magnesium, Zinc, Potassium) using non-diagnostic terminology ("Potential nutritional gap").
4. **Goal Adherence Estimator (Model 3)**:
   - Predicts weekly goal adherence percentage (e.g., `82%`) and adherence risk (`LOW`, `MEDIUM`, `HIGH`), providing positive factors and actionable risk warnings (e.g., weekend calorie spikes).
5. **Adaptive Indian Food Recommendation System (Model 4)**:
   - Content-based nutritional similarity matrix over 1,014 Indian foods, combined with user interaction feedback loops (`accepted`, `rejected`, `consumed`, `skipped`).
6. **Adaptive AI Meal Planner**:
   - Generates daily meal plans (Breakfast, Lunch, Snacks, Dinner) meeting dynamic macro targets and addressing individual nutritional gaps.
7. **Cold-Start Handling & Offline Fallback**:
   - Seamlessly uses profile baselines for new users with sparse log history (<3 days), automatically transitioning to ML models as logs build up. If the ML service is offline, Express backend gracefully falls back without crashing.

---

## 3. ML Pipeline & Models Overview

| Model | Task / Algorithm | Inputs / Features | Primary Metrics |
|---|---|---|---|
| **Model 1: Adaptive Calorie Predictor** | Random Forest Regressor & Gradient Boosting | Age, Gender, Height, Weight, BMI, Activity Level, 14-day Intake Trend, Weight Delta, Standard Deviation | **MAE: 5.03 kcal**, **RMSE: 18.25**, **R²: 0.9989** |
| **Model 2: Nutritional Risk Predictor** | Multi-output Classifier (Random Forest / Gradient Boosting) | 14-day rolling intake averages for Protein, Fiber, Calcium, Iron, B12, Vit D, Magnesium, Zinc, Potassium | **Mean Accuracy: 99.48%**, **Mean F1-Score: 0.9934** |
| **Model 3: Goal Adherence Predictor** | Random Forest Regressor & Classifier | Calorie consistency, logging frequency, weekend spike ratio, calorie standard deviation | **Pct MAE: 7.11%**, **Risk Acc: 74.0%**, **F1: 0.5350** |
| **Model 4: Recommendation Engine** | Content-Based Cosine Similarity + Hybrid Feedback Penalty/Boost | Remaining calorie/macro budget, nutritional deficiency gaps, explicit user feedback (`rejected`, `accepted`) | **Precision@5: 99.20%**, **NDCG@5: 0.9995** |

---

## 4. Database Schema Modifications

Added 3 new production tables in `scripts/setup-db.js`:
- `user_health_history`: Tracks longitudinal weight logs and intake records (`user_id`, `recorded_date`, `weight_kg`, `calories_intake`).
- `ml_predictions`: Audit log storing prediction history and model versions (`user_id`, `model_type`, `model_version`, `prediction_data` JSON).
- `recommendation_feedback`: Stores explicit user interactions (`user_id`, `food_item_id`, `action` ENUM('accepted', 'rejected', 'consumed', 'skipped')).

---

## 5. API Reference

### Express Backend APIs (`http://localhost:3000/api`)

* `GET /api/ml/overview` — Returns PNIS score, adaptive calorie target, goal adherence prediction, and top nutritional gaps.
* `GET /api/ml/recommendations?limit=6` — Returns ranked food recommendations with explanations.
* `POST /api/ml/recommendations/feedback` — Submits recommendation feedback (`accepted`, `rejected`, `consumed`, `skipped`).
* `GET /api/ml/meal-plan` — Generates adaptive daily meal plan.
* `GET /api/ml/evaluation` — Returns offline model training metrics.

### FastAPI ML Service (`http://localhost:8000/api/ml`)

* `POST /api/ml/calorie` — Inference for adaptive calorie target.
* `POST /api/ml/risk` — Multi-output risk classification.
* `POST /api/ml/adherence` — Goal adherence prediction.
* `POST /api/ml/recommendations` — Recommendation matrix scoring.
* `POST /api/ml/pnis` — PNIS score calculation.
* `POST /api/ml/meal-plan` — Meal plan generator.
* `GET /api/ml/metrics` — Trained model evaluation JSON.

---

## 6. Installation & Execution Guide

### Prerequisites
- Node.js (v18+)
- Python (v3.10+)
- MySQL Server (running on localhost)

### Step 1: Environment Configuration
Create a `.env` file in the project root:

```env
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=nutritrack
JWT_SECRET=your_secure_jwt_secret_key
ML_SERVICE_URL=http://127.0.0.1:8000/api/ml
```

### Step 2: Install Dependencies & Setup Database

```bash
# Install Node.js dependencies
npm install

# Setup MySQL database & tables
node scripts/setup-db.js

# Setup Python virtual environment & dependencies
python3 -m venv ml-service/venv
ml-service/venv/bin/pip install -r ml-service/requirements.txt
```

### Step 3: Train Machine Learning Models

```bash
# Run dataset generator & master training pipeline
ml-service/venv/bin/python ml-service/training/train_all.py
```

### Step 4: Run Services

```bash
# Terminal 1: Start Python FastAPI ML Service (Port 8000)
ml-service/venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --app-dir ml-service

# Terminal 2: Start Express Web Backend (Port 3000)
npm start
```

Open your browser at: `http://localhost:3000`

---

## 7. Testing

### Run Python ML Service Tests
```bash
ml-service/venv/bin/pytest ml-service/tests/
```

### Run Node.js Express & ML Integration Tests
```bash
node server/tests/test_backend.js
```

---

## 8. Limitations & Future Work
- **Longitudinal Dataset**: Synthetic dataset is used for model bootstrapping; with prolonged real user logging, models can be periodically re-trained on actual MySQL log history.
- **Biometric Integration**: Future updates could incorporate wearable device data (heart rate, step counts) for dynamic TDEE fine-tuning.
