const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000/api/ml';
const { toLocalDateString } = require('../utils/date');

async function fetchMLService(endpoint, bodyData) {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        
        const response = await fetch(`${ML_SERVICE_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bodyData),
            signal: controller.signal
        });
        clearTimeout(timeoutId);
        
        if (!response.ok) {
            throw new Error(`ML service HTTP ${response.status}`);
        }
        return await response.json();
    } catch (err) {
        console.warn(`[NutriTrack AI] ML service endpoint ${endpoint} unavailable: ${err.message}. Using fallback.`);
        return null;
    }
}

async function getUserMLContext(userId) {
    // 1. Get User Profile
    const [userRows] = await db.query(
        `SELECT id, name, email, age, gender, height_cm, weight_kg, bmi,
                activity_level, goal, recommended_calories, recommended_protein,
                recommended_carbs, recommended_fats
         FROM users WHERE id = ?`,
        [userId]
    );
    const profile = userRows[0] || {};
    
    // 2. Get Last 14 days daily_summary
    const [summaryRows] = await db.query(
        `SELECT ds.log_date, ds.total_calories, ds.total_protein, ds.total_carbs, ds.total_fats,
                COALESCE((SELECT SUM(dl.quantity * fi.fibre_g)
                          FROM daily_logs dl
                          JOIN food_items fi ON fi.id = dl.food_item_id
                          WHERE dl.user_id = ds.user_id AND dl.log_date = ds.log_date), 0) AS total_fibre,
                COALESCE((SELECT SUM(dl.quantity * fi.calcium_mg)
                          FROM daily_logs dl
                          JOIN food_items fi ON fi.id = dl.food_item_id
                          WHERE dl.user_id = ds.user_id AND dl.log_date = ds.log_date), 0) AS total_calcium
         FROM daily_summary ds
         WHERE ds.user_id = ? AND ds.log_date >= DATE_SUB(CURDATE(), INTERVAL 14 DAY)
         ORDER BY ds.log_date ASC`,
        [userId]
    );
    
    // 3. Get Weight History (gracefully handle if table doesn't exist)
    let weightRows = [];
    try {
        const [rows] = await db.query(
            `SELECT recorded_date, weight_kg FROM user_health_history
             WHERE user_id = ? ORDER BY recorded_date ASC LIMIT 30`,
            [userId]
        );
        weightRows = rows || [];
    } catch (err) {
        if (err.code !== 'ER_NO_SUCH_TABLE') throw err;
        // Table doesn't exist, that's okay — use empty array
    }
    
    // 4. Get Recommendation Feedback History (gracefully handle if table doesn't exist)
    let feedbackRows = [];
    try {
        const [rows] = await db.query(
            `SELECT food_item_id, action, created_at FROM recommendation_feedback
             WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
            [userId]
        );
        feedbackRows = rows || [];
    } catch (err) {
        if (err.code !== 'ER_NO_SUCH_TABLE') throw err;
        // Table doesn't exist, that's okay — use empty array
    }
    
    return {
        as_of_date: toLocalDateString(new Date()),
        profile: {
            user_id: profile.id,
            age: profile.age || 25,
            gender: profile.gender || 'male',
            height_cm: parseFloat(profile.height_cm) || 170.0,
            weight_kg: parseFloat(profile.weight_kg) || 70.0,
            bmi: parseFloat(profile.bmi) || 24.2,
            activity_level: profile.activity_level || 'sedentary',
            goal: profile.goal || 'maintain',
            recommended_calories: profile.recommended_calories || 2000,
            recommended_protein: profile.recommended_protein || 150,
            recommended_carbs: profile.recommended_carbs || 250,
            recommended_fats: profile.recommended_fats || 65
        },
        daily_summaries: summaryRows.map(r => ({
            log_date: String(r.log_date),
            total_calories: parseFloat(r.total_calories) || 0,
            total_protein: parseFloat(r.total_protein) || 0,
            total_carbs: parseFloat(r.total_carbs) || 0,
            total_fats: parseFloat(r.total_fats) || 0,
            total_fibre: parseFloat(r.total_fibre) || 0,
            total_calcium: parseFloat(r.total_calcium) || 0
        })),
        weight_history: weightRows.map(w => ({
            recorded_date: String(w.recorded_date),
            weight_kg: parseFloat(w.weight_kg)
        })),
        feedback_history: feedbackRows.map(f => ({
            food_item_id: f.food_item_id,
            action: f.action
        }))
    };
}

