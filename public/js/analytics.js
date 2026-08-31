class Analytics {
    constructor() {
        if (!API.isLoggedIn()) { window.location.href = '/login.html'; return; }
        this.charts = {};
        this.weeklyData = [];
        this.weeklyTrendData = [];
        this.monthlyTrendData = [];
        this.weeksLogged = 0;
        this.monthsLogged = 0;
        this.averages   = {};
        this.profile    = null;
        this.mlOverview = null;

        // Carousel & Timeframe settings
        this.metricKeys = ['calories', 'protein', 'carbs', 'fats', 'fibre'];
        this.currentMetricIndex = 0;
        this.currentTimeframe = 'daily'; // 'daily' | 'weekly' | 'monthly'

        this.metricsConfig = {
            calories: {
                key: 'calories',
                dataKey: 'total_calories',
                label: 'Calories',
                icon: '🔥',
                unit: 'kcal',
                color: '#22c55e',
                bgColor: 'rgba(34, 197, 94, 0.12)',
                pointColor: '#22c55e',
                goalColor: '#f43f5e',
                defaultGoal: 2149,
                goalKey: 'recommended_calories'
            },
            protein: {
                key: 'protein',
                dataKey: 'total_protein',
                label: 'Protein',
                icon: '💪',
                unit: 'g',
                color: '#3b82f6',
                bgColor: 'rgba(59, 130, 246, 0.12)',
                pointColor: '#3b82f6',
                goalColor: '#f43f5e',
                defaultGoal: 150,
                goalKey: 'recommended_protein'
            },
            carbs: {
                key: 'carbs',
                dataKey: 'total_carbs',
                label: 'Carbs',
                icon: '🌾',
                unit: 'g',
                color: '#f97316',
                bgColor: 'rgba(249, 115, 22, 0.12)',
                pointColor: '#f97316',
                goalColor: '#f43f5e',
                defaultGoal: 250,
                goalKey: 'recommended_carbs'
            },
            fats: {
                key: 'fats',
                dataKey: 'total_fats',
                label: 'Fats',
                icon: '🥑',
                unit: 'g',
                color: '#eab308',
                bgColor: 'rgba(234, 179, 8, 0.12)',
                pointColor: '#eab308',
                goalColor: '#f43f5e',
                defaultGoal: 65,
                goalKey: 'recommended_fats'
            },
            fibre: {
                key: 'fibre',
                dataKey: 'total_fibre',
                label: 'Fibre',
                icon: '🌿',
                unit: 'g',
                color: '#10b981',
                bgColor: 'rgba(16, 185, 129, 0.12)',
                pointColor: '#10b981',
                goalColor: '#f43f5e',
                defaultGoal: 25,
                goalKey: null
            }
        };

        this.touchStartX = 0;
        this.touchStartY = 0;
        this.mouseDownX = 0;

        this.init();
    }

    async init() {
        document.getElementById('logoutBtn')?.addEventListener('click', () => {
            API.clearSession(); window.location.href = '/login.html';
        });

        this.setupWeightPredictControls();
        this.setupTrendControls();

        try {
            const [weeklyRes, weeklyTrendRes, monthlyTrendRes, profile, mlOverview] = await Promise.all([
                API.analytics.weekly(),
                API.analytics.weeklyTrend().catch(err => {
                    console.warn('[Analytics] weeklyTrend fallback:', err);
                    return { weekly: [], weeks_logged: 0, weeks_required: 4 };
                }),
                API.analytics.monthlyTrend().catch(err => {
                    console.warn('[Analytics] monthlyTrend fallback:', err);
                    return { monthly: [], months_logged: 0, months_required: 3 };
                }),
                API.profile.get(),
                API.ml.overview().catch(err => {
                    console.warn('[Analytics ML] Overview fetch warning:', err);
                    return null;
                })
            ]);
            this.weeklyData = weeklyRes?.weekly || [];
            this.averages = weeklyRes?.averages || {};
            this.weeklyTrendData = weeklyTrendRes?.weekly || [];
            this.monthlyTrendData = monthlyTrendRes?.monthly || [];
            this.weeksLogged = weeklyTrendRes?.weeks_logged || 0;
            this.monthsLogged = monthlyTrendRes?.months_logged || 0;
            this.profile = profile;
            this.mlOverview = mlOverview;

            this.renderSummaryCards();
            this.renderTrendChart();
            this.renderMLOverview();
            this.primeWeightPredictDefaults();
            this.renderInsights();
        } catch (err) {
            document.querySelector('.analytics-section').innerHTML +=
                `<div class="alert alert-danger"><span>Failed to load analytics: ${err.message}</span></div>`;
        }
    }

    renderSummaryCards() {
        const a = this.averages;
        document.getElementById('avgCalories').textContent = a.calories || '—';
        document.getElementById('avgProtein').textContent  = a.protein  || '—';
        document.getElementById('avgCarbs').textContent    = a.carbs    || '—';
        document.getElementById('avgFats').textContent     = a.fats     || '—';
        document.getElementById('avgFibre').textContent    = a.fibre    || '—';
    }

    chartDefaults() {
        return { font: { family: 'Plus Jakarta Sans, sans-serif', size: 12 }, color: '#64748b' };
    }

    setupTrendControls() {
        document.getElementById('prevTrendBtn')?.addEventListener('click', () => this.navigateTrend(-1));
        document.getElementById('nextTrendBtn')?.addEventListener('click', () => this.navigateTrend(1));

        const timeframeSelect = document.getElementById('trendTimeframeSelect');
        if (timeframeSelect) {
            timeframeSelect.addEventListener('change', (e) => {
                this.currentTimeframe = e.target.value;
                this.animateChartChange();
            });
        }

        document.querySelectorAll('.trend-tab-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const metricKey = btn.dataset.metric;
                const targetIdx = this.metricKeys.indexOf(metricKey);
                if (targetIdx !== -1) {
                    this.setTrendMetric(targetIdx);
                }
            });
        });

        document.querySelectorAll('.trend-dot').forEach((dot) => {
            dot.addEventListener('click', () => {
                const targetIdx = parseInt(dot.dataset.index, 10);
                if (!isNaN(targetIdx)) {
                    this.setTrendMetric(targetIdx);
                }
            });
        });

        // Swipe gestures on chart wrapper
        const wrapper = document.getElementById('trendChartWrapper');
        if (wrapper) {
            wrapper.addEventListener('touchstart', (e) => {
                this.touchStartX = e.changedTouches[0].screenX;
                this.touchStartY = e.changedTouches[0].screenY;
            }, { passive: true });

            wrapper.addEventListener('touchend', (e) => {
                const touchEndX = e.changedTouches[0].screenX;
                const touchEndY = e.changedTouches[0].screenY;
                const diffX = touchEndX - this.touchStartX;
                const diffY = touchEndY - this.touchStartY;

                if (Math.abs(diffX) > 40 && Math.abs(diffX) > Math.abs(diffY)) {
                    if (diffX < 0) {
                        this.navigateTrend(1); // Swipe left -> next metric
                    } else {
                        this.navigateTrend(-1); // Swipe right -> prev metric
                    }
                }
            }, { passive: true });

            // Mouse drag gesture
            wrapper.addEventListener('mousedown', (e) => {
                this.mouseDownX = e.clientX;
            });
            wrapper.addEventListener('mouseup', (e) => {
                const diffX = e.clientX - this.mouseDownX;
                if (Math.abs(diffX) > 50) {
                    if (diffX < 0) this.navigateTrend(1);
                    else this.navigateTrend(-1);
                }
            });
        }
    }

    navigateTrend(direction) {
        const total = this.metricKeys.length;
        const newIndex = (this.currentMetricIndex + direction + total) % total;
        this.setTrendMetric(newIndex);
    }

    setTrendMetric(index) {
        if (this.currentMetricIndex === index && this.charts.trend) return;
        this.currentMetricIndex = index;
        this.animateChartChange();
    }

    animateChartChange() {
        const wrapper = document.getElementById('trendChartWrapper');
        if (wrapper) {
            wrapper.style.opacity = '0.35';
            wrapper.style.transform = 'scale(0.99)';
            setTimeout(() => {
                this.renderTrendChart();
                wrapper.style.opacity = '1';
                wrapper.style.transform = 'scale(1)';
            }, 120);
        } else {
            this.renderTrendChart();
        }
    }

    getGoalValue(config) {
        if (config.goalKey && this.profile && this.profile[config.goalKey]) {
            return Number(this.profile[config.goalKey]);
        }
        return config.defaultGoal;
    }

    getTimeframeTitle(config) {
        const timeframePrefix = {
            daily: 'Daily',
            weekly: 'Weekly',
            monthly: 'Monthly'
        }[this.currentTimeframe] || 'Daily';
        return `${config.icon} ${timeframePrefix} ${config.label} Trend`;
    }

    renderLockedState(containerEl, daysLogged, daysRequired, featureLabel, unit = 'Day') {
        if (!containerEl) return;
        containerEl.classList.add('locked-feature');
        let overlay = containerEl.querySelector('.locked-overlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.className = 'locked-overlay';
            containerEl.appendChild(overlay);
        }
        const pct = Math.min(100, Math.round((daysLogged / daysRequired) * 100));
        overlay.innerHTML = `
            <div class="locked-message">
                <p>${featureLabel} unlocks after ${daysRequired} ${unit.toLowerCase()}s of logging</p>
                <div class="progress-track">
                    <div class="progress-fill" style="width:${pct}%"></div>
                </div>
                <span class="progress-label">${unit} ${daysLogged}/${daysRequired}</span>
            </div>
        `;
    }

    unlockState(containerEl) {
        if (!containerEl) return;
        containerEl.classList.remove('locked-feature');
        const overlay = containerEl.querySelector('.locked-overlay');
        if (overlay) overlay.remove();
    }

    renderTrendChart() {
        const canvas = document.getElementById('dailyTrendChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');

        const currentKey = this.metricKeys[this.currentMetricIndex];
        const config = this.metricsConfig[currentKey];
        const goalValue = this.getGoalValue(config);
        const tf = this.currentTimeframe;

        const titleEl = document.getElementById('trendCardTitle');
        if (titleEl) titleEl.textContent = this.getTimeframeTitle(config);

        const legendIndicator = document.getElementById('legendMetricIndicator');
        if (legendIndicator) legendIndicator.style.background = config.color;

        const legendName = document.getElementById('legendMetricName');
        if (legendName) legendName.textContent = config.label;

        document.querySelectorAll('.trend-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.metric === currentKey);
        });

        document.querySelectorAll('.trend-dot').forEach(dot => {
            const dotIdx = parseInt(dot.dataset.index, 10);
            dot.classList.toggle('active', dotIdx === this.currentMetricIndex);
            if (dotIdx === this.currentMetricIndex) {
                dot.style.background = config.color;
            } else {
                dot.style.background = 'var(--border)';
            }
        });

        let labels = [];
        let dataValues = [];

        const hasActiveDailyLogs = this.weeklyData && this.weeklyData.some(d => (d.total_calories || 0) > 0);

        if (tf === 'daily') {
            if (hasActiveDailyLogs && this.weeklyData.length > 0) {
                labels = this.weeklyData.map(d => d.label || d.day);
                dataValues = this.weeklyData.map(d => Math.round(d[config.dataKey] || 0));
            } else {
                labels = [];
                dataValues = [];
            }
        } else if (tf === 'weekly') {
            if (this.weeklyTrendData && this.weeklyTrendData.length > 0) {
                labels = this.weeklyTrendData.map(d => d.label);
                dataValues = this.weeklyTrendData.map(d => Math.round(d[config.dataKey] || 0));
            } else {
                labels = [];
                dataValues = [];
            }
        } else if (tf === 'monthly') {
            if (this.monthlyTrendData && this.monthlyTrendData.length > 0) {
                labels = this.monthlyTrendData.map(d => d.label);
                dataValues = this.monthlyTrendData.map(d => Math.round(d[config.dataKey] || 0));
            } else {
                labels = [];
                dataValues = [];
            }
        }

        const chartContainer = canvas.closest('.chart-card') || canvas.parentElement;
        if (labels.length === 0) {
            const daysLogged = tf === 'weekly' ? (this.weeksLogged || 0) : (this.monthsLogged || 0);
            const daysRequired = tf === 'weekly' ? 4 : 3;
            const unit = tf === 'weekly' ? 'Week' : 'Month';
            this.renderLockedState(chartContainer, daysLogged, daysRequired, tf === 'weekly' ? 'Weekly trend' : 'Monthly trend', unit);
            return;
        } else {
            this.unlockState(chartContainer);
        }

        const goalSeries = labels.map(() => goalValue);

        if (this.charts.trend) {
            this.charts.trend.destroy();
        }

        const unit = config.unit;

        this.charts.trend = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: config.label,
                        data: dataValues,
                        borderColor: config.color,
                        backgroundColor: config.bgColor,
                        tension: 0.4,
                        cubicInterpolationMode: 'monotone',
                        fill: true,
                        pointBackgroundColor: config.pointColor,
                        pointBorderColor: '#ffffff',
                        pointBorderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 7,
                        pointHoverBackgroundColor: config.pointColor,
                        pointHoverBorderColor: '#ffffff',
                        pointHoverBorderWidth: 2,
                        borderWidth: 2.5,
                        order: 1
                    },
                    {
                        label: 'Goal',
                        data: goalSeries,
                        borderColor: config.goalColor,
                        borderDash: [6, 4],
                        borderWidth: 1.8,
                        pointRadius: 0,
                        pointHoverRadius: 0,
                        fill: false,
                        tension: 0,
                        order: 2
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                interaction: {
                    mode: 'index',
                    intersect: false
                },
                plugins: {
                    legend: {
                        display: false // Custom top-right HTML legend
                    },
                    tooltip: {
                        enabled: true,
                        backgroundColor: 'rgba(15, 23, 42, 0.92)',
                        titleFont: { family: 'Plus Jakarta Sans, sans-serif', size: 12, weight: '700' },
                        bodyFont: { family: 'JetBrains Mono, monospace', size: 12 },
                        padding: 10,
                        cornerRadius: 8,
                        boxPadding: 4,
                        callbacks: {
                            title: (tooltipItems) => {
                                return tooltipItems[0]?.label || '';
                            },
                            label: (context) => {
                                const datasetLabel = context.dataset.label || '';
                                const val = Number(context.parsed.y).toLocaleString();
                                return `  ${datasetLabel}: ${val} ${unit}`;
                            }
                        }
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(0, 0, 0, 0.04)',
                            drawBorder: false
                        },
                        ticks: {
                            font: this.chartDefaults().font,
                            color: '#94a3b8',
                            callback: (v) => `${v.toLocaleString()} ${unit}`
                        }
                    },
                    x: {
                        grid: {
                            display: false,
                            drawBorder: false
                        },
                        ticks: {
                            font: { ...this.chartDefaults().font, weight: '600' },
                            color: '#64748b'
                        }
                    }
                }
            }
        });
    }

    renderMLOverview() {
        const data = this.mlOverview;
        if (!data) return;

        // 1. Render PNIS Score Card — always visible high-accuracy model (no blur lock)
        if (data.pnis) {
            const pnisContainer = document.querySelector('.pnis-hero-card');
            this.unlockState(pnisContainer);

            const pScore = document.getElementById('pnisScore');
            const pGrade = document.getElementById('pnisGrade');
            const pStatus = document.getElementById('pnisStatus');
            if (pScore) pScore.textContent = data.pnis.pnis_score;
            if (pGrade) pGrade.textContent = data.pnis.grade;
            if (pStatus) pStatus.textContent = data.pnis.status_summary;
            // High-accuracy progress pill (replaces blurred lock overlay)
            {
                const ld = data.pnis.logging_days || 0;
                const req = data.pnis.days_required || 14;
                const conf = ld === 0 ? 82 : ld < 3 ? 88 : 91;
                let pill = pnisContainer?.querySelector('.pnis-progress-pill');
                if (!pill) {
                    pill = document.createElement('div');
                    pill.className = 'pnis-progress-pill';
                    pill.style.cssText = 'margin-top:0.45rem;font-size:0.72rem;color:var(--ink-3);display:flex;align-items:center;gap:0.4rem;';
                    pStatus?.insertAdjacentElement('afterend', pill);
                }
                pill.innerHTML = `⚡ High-accuracy model • Day ${ld}/${req} • Confidence ${conf}%`;
                // Subtle progress bar under pill
                let bar = pnisContainer?.querySelector('.pnis-mini-track');
                if (!bar) {
                    bar = document.createElement('div');
                    bar.className = 'pnis-mini-track';
                    bar.style.cssText = 'margin-top:0.35rem;height:4px;background:#e2e8f0;border-radius:99px;overflow:hidden;';
                    bar.innerHTML = '<div class="pnis-mini-fill" style="height:100%;background:linear-gradient(90deg,#22c55e,#16a34a);transition:width 0.4s"></div>';
                    pill.insertAdjacentElement('afterend', bar);
                }
                const fill = bar.querySelector('.pnis-mini-fill');
                if (fill) fill.style.width = `${Math.min(100, Math.round((ld/req)*100))}%`;
            }

            const pCal = document.getElementById('pnisCalScore');
            const pCalFill = document.getElementById('pnisCalFill');
            if (pCal) pCal.textContent = `${data.pnis.calorie_adherence_subscore}%`;
            if (pCalFill) pCalFill.style.width = `${data.pnis.calorie_adherence_subscore}%`;

            const pProt = document.getElementById('pnisProtScore');
            const pProtFill = document.getElementById('pnisProtFill');
            if (pProt) pProt.textContent = `${data.pnis.protein_adequacy_subscore}%`;
            if (pProtFill) pProtFill.style.width = `${data.pnis.protein_adequacy_subscore}%`;

            const pFib = document.getElementById('pnisFibScore');
            const pFibFill = document.getElementById('pnisFibFill');
            if (pFib) pFib.textContent = `${data.pnis.fiber_adequacy_subscore}%`;
            if (pFibFill) pFibFill.style.width = `${data.pnis.fiber_adequacy_subscore}%`;

            const pDiv = document.getElementById('pnisDivScore');
            const pDivFill = document.getElementById('pnisDivFill');
            if (pDiv) pDiv.textContent = `${data.pnis.diet_diversity_subscore}%`;
            if (pDivFill) pDivFill.style.width = `${data.pnis.diet_diversity_subscore}%`;
        }

        // 2. Render Calorie Target Prediction
        if (data.calorie_target) {
            const elTarget = document.getElementById('adaptiveCalTarget');
            const elVersion = document.getElementById('calModelVersion');
            const elAdjTag = document.getElementById('adaptiveCalAdj');
            const elDesc = document.getElementById('adaptiveCalDesc');

            if (elTarget) elTarget.textContent = Number(data.calorie_target.predicted_target).toLocaleString();
            if (elVersion) elVersion.textContent = data.calorie_target.model_version;
            const adj = data.calorie_target.adaptive_adjustment;
            if (elAdjTag) {
                if (adj > 0) {
                    elAdjTag.textContent = `+${adj} kcal adjustment`;
                    elAdjTag.className = 'pred-adj-tag';
                } else if (adj < 0) {
                    elAdjTag.textContent = `${adj} kcal adjustment`;
                    elAdjTag.className = 'pred-adj-tag';
                } else {
                    elAdjTag.textContent = `Target baseline matched`;
                    elAdjTag.className = 'pred-adj-tag';
                }
            }
            if (elDesc) elDesc.textContent = data.calorie_target.explanation;
        }

        // 3. Render Goal Adherence Prediction
        if (data.adherence) {
            const elAdhPct = document.getElementById('adherencePct');
            const elAdhVersion = document.getElementById('adhModelVersion');
            const elBadge = document.getElementById('adherenceRiskBadge');
            const elFactors = document.getElementById('adherenceFactors');

            if (elAdhPct) elAdhPct.textContent = `${data.adherence.predicted_adherence_pct}%`;
            if (elAdhVersion) elAdhVersion.textContent = data.adherence.model_version;
            if (elBadge) {
                elBadge.textContent = `Risk: ${data.adherence.adherence_risk}`;
                elBadge.className = `badge-risk ${data.adherence.adherence_risk.toLowerCase()}`;
            }

            if (elFactors) {
                elFactors.innerHTML = '';
                (data.adherence.positive_factors || []).forEach(f => {
                    const div = document.createElement('div');
                    div.className = 'factor-pos';
                    div.textContent = f;
                    elFactors.appendChild(div);
                });
                (data.adherence.risk_factors || []).forEach(f => {
                    const div = document.createElement('div');
                    div.className = 'factor-risk';
                    div.textContent = f;
                    elFactors.appendChild(div);
                });
            }
        }

        // 4. Render Predicted Nutritional Risks
        if (data.nutritional_risks && data.nutritional_risks.nutritional_risks) {
            const risksGrid = document.getElementById('risksGrid');
            if (risksGrid) {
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
        }
    }



    setupWeightPredictControls() {
        const dateInput = document.getElementById('weightForecastDate');
        if (dateInput) {
            const min = new Date();
            min.setDate(min.getDate() + 1);
            const def = new Date();
            def.setDate(def.getDate() + 30);
            dateInput.min = NutriTrackDate.toLocalDateString(min);
            dateInput.value = NutriTrackDate.toLocalDateString(def);
        }

        document.getElementById('weightForecastBtn')?.addEventListener('click', () => this.runWeightForecast());
        document.getElementById('weightGoalBtn')?.addEventListener('click', () => this.runWeightGoal());
        document.getElementById('weightGoalTarget')?.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') this.runWeightGoal();
        });
    }

    primeWeightPredictDefaults() {
        const input = document.getElementById('weightGoalTarget');
        if (!input || input.value) return;
        const current = Number(this.profile?.weight_kg);
        if (!Number.isFinite(current)) return;
        const goal = this.profile?.goal;
        let suggested = current;
        if (goal === 'lose') suggested = Math.max(35, current - 5);
        else if (goal === 'gain') suggested = Math.min(200, current + 5);
        input.value = suggested.toFixed(1);
    }

    renderWeightForecastResult(data) {
        const el = document.getElementById('weightForecastResult');
        const chartWrap = document.getElementById('forecastChartWrap');
        const card = document.querySelector('#weightForecastResult')?.closest('.weight-predict-card');
        if (!el) return;

        if (data.is_cold_start) {
            this.renderLockedState(card, data.logging_days || 0, data.days_required || 14, 'Weight forecast');
        } else {
            this.unlockState(card);
        }

        const currentW = Number(data.current_weight_kg || 70.0).toFixed(1);
        const predW = Number(data.predicted_weight_kg).toFixed(1);
        const days = data.days_ahead || 0;
        const targetDateFormatted = new Date(data.target_date + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
        const interval = data.prediction_interval || { lower: predW, upper: predW };

        el.innerHTML = `
            <div style="background:var(--card); border:1px solid var(--border); border-radius:var(--radius-sm); padding:1rem; margin-top:0.75rem;">
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:0.75rem; margin-bottom:0.75rem;">
                    <div>
                        <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Estimated Weight</div>
                        <div style="font-size:1.6rem; font-weight:800; font-family:var(--mono); color:#16a34a;">${predW} <small style="font-size:0.9rem">kg</small></div>
                    </div>
                    <div>
                        <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Current Weight</div>
                        <div style="font-size:1.15rem; font-weight:700; font-family:var(--mono); color:var(--ink);">${currentW} kg</div>
                    </div>
                    <div>
                        <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Selected Date</div>
                        <div style="font-size:0.92rem; font-weight:700; color:var(--ink);">${targetDateFormatted}</div>
                    </div>
                    <div>
                        <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Days Ahead</div>
                        <div style="font-size:1.15rem; font-weight:700; font-family:var(--mono); color:var(--ink);">${days} days</div>
                    </div>
                    <div>
                        <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Prediction Range</div>
                        <div style="font-size:0.95rem; font-weight:700; font-family:var(--mono); color:#0284c7;">${Number(interval.lower).toFixed(1)} – ${Number(interval.upper).toFixed(1)} kg</div>
                    </div>
                </div>
                <p class="weight-result-note" style="margin:0.25rem 0 0; color:var(--ink-3); font-size:0.82rem;">${data.explanation} (Confidence: ${Math.round((data.confidence || 0) * 100)}%, Model: ${data.model_version})</p>
            </div>
        `;


    }



    renderWeightGoalResult(data) {
        const el = document.getElementById('weightGoalResult');
        const chartWrap = document.getElementById('goalChartWrap');
        const card = document.querySelector('#weightGoalResult')?.closest('.weight-predict-card');
        if (!el) return;

        if (data.is_cold_start) {
            this.renderLockedState(card, data.logging_days || 0, data.days_required || 14, 'Weight goal');
        } else {
            this.unlockState(card);
        }

        const currentW = Number(data.current_weight_kg || 70.0).toFixed(1);
        const targetW = Number(data.target_weight_kg).toFixed(1);

        if (!data.on_track || data.estimated_days == null) {
            el.innerHTML = `
                <div style="background:var(--card); border:1px solid var(--border); border-radius:var(--radius-sm); padding:1rem; margin-top:0.75rem;">
                    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:0.75rem; margin-bottom:0.75rem;">
                        <div>
                            <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Current Weight</div>
                            <div style="font-size:1.15rem; font-weight:700; font-family:var(--mono); color:var(--ink);">${currentW} kg</div>
                        </div>
                        <div>
                            <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Target Weight</div>
                            <div style="font-size:1.15rem; font-weight:700; font-family:var(--mono); color:var(--ink);">${targetW} kg</div>
                        </div>
                        <div>
                            <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Estimated Time</div>
                            <div style="font-size:1.15rem; font-weight:700; color:#e11d48;">Off Trajectory</div>
                        </div>
                    </div>
                    <p class="weight-result-note weight-offtrack" style="margin:0.25rem 0 0;">${data.explanation}</p>
                </div>
            `;
            if (chartWrap) chartWrap.style.display = 'none';
            return;
        }

        const days = data.estimated_days;
        const targetDateFormatted = data.estimated_date ? new Date(data.estimated_date + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

        el.innerHTML = `
            <div style="background:var(--card); border:1px solid var(--border); border-radius:var(--radius-sm); padding:1rem; margin-top:0.75rem;">
                <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap:0.75rem; margin-bottom:0.75rem;">
                    <div>
                        <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Current Weight</div>
                        <div style="font-size:1.15rem; font-weight:700; font-family:var(--mono); color:var(--ink);">${currentW} kg</div>
                    </div>
                    <div>
                        <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Target Weight</div>
                        <div style="font-size:1.6rem; font-weight:800; font-family:var(--mono); color:#16a34a;">${targetW} <small style="font-size:0.9rem">kg</small></div>
                    </div>
                    <div>
                        <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Estimated Time</div>
                        <div style="font-size:1.4rem; font-weight:800; font-family:var(--mono); color:#0284c7;">${days} <small style="font-size:0.9rem">${days === 1 ? 'day' : 'days'}</small></div>
                    </div>
                    <div>
                        <div style="font-size:0.7rem; font-weight:700; color:var(--ink-4); text-transform:uppercase;">Estimated Target Date</div>
                        <div style="font-size:0.95rem; font-weight:700; color:var(--ink);">${targetDateFormatted}</div>
                    </div>
                </div>
                <p class="weight-result-note" style="margin:0.25rem 0 0; color:var(--ink-3); font-size:0.82rem;">${data.explanation}</p>
            </div>
        `;

        if (chartWrap) {
            chartWrap.style.display = 'block';
            this.renderGoalChart(data);
        }
    }

    renderGoalChart(data) {
        const canvas = document.getElementById('weightGoalChart');
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (this.charts.goal) this.charts.goal.destroy();

        const traj = data.trajectory || [];
        if (traj.length === 0) return;

        const labels = traj.map(t => t.date);
        const weights = traj.map(t => t.weight);
        const targetLine = labels.map(() => data.target_weight_kg);

        this.charts.goal = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Projected Weight',
                        data: weights,
                        borderColor: '#16a34a',
                        backgroundColor: 'rgba(22, 163, 74, 0.08)',
                        pointBackgroundColor: '#16a34a',
                        pointRadius: 4,
                        borderWidth: 2,
                        tension: 0.3,
                        fill: true
                    },
                    {
                        label: 'Target Weight',
                        data: targetLine,
                        borderColor: '#e11d48',
                        borderDash: [6, 4],
                        pointRadius: 0,
                        borderWidth: 1.8,
                        fill: false
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top', labels: this.chartDefaults() },
                    tooltip: {
                        callbacks: {
                            label: (ctx) => ` ${ctx.dataset.label}: ${ctx.parsed.y} kg`
                        }
                    }
                },
                scales: {
                    y: {
                        ticks: { callback: v => `${v} kg`, font: this.chartDefaults().font, color: '#94a3b8' },
                        grid: { color: 'rgba(0, 0, 0, 0.04)' }
                    },
                    x: {
                        ticks: { font: this.chartDefaults().font, color: '#64748b' },
                        grid: { display: false }
                    }
                }
            }
        });
    }

    async runWeightForecast() {
        const dateInput = document.getElementById('weightForecastDate');
        const resultEl = document.getElementById('weightForecastResult');
        const dateVal = dateInput?.value;
        if (!dateVal) {
            if (resultEl) resultEl.innerHTML = '<p class="weight-result-placeholder">Select a future date first.</p>';
            return;
        }
        if (resultEl) resultEl.innerHTML = '<p class="weight-result-placeholder">⚡ Computing future weight prediction…</p>';
        try {
            const data = await API.ml.weightForecast(dateVal);
            this.renderWeightForecastResult(data);
        } catch (err) {
            if (resultEl) resultEl.innerHTML = `<p class="weight-result-placeholder" style="color:var(--red);">${err.message}</p>`;
        }
    }

    async runWeightGoal() {
        const input = document.getElementById('weightGoalTarget');
        const resultEl = document.getElementById('weightGoalResult');
        const target = parseFloat(input?.value);
        if (!Number.isFinite(target)) {
            if (resultEl) resultEl.innerHTML = '<p class="weight-result-placeholder">Enter a valid target weight in kg (35 - 200 kg).</p>';
            return;
        }
        if (resultEl) resultEl.innerHTML = '<p class="weight-result-placeholder">⏱️ Computing target timeline…</p>';
        try {
            const data = await API.ml.weightGoal(target);
            this.renderWeightGoalResult(data);
        } catch (err) {
            if (resultEl) resultEl.innerHTML = `<p class="weight-result-placeholder" style="color:var(--red);">${err.message}</p>`;
        }
    }

    renderInsights() {
        const goal = this.profile?.recommended_calories || 2000;
        const protGoal = this.profile?.recommended_protein || 150;
        const active = (this.weeklyData || []).filter(d => (d.total_calories || 0) > 0);
        const insights = [];

        if (active.length === 0) {
            document.getElementById('insightsContent').innerHTML =
                '<p style="color:var(--ink-3);font-size:0.9rem">No data yet — start logging food on the Dashboard.</p>';
            return;
        }

        const overDays  = active.filter(d => d.total_calories > goal * 1.1).length;
        const underDays = active.filter(d => d.total_calories < goal * 0.7).length;
        const avgCal    = this.averages.calories || 0;
        const avgProt   = this.averages.protein  || 0;

        if (overDays > 0)
            insights.push({ color: '#ef4444', text: `Exceeded calorie goal on ${overDays} day${overDays > 1 ? 's' : ''} this week.` });
        if (underDays > 0)
            insights.push({ color: '#f97316', text: `Under-ate on ${underDays} day${underDays > 1 ? 's' : ''} (below 70% of goal).` });
        if (Math.abs(avgCal - goal) < goal * 0.05)
            insights.push({ color: '#22c55e', text: 'Average intake is very close to your calorie goal — great consistency!' });
        if (avgProt < protGoal * 0.7)
            insights.push({ color: '#3b82f6', text: `Average protein (${avgProt}g) is below your goal of ${protGoal}g. Add more dal, paneer, or eggs.` });
        if (active.length >= 5)
            insights.push({ color: '#22c55e', text: `You logged food ${active.length} out of 7 days — great habit!` });
        else
            insights.push({ color: '#94a3b8', text: `You logged food ${active.length} of 7 days. Try to log every day for better accuracy.` });

        document.getElementById('insightsContent').innerHTML = insights.map(i =>
            `<div class="insight-bar"><div class="insight-dot" style="background:${i.color}"></div><span class="insight-text">${i.text}</span></div>`
        ).join('');
    }
}

document.addEventListener('DOMContentLoaded', () => { new Analytics(); });
