let courses = [];
let tasks = [];
let goals = [];
let focusTimer = null;
let focusTimeLeft = 25 * 60;
let isTimerRunning = false;
let focusStats = {
    todaySessions: 0,
    totalFocusTime: 0,
    lastDate: new Date().toDateString()
};

const dayNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

function init() {
    loadData();
    updateCurrentDate();
    renderCourses();
    renderTasks();
    renderGoals();
    updateFocusStats();
    setupEventListeners();
}

function updateCurrentDate() {
    const now = new Date();
    const options = { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' };
    document.getElementById('currentDate').textContent = now.toLocaleDateString('zh-CN', options);
}

function setupEventListeners() {
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
            document.getElementById(btn.dataset.section).classList.add('active');
        });
    });

    document.querySelectorAll('.filter-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            renderTasks(btn.dataset.filter);
        });
    });

    window.onclick = (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.style.display = 'none';
        }
    };
}

function openModal(modalId) {
    document.getElementById(modalId).style.display = 'block';
    updateCourseSelect();
}

function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

function saveData() {
    localStorage.setItem('studentPlanner', JSON.stringify({
        courses,
        tasks,
        goals,
        focusStats
    }));
}

function loadData() {
    const data = localStorage.getItem('studentPlanner');
    if (data) {
        const parsed = JSON.parse(data);
        courses = parsed.courses || [];
        tasks = parsed.tasks || [];
        goals = parsed.goals || [];
        focusStats = parsed.focusStats || {
            todaySessions: 0,
            totalFocusTime: 0,
            lastDate: new Date().toDateString()
        };
        
        const today = new Date().toDateString();
        if (focusStats.lastDate !== today) {
            focusStats.todaySessions = 0;
            focusStats.lastDate = today;
            saveData();
        }
    }
}

function updateCourseSelect() {
    const select = document.getElementById('taskCourse');
    select.innerHTML = '<option value="">关联课程</option>';
    courses.forEach(course => {
        const option = document.createElement('option');
        option.value = course.id;
        option.textContent = course.name;
        select.appendChild(option);
    });
}

function addCourse(e) {
    e.preventDefault();
    const course = {
        id: Date.now(),
        name: document.getElementById('courseName').value,
        teacher: document.getElementById('courseTeacher').value,
        location: document.getElementById('courseLocation').value,
        day: parseInt(document.getElementById('courseDay').value),
        startTime: document.getElementById('courseStartTime').value,
        endTime: document.getElementById('courseEndTime').value
    };
    
    courses.push(course);
    saveData();
    renderCourses();
    closeModal('courseModal');
    document.getElementById('courseForm').reset();
}

function renderCourses() {
    const container = document.getElementById('coursesList');
    container.innerHTML = '';
    
    const sortedCourses = [...courses].sort((a, b) => a.day - b.day);
    
    sortedCourses.forEach(course => {
        const card = document.createElement('div');
        card.className = 'course-card';
        card.innerHTML = `
            <div class="course-header">
                <h3>${course.name}</h3>
                <button class="delete-btn" onclick="deleteCourse(${course.id})">×</button>
            </div>
            <div class="course-info">
                <p>👤 ${course.teacher || '未指定'}</p>
                <p>📍 ${course.location || '未指定'}</p>
                <p>📅 ${dayNames[course.day - 1]}</p>
                <p>⏰ ${course.startTime} - ${course.endTime}</p>
            </div>
        `;
        container.appendChild(card);
    });
}

function deleteCourse(id) {
    if (confirm('确定要删除这门课程吗？')) {
        courses = courses.filter(c => c.id !== id);
        tasks.forEach(task => {
            if (task.courseId === id) {
                task.courseId = null;
            }
        });
        saveData();
        renderCourses();
        renderTasks();
    }
}

function addTask(e) {
    e.preventDefault();
    const task = {
        id: Date.now(),
        title: document.getElementById('taskTitle').value,
        description: document.getElementById('taskDescription').value,
        priority: document.getElementById('taskPriority').value,
        dueDate: document.getElementById('taskDueDate').value,
        courseId: document.getElementById('taskCourse').value ? parseInt(document.getElementById('taskCourse').value) : null,
        completed: false,
        createdAt: new Date().toISOString()
    };
    
    tasks.push(task);
    saveData();
    renderTasks();
    closeModal('taskModal');
    document.getElementById('taskForm').reset();
}