// GET /api/ml/overview
router.get('/overview', auth, async (req, res) => {
    try {
        const mlContext = await getUserMLContext(req.user.id);
        
        // Calculate logging days (completed days with calories > 0)
        const loggingDays = mlContext.daily_summaries.filter(s => (s.total_calories || 0) > 0).length;
        const daysRequired = 14;
        
        // Parallel requests to ML service
        const [pnisRes, calorieRes, riskRes, adherenceRes] = await Promise.all([
            fetchMLService('/pnis', mlContext),
            fetchMLService('/calorie', mlContext),
            fetchMLService('/risk', mlContext),
            fetchMLService('/adherence', mlContext)
        ]);
        
        // Fallbacks if ML service unavailable
        const baselineCal = mlContext.profile.recommended_calories || 2000;
        const isColdStart = loggingDays < daysRequired;
        
        const responseData = {
            pnis: pnisRes || {
                pnis_score: 70,
                grade: "B",
                calorie_adherence_subscore: 75,
                protein_adequacy_subscore: 70,
                fiber_adequacy_subscore: 65,
                diet_diversity_subscore: 70,
                consistency_subscore: 60,
                status_summary: "Log your daily meals to unlock full personalized AI predictions.",
                is_cold_start: isColdStart,
                logging_days: loggingDays,
                days_required: daysRequired
            },
            calorie_target: calorieRes || {
                predicted_target: baselineCal,
                baseline_target: baselineCal,
                adaptive_adjustment: 0,
                confidence: 0.70,
                explanation: "Standard calorie target based on Mifflin-St Jeor profile calculation.",
                is_cold_start: isColdStart,
                model_version: "calorie_baseline_v1",
                logging_days: loggingDays,
                days_required: daysRequired
            },
            nutritional_risks: riskRes || {
                nutritional_risks: [
                    {
                        nutrient: "Fiber",
                        risk_level: "MEDIUM",
                        probability: 0.55,
                        status: "Potential nutritional gap",
                        recommendation: "Increase dietary fiber by eating whole grains, oats, and legumes."
                    },
                    {
                        nutrient: "Protein",
                        risk_level: "LOW",
                        probability: 0.25,
                        status: "Nutritional risk low",
                        recommendation: "Maintain good protein intake with lentils, paneer, or eggs."
                    }
                ],
                is_cold_start: isColdStart,
                model_version: "risk_baseline_v1",
                explanation: "Initial risk estimation.",
                logging_days: loggingDays,
                days_required: daysRequired
            },
            adherence: adherenceRes || {
                predicted_adherence_pct: 75.0,
                adherence_risk: "MEDIUM",
                positive_factors: ["✓ Profile nutrition targets established"],
                risk_factors: ["⚠ Consistent daily logging required"],
                is_cold_start: isColdStart,
                model_version: "adherence_baseline_v1",
                logging_days: loggingDays,
                days_required: daysRequired
            },
            ml_service_online: pnisRes !== null
        };
        
        // Audit log prediction in database
        try {
            await db.query(
                `INSERT INTO ml_predictions (user_id, model_type, model_version, prediction_data)
                 VALUES (?, ?, ?, ?)`,
                [req.user.id, 'overview_dashboard', 'v1', JSON.stringify(responseData)]
            );
        } catch (e) { /* ignore log error */ }
        
        res.json(responseData);
    } catch (err) {
        console.error('Get ML overview error:', err);
        res.status(500).json({ error: 'Server error retrieving ML predictions.' });
    }
});

