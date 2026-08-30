import os
import json
from train_calorie import train_calorie_model
from train_risk import train_risk_model
from train_adherence import train_adherence_model
from train_recommendation import train_recommendation_model
from train_weight import train_weight_model

def train_and_evaluate_all():
    print("🚀 Training all ML models using verified repository datasets...")
    
    print("\n⚡ Training Model 1: Adaptive Calorie Predictor...")
    m1_metrics = train_calorie_model()
    
    print("\n⚡ Training Model 2: Nutritional Risk Classifier...")
    m2_metrics = train_risk_model()
    
    print("\n⚡ Training Model 3: Goal Adherence Predictor...")
    m3_metrics = train_adherence_model()
    
    print("\n⚡ Building Model 4: Personalized Recommendation Matrix...")
    m4_metrics = train_recommendation_model()

    print("\n⚡ Training Model 5: Weight Trajectory Predictor...")
    m5_metrics = train_weight_model()
    
    all_metrics = {
        'calorie_model': m1_metrics,
        'risk_model': m2_metrics,
        'adherence_model': m3_metrics,
        'recommendation_model': m4_metrics,
        'weight_model': m5_metrics
    }
    
    os.makedirs('ml-service/saved_models', exist_ok=True)
    with open('ml-service/saved_models/metrics_v1.json', 'w') as f:
        json.dump(all_metrics, f, indent=2)
        
    print("\n🎉 All ML Models Successfully Trained and Serialized!")
    print("Saved to `ml-service/saved_models/metrics_v1.json`")
    return all_metrics

if __name__ == '__main__':
    train_and_evaluate_all()
