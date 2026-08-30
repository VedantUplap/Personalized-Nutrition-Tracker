class Dashboard {
    constructor() {
        if (!API.isLoggedIn()) { window.location.href = '/login.html'; return; }
        this.user             = API.getUser();
        this.today            = NutriTrackDate.todayLocal();
        this.goals            = { calories: 2000, protein: 150, carbs: 250, fats: 65, fibre: 25 };
        this.todayLog         = { entries: [], totals: { total_calories: 0, total_protein: 0, total_carbs: 0, total_fats: 0, total_fibre: 0 } };
        this.allFoods         = [];
        this.filteredFoods    = [];
        this.cart             = [];
        this.currentModalFood = null;
        this.filters          = { search: '', vegOnly: false, sortBy: 'default', preference: 'az', specify: 'none', min: 0, max: 0, mode: null };
        this.foodPanelOpen    = false;
        this.cartPanelOpen    = false;
        this.filterPanelOpen  = false;
        this.init();
    }

    async init() {
        this.renderHeader();
        this.setupLogout();
        this.setupEventListeners();
        try {
            await Promise.all([this.loadProfile(), this.loadTodayLog(), this.loadFoods(), this.loadAIRecommendations()]);
            this.updateStreak();
        } catch (err) {
            this.showToast('Error loading data: ' + err.message, 'error');
        }
    }


    getFoodEmoji(name) {
        const n = name.toLowerCase();
        // Drinks
        if (n.includes('tea') || n.includes('chai'))           return '🍵';
        if (n.includes('coffee') || n.includes('espresso') || n.includes('espreso')) return '☕';
        if (n.includes('lassi'))                               return '🥛';
        if (n.includes('milkshake') || n.includes('milk'))     return '🥛';
        if (n.includes('juice') || n.includes('punch'))        return '🧃';
        if (n.includes('lemonade') || n.includes('nimbu'))     return '🍋';
        if (n.includes('mango drink') || n.includes('aam panna')) return '🥭';
        if (n.includes('lassi') || n.includes('chaas'))        return '🥛';
        if (n.includes('water') || n.includes('pani'))         return '💧';
        if (n.includes('cocoa') || n.includes('chocolate'))    return '🍫';
        if (n.includes('beer') || n.includes('wine') || n.includes('alcohol')) return '🍺';
        if (n.includes('soda') || n.includes('cold drink'))    return '🥤';
        // Eggs
        if (n.includes('egg') || n.includes('anda') || n.includes('omelette') || n.includes('omlet')) return '🥚';
        if (n.includes('boiled egg'))                          return '🥚';
        if (n.includes('scrambled') || n.includes('bhurji'))   return '🍳';
        if (n.includes('fried egg'))                           return '🍳';
        if (n.includes('pancake'))                             return '🥞';
        // Bread & Roti
        if (n.includes('chapati') || n.includes('roti'))       return '🫓';
        if (n.includes('paratha') || n.includes('parantha'))   return '🫓';
        if (n.includes('poori') || n.includes('puri'))         return '🫓';
        if (n.includes('naan'))                                return '🫓';
        if (n.includes('bhatura'))                             return '🫓';
        if (n.includes('bread') || n.includes('toast'))        return '🍞';
        if (n.includes('sandwich'))                            return '🥪';
        if (n.includes('makki'))                               return '🌽';
        // Rice & Pulao
        if (n.includes('biryani') || n.includes('biriyani'))   return '🍛';
        if (n.includes('pulao') || n.includes('pilaf'))        return '🍚';
        if (n.includes('rice') || n.includes('chawal'))        return '🍚';
        if (n.includes('khichdi'))                             return '🍲';
        if (n.includes('fried rice'))                          return '🍳';
        // Noodles & Pasta
        if (n.includes('noodle') || n.includes('chowmein') || n.includes('pasta') || n.includes('spaghetti') || n.includes('penne') || n.includes('fettuccine') || n.includes('lasagne') || n.includes('macaroni')) return '🍝';
        // Dal & Lentils
        if (n.includes('dal') || n.includes('dhal') || n.includes('lentil') || n.includes('sambar')) return '🫘';
        if (n.includes('rajma') || n.includes('kidney bean'))  return '🫘';
        if (n.includes('chole') || n.includes('chickpea') || n.includes('channa') || n.includes('chana')) return '🫘';
        if (n.includes('moong') || n.includes('moth') || n.includes('masoor') || n.includes('urad') || n.includes('lobia') || n.includes('soyabean')) return '🫘';
        // Curry & Sabzi
        if (n.includes('paneer'))                              return '🧀';
        if (n.includes('butter masala') || n.includes('makhani')) return '🍛';
        if (n.includes('curry') || n.includes('masala') || n.includes('sabzi') || n.includes('korma') || n.includes('roghan') || n.includes('yakhni')) return '🍛';
        if (n.includes('kadhi'))                               return '🍲';
        if (n.includes('kofta'))                               return '🍢';
        if (n.includes('saag') || n.includes('sarson') || n.includes('spinach') || n.includes('palak')) return '🥬';
        if (n.includes('avial'))                               return '🥗';
        // Snacks & Street food
        if (n.includes('samosa'))                              return '🥟';
        if (n.includes('pakod') || n.includes('pakora'))       return '🧆';
        if (n.includes('bhel') || n.includes('puri'))          return '🍿';
        if (n.includes('vada') || n.includes('wada'))          return '🧆';
        if (n.includes('dosa'))                                return '🥞';
        if (n.includes('idli'))                                return '🫓';
        if (n.includes('uttapam'))                             return '🥞';
        if (n.includes('chaat') || n.includes('chat'))         return '🍿';
        if (n.includes('poha'))                                return '🍚';
        if (n.includes('upma'))                                return '🍚';
        if (n.includes('kaathi roll') || n.includes('kati roll') || n.includes('roll')) return '🌯';
        // Soups & Stocks
        if (n.includes('soup') || n.includes('stock') || n.includes('consomme')) return '🍜';
        // Porridge & Cereals
        if (n.includes('porridge') || n.includes('daliya') || n.includes('oatmeal') || n.includes('oats')) return '🥣';
        if (n.includes('cornflake') || n.includes('flake') || n.includes('murmura') || n.includes('puffed')) return '🥣';
        // Meat & Poultry
        if (n.includes('chicken'))                             return '🍗';
        if (n.includes('mutton') || n.includes('lamb'))        return '🍖';
        if (n.includes('keema') || n.includes('mince'))        return '🥩';
        if (n.includes('fish') || n.includes('tuna') || n.includes('salmon') || n.includes('prawn') || n.includes('shrimp')) return '🐟';
        if (n.includes('salami') || n.includes('sausage') || n.includes('ham') || n.includes('bacon')) return '🥓';
        if (n.includes('kebab') || n.includes('tikka') || n.includes('tandoori')) return '🍢';
        if (n.includes('shammi') || n.includes('seekh'))       return '🍢';
        if (n.includes('scotch egg'))                          return '🥚';
        // Vegetables
        if (n.includes('potato') || n.includes('aloo'))        return '🥔';
        if (n.includes('tomato') || n.includes('tamatar'))     return '🍅';
        if (n.includes('brinjal') || n.includes('baingan') || n.includes('eggplant')) return '🍆';
        if (n.includes('mushroom'))                            return '🍄';
        if (n.includes('okra') || n.includes('bhindi'))        return '🌿';
        if (n.includes('pea') || n.includes('matar'))          return '🫛';
        if (n.includes('cauliflower') || n.includes('gobhi'))  return '🥦';
        if (n.includes('cabbage') || n.includes('pattagobhi')) return '🥬';
        if (n.includes('carrot') || n.includes('gajar'))       return '🥕';
        if (n.includes('capsicum') || n.includes('shimla mirch') || n.includes('pepper')) return '🫑';
        if (n.includes('cucumber') || n.includes('kheera'))    return '🥒';
        if (n.includes('corn') || n.includes('makka'))         return '🌽';
        if (n.includes('radish') || n.includes('mooli'))       return '🌿';
        if (n.includes('jackfruit') || n.includes('kathal'))   return '🍈';
        if (n.includes('lotus stem') || n.includes('kamal'))   return '🌸';
        if (n.includes('turnip') || n.includes('shalgam'))     return '🌿';
        if (n.includes('gourd') || n.includes('lauki') || n.includes('ghiya') || n.includes('tinda')) return '🥒';
        if (n.includes('raw banana') || n.includes('raw papaya')) return '🍌';
        if (n.includes('methi') || n.includes('fenugreek'))    return '🌿';
        if (n.includes('onion') || n.includes('pyaz'))         return '🧅';
        if (n.includes('garlic') || n.includes('lehsun'))      return '🧄';
        if (n.includes('vegetable') || n.includes('sabzi'))    return '🥗';
        // Fruits
        if (n.includes('mango') || n.includes('aam'))          return '🥭';
        if (n.includes('banana') || n.includes('kela'))        return '🍌';
        if (n.includes('apple') || n.includes('seb'))          return '🍎';
        if (n.includes('orange') || n.includes('narangi'))     return '🍊';
        if (n.includes('pineapple') || n.includes('ananas'))   return '🍍';
        if (n.includes('watermelon'))                          return '🍉';
        if (n.includes('grapes') || n.includes('angur'))       return '🍇';
        if (n.includes('papaya'))                              return '🍈';
        if (n.includes('coconut') || n.includes('nariyal'))    return '🥥';
        if (n.includes('guava') || n.includes('amrood'))       return '🍐';
        if (n.includes('lemon') || n.includes('nimbu'))        return '🍋';
        if (n.includes('fruit'))                               return '🍑';
        // Dairy
        if (n.includes('curd') || n.includes('dahi') || n.includes('yogurt')) return '🥛';
        if (n.includes('cheese'))                              return '🧀';
        if (n.includes('butter') || n.includes('makhan'))      return '🧈';
        if (n.includes('ghee'))                                return '🫙';
        if (n.includes('cream'))                               return '🥛';
        if (n.includes('ice cream'))                           return '🍦';
        // Nuts & Seeds
        if (n.includes('almond') || n.includes('badam'))       return '🌰';
        if (n.includes('peanut') || n.includes('moongfali'))   return '🥜';
        if (n.includes('cashew') || n.includes('kaju'))        return '🌰';
        if (n.includes('walnut') || n.includes('akhrot'))      return '🌰';
        if (n.includes('nut'))                                 return '🥜';
        if (n.includes('sesame') || n.includes('til'))         return '🌾';
        // Sweets & Desserts
        if (n.includes('gulab jamun'))                         return '🍮';
        if (n.includes('halwa') || n.includes('kheer') || n.includes('payasam')) return '🍮';
        if (n.includes('ladoo') || n.includes('laddoo'))       return '🟡';
        if (n.includes('barfi') || n.includes('burfi'))        return '🍬';
        if (n.includes('jalebi'))                              return '🍩';
        if (n.includes('rasgulla') || n.includes('rasmalai'))  return '🍮';
        if (n.includes('khoa') || n.includes('mawa'))          return '🍮';
        if (n.includes('sweet') || n.includes('meetha') || n.includes('dessert')) return '🍮';
        if (n.includes('jam'))                                 return '🫙';
        if (n.includes('cake') || n.includes('pie'))           return '🎂';
        if (n.includes('biscuit') || n.includes('cookie'))     return '🍪';
        // Misc proteins & health
        if (n.includes('whey') || n.includes('protein shake')) return '💪';
        if (n.includes('stock'))                               return '🍲';
        // Default
        return '🍽️';
    }

    renderHeader() {
        document.getElementById('userName').textContent = this.user?.name || 'User';
        document.getElementById('currentDate').textContent = new Date().toLocaleDateString('en-US', {
            weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
        });
    }

    setupLogout() {
        const btn = document.getElementById('logoutBtn');
        if (btn) btn.addEventListener('click', () => { API.clearSession(); window.location.href = '/login.html'; });
    }

    setupEventListeners() {
        document.getElementById('addFoodBtn').addEventListener('click', () => this.toggleFoodPanel());
        document.getElementById('searchFood').addEventListener('input', e => {
            this.filters.search = e.target.value;
            this.applyFilters();
        });
        document.getElementById('filterToggle').addEventListener('click', () => this.toggleFilterPanel());
        document.getElementById('filterClose').addEventListener('click', () => this.toggleFilterPanel(false));
        document.getElementById('vegToggle')?.addEventListener('click', () => {
            this.filters.vegOnly = !this.filters.vegOnly;
            this.updateVegToggle();
            this.applyFilters();
            this.loadAIRecommendations();
        });
        document.getElementById('recVegToggle')?.addEventListener('click', () => {
            this.filters.vegOnly = !this.filters.vegOnly;
            this.updateVegToggle();
            this.applyFilters();
            this.loadAIRecommendations();
        });
        document.getElementById('ntSpecify').addEventListener('change', () => this.updateRangeUI());
        document.getElementById('ntRangeMin').addEventListener('input', () => this.updateRangeUI());
        document.getElementById('ntRangeMax').addEventListener('input', () => this.updateRangeUI());
        document.getElementById('maxxBtn').addEventListener('click', () => this.toggleOptimizationMode('maxx'));
        document.getElementById('saverBtn').addEventListener('click', () => this.toggleOptimizationMode('saver'));
        document.getElementById('ntApplyFilters').addEventListener('click', () => this.applyFilterPanel());
        document.getElementById('ntResetFilters').addEventListener('click', () => this.resetFilters());
        document.getElementById('cartBtn').addEventListener('click',     () => this.toggleCartPanel());
        document.getElementById('addMoreBtn').addEventListener('click',  () => this.toggleCartPanel());
        document.getElementById('clearCartBtn').addEventListener('click',() => this.clearCart());
        document.getElementById('confirmLogBtn').addEventListener('click',() => this.confirmLog());
        document.getElementById('modalClose').addEventListener('click',  () => this.closeModal());
        document.getElementById('modalBackdrop').addEventListener('click',() => this.closeModal());
        document.getElementById('modalAddBtn').addEventListener('click', () => {
            if (this.currentModalFood) { this.addToCart(this.currentModalFood); this.closeModal(); }
        });
        const planBtn = document.getElementById('generateMealPlanBtn');
        if (planBtn) planBtn.addEventListener('click', () => this.loadMealPlan());
        const closePlanBtn = document.getElementById('closeMealPlanModal');
        if (closePlanBtn) closePlanBtn.addEventListener('click', () => {
            document.getElementById('mealPlanModal').style.display = 'none';
        });
    }

    async loadProfile() {
        try {
            const p = await API.profile.get();
            if (p && p.recommended_calories) {
                this.goals = {
                    calories: p.recommended_calories,
                    protein:  p.recommended_protein,
                    carbs:    p.recommended_carbs,
                    fats:     p.recommended_fats,
                    fibre:    25
                };
            }
        } catch {}
        document.getElementById('caloriesTarget').textContent = this.goals.calories;
        document.getElementById('proteinTarget').textContent  = this.goals.protein;
        document.getElementById('carbsTarget').textContent    = this.goals.carbs;
        document.getElementById('fatsTarget').textContent     = this.goals.fats;
        document.getElementById('fibreTarget').textContent    = this.goals.fibre;
    }

    async loadTodayLog() {
        try {
            this.todayLog = await API.logs.get(this.today);
        } catch {
            this.todayLog = { entries: [], totals: { total_calories: 0, total_protein: 0, total_carbs: 0, total_fats: 0, total_fibre: 0 } };
        }
        this.updateDisplay();
        this.renderFoodList();
        this.checkAlerts();
        this.renderRecommendations();
        await this.loadAIRecommendations();
    }

    async loadFoods() {
        try {
            const { foods } = await API.foods.list({ limit: 2000 });
            this.allFoods      = foods;
            this.filteredFoods = foods;
            this.applyFilters();
            this.updateVegToggle();
        } catch (err) {
            document.getElementById('foodGrid').innerHTML =
                `<div class="empty-state" style="grid-column:1/-1">Could not load foods: ${err.message}</div>`;
        }
    }

    getFilterConfig(key) {
        return {
            calories: { label: 'Calories', unit: 'kcal', max: 1200, step: 10, value: f => Number(f.energy_kcal) || 0 },
            carbs:    { label: 'Carbs',    unit: 'g',    max: 150,  step: 1,  value: f => Number(f.carb_g) || 0 },
            fats:     { label: 'Fat',      unit: 'g',    max: 100,  step: 1,  value: f => Number(f.fat_g) || 0 },
            protein:  { label: 'Protein',  unit: 'g',    max: 100,  step: 1,  value: f => Number(f.protein_g) || 0 },
            fibre:    { label: 'Fibre',    unit: 'g',    max: 50,   step: 1,  value: f => Number(f.fibre_g) || 0 }
        }[key] || null;
    }

    applyFilters() {
        const s = (this.filters.search || '').trim().toLowerCase();
        const cfg = this.getFilterConfig(this.filters.specify);
        const min = Number(this.filters.min) || 0;
        const max = Number(this.filters.max);
        const hasRange = !!cfg && Number.isFinite(max) && max >= min && this.filters.specify !== 'none';

        let foods = this.allFoods.filter(f => {
            const name = String(f.food_name || '').toLowerCase();
            if (s && !name.includes(s)) return false;
            if (this.filters.vegOnly && String(f.diet_type || '').toLowerCase() !== 'veg') return false;
            if (hasRange) {
                const value = cfg.value(f);
                if (value < min || value > max) return false;
            }
            return true;
        });

        const sortKey = this.filters.sortBy;
        const pref = this.filters.preference;
        if (sortKey === 'default' || pref === 'az') {
            foods.sort((a, b) => String(a.food_name).localeCompare(String(b.food_name), undefined, { sensitivity: 'base' }));
        } else {
            const cfgSort = this.getFilterConfig(sortKey);
            if (cfgSort) {
                foods.sort((a, b) => {
                    const diff = cfgSort.value(a) - cfgSort.value(b);
                    return pref === 'high-low' ? -diff : diff;
                });
            }
        }

        this.filteredFoods = foods;
        this.renderFoodGrid();
        document.dispatchEvent(new CustomEvent('nutritrack:filtersApplied'));
    }

    updateVegToggle() {
        const btn = document.getElementById('vegToggle');
        if (btn) {
            btn.classList.toggle('active', !!this.filters.vegOnly);
            btn.setAttribute('aria-pressed', String(!!this.filters.vegOnly));
        }
        const recBtn = document.getElementById('recVegToggle');
        if (recBtn) {
            recBtn.classList.toggle('active', !!this.filters.vegOnly);
            recBtn.setAttribute('aria-pressed', String(!!this.filters.vegOnly));
        }
    }

    syncFilterUI() {
        document.getElementById('ntSortBy').value = this.filters.sortBy;
        document.getElementById('ntPreference').value = this.filters.preference;
        document.getElementById('ntSpecify').value = this.filters.specify;
        document.getElementById('maxxBtn').classList.toggle('active', this.filters.mode === 'maxx');
        document.getElementById('saverBtn').classList.toggle('active', this.filters.mode === 'saver');
        document.getElementById('maxxBtn').setAttribute('aria-pressed', this.filters.mode === 'maxx');
        document.getElementById('saverBtn').setAttribute('aria-pressed', this.filters.mode === 'saver');
        this.updateRangeUI();
    }

    updateRangeUI() {
        const select = document.getElementById('ntSpecify');
        const wrap = document.getElementById('ntRangeWrap');
        const minEl = document.getElementById('ntRangeMin');
        const maxEl = document.getElementById('ntRangeMax');
        const valueEl = document.getElementById('ntRangeValue');
        const minText = document.getElementById('ntRangeMinText');
        const maxText = document.getElementById('ntRangeMaxText');
        const label = document.getElementById('ntRangeLabel');
        const cfg = this.getFilterConfig(select.value);
        if (!cfg) { wrap.hidden = true; return; }
        wrap.hidden = false;
        minEl.min = 0; maxEl.min = 0; minEl.max = cfg.max; maxEl.max = cfg.max;
        minEl.step = cfg.step; maxEl.step = cfg.step;
        let min = Number(minEl.value);
        let max = Number(maxEl.value);
        if (select.value !== this._rangeKey) {
            min = 0; max = cfg.max; this._rangeKey = select.value;
        }
        min = Math.max(0, Math.min(cfg.max, min));
        max = Math.max(0, Math.min(cfg.max, max));
        if (min > max) {
            if (document.activeElement === minEl) max = min; else min = max;
        }
        minEl.value = min; maxEl.value = max;
        label.textContent = cfg.label;
        minText.textContent = `0 ${cfg.unit}`;
        maxText.textContent = `${cfg.max} ${cfg.unit}`;
        valueEl.textContent = `${min}–${max} ${cfg.unit}`;
        const startPct = cfg.max ? (min / cfg.max) * 100 : 0;
        const endPct = cfg.max ? (max / cfg.max) * 100 : 100;
        wrap.style.setProperty('--range-start', `${startPct}%`);
        wrap.style.setProperty('--range-end', `${endPct}%`);
    }

    applyFilterPanel() {
        const cfg = this.getFilterConfig(document.getElementById('ntSpecify').value);
        this.filters.sortBy = document.getElementById('ntSortBy').value;
        this.filters.preference = document.getElementById('ntPreference').value;
        this.filters.specify = document.getElementById('ntSpecify').value;
        this.filters.mode = this._pendingMode || null;
        if (cfg) {
            this.filters.min = Number(document.getElementById('ntRangeMin').value);
            this.filters.max = Number(document.getElementById('ntRangeMax').value);
        } else {
            this.filters.min = 0; this.filters.max = 0;
        }
        this.applyFilters();
        this.toggleFilterPanel(false);
    }

    toggleOptimizationMode(mode) {
        this._pendingMode = this._pendingMode === mode ? null : mode;
        const activeMode = this._pendingMode || this.filters.mode || null;
        document.getElementById('maxxBtn').classList.toggle('active', activeMode === 'maxx');
        document.getElementById('saverBtn').classList.toggle('active', activeMode === 'saver');
        document.getElementById('maxxBtn').setAttribute('aria-pressed', String(activeMode === 'maxx'));
        document.getElementById('saverBtn').setAttribute('aria-pressed', String(activeMode === 'saver'));
    }

    resetFilters() {
        this.filters = { search: this.filters.search, vegOnly: this.filters.vegOnly, sortBy: 'default', preference: 'az', specify: 'none', min: 0, max: 0, mode: null };
        this._pendingMode = null;
        this._rangeKey = null;
        this.syncFilterUI();
        this.applyFilters();
        this.toggleFilterPanel(false);
    }

    renderFoodGrid() {
        const grid = document.getElementById('foodGrid');
        document.getElementById('totalItems').textContent = this.filteredFoods.length;

        if (this.filteredFoods.length === 0) {
            grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">No foods match your search.</div>';
            return;
        }

        grid.innerHTML = this.filteredFoods.map(f => `
            <div class="food-card">
                <button class="add-btn" data-id="${f.id}" title="Add to cart">＋</button>
                <button class="info-btn" data-id="${f.id}" title="View nutrition info" aria-label="View nutrition info">i</button>
                <div class="food-emoji">${this.getFoodEmoji(f.food_name)}</div>
                <div class="food-name">${f.food_name}</div>
                <div class="food-cal">${Math.round(f.energy_kcal)} kcal</div>
            </div>
        `).join('');

        grid.querySelectorAll('.add-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                e.stopPropagation();
                const food = this.allFoods.find(f => f.id == btn.dataset.id);
                if (food) this.addToCart(food);
            });
        });
        grid.querySelectorAll('.info-btn').forEach(btn => {
            const food = this.allFoods.find(f => f.id == btn.dataset.id);

            btn.addEventListener('mouseenter', () => {
                if (food) this.showNutritionTooltip(btn, food);
            });
            btn.addEventListener('mouseleave', () => this.hideNutritionTooltip());
            btn.addEventListener('focus', () => {
                if (food) this.showNutritionTooltip(btn, food);
            });
            btn.addEventListener('blur', () => this.hideNutritionTooltip());

            btn.addEventListener('click', e => {
                e.stopPropagation();
                if (food) this.showFoodModal(food);
            });
        });
    }

    showNutritionTooltip(btn, food) {
        this.hideNutritionTooltip();

        const tooltip = document.createElement('div');
        tooltip.className = 'nutrition-tooltip';
        tooltip.innerHTML = `
            <div class="tooltip-title">${this.escapeHtml(food.food_name)}</div>
            <div class="tooltip-row"><span>🔥 Calories</span><strong>${Math.round(food.unit_kcal ?? food.energy_kcal ?? 0)} kcal</strong></div>
            <div class="tooltip-row"><span>💪 Protein</span><strong>${Number(food.unit_protein ?? food.protein_g ?? 0).toFixed(1)}g</strong></div>
            <div class="tooltip-row"><span>🌾 Carbs</span><strong>${Number(food.unit_carb ?? food.carb_g ?? 0).toFixed(1)}g</strong></div>
            <div class="tooltip-row"><span>🥑 Fats</span><strong>${Number(food.unit_fat ?? food.fat_g ?? 0).toFixed(1)}g</strong></div>
            <div class="tooltip-row"><span>🌿 Fibre</span><strong>${Number(food.fibre_g ?? 0).toFixed(1)}g</strong></div>
        `;

        document.body.appendChild(tooltip);
        this.activeNutritionTooltip = tooltip;

        const rect = btn.getBoundingClientRect();
        const gap = 8;
        const tooltipWidth = tooltip.offsetWidth;
        const tooltipHeight = tooltip.offsetHeight;
        let left = rect.right - tooltipWidth;
        let top = rect.bottom + gap;

        if (left < 8) left = 8;
        if (left + tooltipWidth > window.innerWidth - 8) {
            left = window.innerWidth - tooltipWidth - 8;
        }
        if (top + tooltipHeight > window.innerHeight - 8) {
            top = rect.top - tooltipHeight - gap;
        }

        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${top}px`;
        requestAnimationFrame(() => tooltip.classList.add('visible'));
    }

    hideNutritionTooltip() {
        if (this.activeNutritionTooltip) {
            this.activeNutritionTooltip.remove();
            this.activeNutritionTooltip = null;
        }
    }

    escapeHtml(value) {
        return String(value ?? '').replace(/[&<>'"]/g, ch => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
        }[ch]));
    }

    addToCart(food) {
        const existing = this.cart.find(i => i.id === food.id);
        if (existing) existing.qty += 1;
        else this.cart.push({ ...food, qty: 1 });
        this.updateCartCount();
        this.showToast(`🛒 ${food.food_name} added to cart`);
        if (this.cartPanelOpen) this.renderCartTable();
    }

    updateCartCount() {
        document.getElementById('cartCount').textContent = this.cart.reduce((s, i) => s + i.qty, 0);
    }

    toggleFoodPanel() {
        this.foodPanelOpen = !this.foodPanelOpen;
        document.getElementById('foodPanel').style.display = this.foodPanelOpen ? 'block' : 'none';
        if (!this.foodPanelOpen) {
            this.cartPanelOpen = false;
            this.toggleFilterPanel(false);
            document.getElementById('cartPanel').style.display = 'none';
        }
    }

    toggleFilterPanel(force) {
        const next = typeof force === 'boolean' ? force : !this.filterPanelOpen;
        this.filterPanelOpen = next;
        const panel = document.getElementById('filterPanel');
        const btn = document.getElementById('filterToggle');
        panel.classList.toggle('open', next);
        panel.setAttribute('aria-hidden', String(!next));
        btn.classList.toggle('active', next);
        btn.setAttribute('aria-expanded', String(next));
        if (next) {
            this._pendingMode = this.filters.mode;
            this._rangeKey = null;
            this.syncFilterUI();
        }
    }

    toggleCartPanel() {
        this.cartPanelOpen = !this.cartPanelOpen;
        document.getElementById('cartPanel').style.display = this.cartPanelOpen ? 'block' : 'none';
        if (this.cartPanelOpen) this.renderCartTable();
    }

    renderCartTable() {
        const tbody = document.getElementById('cartTableBody');
        const tfoot = document.getElementById('cartTableFoot');

        if (this.cart.length === 0) {
            tbody.innerHTML = '<tr><td colspan="9" style="text-align:center;color:var(--ink-4);padding:1.5rem">🛒 Cart is empty — add some foods!</td></tr>';
            tfoot.innerHTML = '';
            return;
        }

        let totCal = 0, totProt = 0, totCarb = 0, totFat = 0, totFibre = 0;

        tbody.innerHTML = this.cart.map((item, idx) => {
            const cal  = Math.round(item.energy_kcal * item.qty);
            const prot = +(item.protein_g * item.qty).toFixed(1);
            const carb = +(item.carb_g    * item.qty).toFixed(1);
            const fat  = +(item.fat_g     * item.qty).toFixed(1);
            const fibre = +(item.fibre_g * item.qty).toFixed(1);
            totCal += cal; totProt += prot; totCarb += carb; totFat += fat; totFibre += fibre;

            return `<tr>
                <td style="color:var(--ink-4);font-size:0.85rem">${idx + 1}</td>
                <td>
                    <div style="display:flex;align-items:center;gap:0.5rem">
                        <span style="font-size:1.6rem;line-height:1;flex-shrink:0">${this.getFoodEmoji(item.food_name)}</span>
                        <span style="font-weight:600">${item.food_name}</span>
                    </div>
                </td>
                <td>
                    <div class="cart-qty">
                        <button class="qty-btn" data-id="${item.id}" data-delta="-1">−</button>
                        <span class="qty-val">${item.qty}</span>
                        <button class="qty-btn" data-id="${item.id}" data-delta="1">+</button>
                    </div>
                </td>
                <td><span class="cart-badge cal-badge">🔥 ${cal} kcal</span></td>
                <td><span class="cart-badge prot-badge">💪 ${prot}g</span></td>
                <td><span class="cart-badge carb-badge">🌾 ${carb}g</span></td>
                <td><span class="cart-badge fat-badge">🥑 ${fat}g</span></td>
                <td><span class="cart-badge fibre-badge">🌿 ${fibre}g</span></td>
                <td>
                    <button class="remove-row-btn" data-id="${item.id}" title="Remove">🗑️</button>
                </td>
            </tr>`;
        }).join('');

        tfoot.innerHTML = `<tr class="cart-total-row">
            <td colspan="3">📊 <strong>Total (${this.cart.reduce((s,i) => s+i.qty, 0)} items)</strong></td>
            <td><strong>🔥 ${Math.round(totCal)} kcal</strong></td>
            <td><strong>💪 ${totProt.toFixed(1)}g</strong></td>
            <td><strong>🌾 ${totCarb.toFixed(1)}g</strong></td>
            <td><strong>🥑 ${totFat.toFixed(1)}g</strong></td>
            <td><strong>🌿 ${totFibre.toFixed(1)}g</strong></td>
            <td></td>
        </tr>`;

        document.querySelectorAll('.qty-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const item = this.cart.find(i => i.id == btn.dataset.id);
                if (item) {
                    item.qty = Math.max(1, item.qty + parseInt(btn.dataset.delta));
                    this.updateCartCount();
                    this.renderCartTable();
                }
            });
        });
        document.querySelectorAll('.remove-row-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.cart = this.cart.filter(i => i.id != btn.dataset.id);
                this.updateCartCount();
                this.renderCartTable();
                this.showToast('Item removed from cart', 'warning');
            });
        });
    }

    clearCart() {
        this.cart = [];
        this.updateCartCount();
        this.renderCartTable();
        this.showToast('🗑️ Cart cleared', 'warning');
    }

    async confirmLog() {
        if (this.cart.length === 0) { this.showToast('🛒 Cart is empty!', 'warning'); return; }
        const btn = document.getElementById('confirmLogBtn');
        btn.disabled    = true;
        btn.textContent = '⏳ Saving…';

        try {
            // Send entire cart in ONE batch request → inserts into daily_logs + updates daily_summary
            const items = this.cart.map(i => ({ food_item_id: i.id, quantity: i.qty }));
            await API.logs.addBatch(items, this.today);

            const count = this.cart.reduce((s, i) => s + i.qty, 0);
            this.cart = [];
            this.updateCartCount();
            this.cartPanelOpen = false;
            this.foodPanelOpen = false;
            document.getElementById('cartPanel').style.display = 'none';
            document.getElementById('foodPanel').style.display = 'none';

            await this.loadTodayLog();
            await this.updateStreak();
            this.showToast(`✅ Logged ${count} item${count > 1 ? 's' : ''} successfully!`, 'success');
        } catch (err) {
            this.showToast('❌ Error saving log: ' + err.message, 'error');
        } finally {
            btn.disabled    = false;
            btn.textContent = '✔ Confirm Log';
        }
    }

    showFoodModal(food) {
        this.currentModalFood = food;
        document.getElementById('modalHero').innerHTML =
            `<div class="modal-emoji-hero">${this.getFoodEmoji(food.food_name)}</div>`;
        document.getElementById('modalName').textContent = food.food_name;
        const badge = document.getElementById('modalType');
        badge.textContent = food.serving_unit ? `per ${food.serving_unit}` : 'per 100g';
        badge.className   = 'modal-type-badge veg';
        document.getElementById('modalCalories').textContent = `${Math.round(food.unit_kcal || food.energy_kcal)} kcal`;
        document.getElementById('modalProtein').textContent  = `${(food.unit_protein || food.protein_g).toFixed(1)}g`;
        document.getElementById('modalCarbs').textContent    = `${(food.unit_carb    || food.carb_g).toFixed(1)}g`;
        document.getElementById('modalFats').textContent     = `${(food.unit_fat     || food.fat_g).toFixed(1)}g`;
        document.getElementById('modalFibre').textContent    = `${(food.fibre_g || 0).toFixed(1)}g`;
        document.getElementById('foodModal').style.display   = 'flex';
    }

    closeModal() {
        document.getElementById('foodModal').style.display = 'none';
        this.currentModalFood = null;
    }

    async loadAIOverview() {
        try {
            const data = await API.ml.overview();
            
            // 1. Render PNIS Score Card
            if (data.pnis) {
                document.getElementById('pnisScore').textContent = data.pnis.pnis_score;
                document.getElementById('pnisGrade').textContent = data.pnis.grade;
                document.getElementById('pnisStatus').textContent = data.pnis.status_summary;
                
                document.getElementById('pnisCalScore').textContent = `${data.pnis.calorie_adherence_subscore}%`;
                document.getElementById('pnisCalFill').style.width = `${data.pnis.calorie_adherence_subscore}%`;
                
                document.getElementById('pnisProtScore').textContent = `${data.pnis.protein_adequacy_subscore}%`;
                document.getElementById('pnisProtFill').style.width = `${data.pnis.protein_adequacy_subscore}%`;
                
                document.getElementById('pnisFibScore').textContent = `${data.pnis.fiber_adequacy_subscore}%`;
                document.getElementById('pnisFibFill').style.width = `${data.pnis.fiber_adequacy_subscore}%`;
                
                document.getElementById('pnisDivScore').textContent = `${data.pnis.diet_diversity_subscore}%`;
                document.getElementById('pnisDivFill').style.width = `${data.pnis.diet_diversity_subscore}%`;
            }
            
            // 2. Render Calorie Target Prediction
            if (data.calorie_target) {
                document.getElementById('adaptiveCalTarget').textContent = Number(data.calorie_target.predicted_target).toLocaleString();
                document.getElementById('calModelVersion').textContent = data.calorie_target.model_version;
                const adj = data.calorie_target.adaptive_adjustment;
                const adjTag = document.getElementById('adaptiveCalAdj');
                if (adj > 0) {
                    adjTag.textContent = `+${adj} kcal adjustment`;
                    adjTag.className = 'pred-adj-tag';
                } else if (adj < 0) {
                    adjTag.textContent = `${adj} kcal adjustment`;
                    adjTag.className = 'pred-adj-tag';
                } else {
                    adjTag.textContent = `Target baseline matched`;
                    adjTag.className = 'pred-adj-tag';
                }
                document.getElementById('adaptiveCalDesc').textContent = data.calorie_target.explanation;
            }
            
            // 3. Render Goal Adherence Prediction
            if (data.adherence) {
                document.getElementById('adherencePct').textContent = `${data.adherence.predicted_adherence_pct}%`;
                document.getElementById('adhModelVersion').textContent = data.adherence.model_version;
                const badge = document.getElementById('adherenceRiskBadge');
                badge.textContent = `Risk: ${data.adherence.adherence_risk}`;
                badge.className = `badge-risk ${data.adherence.adherence_risk.toLowerCase()}`;
                
                const factorsContainer = document.getElementById('adherenceFactors');
                factorsContainer.innerHTML = '';
                (data.adherence.positive_factors || []).forEach(f => {
                    const div = document.createElement('div');
                    div.className = 'factor-pos';
                    div.textContent = f;
                    factorsContainer.appendChild(div);
                });
                (data.adherence.risk_factors || []).forEach(f => {
                    const div = document.createElement('div');
                    div.className = 'factor-risk';
                    div.textContent = f;
                    factorsContainer.appendChild(div);
                });
            }
            
            // 4. Render Predicted Nutritional Risks
            if (data.nutritional_risks && data.nutritional_risks.nutritional_risks) {
                const risksGrid = document.getElementById('risksGrid');
                risksGrid.innerHTML = '';
                data.nutritional_risks.nutritional_risks.forEach(r => {
                    const card = document.createElement('div');
                    card.className = `risk-card ${r.risk_level.toLowerCase()}`;
                    card.innerHTML = `
                        <div class="risk-head">
                            <span class="risk-title">${r.nutrient} Gap</span>
                            <span class="risk-prob">${Math.round(r.probability * 100)}% prob</span>
                        </div>
                        <div class="risk-status">${r.status} (${r.risk_level} Risk)</div>
                        <div class="risk-rec">${r.recommendation}</div>
                    `;
                    risksGrid.appendChild(card);
                });
            }
        } catch (err) {
            console.warn('[NutriTrack AI] Overview render warning:', err);
        }
    }

    async loadAIRecommendations() {
        const section = document.querySelector('.ai-recommendations-section');
        const totals = this.todayLog?.totals || {};
        const g = this.goals || {};

        const calPct  = (g.calories > 0) ? (totals.total_calories || 0) / g.calories : 0;
        const protPct = (g.protein  > 0) ? (totals.total_protein  || 0) / g.protein  : 0;
        const carbPct = (g.carbs    > 0) ? (totals.total_carbs    || 0) / g.carbs    : 0;
        const fatPct  = (g.fats     > 0) ? (totals.total_fats     || 0) / g.fats     : 0;
        const fibPct  = (g.fibre    > 0) ? (totals.total_fibre    || 0) / g.fibre    : 0;

        let countAbove50 = 0;
        if (calPct >= 0.50) countAbove50++;
        if (protPct >= 0.50) countAbove50++;
        if (carbPct >= 0.50) countAbove50++;
        if (fatPct >= 0.50) countAbove50++;
        if (fibPct >= 0.50) countAbove50++;

        // Requirement 2: Hidden at start until at least 2 parameters reach >= 50%
        if (countAbove50 < 2) {
            if (section) section.style.display = 'none';
            return;
        }
        if (section) section.style.display = 'block';

        try {
            const isVegOnly = !!this.filters.vegOnly;
            const data = await API.ml.recommendations(6, isVegOnly);
            const grid = document.getElementById('aiRecommendationsGrid');
            if (!grid) return;
            grid.innerHTML = '';
            
            let recs = data.recommendations || [];
            
            // Hard client-side safety filter — guarantee no non-veg items render when toggle is ON
            if (isVegOnly) {
                const NON_VEG_KEYWORDS = ['chicken', 'mutton', 'fish', 'meat', 'prawn', 'keema', 'pork', 'beef', 'shrimp', 'crab', 'duck', 'bacon', 'ham', 'salmon', 'tuna', 'sardine', 'roast chicken', 'lemon chicken'];
                recs = recs.filter(rec => {
                    const name = (rec.food_name || '').toLowerCase();
                    return !NON_VEG_KEYWORDS.some(kw => name.includes(kw));
                });
            }
            
            if (recs.length === 0) {
                grid.innerHTML = '<div class="empty-state" style="grid-column:1/-1">No recommendations match your remaining budget & preferences.</div>';
                return;
            }
            
            recs.forEach(rec => {
                const card = this.buildRecCard(rec);
                grid.appendChild(card);
            });
        } catch (err) {
            console.warn('[NutriTrack AI] Recommendations render warning:', err);
        }
    }

    // Build a single recommendation card element
    buildRecCard(rec) {
        const card = document.createElement('div');
        card.className = 'ai-rec-card';
        card.dataset.foodId = rec.food_id;
        card.innerHTML = `
            <div>
                <div class="ai-rec-header">
                    <span class="ai-rec-name">${rec.food_name}</span>
                    <span class="ai-rec-score">Score: ${rec.score}</span>
                </div>
                <div class="ai-rec-macros">
                    <span class="ai-rec-tag cal-badge">🔥 ${rec.energy_kcal} kcal</span>
                    <span class="ai-rec-tag prot-badge">💪 P: ${rec.protein_g}g</span>
                    <span class="ai-rec-tag carb-badge">🌾 C: ${rec.carb_g}g</span>
                    <span class="ai-rec-tag fat-badge">🥑 F: ${rec.fat_g}g</span>
                    <span class="ai-rec-tag fibre-badge">🌿 Fib: ${rec.fibre_g}g</span>
                </div>
                <ul class="ai-rec-explanations">
                    ${(rec.explanations || []).map(exp => `<li>${exp}</li>`).join('')}
                </ul>
            </div>
            <div class="ai-rec-actions">
                <button class="btn-fb" data-fid="${rec.food_id}" data-act="accepted" title="Accept Recommendation">👍</button>
                <button class="btn-fb" data-fid="${rec.food_id}" data-act="rejected" title="Reject Recommendation">👎</button>
                <button class="btn-rec-log" data-fid="${rec.food_id}">＋ Log Item</button>
            </div>
        `;
        card.querySelectorAll('.btn-fb').forEach(btn => {
            btn.addEventListener('click', (e) => this.handleRecommendationFeedback(e));
        });
        card.querySelector('.btn-rec-log').addEventListener('click', () => {
            this.addToCartDirect({
                id: rec.food_id,
                food_name: rec.food_name,
                energy_kcal: rec.energy_kcal,
                protein_g: rec.protein_g,
                carb_g: rec.carb_g,
                fat_g: rec.fat_g,
                fibre_g: rec.fibre_g,
                serving_unit: rec.serving_unit
            });
        });
        return card;
    }

    async handleRecommendationFeedback(e) {
        const btn = e.currentTarget;
        const foodId = parseInt(btn.dataset.fid);
        const action = btn.dataset.act;
        const card = btn.closest('.ai-rec-card');
        
        try {
            if (action === 'rejected' && card) {
                // Collect IDs currently visible so we can find a truly NEW replacement
                const currentIds = new Set(
                    Array.from(document.querySelectorAll('.ai-rec-card[data-food-id]'))
                        .map(c => parseInt(c.dataset.foodId))
                );

                // 1. Animate the rejected card out
                card.style.transition = 'all 0.3s ease';
                card.style.opacity = '0';
                card.style.transform = 'scale(0.85) translateX(-20px)';

                // 2. Save rejection to backend (fire & forget the wait)
                API.ml.sendFeedback(foodId, action).catch(() => {});

                // 3. Show shimmer placeholder while fetching replacement
                await new Promise(r => setTimeout(r, 320));
                card.style.transition = 'none';
                card.style.opacity = '1';
                card.style.transform = 'none';
                card.innerHTML = `
                    <div class="rec-shimmer" style="width:100%; height:130px; border-radius:var(--radius);
                        background:linear-gradient(90deg, var(--surface) 25%, var(--border) 50%, var(--surface) 75%);
                        background-size:200% 100%; animation:shimmerSlide 1s infinite;"></div>
                `;

                // 4. Fetch a fresh pool of recommendations (ask for 10 to have room for a new one)
                const isVegOnly = !!this.filters.vegOnly;
                const data = await API.ml.recommendations(10, isVegOnly);
                let recs = data.recommendations || [];

                // Apply veg filter
                if (isVegOnly) {
                    const NON_VEG_KW = ['chicken','mutton','fish','meat','prawn','keema','pork','beef','shrimp','crab','duck','bacon','ham','salmon','tuna'];
                    recs = recs.filter(r => !NON_VEG_KW.some(kw => (r.food_name||'').toLowerCase().includes(kw)));
                }

                // Find the first item NOT already visible and NOT the rejected one
                const replacement = recs.find(r => r.food_id !== foodId && !currentIds.has(r.food_id));

                if (replacement) {
                    const newCard = this.buildRecCard(replacement);
                    newCard.style.opacity = '0';
                    newCard.style.transform = 'scale(0.85) translateX(20px)';
                    card.parentNode.replaceChild(newCard, card);
                    // Animate the new card in
                    requestAnimationFrame(() => {
                        newCard.style.transition = 'all 0.35s ease';
                        newCard.style.opacity = '1';
                        newCard.style.transform = 'none';
                    });
                    this.showToast('👎 Replaced with a fresh recommendation!', 'success');
                } else {
                    // No replacement available — just remove the card
                    card.style.transition = 'all 0.25s ease';
                    card.style.opacity = '0';
                    await new Promise(r => setTimeout(r, 260));
                    card.remove();
                    this.showToast('👎 Removed from recommendations', 'info');
                }

            } else {
                // Accepted — pulse the thumbs up button
                btn.style.transform = 'scale(1.4)';
                btn.style.borderColor = '#22c55e';
                await API.ml.sendFeedback(foodId, action);
                this.showToast('👍 Preference saved!', 'success');
                setTimeout(() => {
                    btn.style.transform = '';
                    btn.style.borderColor = '';
                }, 700);
            }
        } catch (err) {
            if (card) {
                card.style.opacity = '1';
                card.style.transform = 'none';
            }
            this.showToast('Failed to save feedback: ' + err.message, 'error');
        }
    }

    addToCartDirect(food) {
        const existing = this.cart.find(i => i.id == food.id);
        if (existing) {
            existing.qty += 1;
        } else {
            this.cart.push({ ...food, qty: 1 });
        }
        this.updateCartCount();
        this.showToast(`🛒 ${food.food_name} added to cart!`, 'success');
        if (!this.foodPanelOpen) {
            this.toggleFoodPanel();
        }
        if (!this.cartPanelOpen) {
            this.toggleCartPanel();
        }
    }

    async loadMealPlan() {
        const modal = document.getElementById('mealPlanModal');
        const modalBody = document.getElementById('mealPlanModalBody');
        modal.style.display = 'flex';
        modalBody.innerHTML = '<div class="empty-state">⚡ Computing personalized AI meal plan…</div>';
        
        try {
            const data = await API.ml.mealPlan();
            modalBody.innerHTML = `
                <div style="background:var(--surface); padding:1rem; border-radius:var(--radius-sm); margin-bottom:1rem; border:1px solid var(--border)">
                    <div style="font-size:0.75rem; font-weight:700; color:var(--ink-3); margin-bottom:0.4rem; text-transform:uppercase">PLANNED TARGET vs GOALS</div>
                    <div style="display:flex; gap:0.75rem; flex-wrap:wrap; font-size:0.85rem; font-weight:700; font-family:var(--mono)">
                        <span class="cart-badge cal-badge">🔥 ${data.total_calories} / ${data.target_calories} kcal</span>
                        <span class="cart-badge prot-badge">💪 ${data.total_protein} / ${data.target_protein}g P</span>
                        <span class="cart-badge carb-badge">🌾 ${data.total_carbs} / ${data.target_carbs}g C</span>
                        <span class="cart-badge fat-badge">🥑 ${data.total_fats} / ${data.target_fats}g F</span>
                    </div>
                </div>
                ${data.meals.map(m => `
                    <div class="meal-plan-card">
                        <div class="meal-plan-type">${m.meal_type}</div>
                        <div style="font-weight:700; font-size:0.95rem; color:var(--ink); margin-bottom:0.25rem">${m.food_name}</div>
                        <div style="font-size:0.78rem; color:var(--ink-3); margin-bottom:0.4rem; font-family:var(--mono)">
                            Servings: ${m.servings} ${m.serving_unit} | ${m.calories} kcal | P: ${m.protein_g}g | C: ${m.carb_g}g | F: ${m.fat_g}g
                        </div>
                        <div style="font-size:0.8rem; color:var(--green); font-style:italic">Reason: ${m.reason}</div>
                    </div>
                `).join('')}
            `;
        } catch (err) {
            modalBody.innerHTML = '<div class="empty-state" style="color:var(--red)">Failed to load AI meal plan.</div>';
        }
    }

    updateDisplay() {
        const t = this.todayLog.totals;
        const vals = {
            calories: Math.round(t.total_calories || 0),
            protein:  Math.round(t.total_protein  || 0),
            carbs:    Math.round(t.total_carbs    || 0),
            fats:     Math.round(t.total_fats     || 0),
            fibre:    Math.round(t.total_fibre    || 0)
        };
        document.getElementById('caloriesConsumed').textContent = vals.calories;
        document.getElementById('proteinConsumed').textContent  = vals.protein;
        document.getElementById('carbsConsumed').textContent    = vals.carbs;
        document.getElementById('fatsConsumed').textContent     = vals.fats;
        document.getElementById('fibreConsumed').textContent    = vals.fibre;

        this.updateProgressBar('calories', vals.calories, this.goals.calories);
        this.updateProgressBar('protein',  vals.protein,  this.goals.protein);
        this.updateProgressBar('carbs',    vals.carbs,    this.goals.carbs);
        this.updateProgressBar('fats',     vals.fats,     this.goals.fats);
        this.updateProgressBar('fibre',    vals.fibre,    this.goals.fibre);

        document.getElementById('caloriesRemaining').textContent = `${Math.max(0, this.goals.calories - vals.calories)} kcal remaining`;
        document.getElementById('proteinRemaining').textContent  = `${Math.max(0, this.goals.protein  - vals.protein)}g remaining`;
        document.getElementById('carbsRemaining').textContent    = `${Math.max(0, this.goals.carbs    - vals.carbs)}g remaining`;
        document.getElementById('fatsRemaining').textContent     = `${Math.max(0, this.goals.fats     - vals.fats)}g remaining`;
        document.getElementById('fibreRemaining').textContent    = `${Math.max(0, this.goals.fibre    - vals.fibre)}g remaining`;
    }

    updateProgressBar(type, consumed, target) {
        const pct = Math.min(100, (consumed / (target || 1)) * 100);
        const bar = document.getElementById(`${type}Progress`);
        bar.style.width = pct + '%';
        bar.classList.toggle('over', consumed > target);
    }

    renderFoodList() {
        const list    = document.getElementById('foodList');
        const entries = this.todayLog.entries || [];
        if (entries.length === 0) {
            list.innerHTML = `<div class="empty-state"><span class="empty-state-icon">🍽️</span>No foods logged yet. Click "Add Food" to get started.</div>`;
            return;
        }
        list.innerHTML = entries.map(e => `
            <div class="food-item">
                <span class="food-item-emoji" style="font-size:2rem;line-height:1;flex-shrink:0;width:40px;text-align:center">${this.getFoodEmoji(e.food_name)}</span>
                <div class="food-item-info">
                    <div class="food-item-name">
                        ${e.food_name}${e.quantity > 1 ? ` <span style="color:var(--ink-4);font-size:0.8rem">×${e.quantity}</span>` : ''}
                    </div>
                    <div class="food-item-nutrients">
                        🔥 ${Math.round(e.total_calories)} kcal &nbsp;·&nbsp;
                        💪 ${(+e.total_protein).toFixed(1)}g protein &nbsp;·&nbsp;
                        🌾 ${(+e.total_carbs).toFixed(1)}g carbs &nbsp;·&nbsp;
                        🥑 ${(+e.total_fats).toFixed(1)}g fat &nbsp;·&nbsp;
                        🌿 ${(+e.total_fibre || 0).toFixed(1)}g fibre
                    </div>
                </div>
                <button class="delete-btn" data-log-id="${e.id}">🗑️ Remove</button>
            </div>
        `).join('');

        list.querySelectorAll('.delete-btn').forEach(btn => {
            btn.addEventListener('click', () => this.deleteEntry(btn.dataset.logId, btn));
        });
    }

    async deleteEntry(logId, btn) {
        btn.disabled    = true;
        btn.textContent = '⏳';
        try {
            await API.logs.remove(logId);
            await this.loadTodayLog();
        } catch (err) {
            this.showToast('Could not remove entry: ' + err.message, 'error');
            btn.disabled    = false;
            btn.textContent = '🗑️ Remove';
        }
    }

    checkAlerts() {
        const container = document.getElementById('alertContainer');
        const t   = this.todayLog.totals || {};
        const cal  = t.total_calories || 0;
        const prot = t.total_protein  || 0;
        const g    = this.goals;
        const alerts = [];

        if (cal > g.calories * 1.15)
            alerts.push({ type: 'danger',  icon: '⚠️', msg: `Exceeded calorie goal by ${Math.round(cal - g.calories)} kcal. Try lighter meals for the rest of the day.` });
        else if (cal > g.calories)
            alerts.push({ type: 'warning', icon: '⚡', msg: `You've just reached your daily calorie goal!` });
        else if (cal > g.calories * 0.9)
            alerts.push({ type: 'info',    icon: 'ℹ️', msg: `Only ${Math.round(g.calories - cal)} kcal left in your daily budget.` });

        if (prot < g.protein * 0.5 && cal > 400)
            alerts.push({ type: 'warning', icon: '💪', msg: `Protein is low (${Math.round(prot)}g of ${g.protein}g). Try adding dal, paneer, or eggs.` });

        container.innerHTML = alerts.map(a =>
            `<div class="alert alert-${a.type}"><span class="alert-icon">${a.icon}</span><span>${a.msg}</span></div>`
        ).join('');
    }

    renderRecommendations() {
        const section = document.getElementById('recommendationSection');
        const content = document.getElementById('recommendationContent');
        const cal  = this.todayLog.totals?.total_calories || 0;
        const prot = this.todayLog.totals?.total_protein  || 0;
        const g    = this.goals;

        if (cal < 200) { section.style.display = 'none'; return; }
        section.style.display = 'block';

        const recs = [];
        if (cal > g.calories) {
            recs.push({ title: '🏃 Burn it off', items: ['30 min brisk walk (~150 kcal)', '20 min cycling (~180 kcal)', '15 min jump rope (~200 kcal)', '45 min yoga (~130 kcal)'] });
        } else if (cal < g.calories * 0.6) {
            recs.push({ title: '🍽️ Eat more today', items: ['A handful of mixed nuts (+185 kcal)', 'Banana with peanut butter (+285 kcal)', 'Milk smoothie (+150 kcal)', 'Bowl of oats (+200 kcal)'] });
        }
        if (prot < g.protein * 0.7) {
            recs.push({ title: '💪 Boost protein', items: ['2 boiled eggs (+12g)', 'Greek yogurt / dahi (+17g)', '100g paneer (+18g)', 'Dal tadka bowl (+10g)'] });
        }
        if (recs.length === 0) {
            recs.push({ title: '🌟 On track!', items: ['Great balanced macros today', 'Drink 8 glasses of water', 'Keep the streak going!', 'Consider a 15-min evening walk'] });
        }

        content.innerHTML = recs.map(r => `
            <div class="rec-card">
                <p class="rec-card-title">${r.title}</p>
                <ul class="rec-list">${r.items.map(i => `<li>• ${i}</li>`).join('')}</ul>
            </div>`).join('');
    }

    async updateStreak() {
        try {
            const { streak } = await API.analytics.streak();
            document.getElementById('streakLabel').textContent = `${streak} day streak`;
        } catch {}
    }

    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        if (!toast) return;
        toast.textContent = message;
        toast.className   = `toast show ${type}`;
        clearTimeout(this._t);
        this._t = setTimeout(() => toast.classList.remove('show'), 2800);
    }
}