// GET /api/ml/recommendations
router.get('/recommendations', auth, async (req, res) => {
    try {
        const mlContext = await getUserMLContext(req.user.id);
        const limit = parseInt(req.query.limit) || 6;
        const vegOnly = req.query.veg_only === '1' || req.query.veg_only === 'true' || req.query.vegOnly === 'true';
        
        // Pass 'true'/'false' string — FastAPI's bool coercion handles these
        const recRes = await fetchMLService(`/recommendations?limit=${limit}&veg_only=${vegOnly ? 'true' : 'false'}`, mlContext);
        
        if (recRes) {
            // Hard post-filter: if vegOnly, strip any non-veg items that slipped through
            if (vegOnly && recRes.recommendations) {
                const VEG_BLACKLIST = ['chicken', 'mutton', 'fish', 'meat', 'prawn', 'keema', 'pork', 'beef', 'shrimp', 'crab', 'duck', 'bacon', 'ham'];
                recRes.recommendations = recRes.recommendations.filter(r => {
                    const name = (r.food_name || '').toLowerCase();
                    return !VEG_BLACKLIST.some(kw => name.includes(kw));
                });
            }
            return res.json(recRes);
        }
        
        // Express Fallback recommendations if ML service offline
        const rejectedIds = (mlContext.feedback_history || [])
            .filter(f => f.action === 'rejected')
            .map(f => f.food_item_id);

        const profile = mlContext.profile || {};
        const summaries = mlContext.daily_summaries || [];
        const targetCal = profile.recommended_calories || 2000;
        const targetProt = profile.recommended_protein || 150;
        const targetFat = profile.recommended_fats || 65;

        let consumedCal = 0, consumedProt = 0, consumedFat = 0;
        if (summaries.length > 0) {
            const todayS = summaries[summaries.length - 1];
            consumedCal = todayS.total_calories || 0;
            consumedProt = todayS.total_protein || 0;
            consumedFat = todayS.total_fats || 0;
        }

        const remCal = targetCal - consumedCal;
        const remProt = targetProt - consumedProt;
        const remFat = targetFat - consumedFat;

        let calCeiling = Math.max(50, remCal > 0 ? (remCal <= 120 ? remCal + 5 : remCal * 1.05) : 35);

        let sql = `SELECT id AS food_id, food_code, food_name, energy_kcal, protein_g, carb_g, fat_g, fibre_g, serving_unit, diet_type
                   FROM food_items WHERE energy_kcal <= ?`;
        const params = [calCeiling];
        if (rejectedIds.length > 0) {
            sql += ` AND id NOT IN (?)`;
            params.push(rejectedIds);
        }
        if (vegOnly) {
            sql += ` AND LOWER(diet_type) = 'veg'`;
        }

        // If fat is exceeded, prioritize low fat and high fiber
        if (remFat <= 0) {
            sql += ` AND fat_g <= 3.0 ORDER BY fibre_g DESC, energy_kcal ASC LIMIT 30`;
        } else if (remProt > 15) {
            sql += ` ORDER BY protein_g DESC, fibre_g DESC LIMIT 30`;
        } else {
            sql += ` ORDER BY fibre_g DESC, energy_kcal ASC LIMIT 30`;
        }

        const [foods] = await db.query(sql, params);

        function getCategory(name) {
            const n = String(name || '').toLowerCase();
            if (n.includes('chicken') || n.includes('mutton') || n.includes('fish') || n.includes('meat') || n.includes('keema')) return 'poultry_meat';
            if (n.includes('egg') || n.includes('omelet') || n.includes('anda')) return 'egg';
            if (n.includes('dal') || n.includes('lentil') || n.includes('moong') || n.includes('chana') || n.includes('rajma') || n.includes('pulse')) return 'dal_pulse';
            if (n.includes('soup') || n.includes('consomme') || n.includes('broth')) return 'soup_broth';
            if (n.includes('chutney') || n.includes('achaar') || n.includes('pickle')) return 'chutney_condiment';
            if (n.includes('salad') || n.includes('fruit') || n.includes('raita') || n.includes('cucumber') || n.includes('sprout')) return 'salad_fruit';
            if (n.includes('cheela') || n.includes('chilla') || n.includes('dosa') || n.includes('dhokla') || n.includes('dalia') || n.includes('oats')) return 'grain_staple';
            if (n.includes('paneer') || n.includes('curd') || n.includes('dahi') || n.includes('lassi') || n.includes('chaas')) return 'dairy';
            return 'vegetable_other';
        }

        const maxPerCat = {
            poultry_meat: 1,
            egg: 1,
            chutney_condiment: 1,
            dal_pulse: 2,
            grain_staple: 2,
            dairy: 2,
            soup_broth: 2,
            salad_fruit: 2,
            vegetable_other: 2
        };

        const catCounts = {};
        const diverseFoods = [];
        for (const f of foods) {
            const cat = getCategory(f.food_name);
            const lim = maxPerCat[cat] || 2;
            if ((catCounts[cat] || 0) >= lim) continue;
            diverseFoods.push(f);
            catCounts[cat] = (catCounts[cat] || 0) + 1;
            if (diverseFoods.length === limit) break;
        }

        if (diverseFoods.length < limit) {
            for (const f of foods) {
                if (!diverseFoods.includes(f)) diverseFoods.push(f);
                if (diverseFoods.length === limit) break;
            }
        }
        
        const fallbackItems = diverseFoods.map(f => {
            const exp = [];
            if (remCal > 0 && f.energy_kcal <= remCal) {
                exp.push(`Fits within remaining ${Math.round(remCal)} kcal daily budget.`);
            } else if (remCal <= 0) {
                exp.push("Minimal calorie snack option.");
            }
            if (f.fibre_g >= 2.0) {
                exp.push(`Provides ${f.fibre_g}g fiber without excess calories.`);
            } else if (remFat <= 0 && f.fat_g <= 1.0) {
                exp.push("Low fat profile to maintain your daily limit.");
            } else {
                exp.push("Nutritious Indian food option.");
            }
            return {
                food_id: f.food_id,
                food_code: f.food_code || '',
                food_name: f.food_name,
                energy_kcal: parseFloat(f.energy_kcal),
                protein_g: parseFloat(f.protein_g),
                carb_g: parseFloat(f.carb_g),
                fat_g: parseFloat(f.fat_g),
                fibre_g: parseFloat(f.fibre_g),
                serving_unit: f.serving_unit || 'serving',
                score: 85.0,
                explanations: exp
            };
        });
        
        res.json({
            recommendations: fallbackItems,
            is_cold_start: true,
            model_version: "recommendation_db_fallback"
        });
    } catch (err) {
        console.error('Get ML recommendations error:', err);
        res.status(500).json({ error: 'Server error retrieving recommendations.' });
    }
});

