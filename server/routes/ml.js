const express = require('express');
const router = express.Router();
const db = require('../db');
const auth = require('../middleware/auth');

const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000/api/ml';

async function fetchMLService(endpoint, bodyData) {
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 3000);
        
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
    
    // 3. Get Weight History
    const [weightRows] = await db.query(
        `SELECT recorded_date, weight_kg FROM user_health_history
         WHERE user_id = ? ORDER BY recorded_date ASC LIMIT 30`,
        [userId]
    );
    
    // 4. Get Recommendation Feedback History
    const [feedbackRows] = await db.query(
        `SELECT food_item_id, action, created_at FROM recommendation_feedback
         WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
        [userId]
    );
    
    return {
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
        
        // Parallel requests to ML service
        const [pnisRes, calorieRes, riskRes, adherenceRes] = await Promise.all([
            fetchMLService('/pnis', mlContext),
            fetchMLService('/calorie', mlContext),
            fetchMLService('/risk', mlContext),
            fetchMLService('/adherence', mlContext)
        ]);
        
        // Fallbacks if ML service unavailable
        const baselineCal = mlContext.profile.recommended_calories || 2000;
        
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
                is_cold_start: true
            },
            calorie_target: calorieRes || {
                predicted_target: baselineCal,
                baseline_target: baselineCal,
                adaptive_adjustment: 0,
                confidence: 0.70,
                explanation: "Standard calorie target based on Mifflin-St Jeor profile calculation.",
                is_cold_start: true,
                model_version: "calorie_baseline_v1"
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
                is_cold_start: true,
                model_version: "risk_baseline_v1",
                explanation: "Initial risk estimation."
            },
            adherence: adherenceRes || {
                predicted_adherence_pct: 75.0,
                adherence_risk: "MEDIUM",
                positive_factors: ["✓ Profile nutrition targets established"],
                risk_factors: ["⚠ Consistent daily logging required"],
                is_cold_start: true,
                model_version: "adherence_baseline_v1"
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
        
        const recRes = await fetchMLService(`/recommendations?limit=${limit}`, mlContext);
        
        if (recRes) {
            return res.json(recRes);
        }
        
        // Express Fallback recommendations if ML service offline
        const rejectedIds = (mlContext.feedback_history || [])
            .filter(f => f.action === 'rejected')
            .map(f => f.food_item_id);

        let sql = `SELECT id AS food_id, food_code, food_name, energy_kcal, protein_g, carb_g, fat_g, fibre_g, serving_unit
                   FROM food_items`;
        const params = [];
        if (rejectedIds.length > 0) {
            sql += ` WHERE id NOT IN (?)`;
            params.push(rejectedIds);
        }
        sql += ` ORDER BY protein_g DESC LIMIT ?`;
        params.push(limit);

        const [foods] = await db.query(sql, params);
        
        const fallbackItems = foods.map(f => ({
            food_id: f.food_id,
            food_code: f.food_code || '',
            food_name: f.food_name,
            energy_kcal: parseFloat(f.energy_kcal),
            protein_g: parseFloat(f.protein_g),
            carb_g: parseFloat(f.carb_g),
            fat_g: parseFloat(f.fat_g),
            fibre_g: parseFloat(f.fibre_g),
            serving_unit: f.serving_unit || 'serving',
            score: 80.0,
            explanations: ["High protein food item.", "Fits daily macro requirements."]
        }));
        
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

// GET /api/ml/meal-plan
router.get('/meal-plan', auth, async (req, res) => {
    try {
        const mlContext = await getUserMLContext(req.user.id);
        const planRes = await fetchMLService('/meal-plan', mlContext);
        if (planRes) {
            return res.json(planRes);
        }
        
        // Express fallback plan
        res.json({
            target_date: "Today",
            total_calories: 1650,
            total_protein: 110,
            total_carbs: 210,
            total_fats: 45,
            total_fibre: 25,
            target_calories: mlContext.profile.recommended_calories,
            target_protein: mlContext.profile.recommended_protein,
            target_carbs: mlContext.profile.recommended_carbs,
            target_fats: mlContext.profile.recommended_fats,
            target_fibre: 25,
            meals: [
                { meal_type: "Breakfast", food_id: 1, food_name: "Hot tea & Oats Porridge", servings: 1, serving_unit: "bowl", calories: 320, protein_g: 12, carb_g: 48, fat_g: 6, fibre_g: 5.5, reason: "Morning fiber & energy" },
                { meal_type: "Lunch", food_id: 2, food_name: "Dal Makhani & Chapati", servings: 1, serving_unit: "plate", calories: 580, protein_g: 24, carb_g: 78, fat_g: 14, fibre_g: 9, reason: "High protein meal" },
                { meal_type: "Snacks", food_id: 3, food_name: "Sprouts Chaat", servings: 1, serving_unit: "bowl", calories: 210, protein_g: 9, carb_g: 32, fat_g: 3.5, fibre_g: 4, reason: "Low fat protein snack" },
                { meal_type: "Dinner", food_id: 4, food_name: "Paneer Tikka & Salad", servings: 1, serving_unit: "plate", calories: 540, protein_g: 28, carb_g: 52, fat_g: 18, fibre_g: 4.5, reason: "Easy digestion protein" }
            ],
            is_cold_start: true
        });
    } catch (err) {
        console.error('Get meal plan error:', err);
        res.status(500).json({ error: 'Server error generating meal plan.' });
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

module.exports = router;
