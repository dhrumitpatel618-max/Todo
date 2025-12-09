class ToDoApp {
    constructor() {
        try {
            this.store = {
                tasks: JSON.parse(localStorage.getItem('tasks')) || {}, // { "YYYY-MM-DD": [{id, text, completed}] }
                holidays: JSON.parse(localStorage.getItem('holidays')) || {}, // { "YYYY-MM-DD": true }
                weeklyPlans: JSON.parse(localStorage.getItem('weeklyPlans')) || {}, // { "YYYY-WW": "Plan text" }
                exams: JSON.parse(localStorage.getItem('exams')) || [], // [{start, end, type}]
                pendingTopics: JSON.parse(localStorage.getItem('pendingTopics')) || [], // [{id, text}]
                sleep: JSON.parse(localStorage.getItem('sleep')) || { wake: "09:00", sleep: "04:00" } // Default 4 AM cutoff
            };

            this.currentView = 'calendar';
            this.currentDate = this.getVirtualDate(); // Start with virtual date
            this.selectedDate = this.getVirtualDate();

            this.init();
        } catch (error) {
            console.error("App Initialization Error:", error);
            document.body.innerHTML = `<div style="color:white; padding:2rem; text-align:center;">
                <h2>Something went wrong</h2>
                <p>${error.message}</p>
                <button onclick="localStorage.clear(); location.reload();" style="padding:1rem; margin-top:1rem;">Clear Data & Reset</button>
            </div>`;
        }
    }

    // Helper: If current time < sleep time (e.g. 4 AM), consider it "Yesterday"
    getVirtualDate() {
        const now = new Date();
        const sleepTimeStr = this.store.sleep.sleep || "04:00";
        const [sleepH, sleepM] = sleepTimeStr.split(':').map(Number);

        // Compare total minutes to handle cases like 11:05
        const currentMinutes = now.getHours() * 60 + now.getMinutes();
        const sleepMinutes = sleepH * 60 + sleepM;

        // If current time is strictly less than sleep time (e.g. 11:00 < 11:05), subtract 1 day
        if (currentMinutes < sleepMinutes) {
            now.setDate(now.getDate() - 1);
        }
        return now;
    }

    startClock() {
        const update = () => {
            const now = new Date();
            const dateStr = window.Utils.getFriendlyDate(now);
            const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const headerDate = document.getElementById('header-date');
            if (headerDate) {
                headerDate.textContent = `${dateStr} • ${timeStr}`;
            }
        };
        update();
        setInterval(update, 1000); // Update every second
    }

    init() {
        this.bindEvents();
        this.render();
        this.startClock();
    }

    save() {
        localStorage.setItem('tasks', JSON.stringify(this.store.tasks));
        localStorage.setItem('holidays', JSON.stringify(this.store.holidays));
        localStorage.setItem('weeklyPlans', JSON.stringify(this.store.weeklyPlans));
        localStorage.setItem('exams', JSON.stringify(this.store.exams));
        localStorage.setItem('pendingTopics', JSON.stringify(this.store.pendingTopics));
        localStorage.setItem('sleep', JSON.stringify(this.store.sleep));
    }

    bindEvents() {
        // Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tab = btn.dataset.tab;
                this.switchTab(tab);
            });
        });
    }

    switchTab(tabName) {
        this.currentView = tabName;
        // Update Active State
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });

        // Update Header Title
        const titles = {
            'calendar': 'Calendar',
            'today': 'Task for Today',
            'weekly': 'Weekly Plan',
            'holidays': 'Personal Holidays',
            'pending': 'Pending Topics',
            'exams': 'Exam Planning',
            'sleep': 'Sleep Cycle'
        };
        document.getElementById('page-title').textContent = titles[tabName] || 'Dashboard';

        // Render View
        this.render();
    }

    render() {
        const container = document.getElementById('view-container');
        if (!container) return;
        container.innerHTML = '';

        switch (this.currentView) {
            case 'calendar':
                this.renderCalendar(container);
                break;
            case 'today':
                this.renderTodayTasks(container);
                break;
            case 'weekly':
                this.renderWeeklyPlan(container);
                break;
            case 'holidays':
                this.renderHolidays(container);
                break;
            case 'exams':
                this.renderExams(container);
                break;
            case 'pending':
                this.renderPendingTopics(container);
                break;
            case 'sleep':
                this.renderSleepCycle(container);
                break;
            default:
                container.innerHTML = '<p>Coming Soon...</p>';
        }
    }

    // ================= VIEW: CALENDAR =================
    renderCalendar(container) {
        const grid = document.createElement('div');
        grid.className = 'calendar-grid';

        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        days.forEach(d => {
            const display = document.createElement('div');
            display.className = 'calendar-header-cell';
            display.textContent = d;
            grid.appendChild(display);
        });

        // Use Virtual Date for Month display
        const vDate = this.getVirtualDate();
        const monthData = window.Utils.getDaysForMonth(vDate.getFullYear(), vDate.getMonth());
        // For "Today" highlight, compare with vDate string
        const todayKey = window.Utils.formatDateKey(vDate);

        monthData.forEach(day => {
            const cell = document.createElement('div');
            cell.className = 'day-cell';

            if (day.type === 'empty') {
                cell.style.opacity = '0';
                cell.style.pointerEvents = 'none';
                grid.appendChild(cell);
                return;
            }

            const isToday = day.dateString === todayKey;
            if (isToday) cell.classList.add('today');

            // --- DATA RETRIEVAL ---
            const dayTasks = this.store.tasks[day.dateString] || [];
            const isHoliday = this.store.holidays[day.dateString];
            const examInfo = this.getExamInfo(day.dateString);

            // --- EXAM LOGIC ---
            if (examInfo.inRange) {
                cell.classList.add('exam-range');
                if (examInfo.isStart) cell.classList.add('exam-start');
                if (examInfo.isEnd) cell.classList.add('exam-end');
            }

            // --- HOLIDAY LOGIC ---
            if (isHoliday) {
                const cross = document.createElement('div');
                cross.className = 'day-cross';
                cross.innerHTML = '✕';
                cell.appendChild(cross);
            }
            // --- RATING / TASK LOGIC ---
            else if (dayTasks.length > 0) {
                const completed = dayTasks.filter(t => t.completed).length;
                const total = dayTasks.length;
                const pending = total - completed;

                let ratingHTML = '';

                const isFuture = day.dateString > todayKey;

                if (isFuture) {
                    // For future days: Just show task count, no judgment
                    if (pending > 0) {
                        ratingHTML = `<span style="color:var(--text-secondary); font-size:0.8rem;">${pending} Tasks</span>`;
                    } else if (total > 0) {
                        ratingHTML = `<span style="color:var(--rating-good); font-size:0.8rem;">Ready</span>`;
                    }
                } else if (isToday && pending > 0) {
                    ratingHTML = `<span class="rating-workmore" style="font-size:0.8rem;">${pending} Pending</span>`;
                } else {
                    // Show final rating
                    const score = (completed / total) * 10;
                    if (completed === total && total > 0) {
                        ratingHTML = `<span class="day-emoji">🤩</span><span class="rating-excellent">Excellent</span>`;
                    } else if (score > 5) {
                        ratingHTML = `<span class="day-emoji">🙂</span><span class="rating-good">Good</span>`;
                    } else {
                        ratingHTML = `<span class="day-emoji">🔨</span><span class="rating-workmore">Work More</span>`;
                    }
                }

                const ratingDiv = document.createElement('div');
                ratingDiv.className = 'day-rating';
                ratingDiv.innerHTML = ratingHTML;
                cell.appendChild(ratingDiv);
            }

            // Date Number
            const num = document.createElement('div');
            num.className = 'day-number';
            num.textContent = day.dayNumber;
            cell.appendChild(num);

            // Weekly Plan Indicator (Sundays)
            if (day.isSunday) {
                const weekNum = Math.ceil((day.date.getDate() + 6 - day.date.getDay()) / 7);
                const weekKey = `${day.date.getFullYear()}-W${weekNum}`;
                const hasPlan = !!this.store.weeklyPlans[weekKey];

                const plan = document.createElement('div');
                plan.className = 'weekly-plan-indicator';
                plan.textContent = hasPlan ? "Plan Set ✓" : "Set Plan!";
                plan.style.color = hasPlan ? 'var(--rating-excellent)' : 'var(--text-secondary)';
                cell.appendChild(plan);
            }

            grid.appendChild(cell);
        });

        container.appendChild(grid);
    }

    getExamInfo(dateStr) {
        let result = { inRange: false, isStart: false, isEnd: false };
        for (const exam of this.store.exams) {
            if (dateStr >= exam.start && dateStr <= exam.end) {
                result.inRange = true;
                if (dateStr === exam.start) result.isStart = true;
                if (dateStr === exam.end) result.isEnd = true;
                break;
            }
        }
        return result;
    }

    // ================= VIEW: TASKS (Today) =================
    renderTodayTasks(container) {
        // Use Virtual Date
        const todayKey = window.Utils.formatDateKey(this.getVirtualDate());
        const tasks = this.store.tasks[todayKey] || [];

        const wrapper = document.createElement('div');
        wrapper.className = 'tasks-container';

        wrapper.innerHTML = `
            <div id="add-task-container" style="margin-bottom: 1.5rem;">
                <button id="show-input-btn" class="add-btn" style="width: 100%;">+ Add Task</button>
                <div id="input-wrapper" style="display: none; gap: 0.5rem;">
                    <input type="text" id="new-task-input" class="task-input" placeholder="Type task and press Enter...">
                </div>
            </div>

            <div id="task-list-area" class="task-list"></div>
        `;

        container.appendChild(wrapper);

        // Input Logic
        const showBtn = wrapper.querySelector('#show-input-btn');
        const inputWrapper = wrapper.querySelector('#input-wrapper');
        const input = wrapper.querySelector('#new-task-input');

        showBtn.addEventListener('click', () => {
            showBtn.style.display = 'none';
            inputWrapper.style.display = 'flex';
            input.focus();
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const text = input.value.trim();
                if (text) {
                    if (!this.store.tasks[todayKey]) this.store.tasks[todayKey] = [];
                    this.store.tasks[todayKey].push({
                        id: Date.now(),
                        text: text,
                        completed: false
                    });
                    this.save();
                    this.render();
                }
            }
        });

        input.addEventListener('blur', () => {
            setTimeout(() => {
                if (input.value.trim() === '') {
                    if (showBtn && inputWrapper) {
                        showBtn.style.display = 'block';
                        inputWrapper.style.display = 'none';
                    }
                }
            }, 200);
        });

        // Render List
        const listArea = wrapper.querySelector('#task-list-area');
        tasks.forEach(task => {
            const item = document.createElement('div');
            item.className = 'task-item ' + (task.completed ? 'completed' : '');
            item.innerHTML = `
                <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''}>
                <span class="task-text">${task.text}</span>
                <button class="delete-btn">🗑️</button>
            `;

            // Interaction
            const checkbox = item.querySelector('.task-checkbox');
            checkbox.addEventListener('change', () => {
                task.completed = checkbox.checked;
                this.save();
                this.render();
            });

            const delBtn = item.querySelector('.delete-btn');
            delBtn.addEventListener('click', () => {
                const idx = this.store.tasks[todayKey].indexOf(task);
                if (idx > -1) {
                    this.store.tasks[todayKey].splice(idx, 1);
                    this.save();
                    this.render();
                }
            });

            listArea.appendChild(item);
        });
    }

    // ================= VIEW: SLEEP CYCLE =================
    renderSleepCycle(container) {
        const now = new Date();
        const currentH = String(now.getHours()).padStart(2, '0');
        const currentM = String(now.getMinutes()).padStart(2, '0');
        const currentTimeStr = `${currentH}:${currentM}`;
        const vDate = this.getVirtualDate();

        const wrapper = document.createElement('div');
        wrapper.className = 'tasks-container';

        wrapper.innerHTML = `
            <div class="daily-rating-display">
                <h3>Sleep Cycle 😴</h3>
                <p>Configure your day's start and end logic.</p>
            </div>
            
            <div class="form-group">
                <label>Wake Up Time:</label>
                <input type="time" id="wake-time" class="form-input" value="${this.store.sleep.wake}">
            </div>
            <div class="form-group">
                <label>New Day Starts At (Cutoff Time):</label>
                <input type="time" id="sleep-time" class="form-input" value="${this.store.sleep.sleep}">
                <small style="color:var(--text-secondary); display:block; margin-top:0.5rem;">The new date will technically begin at this time. Before this time, it counts as the previous day.</small>
            </div>
            <div style="display: flex; gap: 1rem;">
                <button id="save-sleep-btn" class="add-btn">Save Settings</button>
                <button id="reset-sleep-btn" class="add-btn" style="background: rgba(255, 255, 255, 0.1);">Reset Default</button>
            </div>
            <div id="sleep-msg" style="margin-top:1rem; color:var(--rating-good);"></div>
        `;

        container.appendChild(wrapper);

        wrapper.querySelector('#save-sleep-btn').addEventListener('click', () => {
            const wake = wrapper.querySelector('#wake-time').value;
            const sleep = wrapper.querySelector('#sleep-time').value;

            if (wake && sleep) {
                this.store.sleep = { wake, sleep };
                this.save();
                wrapper.querySelector('#sleep-msg').textContent = "Settings Saved! Calendar logic updated.";
                setTimeout(() => this.render(), 1000);
            }
        });

        wrapper.querySelector('#reset-sleep-btn').addEventListener('click', () => {
            this.store.sleep = { wake: "09:00", sleep: "04:00" };
            this.save();
            this.render(); // Immediate re-render
        });
    }

    // ================= VIEW: HOLIDAYS =================
    renderHolidays(container) {
        const wrapper = document.createElement('div');
        wrapper.className = 'tasks-container';

        const todayStr = window.Utils.formatDateKey(this.getVirtualDate());

        wrapper.innerHTML = `
            <div class="daily-rating-display">
                <h3>Manage Personal Holidays</h3>
            </div>
            <div class="form-group">
                <label>Select Date:</label>
                <input type="date" id="holiday-date-picker" class="form-input" value="${todayStr}">
            </div>
            
            <div id="holiday-action-area" style="margin-top: 1rem; text-align: center;"></div>
        `;

        container.appendChild(wrapper);

        const picker = wrapper.querySelector('#holiday-date-picker');
        const actionArea = wrapper.querySelector('#holiday-action-area');

        const updateActions = () => {
            const dateStr = picker.value;
            if (!dateStr) return;

            const isHoliday = !!this.store.holidays[dateStr];

            if (isHoliday) {
                actionArea.innerHTML = `
                    <p style="color: var(--rating-excellent); margin-bottom: 0.5rem;">🎉 Holiday set for ${dateStr}</p>
                    <button id="delete-holiday-btn" class="delete-btn" style="width: 100%; justify-content: center; background: rgba(255, 80, 80, 0.2); color: #ff6b6b; padding: 0.8rem;">Delete Holiday 🗑️</button>
                `;
                actionArea.querySelector('#delete-holiday-btn').addEventListener('click', () => {
                    delete this.store.holidays[dateStr];
                    this.save();
                    updateActions();
                });
            } else {
                // Check monthly limit
                const [year, month] = dateStr.split('-');
                const yyyy_mm = `${year}-${month}`;
                const monthlyCount = Object.keys(this.store.holidays).filter(k => k.startsWith(yyyy_mm)).length;

                if (monthlyCount >= 2) {
                    actionArea.innerHTML = `
                        <p style="color: var(--rating-workmore); margin-bottom: 0.5rem;">⚠️ Limit Reached: 2 holidays allowed per month.</p>
                     `;
                } else {
                    actionArea.innerHTML = `
                        <p style="color: var(--text-secondary); margin-bottom: 0.5rem;">${monthlyCount}/2 holidays used in ${month}</p>
                        <button id="add-holiday-btn" class="add-btn" style="width: 100%;">Set Holiday</button>
                    `;
                    actionArea.querySelector('#add-holiday-btn').addEventListener('click', () => {
                        this.store.holidays[dateStr] = true;
                        this.save();
                        updateActions();
                    });
                }
            }
        };

        picker.addEventListener('change', updateActions);
        updateActions(); // Initial run
    }

    // ================= VIEW: EXAMS =================
    renderExams(container, subTab = 'near') {
        container.innerHTML = '';
        const wrapper = document.createElement('div');
        wrapper.className = 'tasks-container';

        const tabsHtml = `
            <div style="display: flex; gap: 1rem; margin-bottom: 2rem;">
                <button class="nav-btn ${subTab === 'running' ? 'active' : ''}" style="width: auto; background: ${subTab === 'running' ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)'}" id="tab-running">Running Exams</button>
                <button class="nav-btn ${subTab === 'near' ? 'active' : ''}" style="width: auto; background: ${subTab === 'near' ? 'var(--accent-color)' : 'rgba(255,255,255,0.05)'}" id="tab-near">Near Exam Planning</button>
            </div>
        `;

        if (subTab === 'near') {
            const examsListHtml = this.store.exams.filter(ex => ex.type === 'near').map((ex, idx) => `
                <div class="task-item">
                    <div class="task-text">
                        <strong>${ex.name}</strong><br>
                        <small>${ex.start} to ${ex.end}</small>
                    </div>
                    <button class="delete-btn" data-idx="${idx}">🗑️</button>
                </div>
            `).join('');

            wrapper.innerHTML = `
                <div class="daily-rating-display">
                    <h3>College Exam Planning</h3>
                </div>
                ${tabsHtml}
                
                <div class="exam-form">
                    <h4>Add Near Exam Plan</h4>
                    <div class="form-group">
                        <label>Exam Name</label>
                        <input type="text" id="exam-name" class="form-input" placeholder="e.g. Finals">
                    </div>
                    <div class="form-group">
                        <label>Start Date</label>
                        <input type="date" id="exam-start" class="form-input">
                    </div>
                    <div class="form-group">
                        <label>End Date</label>
                        <input type="date" id="exam-end" class="form-input">
                    </div>
                    <button id="add-exam-btn" class="add-btn">Add Exam Range</button>
                </div>

                <div style="margin-top: 2rem;">
                    <h4>Planned Exams</h4>
                    <div class="task-list" id="exam-list">
                        ${examsListHtml}
                    </div>
                </div>
            `;
        } else {
            wrapper.innerHTML = `
                <div class="daily-rating-display">
                    <h3>Running Exam Planning</h3>
                    <p>Make your study plan for ongoing exams.</p>
                </div>
                ${tabsHtml}
                <div class="task-input-group">
                    <input type="text" id="running-plan-input" class="task-input" placeholder="Add study plan (e.g. Revise Ch 1)...">
                    <button id="add-running-btn" class="add-btn">Add Plan</button>
                </div>
                <div id="running-list" class="task-list"></div>
            `;
        }

        container.appendChild(wrapper);

        wrapper.querySelector('#tab-running').addEventListener('click', () => this.renderExams(container, 'running'));
        wrapper.querySelector('#tab-near').addEventListener('click', () => this.renderExams(container, 'near'));

        if (subTab === 'near') {
            const addBtn = wrapper.querySelector('#add-exam-btn');
            const nameInput = wrapper.querySelector('#exam-name');
            const startInput = wrapper.querySelector('#exam-start');
            const endInput = wrapper.querySelector('#exam-end');

            if (addBtn) {
                addBtn.addEventListener('click', () => {
                    const name = nameInput.value;
                    const start = startInput.value;
                    const end = endInput.value;

                    if (name && start && end) {
                        this.store.exams.push({ name, start, end, type: 'near' });
                        this.save();
                        this.renderExams(container, 'near');
                    }
                });
            }

            wrapper.querySelectorAll('.delete-btn').forEach(btn => {
                btn.addEventListener('click', () => {
                    const idx = btn.dataset.idx;
                    const examToDelete = this.store.exams.filter(ex => ex.type === 'near')[idx];
                    const realIdx = this.store.exams.indexOf(examToDelete);
                    if (realIdx > -1) {
                        this.store.exams.splice(realIdx, 1);
                        this.save();
                        this.renderExams(container, 'near');
                    }
                });
            });
        } else {
            const listArea = wrapper.querySelector('#running-list');
            const runningPlans = this.store.exams.filter(e => e.type === 'running');

            runningPlans.forEach(ex => {
                const item = document.createElement('div');
                item.className = 'task-item ' + (ex.completed ? 'completed' : '');
                item.innerHTML = `
                    <input type="checkbox" class="task-checkbox" ${ex.completed ? 'checked' : ''}>
                    <span class="task-text">${ex.name}</span>
                    <button class="delete-btn">🗑️</button>
                `;

                item.querySelector('.task-checkbox').addEventListener('change', (e) => {
                    ex.completed = e.target.checked;
                    this.save();
                    this.renderExams(container, 'running');
                });

                item.querySelector('.delete-btn').addEventListener('click', () => {
                    const realIdx = this.store.exams.indexOf(ex);
                    if (realIdx > -1) {
                        this.store.exams.splice(realIdx, 1);
                        this.save();
                        this.renderExams(container, 'running');
                    }
                });
                listArea.appendChild(item);
            });

            const addRunBtn = wrapper.querySelector('#add-running-btn');
            const runInput = wrapper.querySelector('#running-plan-input');
            if (addRunBtn) {
                addRunBtn.addEventListener('click', () => {
                    const val = runInput.value;
                    if (val) {
                        this.store.exams.push({ name: val, start: '', end: '', type: 'running', completed: false });
                        this.save();
                        this.renderExams(container, 'running');
                    }
                });
            }
        }
    }

    // ================= VIEW: WEEKLY PLAN =================
    renderWeeklyPlan(container) {
        const wrapper = document.createElement('div');
        wrapper.className = 'tasks-container';

        // Use Virtual Date
        const today = this.getVirtualDate();
        const isSunday = today.getDay() === 0;
        const currentWeekKey = `${today.getFullYear()}-W${Math.ceil((today.getDate() + 6 - today.getDay()) / 7)}`;

        const existingPlan = this.store.weeklyPlans[currentWeekKey] || "";

        wrapper.innerHTML = `
            <div class="daily-rating-display">
                <h3>Weekly Plan</h3>
                <p>Set your goals for the upcoming week every Sunday.</p>
            </div>
            
            <div class="form-group" style="background: var(--bg-secondary); padding: 1.5rem; border-radius: 12px;">
                <label>Plan for this week (${isSunday ? 'It is Sunday! Set your plan' : 'View Only - Edit on Sunday'}):</label>
                <textarea id="weekly-plan-text" class="form-input" rows="6" ${isSunday ? '' : 'readonly'}>${existingPlan}</textarea>
                ${isSunday ? '<button id="save-plan-btn" class="add-btn" style="margin-top:1rem;">Save Plan</button>' : ''}
            </div>

            <div style="margin-top: 2rem;">
                <h4>Previous Plans</h4>
                <div id="prev-plans-list" class="task-list"></div>
            </div>
        `;

        container.appendChild(wrapper);

        if (isSunday) {
            wrapper.querySelector('#save-plan-btn').addEventListener('click', () => {
                const txt = wrapper.querySelector('#weekly-plan-text').value;
                this.store.weeklyPlans[currentWeekKey] = txt;
                this.save();
                alert('Weekly Plan Saved!');
            });
        }

        const list = wrapper.querySelector('#prev-plans-list');
        Object.entries(this.store.weeklyPlans).forEach(([week, text]) => {
            if (week !== currentWeekKey) {
                const item = document.createElement('div');
                item.className = 'task-item';
                item.innerHTML = `
                    <div class="task-text">
                        <strong>Week ${week}</strong>
                        <p>${text}</p>
                    </div>
                `;
                list.appendChild(item);
            }
        });
    }

    // ================= VIEW: PENDING TOPICS =================
    renderPendingTopics(container) {
        const wrapper = document.createElement('div');
        wrapper.className = 'tasks-container';

        wrapper.innerHTML = `
            <div class="daily-rating-display">
                <h3>Pending Topics ⏳</h3>
                <p>Keep track of topics you need to cover.</p>
            </div>
            <div class="task-input-group">
                <input type="text" id="topic-input" class="task-input" placeholder="Add a topic...">
                <button id="add-topic-btn" class="add-btn">Add</button>
            </div>
            <div id="topic-list" class="task-list"></div>
        `;

        container.appendChild(wrapper);

        const list = wrapper.querySelector('#topic-list');
        this.store.pendingTopics.forEach((topic, idx) => {
            const item = document.createElement('div');
            item.className = 'task-item';
            item.innerHTML = `
                <span class="task-text">${topic.text}</span>
                <button class="delete-btn" data-idx="${idx}">🗑️</button>
            `;
            item.querySelector('.delete-btn').addEventListener('click', () => {
                const realIdx = this.store.pendingTopics.indexOf(topic);
                if (realIdx > -1) {
                    this.store.pendingTopics.splice(realIdx, 1);
                    this.save();
                    this.renderPendingTopics(container);
                }
            });
            list.appendChild(item);
        });

        wrapper.querySelector('#add-topic-btn').addEventListener('click', () => {
            const val = wrapper.querySelector('#topic-input').value;
            if (val) {
                this.store.pendingTopics.push({ id: Date.now(), text: val });
                this.save();
                this.renderPendingTopics(container);
            }
        });
    }
}

// Initialize Logic
window.addEventListener('DOMContentLoaded', () => {
    new ToDoApp();
});