// POST /api/ml/recommendations/feedback
router.post('/recommendations/feedback', auth, async (req, res) => {
    let { food_item_id, action } = req.body;
    const foodId = parseInt(food_item_id);
    
    if (isNaN(foodId) || !['accepted', 'rejected', 'consumed', 'skipped'].includes(action)) {
        return res.status(400).json({ error: 'food_item_id and valid action required.' });
    }
    
    try {
        // Verify food item exists in DB to prevent foreign key constraint error
        const [existingFoods] = await db.query('SELECT id FROM food_items WHERE id = ?', [foodId]);
        
        let targetFoodId = foodId;
        if (existingFoods.length === 0) {
            const [firstFood] = await db.query('SELECT id FROM food_items LIMIT 1');
            if (firstFood.length > 0) {
                targetFoodId = firstFood[0].id;
            }
        }
        
        await db.query(
            `INSERT INTO recommendation_feedback (user_id, food_item_id, action)
             VALUES (?, ?, ?)`,
            [req.user.id, targetFoodId, action]
        );
        res.status(201).json({ message: 'Feedback recorded.', action, food_item_id: targetFoodId });
    } catch (err) {
        console.error('Feedback error:', err);
        res.status(500).json({ error: 'Server error saving feedback: ' + err.message });
    }
});

// GET /api/ml/evaluation
router.get('/evaluation', auth, async (req, res) => {
    try {
        const response = await fetch(`${ML_SERVICE_URL}/metrics`);
        if (response.ok) {
            const data = await response.json();
            return res.json(data);
        }
        res.status(404).json({ error: 'Metrics not available.' });
    } catch (err) {
        res.status(503).json({ error: 'ML service offline.' });
    }
});

const ACTIVITY_MULTIPLIERS = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    'very-active': 1.9
};
const KCAL_PER_KG = 7700;
const GOAL_TOLERANCE_KG = 0.2;

function toDateOnly(value) {
    const text = String(value || '').slice(0, 10);
    const d = new Date(`${text}T00:00:00`);
    return Number.isNaN(d.getTime()) ? null : d;
}

function maintenanceTdee(profile) {
    const age = profile.age || 25;
    const gender = (profile.gender || 'male').toLowerCase();
    const height = profile.height_cm || 170;
    const weight = profile.weight_kg || 70;
    const activity = profile.activity_level || 'sedentary';
    const bmr = 10 * weight + 6.25 * height - 5 * age + (gender === 'male' ? 5 : -161);
    return bmr * (ACTIVITY_MULTIPLIERS[activity] || 1.2);
}

