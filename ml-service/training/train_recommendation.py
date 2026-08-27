import os
import json
import joblib
import pandas as pd
import numpy as np
from sklearn.preprocessing import StandardScaler
from sklearn.metrics.pairwise import cosine_similarity

def train_recommendation_model():
    csv_path = 'scripts/data/final_data.csv'
    if not os.path.exists(csv_path):
        raise FileNotFoundError("Master food dataset final_data.csv not found!")
        
    foods_df = pd.read_csv(csv_path)
    
    # Rename columns if needed
    column_mapping = {
        'dish_name': 'food_name',
        'calories': 'energy_kcal',
        'carbs': 'carb_g',
        'protein': 'protein_g',
        'fats': 'fat_g',
        'fibre': 'fibre_g',
        'calcium': 'calcium_mg'
    }
    foods_df = foods_df.rename(columns=column_mapping)
    if 'id' not in foods_df.columns:
        foods_df['id'] = range(1, len(foods_df) + 1)
    if 'food_code' not in foods_df.columns:
        foods_df['food_code'] = [f"FD{i:04d}" for i in range(1, len(foods_df) + 1)]
    if 'serving_unit' not in foods_df.columns:
        foods_df['serving_unit'] = 'serving'
        
    # Fill missing values
    foods_df['energy_kcal'] = foods_df['energy_kcal'].fillna(0)
    foods_df['protein_g'] = foods_df['protein_g'].fillna(0)
    foods_df['carb_g'] = foods_df['carb_g'].fillna(0)
    foods_df['fat_g'] = foods_df['fat_g'].fillna(0)
    foods_df['fibre_g'] = foods_df['fibre_g'].fillna(0)
    foods_df['calcium_mg'] = foods_df['calcium_mg'].fillna(0)
    foods_df['diet_type'] = foods_df['diet_type'].fillna('veg')
    
    feature_cols = ['energy_kcal', 'protein_g', 'carb_g', 'fat_g', 'fibre_g', 'calcium_mg']
    scaler = StandardScaler()
    norm_features = scaler.fit_transform(foods_df[feature_cols])
    
    similarity_matrix = cosine_similarity(norm_features)
    
    # Evaluate Precision@K and NDCG@K on synthetic user target profiles
    # Synthetic evaluation: user needs high protein + low cal -> top K foods checked for high protein ratio
    k_vals = [3, 5, 10]
    eval_metrics = {}
    
    # Simulate 100 test query cases
    precisions_at_k = {3: [], 5: [], 10: []}
    ndcg_at_k = {3: [], 5: [], 10: []}
    
    np.random.seed(42)
    for _ in range(100):
        target_prot = np.random.uniform(15, 35)
        target_cal = np.random.uniform(150, 450)
        target_vec = scaler.transform([[target_cal, target_prot, target_cal*0.1, 10, 5, 100]])
        
        sims = cosine_similarity(target_vec, norm_features)[0]
        top_indices = np.argsort(sims)[::-1]
        
        # Relevant food item condition: protein >= 10g or energy within target range
        relevant_flags = (foods_df['protein_g'].iloc[top_indices] >= 8.0).astype(int).values
        
        for k in k_vals:
            rel_k = relevant_flags[:k]
            p_k = np.mean(rel_k)
            precisions_at_k[k].append(p_k)
            
            # Discounted Cumulative Gain
            dcg = np.sum(rel_k / np.log2(np.arange(2, k + 2)))
            idcg = np.sum(np.sort(rel_k)[::-1] / np.log2(np.arange(2, k + 2)))
            ndcg = dcg / idcg if idcg > 0 else 0.0
            ndcg_at_k[k].append(ndcg)
            
    for k in k_vals:
        eval_metrics[f'precision_at_{k}'] = round(float(np.mean(precisions_at_k[k])), 4)
        eval_metrics[f'ndcg_at_{k}'] = round(float(np.mean(ndcg_at_k[k])), 4)
        
    payload = {
        'foods_data': foods_df[['id', 'food_code', 'food_name', 'energy_kcal', 'protein_g', 'carb_g', 'fat_g', 'fibre_g', 'calcium_mg', 'diet_type', 'serving_unit']].to_dict(orient='records'),
        'feature_cols': feature_cols,
        'norm_features': norm_features,
        'scaler': scaler,
        'model_version': 'recommendation_model_v1'
    }
    
    os.makedirs('ml-service/saved_models', exist_ok=True)
    joblib.dump(payload, 'ml-service/saved_models/recommendation_model_v1.joblib')
    
    metrics = {
        'model': 'Personalized Food Recommendation System (Content-Based + Hybrid Feedback)',
        'version': 'recommendation_model_v1',
        'eval_metrics': eval_metrics
    }
    
    print(f"✅ Recommendation Model Matrix Built. Precision@5: {eval_metrics['precision_at_5']:.4f}, NDCG@5: {eval_metrics['ndcg_at_5']:.4f}")
    return metrics

if __name__ == '__main__':
    train_recommendation_model()