document.addEventListener('DOMContentLoaded', () => { new Dashboard(); });



/* ===== Theme + active-filter visual state ===== */
(function(){
  const root=document.documentElement;
  const toggle=document.getElementById('ntThemeToggle');
  const icon=toggle?.querySelector('.nt-theme-icon');
  const label=toggle?.querySelector('.nt-theme-label');

  function setTheme(dark){
    root.classList.toggle('nt-dark',dark);
    document.body?.classList.toggle('nt-dark',dark);
    if(toggle){
      toggle.setAttribute('aria-pressed',String(dark));
      toggle.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');
      if(icon) icon.textContent=dark?'☀':'☾';
      if(label) label.textContent=dark?'Light':'Dark';
    }
  }
  const savedTheme=window.localStorage?.getItem('nutritrack-theme');
  setTheme(savedTheme==='dark');
  toggle?.addEventListener('click',()=>{
    const dark=!root.classList.contains('nt-dark');
    setTheme(dark);
    try{localStorage.setItem('nutritrack-theme',dark?'dark':'light')}catch(e){}
  });

  function updateActiveFilterVisual(){
    const panel=document.getElementById('filterPanel');
    if(!panel)return;
    const sort=document.getElementById('ntSortBy');
    const pref=document.getElementById('ntPreference');
    const specify=document.getElementById('ntSpecify');
    const range=document.getElementById('ntRangeWrap');
    if(sort)sort.classList.toggle('has-value',sort.value!=='default');
    if(pref)pref.classList.toggle('has-value',pref.value!=='az');
    if(specify)specify.classList.toggle('has-value',specify.value!=='none');
    if(range)range.classList.toggle('has-value',specify?.value!=='none');

    // Existing Filter buttons: show green when any filter is meaningfully active.
    const active = (sort?.value!=='default') || (pref?.value!=='az') || (specify?.value!=='none');
    document.querySelectorAll('button,a').forEach(el=>{
      const t=(el.textContent||'').trim().toUpperCase();
      if(t==='FILTER' || t.includes('FILTER')) el.classList.toggle('nt-filter-trigger-active',active);
    });
  }
  document.addEventListener('nutritrack:filtersApplied',updateActiveFilterVisual);
  ['ntSortBy','ntPreference','ntSpecify'].forEach(id=>{
    document.getElementById(id)?.addEventListener('change',updateActiveFilterVisual);
  });
  updateActiveFilterVisual();
})();


/* ===== Shared NutriTrack theme state ===== */
(function(){
  const root=document.documentElement;
  const profileToggle=document.getElementById('ntProfileThemeToggle');

  function applyTheme(dark){
    root.classList.toggle('nt-dark',dark);
    if(document.body) document.body.classList.toggle('nt-dark',dark);
    if(profileToggle){
      profileToggle.setAttribute('aria-pressed',String(dark));
      profileToggle.setAttribute('aria-label',dark?'Switch to light mode':'Switch to dark mode');
      const text=profileToggle.querySelector('.nt-profile-theme-text');
      const thumb=profileToggle.querySelector('.nt-profile-theme-thumb');
      if(text) text.textContent=dark?'Dark':'Light';
      if(thumb) thumb.textContent=dark?'☾':'☀';
    }
  }

  let dark=false;
  try{ dark=localStorage.getItem('nutritrack-theme')==='dark'; }catch(e){}
  applyTheme(dark);

  profileToggle?.addEventListener('click',function(){
    dark=!root.classList.contains('nt-dark');
    applyTheme(dark);
    try{localStorage.setItem('nutritrack-theme',dark?'dark':'light');}catch(e){}
  });
})();
