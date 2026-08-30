import numpy as np
from app.schemas.prediction_schemas import UserHistoryInput, PNISScoreResponse

DAYS_REQUIRED = 14


def calculate_pnis_score(history: UserHistoryInput) -> PNISScoreResponse:
    profile = history.profile
    summaries = history.daily_summaries
    completed = [s for s in summaries if s.log_date != history.as_of_date]
    active_summaries = [s for s in completed if s.total_calories > 0]
    
    logging_days = len(active_summaries)
    is_cold_start = logging_days < DAYS_REQUIRED
    
    target_cal = profile.recommended_calories or 2000
    target_prot = profile.recommended_protein or 150
    target_fib = 25.0
    
    if not active_summaries:
        return PNISScoreResponse(
            pnis_score=65,
            grade="B",
            calorie_adherence_subscore=70,
            protein_adequacy_subscore=65,
            fiber_adequacy_subscore=60,
            diet_diversity_subscore=60,
            consistency_subscore=50,
            status_summary="Baseline Intelligence Score. Log meals consistently to unlock personalized AI tracking.",
            is_cold_start=True,
            logging_days=0,
            days_required=DAYS_REQUIRED
        )
        
    cals = [s.total_calories for s in active_summaries]
    prots = [s.total_protein for s in active_summaries]
    fibres = [s.total_fibre or 0 for s in active_summaries]
    
    avg_cal = float(np.mean(cals))
    avg_prot = float(np.mean(prots))
    avg_fib = float(np.mean(fibres))
    
    # 1. Calorie Adherence Subscore (0 - 100)
    cal_diff = abs(avg_cal - target_cal) / target_cal
    cal_subscore = max(0, min(100, int(round((1.0 - min(1.0, cal_diff)) * 100))))
    
    # 2. Protein Adequacy Subscore (0 - 100)
    prot_subscore = max(0, min(100, int(round(min(1.2, avg_prot / max(1, target_prot)) * 100 / 1.2))))
    
    # 3. Fiber Adequacy Subscore (0 - 100)
    fib_subscore = max(0, min(100, int(round(min(1.0, avg_fib / target_fib) * 100))))
    
    # 4. Diet Diversity Subscore (0 - 100)
    # Estimated based on distinct logging entries
    diversity_subscore = min(100, max(50, 60 + len(active_summaries) * 4))
    
    # 5. Consistency Subscore (0 - 100)
    logging_ratio = len(active_summaries) / 7.0
    consistency_subscore = max(0, min(100, int(round(min(1.0, logging_ratio) * 100))))
    
    # Weighted Composite Score
    composite = (
        0.25 * cal_subscore +
        0.20 * prot_subscore +
        0.15 * fib_subscore +
        0.15 * diversity_subscore +
        0.15 * consistency_subscore +
        0.10 * 85.0  # Goal adherence baseline
    )
    
    final_score = int(round(composite))
    
    if final_score >= 85:
        grade = "A+"
        status = "Excellent nutrition adherence and balanced micronutrient profile!"
    elif final_score >= 75:
        grade = "A"
        status = "Good dietary control with minor micronutrient optimization potential."
    elif final_score >= 65:
        grade = "B"
        status = "Moderate nutrition adherence. Focus on protein and fiber consistency."
    else:
        grade = "C"
        status = "Opportunity for improvement. Try following daily AI meal suggestions."
        
    return PNISScoreResponse(
        pnis_score=final_score,
        grade=grade,
        calorie_adherence_subscore=cal_subscore,
        protein_adequacy_subscore=prot_subscore,
        fiber_adequacy_subscore=fib_subscore,
        diet_diversity_subscore=diversity_subscore,
        consistency_subscore=consistency_subscore,
        status_summary=status,
        is_cold_start=is_cold_start,
        logging_days=min(logging_days, DAYS_REQUIRED),
        days_required=DAYS_REQUIRED
    )