function renderTasks(filter = 'all') {
    const container = document.getElementById('tasksList');
    container.innerHTML = '';
    
    let filteredTasks = tasks;
    if (filter === 'pending') {
        filteredTasks = tasks.filter(t => !t.completed);
    } else if (filter === 'completed') {
        filteredTasks = tasks.filter(t => t.completed);
    }
    
    const sortedTasks = [...filteredTasks].sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const priorityOrder = { high: 0, medium: 1, low: 2 };
        return priorityOrder[a.priority] - priorityOrder[b.priority];
    });
    
    sortedTasks.forEach(task => {
        const course = courses.find(c => c.id === task.courseId);
        const card = document.createElement('div');
        card.className = `task-card ${task.completed ? 'completed' : ''} priority-${task.priority}`;
        card.innerHTML = `
            <div class="task-header">
                <input type="checkbox" ${task.completed ? 'checked' : ''} onchange="toggleTask(${task.id})">
                <h3>${task.title}</h3>
                <button class="delete-btn" onclick="deleteTask(${task.id})">×</button>
            </div>
            <div class="task-info">
                <p>${task.description || '无描述'}</p>
                <div class="task-meta">
                    <span class="priority-badge">${getPriorityText(task.priority)}</span>
                    <span class="due-date">📅 ${task.dueDate}</span>
                    ${course ? `<span class="course-badge">📚 ${course.name}</span>` : ''}
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

function getPriorityText(priority) {
    const texts = {
        high: '高优先级',
        medium: '中优先级',
        low: '低优先级'
    };
    return texts[priority];
}

function toggleTask(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        saveData();
        renderTasks();
    }
}

function deleteTask(id) {
    if (confirm('确定要删除这个任务吗？')) {
        tasks = tasks.filter(t => t.id !== id);
        saveData();
        renderTasks();
    }
}

function addGoal(e) {
    e.preventDefault();
    const goal = {
        id: Date.now(),
        title: document.getElementById('goalTitle').value,
        description: document.getElementById('goalDescription').value,
        startDate: document.getElementById('goalStartDate').value,
        endDate: document.getElementById('goalEndDate').value,
        category: document.getElementById('goalCategory').value,
        progress: 0,
        createdAt: new Date().toISOString()
    };
    
    goals.push(goal);
    saveData();
    renderGoals();
    closeModal('goalModal');
    document.getElementById('goalForm').reset();
}

function renderGoals() {
    const container = document.getElementById('goalsList');
    container.innerHTML = '';
    
    const sortedGoals = [...goals].sort((a, b) => a.progress - b.progress);
    
    sortedGoals.forEach(goal => {
        const card = document.createElement('div');
        card.className = 'goal-card';
        const categoryText = {
            academic: '学业目标',
            personal: '个人发展',
            health: '健康生活',
            social: '社交活动',
            other: '其他'
        }[goal.category];
        
        card.innerHTML = `
            <div class="goal-header">
                <h3>${goal.title}</h3>
                <button class="delete-btn" onclick="deleteGoal(${goal.id})">×</button>
            </div>
            <div class="goal-info">
                <p>${goal.description || '无描述'}</p>
                <div class="goal-meta">
                    <span class="category-badge">${categoryText}</span>
                    <span class="date-range">📅 ${goal.startDate} 至 ${goal.endDate}</span>
                </div>
                <div class="progress-container">
                    <div class="progress-label">
                        <span>进度</span>
                        <span>${goal.progress}%</span>
                    </div>
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${goal.progress}%"></div>
                    </div>
                    <div class="progress-controls">
                        <button class="progress-btn" onclick="updateGoalProgress(${goal.id}, -10)">-10%</button>
                        <button class="progress-btn" onclick="updateGoalProgress(${goal.id}, 10)">+10%</button>
                    </div>
                </div>
            </div>
        `;
        container.appendChild(card);
    });
}

function updateGoalProgress(id, change) {
    const goal = goals.find(g => g.id === id);
    if (goal) {
        goal.progress = Math.max(0, Math.min(100, goal.progress + change));
        saveData();
        renderGoals();
    }
}

function deleteGoal(id) {
    if (confirm('确定要删除这个目标吗？')) {
        goals = goals.filter(g => g.id !== id);
        saveData();
        renderGoals();
    }
}

function updateTimerSettings() {
    const duration = parseInt(document.getElementById('focusDuration').value);
    focusTimeLeft = duration * 60;
    updateTimerDisplay();
}

function updateTimerDisplay() {
    const minutes = Math.floor(focusTimeLeft / 60);
    const seconds = focusTimeLeft % 60;
    document.getElementById('timerDisplay').textContent = 
        `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function startTimer() {
    if (!isTimerRunning) {
        isTimerRunning = true;
        document.getElementById('startBtn').disabled = true;
        document.getElementById('pauseBtn').disabled = false;
        document.getElementById('timerLabel').textContent = '专注中...';
        
        focusTimer = setInterval(() => {
            focusTimeLeft--;
            updateTimerDisplay();
            
            if (focusTimeLeft <= 0) {
                completeFocusSession();
            }
        }, 1000);
    }
}

function pauseTimer() {
    if (isTimerRunning) {
        isTimerRunning = false;
        clearInterval(focusTimer);
        document.getElementById('startBtn').disabled = false;
        document.getElementById('pauseBtn').disabled = true;
        document.getElementById('timerLabel').textContent = '已暂停';
    }
}

function resetTimer() {
    pauseTimer();
    const duration = parseInt(document.getElementById('focusDuration').value);
    focusTimeLeft = duration * 60;
    updateTimerDisplay();
    document.getElementById('timerLabel').textContent = '专注时间';
}

function completeFocusSession() {
    pauseTimer();
    const duration = parseInt(document.getElementById('focusDuration').value);
    
    focusStats.todaySessions++;
    focusStats.totalFocusTime += duration;
    focusStats.lastDate = new Date().toDateString();
    
    saveData();
    updateFocusStats();
    
    alert('🎉 恭喜你完成了一次专注！');
    resetTimer();
}

function updateFocusStats() {
    document.getElementById('todaySessions').textContent = focusStats.todaySessions;
    document.getElementById('totalFocusTime').textContent = `${focusStats.totalFocusTime}分钟`;
}

let currentScheduleView = 'week';
let currentDayIndex = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1;

function switchScheduleView(view) {
    currentScheduleView = view;
    document.querySelectorAll('.toggle-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    renderSchedule();
}

function renderSchedule() {
    const container = document.getElementById('scheduleContainer');
    
    if (currentScheduleView === 'week') {
        renderWeekSchedule();
    } else {
        renderDaySchedule();
    }
}

function renderWeekSchedule() {
    const container = document.getElementById('scheduleContainer');
    const timeSlots = [];
    for (let i = 8; i <= 22; i++) {
        timeSlots.push(`${i.toString().padStart(2, '0')}:00`);
    }
    
    let html = '<div class="schedule-grid">';
    
    html += '<div class="schedule-header">时间</div>';
    dayNames.forEach(day => {
        html += `<div class="schedule-header">${day}</div>`;
    });
    
    timeSlots.forEach(time => {
        html += `<div class="schedule-time">${time}</div>`;
        
        for (let day = 1; day <= 7; day++) {
            const dayCourses = courses.filter(c => c.day === day);
            const coursesAtTime = dayCourses.filter(c => {
                const startHour = parseInt(c.startTime.split(':')[0]);
                const slotHour = parseInt(time.split(':')[0]);
                return startHour === slotHour;
            });
            
            html += '<div class="schedule-cell">';
            coursesAtTime.forEach(course => {
                html += `
                    <div class="schedule-course" onclick="showCourseDetail(${course.id})">
                        <div class="course-name">${course.name}</div>
                        <div class="course-info">${course.location || '无地点'}</div>
                    </div>
                `;
            });
            html += '</div>';
        }
    });
    
    html += '</div>';
    container.innerHTML = html;
}

function renderDaySchedule() {
    const container = document.getElementById('scheduleContainer');
    const dayCourses = courses.filter(c => c.day === currentDayIndex + 1);
    
    const sortedCourses = dayCourses.sort((a, b) => {
        return a.startTime.localeCompare(b.startTime);
    });
    
    let html = `
        <div class="day-schedule">
            <div class="day-schedule-header">
                <h3>${dayNames[currentDayIndex]}课程安排</h3>
            </div>
            <div class="day-course-list">
    `;
    
    if (sortedCourses.length === 0) {
        html += '<p style="text-align: center; color: #666; padding: 40px;">今天没有课程</p>';
    } else {
        sortedCourses.forEach(course => {
            html += `
                <div class="day-course-item">
                    <div class="day-course-time">${course.startTime} - ${course.endTime}</div>
                    <div class="day-course-details">
                        <h4>${course.name}</h4>
                        <p>👤 ${course.teacher || '未指定'} | 📍 ${course.location || '未指定'}</p>
                    </div>
                </div>
            `;
        });
    }
    
    html += '</div></div>';
    container.innerHTML = html;
}

function showCourseDetail(courseId) {
    const course = courses.find(c => c.id === courseId);
    if (course) {
        alert(`课程详情：\n\n课程名称：${course.name}\n任课教师：${course.teacher || '未指定'}\n上课地点：${course.location || '未指定'}\n上课时间：${dayNames[course.day - 1]} ${course.startTime} - ${course.endTime}`);
    }
}

function renderTaskTable() {
    const filter = document.getElementById('taskTableFilter').value;
    const tbody = document.getElementById('taskTableBody');
    tbody.innerHTML = '';
    
    let filteredTasks = [...tasks];
    const today = new Date().toISOString().split('T')[0];
    
    switch (filter) {
        case 'week':
            const weekLater = new Date();
            weekLater.setDate(weekLater.getDate() + 7);
            filteredTasks = tasks.filter(t => t.dueDate <= weekLater.toISOString().split('T')[0]);
            break;
        case 'month':
            const monthLater = new Date();
            monthLater.setMonth(monthLater.getMonth() + 1);
            filteredTasks = tasks.filter(t => t.dueDate <= monthLater.toISOString().split('T')[0]);
            break;
        case 'overdue':
            filteredTasks = tasks.filter(t => !t.completed && t.dueDate < today);
            break;
    }
    
    const sortedTasks = filteredTasks.sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        return new Date(a.dueDate) - new Date(b.dueDate);
    });
    
    sortedTasks.forEach(task => {
        const course = courses.find(c => c.id === task.courseId);
        const row = document.createElement('tr');
        
        let statusClass = 'status-pending';
        let statusText = '待完成';
        if (task.completed) {
            statusClass = 'status-completed';
            statusText = '已完成';
        } else if (task.dueDate < today) {
            statusClass = 'status-overdue';
            statusText = '已逾期';
        }
        
        row.innerHTML = `
            <td><strong>${task.title}</strong></td>
            <td>${course ? course.name : '-'}</td>
            <td class="priority-${task.priority}">${getPriorityText(task.priority)}</td>
            <td>${task.dueDate}</td>
            <td class="${statusClass}">${statusText}</td>
            <td>
                <button class="table-action-btn" onclick="toggleTask(${task.id}); renderTaskTable();">
                    ${task.completed ? '标记未完成' : '标记完成'}
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
    
    if (sortedTasks.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 40px; color: #666;">暂无任务</td></tr>';
    }
}

function exportTaskTable() {
    const filter = document.getElementById('taskTableFilter').value;
    let filteredTasks = [...tasks];
    const today = new Date().toISOString().split('T')[0];
    
    switch (filter) {
        case 'week':
            const weekLater = new Date();
            weekLater.setDate(weekLater.getDate() + 7);
            filteredTasks = tasks.filter(t => t.dueDate <= weekLater.toISOString().split('T')[0]);
            break;
        case 'month':
            const monthLater = new Date();
            monthLater.setMonth(monthLater.getMonth() + 1);
            filteredTasks = tasks.filter(t => t.dueDate <= monthLater.toISOString().split('T')[0]);
            break;
        case 'overdue':
            filteredTasks = tasks.filter(t => !t.completed && t.dueDate < today);
            break;
    }
    
    let csvContent = '\uFEFF任务名称,关联课程,优先级,截止日期,状态,描述\n';
    
    filteredTasks.forEach(task => {
        const course = courses.find(c => c.id === task.courseId);
        const status = task.completed ? '已完成' : (task.dueDate < today ? '已逾期' : '待完成');
        csvContent += `"${task.title}","${course ? course.name : '-'}","${getPriorityText(task.priority)}","${task.dueDate}","${status}","${task.description || ''}"\n`;
    });
    
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `任务规划表_${new Date().toLocaleDateString('zh-CN')}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

const originalInit = init;
init = function() {
    originalInit();
    renderSchedule();
    renderTaskTable();
};

document.addEventListener('DOMContentLoaded', init);