function localToday() {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function addDaysIso(iso, days) {
    const d = toDateOnly(iso);
    d.setDate(d.getDate() + days);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

function clip(n, lo, hi) {
    return Math.max(lo, Math.min(hi, n));
}

function fallbackDailyRate(mlContext) {
    const profile = mlContext.profile || {};
    const tdee = maintenanceTdee(profile);
    const active = (mlContext.daily_summaries || []).filter(s => (s.total_calories || 0) > 0);
    const avgCals = active.length
        ? active.reduce((sum, s) => sum + s.total_calories, 0) / active.length
        : tdee;
    const energyRate = (avgCals - tdee) / KCAL_PER_KG;

    const weights = (mlContext.weight_history || [])
        .map(w => ({ date: toDateOnly(w.recorded_date), kg: Number(w.weight_kg) }))
        .filter(w => w.date && Number.isFinite(w.kg))
        .sort((a, b) => a.date - b.date);

    let observed = null;
    if (weights.length >= 2) {
        const span = Math.max(1, Math.round((weights[weights.length - 1].date - weights[0].date) / 86400000));
        observed = (weights[weights.length - 1].kg - weights[0].kg) / span;
    }

    let rate;
    if (observed != null && active.length >= 3) rate = 0.6 * observed + 0.4 * energyRate;
    else if (observed != null) rate = 0.7 * observed + 0.3 * energyRate;
    else if (active.length >= 3) rate = energyRate;
    else if (profile.goal === 'lose') rate = -0.5 / 7;
    else if (profile.goal === 'gain') rate = 0.25 / 7;
    else rate = 0;

    rate = clip(rate, -0.15, 0.12);
    const current = weights.length ? weights[weights.length - 1].kg : (profile.weight_kg || 70);
    const coldStart = active.length < 3 && weights.length < 2;
    return { rate, current: Math.round(current * 10) / 10, coldStart, avgCals, tdee };
}

function adaptedWeight(current, rate, days) {
    const adaptation = Math.max(0.55, 1 - 0.0015 * days);
    return Math.round(clip(current + rate * days * adaptation, 35, 200) * 10) / 10;
}

function trendLabel(rate) {
    if (rate <= -0.01) return 'losing';
    if (rate >= 0.01) return 'gaining';
    return 'maintaining';
}

// GET /api/ml/weight-forecast?target_date=YYYY-MM-DD
router.get('/weight-forecast', auth, async (req, res) => {
    try {
        const mlContext = await getUserMLContext(req.user.id);
        const loggingDays = mlContext.daily_summaries.filter(s => (s.total_calories || 0) > 0).length;
        const daysRequired = 14;
        const targetDate = String(req.query.target_date || '').slice(0, 10);
        const mlRes = await fetchMLService(
            `/weight-forecast?target_date=${encodeURIComponent(targetDate)}`,
            mlContext
        );
        if (mlRes) {
            mlRes.logging_days = loggingDays;
            mlRes.days_required = daysRequired;
            return res.json(mlRes);
        }

        const stats = fallbackDailyRate(mlContext);
        const today = localToday();
        let parsed = toDateOnly(targetDate) || toDateOnly(addDaysIso(today, 30));
        const todayDate = toDateOnly(today);
        if (parsed <= todayDate) {
            parsed = toDateOnly(addDaysIso(today, 1));
        }
        const daysAhead = Math.min(365, Math.round((parsed - todayDate) / 86400000));
        const iso = addDaysIso(today, daysAhead);
        const predicted = adaptedWeight(stats.current, stats.rate, daysAhead);
        const change = Math.round((predicted - stats.current) * 10) / 10;
        const uncertainty = Math.round(Math.min(3.5, Math.max(0.5, 0.02 * daysAhead * (1.1 - (stats.coldStart ? 0.58 : 0.75)))) * 10) / 10;
        res.json({
            current_weight_kg: stats.current,
            target_date: iso,
            days_ahead: daysAhead,
            predicted_weight_kg: predicted,
            prediction_interval: {
                lower: Math.round(Math.max(35, predicted - uncertainty) * 10) / 10,
                upper: Math.round(Math.min(200, predicted + uncertainty) * 10) / 10
            },
            daily_change_kg: Math.round(stats.rate * 10000) / 10000,
            projected_change_kg: change,
            trend: trendLabel(stats.rate),
            confidence: stats.coldStart ? 0.58 : 0.75,
            explanation: `Energy-balance estimation from intake & weight history: ${change >= 0 ? '+' : ''}${change} kg by ${iso}.`,
            is_cold_start: stats.coldStart,
            model_version: 'weight_baseline_v1',
            logging_days: loggingDays,
            days_required: daysRequired
        });
    } catch (err) {
        console.error('Weight forecast error:', err);
        res.status(500).json({ error: 'Server error estimating future weight.' });
    }
});

// GET /api/ml/weight-goal?target_weight=65.0
router.get('/weight-goal', auth, async (req, res) => {
    try {
        const targetWeight = parseFloat(req.query.target_weight);
        if (!Number.isFinite(targetWeight) || targetWeight < 35 || targetWeight > 200) {
            return res.status(400).json({ error: 'target_weight must be a number between 35 and 200 kg.' });
        }
        const mlContext = await getUserMLContext(req.user.id);
        const loggingDays = mlContext.daily_summaries.filter(s => (s.total_calories || 0) > 0).length;
        const daysRequired = 14;
        const mlRes = await fetchMLService(
            `/weight-goal?target_weight=${encodeURIComponent(targetWeight)}`,
            mlContext
        );
        if (mlRes) {
            mlRes.logging_days = loggingDays;
            mlRes.days_required = daysRequired;
            return res.json(mlRes);
        }

        const stats = fallbackDailyRate(mlContext);
        const target = Math.round(clip(targetWeight, 35, 200) * 10) / 10;
        const gap = Math.round((target - stats.current) * 10) / 10;
        const today = localToday();
        if (Math.abs(gap) <= GOAL_TOLERANCE_KG) {
            return res.json({
                current_weight_kg: stats.current,
                target_weight_kg: target,
                weight_gap_kg: gap,
                estimated_days: 0,
                estimated_date: today,
                daily_change_kg: Math.round(stats.rate * 10000) / 10000,
                on_track: true,
                confidence: stats.coldStart ? 0.58 : 0.75,
                explanation: 'You are already within 0.2 kg of this target.',
                is_cold_start: stats.coldStart,
                model_version: 'weight_baseline_v1',
                logging_days: loggingDays,
                days_required: daysRequired
            });
        }
        const sameDirection = (gap < 0 && stats.rate < -0.005) || (gap > 0 && stats.rate > 0.005);
        if (!sameDirection) {
            return res.json({
                current_weight_kg: stats.current,
                target_weight_kg: target,
                weight_gap_kg: gap,
                estimated_days: null,
                estimated_date: null,
                daily_change_kg: Math.round(stats.rate * 10000) / 10000,
                on_track: false,
                confidence: stats.coldStart ? 0.58 : 0.75,
                explanation: `Current trend (${trendLabel(stats.rate)}) does not move toward ${target} kg.`,
                is_cold_start: stats.coldStart,
                model_version: 'weight_baseline_v1',
                logging_days: loggingDays,
                days_required: daysRequired
            });
        }
        const rawDays = Math.abs(gap) / Math.abs(stats.rate);
        let days = Math.ceil(rawDays / Math.max(0.55, 1 - 0.0015 * rawDays));
        days = clip(days, 1, 365);
        res.json({
            current_weight_kg: stats.current,
            target_weight_kg: target,
            weight_gap_kg: gap,
            estimated_days: days,
            estimated_date: addDaysIso(today, days),
            daily_change_kg: Math.round(stats.rate * 10000) / 10000,
            on_track: true,
            confidence: stats.coldStart ? 0.58 : 0.75,
            explanation: `Energy-balance fallback (ML service offline): about ${days} days to ${target} kg.`,
            is_cold_start: stats.coldStart,
            model_version: 'weight_baseline_v1',
            logging_days: loggingDays,
            days_required: daysRequired
        });
    } catch (err) {
        console.error('Weight goal error:', err);
        res.status(500).json({ error: 'Server error estimating days to goal.' });
    }
});

module.exports = router;
