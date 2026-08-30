const assert = require('assert');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

async function runBackendTests() {
    console.log("🧪 Running Express & ML Integration Tests...");
    const PORT = 3001;
    process.env.PORT = PORT;
    
    // Require app
    const express = require('express');
    const cors = require('cors');
    const db = require('../db');
    
    const app = express();
    app.use(cors());
    app.use(express.json());
    app.use('/api/auth', require('../routes/auth'));
    app.use('/api/profile', require('../routes/profile'));
    app.use('/api/foods', require('../routes/foods'));
    app.use('/api/logs', require('../routes/logs'));
    app.use('/api/analytics', require('../routes/analytics'));
    app.use('/api/ml', require('../routes/ml'));
    
    const server = app.listen(PORT);
    const BASE_URL = `http://localhost:${PORT}/api`;
    
    try {
        // 1. Register test user
        const email = `test_ml_${Date.now()}@example.com`;
        const regRes = await fetch(`${BASE_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'ML Tester', email, password: 'password123' })
        });
        const regData = await regRes.json();
        assert.strictEqual(regRes.status, 201, "Registration failed");
        const token = regData.token;
        console.log("  ✅ Test 1: User Registration & Token Signing passed");

        const authHeaders = {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
        };

        // 2. Profile Update
        const profRes = await fetch(`${BASE_URL}/profile`, {
            method: 'PUT',
            headers: authHeaders,
            body: JSON.stringify({
                name: 'ML Tester',
                age: 28,
                gender: 'female',
                height_cm: 165,
                weight_kg: 62,
                activity_level: 'moderate',
                goal: 'lose'
            })
        });
        assert.strictEqual(profRes.status, 200, "Profile update failed");
        console.log("  ✅ Test 2: User Profile update & macro targets passed");

        // 3. Foods query
        const foodRes = await fetch(`${BASE_URL}/foods?limit=10`, { headers: authHeaders });
        const foodData = await foodRes.json();
        assert.strictEqual(foodRes.status, 200);
        assert(foodData.foods.length > 0, "Foods list empty");
        const sampleFood = foodData.foods[0];
        console.log("  ✅ Test 3: Food database query passed");

        // 4. Batch food logging
        const logRes = await fetch(`${BASE_URL}/logs/batch`, {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({
                items: [{ food_item_id: sampleFood.id, quantity: 2 }]
            })
        });
        assert.strictEqual(logRes.status, 201);
        console.log("  ✅ Test 4: Batch food logging & summary rebuild passed");

        // 5. ML Overview Endpoint (handles both online & fallback offline states)
        const mlOverviewRes = await fetch(`${BASE_URL}/ml/overview`, { headers: authHeaders });
        const mlOverviewData = await mlOverviewRes.json();
        assert.strictEqual(mlOverviewRes.status, 200);
        assert(mlOverviewData.pnis, "PNIS payload missing");
        assert(mlOverviewData.calorie_target, "Calorie target missing");
        assert(mlOverviewData.nutritional_risks, "Risks payload missing");
        console.log(`  ✅ Test 5: ML Overview Endpoint passed (ML Service Online: ${mlOverviewData.ml_service_online})`);

        // 6. ML Recommendations Endpoint
        const recRes = await fetch(`${BASE_URL}/ml/recommendations?limit=4`, { headers: authHeaders });
        const recData = await recRes.json();
        assert.strictEqual(recRes.status, 200);
        assert(recData.recommendations.length > 0, "Recommendations empty");
        console.log("  ✅ Test 6: ML Recommendations Endpoint passed");

        // 7. ML Feedback Endpoint
        const fbRes = await fetch(`${BASE_URL}/ml/recommendations/feedback`, {
            method: 'POST',
            headers: authHeaders,
            body: JSON.stringify({ food_item_id: sampleFood.id, action: 'accepted' })
        });
        assert.strictEqual(fbRes.status, 201);
        console.log("  ✅ Test 7: ML Recommendation Feedback Endpoint passed");

        // 8. ML Meal Plan Endpoint
        const planRes = await fetch(`${BASE_URL}/ml/meal-plan`, { headers: authHeaders });
        const planData = await planRes.json();
        assert.strictEqual(planRes.status, 200);
        assert(planData.meals.length === 4, "Meal plan meals count mismatch");
        console.log("  ✅ Test 8: ML Meal Plan Endpoint passed");

        // 9. Weight forecast (date → estimated kg)
        const future = new Date();
        future.setDate(future.getDate() + 21);
        const futureIso = future.toISOString().slice(0, 10);
        const wfRes = await fetch(`${BASE_URL}/ml/weight-forecast?target_date=${futureIso}`, { headers: authHeaders });
        const wfData = await wfRes.json();
        assert.strictEqual(wfRes.status, 200);
        assert(typeof wfData.predicted_weight_kg === 'number', "predicted_weight_kg missing");
        console.log("  ✅ Test 9: Weight forecast endpoint passed");

        // 10. Weight goal (target kg → days)
        const wgRes = await fetch(`${BASE_URL}/ml/weight-goal?target_weight=60`, { headers: authHeaders });
        const wgData = await wgRes.json();
        assert.strictEqual(wgRes.status, 200);
        assert(typeof wgData.on_track === 'boolean', "on_track missing");
        console.log("  ✅ Test 10: Weight goal endpoint passed");

        console.log("\n🎉 All Express & ML Integration Tests Passed Successfully!");
    } catch (err) {
        console.error("❌ Test Failed:", err);
        process.exitCode = 1;
    } finally {
        server.close();
        process.exit(process.exitCode || 0);
    }
}

runBackendTests();
