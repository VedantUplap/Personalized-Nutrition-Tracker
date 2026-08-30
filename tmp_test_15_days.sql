SET @test_user_id = 1;
SET @food1 = (SELECT id FROM food_items WHERE food_name LIKE '%Baked egg%' LIMIT 1);
SET @food2 = (SELECT id FROM food_items WHERE food_name LIKE '%Chapati%' LIMIT 1);
SET @food3 = (SELECT id FROM food_items WHERE food_name LIKE '%Dal makhani%' LIMIT 1);
DELETE FROM daily_logs    WHERE user_id = @test_user_id AND log_date < CURDATE();
DELETE FROM daily_summary WHERE user_id = @test_user_id AND log_date < CURDATE();
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 15 DAY) FROM food_items WHERE id = @food1
UNION ALL
SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 15 DAY) FROM food_items WHERE id = @food2
UNION ALL
SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 15 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 14 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 4, serving_unit, energy_kcal*4, protein_g*4, carb_g*4, fat_g*4, DATE_SUB(CURDATE(), INTERVAL 14 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 14 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 13 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 13 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 13 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 12 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 5, serving_unit, energy_kcal*5, protein_g*5, carb_g*5, fat_g*5, DATE_SUB(CURDATE(), INTERVAL 12 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 12 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 11 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 4, serving_unit, energy_kcal*4, protein_g*4, carb_g*4, fat_g*4, DATE_SUB(CURDATE(), INTERVAL 11 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 11 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 10 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 10 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 10 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 9 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 4, serving_unit, energy_kcal*4, protein_g*4, carb_g*4, fat_g*4, DATE_SUB(CURDATE(), INTERVAL 9 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 9 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 8 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 8 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 8 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 7 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 5, serving_unit, energy_kcal*5, protein_g*5, carb_g*5, fat_g*5, DATE_SUB(CURDATE(), INTERVAL 7 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 7 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 6 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 6 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 6 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 5 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 4, serving_unit, energy_kcal*4, protein_g*4, carb_g*4, fat_g*4, DATE_SUB(CURDATE(), INTERVAL 5 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 5 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 4 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 4 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 4 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 3 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 4, serving_unit, energy_kcal*4, protein_g*4, carb_g*4, fat_g*4, DATE_SUB(CURDATE(), INTERVAL 3 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 3 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 2 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 3, serving_unit, energy_kcal*3, protein_g*3, carb_g*3, fat_g*3, DATE_SUB(CURDATE(), INTERVAL 2 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 2 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_logs (user_id, food_item_id, food_name, quantity, serving_unit, total_calories, total_protein, total_carbs, total_fats, log_date)
SELECT @test_user_id, id, food_name, 2, serving_unit, energy_kcal*2, protein_g*2, carb_g*2, fat_g*2, DATE_SUB(CURDATE(), INTERVAL 1 DAY) FROM food_items WHERE id = @food1
UNION ALL SELECT @test_user_id, id, food_name, 4, serving_unit, energy_kcal*4, protein_g*4, carb_g*4, fat_g*4, DATE_SUB(CURDATE(), INTERVAL 1 DAY) FROM food_items WHERE id = @food2
UNION ALL SELECT @test_user_id, id, food_name, 1, serving_unit, energy_kcal, protein_g, carb_g, fat_g, DATE_SUB(CURDATE(), INTERVAL 1 DAY) FROM food_items WHERE id = @food3;
INSERT INTO daily_summary (user_id, log_date, total_calories, total_protein, total_carbs, total_fats, calorie_goal, protein_goal, carbs_goal, fats_goal)
SELECT dl.user_id, dl.log_date, SUM(dl.total_calories), SUM(dl.total_protein), SUM(dl.total_carbs), SUM(dl.total_fats), u.recommended_calories, u.recommended_protein, u.recommended_carbs, u.recommended_fats
FROM daily_logs dl
JOIN users u ON u.id = dl.user_id
WHERE dl.user_id = @test_user_id AND dl.log_date < CURDATE()
GROUP BY dl.user_id, dl.log_date;
SELECT log_date, total_calories, total_protein, total_carbs, total_fats
FROM daily_summary
WHERE user_id = @test_user_id
ORDER BY log_date;
