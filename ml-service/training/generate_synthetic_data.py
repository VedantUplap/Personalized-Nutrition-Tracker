import numpy as np
import pandas as pd
import os

def generate_synthetic_nutrition_dataset(num_users=1500, days_per_user=14, seed=42):
    np.random.seed(seed)
    
    users_data = []
    
    activity_multipliers = {
        'sedentary': 1.2,
        'light': 1.375,
        'moderate': 1.55,
        'active': 1.725,
        'very-active': 1.9
    }
    
    activities = list(activity_multipliers.keys())
    goals = ['lose', 'maintain', 'gain']
    genders = ['male', 'female']
    
    for uid in range(1, num_users + 1):
        age = int(np.random.randint(18, 68))
        gender = np.random.choice(genders, p=[0.52, 0.48])
        
        if gender == 'male':
            height = round(float(np.random.normal(172, 7)), 1)
            weight = round(float(np.random.normal(74, 12)), 1)
        else:
            height = round(float(np.random.normal(159, 6)), 1)
            weight = round(float(np.random.normal(63, 10)), 1)
            
        height = max(140.0, min(200.0, height))
        weight = max(40.0, min(130.0, weight))
        
        activity = np.random.choice(activities, p=[0.3, 0.3, 0.25, 0.1, 0.05])
        goal = np.random.choice(goals, p=[0.45, 0.35, 0.20])
        
        # BMR (Mifflin-St Jeor)
        bmr = 10 * weight + 6.25 * height - 5 * age + (5 if gender == 'male' else -161)
        tdee = bmr * activity_multipliers[activity]
        
        if goal == 'lose':
            baseline_target = tdee - 500
        elif goal == 'gain':
            baseline_target = tdee + 500
        else:
            baseline_target = tdee
            
        baseline_target = max(1200.0, round(baseline_target, 0))
        
        # Simulate 14 days of logs
        user_consistency = np.random.beta(5, 2)  # Consistency factor
        weekend_spike = np.random.choice([0, 1], p=[0.6, 0.4])
        veg_preference = np.random.choice([0, 1], p=[0.4, 0.6]) # 1 = veg
        
        daily_calories = []
        daily_protein = []
        daily_fibre = []
        daily_calcium = []
        daily_iron = []
        daily_b12 = []
        daily_vit_d = []
        daily_magnesium = []
        daily_zinc = []
        daily_potassium = []
        logging_days = 0
        
        for day in range(1, days_per_user + 1):
            is_logged = np.random.rand() < user_consistency
            if is_logged:
                logging_days += 1
                is_weekend = (day % 7 == 6 or day % 7 == 0)
                spike = 1.25 if (is_weekend and weekend_spike) else 1.0
                
                cal = np.random.normal(baseline_target * spike, baseline_target * 0.15)
                cal = max(800.0, min(4500.0, cal))
                
                # Protein intake (g)
                prot_ratio = np.random.uniform(0.12, 0.25)
                prot = (cal * prot_ratio) / 4.0
                
                # Fibre intake (g)
                fibre = np.random.normal(16 if veg_preference else 12, 5)
                fibre = max(2.0, min(50.0, fibre))
                
                # Micronutrients
                calcium = np.random.normal(600 if veg_preference else 500, 150)
                iron = np.random.normal(14, 4)
                b12 = np.random.normal(0.8 if veg_preference else 2.4, 0.5)
                vit_d = np.random.normal(250, 100)
                magnesium = np.random.normal(220, 50)
                zinc = np.random.normal(8, 2.5)
                potassium = np.random.normal(2100, 400)
            else:
                cal, prot, fibre, calcium, iron, b12, vit_d, magnesium, zinc, potassium = (0, 0, 0, 0, 0, 0, 0, 0, 0, 0)
                
            daily_calories.append(cal)
            daily_protein.append(prot)
            daily_fibre.append(fibre)
            daily_calcium.append(calcium)
            daily_iron.append(iron)
            daily_b12.append(b12)
            daily_vit_d.append(vit_d)
            daily_magnesium.append(magnesium)
            daily_zinc.append(zinc)
            daily_potassium.append(potassium)
            
        active_cals = [c for c in daily_calories if c > 0]
        avg_calories = np.mean(active_cals) if active_cals else 0
        avg_protein = np.mean([p for p in daily_protein if p > 0]) if active_cals else 0
        avg_fibre = np.mean([f for f in daily_fibre if f > 0]) if active_cals else 0
        avg_calcium = np.mean([c for c in daily_calcium if c > 0]) if active_cals else 0
        avg_iron = np.mean([i for i in daily_iron if i > 0]) if active_cals else 0
        avg_b12 = np.mean([b for b in daily_b12 if b > 0]) if active_cals else 0
        avg_vit_d = np.mean([v for v in daily_vit_d if v > 0]) if active_cals else 0
        avg_magnesium = np.mean([m for m in daily_magnesium if m > 0]) if active_cals else 0
        avg_zinc = np.mean([z for z in daily_zinc if z > 0]) if active_cals else 0
        avg_potassium = np.mean([p for p in daily_potassium if p > 0]) if active_cals else 0
        
        # Calculate weight delta over 14 days based on actual intake vs TDEE
        total_surplus = sum(c - tdee for c in active_cals)
        weight_delta = round(total_surplus / 7700.0, 2)
        
        # Adaptive Calorie Target:
        # If user goal is lose, but weight delta >= 0, adaptive target should be lower than baseline
        # If user goal is gain, but weight delta <= 0, adaptive target should be higher than baseline
        adaptive_offset = 0
        if goal == 'lose' and weight_delta >= 0:
            adaptive_offset = -200
        elif goal == 'lose' and weight_delta < -1.0:
            adaptive_offset = +100  # avoid too aggressive drop
        elif goal == 'gain' and weight_delta <= 0:
            adaptive_offset = +250
        elif goal == 'maintain' and abs(weight_delta) > 0.5:
            adaptive_offset = -150 if weight_delta > 0 else +150
            
        adaptive_calorie_target = max(1200.0, round(baseline_target + adaptive_offset, 0))
        
        # Calorie adherence % (days within ±15% of target)
        adherent_days = sum(1 for c in active_cals if abs(c - baseline_target) <= 0.15 * baseline_target)
        adherence_pct = round((adherent_days / days_per_user) * 100, 1)
        adherence_risk = 'LOW' if adherence_pct >= 70 else ('MEDIUM' if adherence_pct >= 40 else 'HIGH')
        
        # Micro deficiency risk flags (1 = Risk/Deficiency, 0 = Adequate)
        rec_protein = (baseline_target * 0.30) / 4.0
        risk_protein = 1 if avg_protein < rec_protein * 0.85 else 0
        risk_fiber = 1 if avg_fibre < 15.0 else 0
        risk_calcium = 1 if avg_calcium < 550.0 else 0
        risk_iron = 1 if avg_iron < 13.5 else 0
        risk_b12 = 1 if avg_b12 < 1.5 else 0
        risk_vit_d = 1 if avg_vit_d < 240.0 else 0
        risk_magnesium = 1 if avg_magnesium < 215.0 else 0
        risk_zinc = 1 if avg_zinc < 7.8 else 0
        risk_potassium = 1 if avg_potassium < 2050.0 else 0

        users_data.append({
            'user_id': uid,
            'dataset_type': 'Synthetic training data',
            'age': age,
            'gender': gender,
            'height_cm': height,
            'weight_kg': weight,
            'bmi': round(weight / ((height/100)**2), 1),
            'activity_level': activity,
            'goal': goal,
            'baseline_calorie_target': baseline_target,
            'logging_days_14d': logging_days,
            'avg_daily_calories_14d': round(avg_calories, 1),
            'avg_daily_protein_14d': round(avg_protein, 1),
            'avg_daily_fibre_14d': round(avg_fibre, 1),
            'avg_daily_calcium_14d': round(avg_calcium, 1),
            'avg_daily_iron_14d': round(avg_iron, 1),
            'avg_daily_b12_14d': round(avg_b12, 1),
            'avg_daily_vit_d_14d': round(avg_vit_d, 1),
            'avg_daily_magnesium_14d': round(avg_magnesium, 1),
            'avg_daily_zinc_14d': round(avg_zinc, 1),
            'avg_daily_potassium_14d': round(avg_potassium, 1),
            'weight_delta_14d': weight_delta,
            'weekend_spike_flag': weekend_spike,
            'calorie_std_dev': round(np.std(active_cals) if active_cals else 0, 1),
            'adaptive_calorie_target': adaptive_calorie_target,
            'adherence_pct': adherence_pct,
            'adherence_risk': adherence_risk,
            'risk_protein': risk_protein,
            'risk_fiber': risk_fiber,
            'risk_calcium': risk_calcium,
            'risk_iron': risk_iron,
            'risk_b12': risk_b12,
            'risk_vit_d': risk_vit_d,
            'risk_magnesium': risk_magnesium,
            'risk_zinc': risk_zinc,
            'risk_potassium': risk_potassium
        })
        
    df = pd.DataFrame(users_data)
    os.makedirs('ml-service/data', exist_ok=True)
    out_path = 'ml-service/data/synthetic_training_data.csv'
    df.to_csv(out_path, index=False)
    print(f"✅ Generated {len(df)} synthetic training records saved to {out_path}")
    return df

if __name__ == '__main__':
    generate_synthetic_nutrition_dataset()
