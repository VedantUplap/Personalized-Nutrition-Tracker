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
        this.foodPanelOpen      = false;
        this.cartPanelOpen      = false;
        this.filterPanelOpen    = false;
        this.init();
    }

    async init() {
        this.renderHeader();
        this.setupLogout();
        this.setupEventListeners();
        try {
            await Promise.all([this.loadProfile(), this.loadTodayLog(), this.loadFoods()]);
            await this.loadRecommendations();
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
            this.loadRecommendations();
        });
        document.getElementById('recVegToggle')?.addEventListener('click', () => {
            this.filters.vegOnly = !this.filters.vegOnly;
            this.updateVegToggle();
            this.applyFilters();
            this.loadRecommendations();
        });
        document.getElementById('ntSpecify').addEventListener('change', () => this.updateRangeUI());
        document.getElementById('ntRangeMin').addEventListener('input', () => this.updateRangeUI());
        document.getElementById('ntRangeMax').addEventListener('input', () => this.updateRangeUI());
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
        // Recommendations must recalculate from current remaining budget (Spec §8)
        this.loadRecommendations();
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
            await this.loadRecommendations();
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

        const setRemaining = (id, consumed, target, unit) => {
            const el = document.getElementById(id);
            const diff = consumed - target;
            if (diff > 0) {
                el.textContent = `${Math.round(diff)}${unit} over target`;
            } else {
                el.textContent = `${Math.max(0, Math.round(-diff))}${unit} remaining`;
            }
        };

        setRemaining('caloriesRemaining', vals.calories, this.goals.calories, ' kcal');
        setRemaining('proteinRemaining',  vals.protein,  this.goals.protein,  'g');
        setRemaining('carbsRemaining',    vals.carbs,    this.goals.carbs,    'g');
        setRemaining('fatsRemaining',     vals.fats,     this.goals.fats,     'g');
        setRemaining('fibreRemaining',    vals.fibre,    this.goals.fibre,    'g');

        this.checkAlerts(vals);
    }

    checkAlerts(vals) {
        const container = document.getElementById('alertContainer');
        if (!container) return;

        const issues = [];
        const check = (name, consumed, target, msgs) => {
            if (target <= 0) return;
            const pctOver = ((consumed - target) / target) * 100;
            // 0-5%: normal tolerance, no alert
            if (pctOver <= 5) return;

            let severity = 1, msg = msgs.mild, icon = '🟡', type = 'warning';
            if (pctOver > 20) {
                severity = 3; msg = msgs.severe; icon = '🔴'; type = 'danger';
            } else if (pctOver > 10) {
                severity = 2; msg = msgs.moderate; icon = '🟠'; type = 'warning';
            }
            issues.push({ name, pctOver, severity, msg, icon, type });
        };

        check('Calories', vals.calories, this.goals.calories, {
            severe:   "🔴 Calories are significantly above today's target. Consider keeping the rest of today's meals lighter.",
            moderate: "🟠 Calorie intake is above today's target.",
            mild:     "🟡 Calories are slightly above today's target."
        });

        check('Fat', vals.fats, this.goals.fats, {
            severe:   "🔴 Fat intake is significantly above today's target. Consider lower-fat foods for your next meal.",
            moderate: "🟠 Fat intake is above today's target.",
            mild:     "🟡 Fat is slightly above today's target."
        });

        check('Carbohydrate', vals.carbs, this.goals.carbs, {
            severe:   "🔴 Carbohydrate intake is significantly above today's target. Consider lower-carb options for your next meal.",
            moderate: "🟠 Carbohydrate intake is above today's target.",
            mild:     "🟡 Carbohydrate intake is slightly above today's target."
        });

        check('Protein', vals.protein, this.goals.protein, {
            severe:   "🔴 Protein intake is significantly above today's target. Consider balancing your next meals with other nutrients.",
            moderate: "🟠 Protein intake is above today's target.",
            mild:     "🟡 Protein is slightly above today's target."
        });

        check('Fibre', vals.fibre, this.goals.fibre, {
            severe:   "🔴 Fibre intake is significantly above today's target.",
            moderate: "🟠 Fibre intake is above today's target.",
            mild:     "🟡 Fibre intake is slightly above today's target."
        });

        if (issues.length === 0) {
            container.innerHTML = '';
            return;
        }

        // Show all alerts, strongest severity first — stronger alarm overpowers weaker ones in sort order
        issues.sort((a, b) => b.severity - a.severity || b.pctOver - a.pctOver);
        container.innerHTML = issues.map(a => `<div class="alert alert-${a.type}"><span>${a.msg}</span></div>`).join('');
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
            await this.loadRecommendations();
        } catch (err) {
            this.showToast('Could not remove entry: ' + err.message, 'error');
            btn.disabled    = false;
            btn.textContent = '🗑️ Remove';
        }
    }

    // ─────────────────────────────────────────────────────────────
    // 🏆 FOOD-FIRST RANKED RECOMMENDATIONS (Spec §6-8)
    // No nutrition numbers exposed — only food name + reason + rank.
    // Dynamically recalculated from remaining budget after every log.
    // §1: Hidden until ≥2 nutrients reach 50% (prevents cold-start noise)
    // ─────────────────────────────────────────────────────────────
    async loadRecommendations() {
        const sectionEl = document.getElementById('recommendationsSection');
        const listEl = document.getElementById('recommendationsList');
        const hintEl = document.getElementById('recRefreshHint');
        if (!listEl || !sectionEl) return;

        const totals = this.todayLog?.totals || {};
        const g = this.goals || {};
        const hasGoals = !!(g && g.calories);
        if (!hasGoals) {
            listEl.innerHTML = '<div class="empty-state" style="padding:1.2rem 0">Set up your profile to get personalized food recommendations.</div>';
            sectionEl.style.display = 'block';
            return;
        }

        // §1: Gate — show only when ≥2 categories (cal/prot/carb/fat/fibre) ≥50%
        const pcts = [
            g.calories ? (totals.total_calories || 0) / g.calories : 0,
            g.protein  ? (totals.total_protein  || 0) / g.protein  : 0,
            g.carbs    ? (totals.total_carbs    || 0) / g.carbs    : 0,
            g.fats     ? (totals.total_fats     || 0) / g.fats     : 0,
            g.fibre    ? (totals.total_fibre    || 0) / g.fibre    : 0,
        ];
        const countAbove50 = pcts.filter(p => p >= 0.50).length;
        if (countAbove50 < 2) {
            sectionEl.style.display = 'none';
            return;
        }
        sectionEl.style.display = 'block';

        if (hintEl) hintEl.style.display = 'inline-block';
        try {
            // Always fetch from server with current remaining — server computes gap-filling score
            const data = await API.ml.recommendations(6, !!this.filters.vegOnly);
            const recs = (data && data.recommendations) ? data.recommendations : [];

            if (recs.length === 0) {
                listEl.innerHTML = '<div class="empty-state" style="padding:1.2rem 0">No recommendations available right now. Log a meal to refresh.</div>';
                return;
            }

            // Client-side veg safety filter (mirrors server)
            let filtered = recs;
            if (this.filters.vegOnly) {
                const NON_VEG = ['chicken','mutton','fish','meat','prawn','keema','pork','beef','shrimp','crab','duck','bacon','ham','salmon','tuna'];
                filtered = recs.filter(r => !NON_VEG.some(kw => String(r.food_name||'').toLowerCase().includes(kw)));
            }

            // Render ranked list — FOOD-FIRST, no kcal/protein numbers (Spec §6)
            listEl.innerHTML = filtered.slice(0, 6).map((rec, idx) => {
                const rank = idx + 1;
                const emoji = this.getFoodEmoji(rec.food_name);
                const reason = (rec.explanations && rec.explanations[0]) ? this.escapeHtml(rec.explanations[0]) : 'A balanced option that complements your remaining nutritional gaps.';
                const name = this.escapeHtml(rec.food_name);
                // Keep nutrition data internally for add-to-cart but NEVER display numbers
                return `
                    <div class="rec-ranked-item" data-food-id="${rec.food_id}" tabindex="0" role="button" aria-label="Add ${name} to cart">
                        <span class="rec-rank">${rank}</span>
                        <span class="rec-food-emoji">${emoji}</span>
                        <div class="rec-food-info">
                            <div class="rec-food-name">${name}</div>
                            <div class="rec-food-reason">${reason}</div>
                        </div>
                        <button class="rec-add-btn" data-food-id="${rec.food_id}" title="Add to cart" aria-label="Add ${name} to cart">＋</button>
                    </div>
                `;
            }).join('');

            // Helper: add to cart and directly show cart (Spec §2 — Add → cart)
            const openCart = () => {
                if (!this.foodPanelOpen) {
                    this.foodPanelOpen = true;
                    document.getElementById('foodPanel').style.display = 'block';
                }
                if (!this.cartPanelOpen) {
                    this.toggleCartPanel();
                } else {
                    this.renderCartTable();
                }
                // Scroll cart into view for immediate feedback
                document.getElementById('cartPanel')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            };

            // Attach handlers: clicking card or + adds to cart and jumps to cart
            listEl.querySelectorAll('.rec-ranked-item').forEach(item => {
                const fid = parseInt(item.dataset.foodId);
                const rec = filtered.find(r => r.food_id === fid);
                if (!rec) return;
                const foodObj = {
                    id: rec.food_id,
                    food_name: rec.food_name,
                    energy_kcal: rec.energy_kcal,
                    protein_g: rec.protein_g,
                    carb_g: rec.carb_g,
                    fat_g: rec.fat_g,
                    fibre_g: rec.fibre_g,
                    serving_unit: rec.serving_unit,
                    diet_type: rec.category === 'poultry_meat' || rec.category === 'egg' ? 'nonveg' : 'veg'
                };
                item.addEventListener('click', (e) => {
                    if (e.target.closest('.rec-add-btn')) return;
                    this.addToCart(foodObj);
                    openCart();
                });
                item.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.addToCart(foodObj); openCart(); }
                });
            });
            listEl.querySelectorAll('.rec-add-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const fid = parseInt(btn.dataset.foodId);
                    const rec = filtered.find(r => r.food_id === fid);
                    if (!rec) return;
                    this.addToCart({
                        id: rec.food_id,
                        food_name: rec.food_name,
                        energy_kcal: rec.energy_kcal,
                        protein_g: rec.protein_g,
                        carb_g: rec.carb_g,
                        fat_g: rec.fat_g,
                        fibre_g: rec.fibre_g,
                        serving_unit: rec.serving_unit
                    });
                    openCart();
                });
            });
        } catch (err) {
            // Silent fallback: keep previous or show hint — do not expose error with numbers
            console.warn('[NutriTrack] Recommendations load failed:', err);
            if (!listEl.innerHTML.trim() || listEl.innerHTML.includes('Loading')) {
                listEl.innerHTML = '<div class="empty-state" style="padding:1.2rem 0">Could not load recommendations. Please try again.</div>';
            }
        } finally {
            if (hintEl) hintEl.style.display = 'none';
        }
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
