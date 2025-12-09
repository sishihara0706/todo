// グローバル変数
let tasks = [];
let editingTaskId = null;
let notificationCheckInterval = null;

// ページ読み込み時の初期化
document.addEventListener('DOMContentLoaded', () => {
    loadTasksFromStorage();
    renderTasks();
    setupEventListeners();
    startNotificationChecker();
});

// イベントリスナーの設定
function setupEventListeners() {
    // タスク追加フォーム
    document.getElementById('taskForm').addEventListener('submit', handleTaskSubmit);

    // 編集キャンセルボタン
    document.getElementById('cancelEditBtn').addEventListener('click', cancelEdit);

    // フィルター
    document.getElementById('filterCategory').addEventListener('change', renderTasks);
    document.getElementById('filterPriority').addEventListener('change', renderTasks);
    document.getElementById('filterStatus').addEventListener('change', renderTasks);
    document.getElementById('clearFilters').addEventListener('click', clearFilters);
}

// タスク送信処理
function handleTaskSubmit(e) {
    e.preventDefault();

    const title = document.getElementById('taskTitle').value.trim();
    const description = document.getElementById('taskDescription').value.trim();
    const category = document.getElementById('taskCategory').value;
    const priority = document.getElementById('taskPriority').value;
    const dueDate = document.getElementById('taskDueDate').value;

    if (!title) {
        showNotification('タスク名を入力してください', 'error');
        return;
    }

    if (editingTaskId) {
        // 編集モード
        updateTask(editingTaskId, { title, description, category, priority, dueDate });
        showNotification('タスクを更新しました', 'success');
        cancelEdit();
    } else {
        // 新規追加
        const task = {
            id: Date.now(),
            title,
            description,
            category,
            priority,
            dueDate,
            completed: false,
            createdAt: new Date().toISOString()
        };

        tasks.push(task);
        showNotification('タスクを追加しました', 'success');
    }

    saveTasksToStorage();
    renderTasks();
    resetForm();
}

// タスクの更新
function updateTask(id, updates) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        Object.assign(task, updates);
    }
}

// タスクの削除
function deleteTask(id) {
    if (confirm('このタスクを削除しますか？')) {
        tasks = tasks.filter(t => t.id !== id);
        saveTasksToStorage();
        renderTasks();
        showNotification('タスクを削除しました', 'success');
    }
}

// タスクの完了/未完了切り替え
function toggleTaskComplete(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        saveTasksToStorage();
        renderTasks();

        const message = task.completed ? 'タスクを完了しました' : 'タスクを未完了に戻しました';
        showNotification(message, 'success');
    }
}

// タスクの編集開始
function startEditTask(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;

    editingTaskId = id;

    document.getElementById('taskTitle').value = task.title;
    document.getElementById('taskDescription').value = task.description || '';
    document.getElementById('taskCategory').value = task.category;
    document.getElementById('taskPriority').value = task.priority;
    document.getElementById('taskDueDate').value = task.dueDate || '';

    document.getElementById('formButtonText').textContent = 'タスクを更新';
    document.getElementById('cancelEditBtn').style.display = 'inline-block';

    // フォームまでスクロール
    document.querySelector('.add-task-section').scrollIntoView({ behavior: 'smooth' });
}

// 編集のキャンセル
function cancelEdit() {
    editingTaskId = null;
    resetForm();
    document.getElementById('formButtonText').textContent = 'タスクを追加';
    document.getElementById('cancelEditBtn').style.display = 'none';
}

// フォームのリセット
function resetForm() {
    document.getElementById('taskForm').reset();
}

// タスクのレンダリング
function renderTasks() {
    const filteredTasks = getFilteredTasks();
    const taskList = document.getElementById('taskList');
    const emptyState = document.getElementById('emptyState');
    const taskCount = document.getElementById('taskCount');

    taskList.innerHTML = '';

    if (filteredTasks.length === 0) {
        emptyState.style.display = 'block';
        taskCount.textContent = '0 件のタスク';
        return;
    }

    emptyState.style.display = 'none';
    taskCount.textContent = `${filteredTasks.length} 件のタスク`;

    // 優先度でソート（高 > 中 > 低）
    const priorityOrder = { '高': 0, '中': 1, '低': 2 };
    filteredTasks.sort((a, b) => {
        if (a.completed !== b.completed) {
            return a.completed ? 1 : -1;
        }
        return priorityOrder[a.priority] - priorityOrder[b.priority];
    });

    filteredTasks.forEach(task => {
        const taskCard = createTaskCard(task);
        taskList.appendChild(taskCard);
    });
}

// タスクカードの作成
function createTaskCard(task) {
    const card = document.createElement('div');
    card.className = `task-card ${task.completed ? 'completed' : ''}`;

    const priorityClass = task.priority === '高' ? 'high' : task.priority === '中' ? 'medium' : 'low';

    let dueDateBadge = '';
    if (task.dueDate) {
        const dueDate = new Date(task.dueDate);
        const now = new Date();
        const hoursUntilDue = (dueDate - now) / (1000 * 60 * 60);

        let dueDateClass = '';
        if (hoursUntilDue < 0 && !task.completed) {
            dueDateClass = 'overdue';
        } else if (hoursUntilDue < 24 && hoursUntilDue > 0 && !task.completed) {
            dueDateClass = 'due-soon';
        }

        dueDateBadge = `<span class="badge badge-due ${dueDateClass}">📅 ${formatDateTime(dueDate)}</span>`;
    }

    card.innerHTML = `
        <div class="task-header">
            <div class="task-title-section">
                <input
                    type="checkbox"
                    class="task-checkbox"
                    ${task.completed ? 'checked' : ''}
                    onchange="toggleTaskComplete(${task.id})"
                >
                <div>
                    <div class="task-title">${escapeHtml(task.title)}</div>
                    ${task.description ? `<div class="task-description">${escapeHtml(task.description)}</div>` : ''}
                </div>
            </div>
        </div>

        <div class="task-meta">
            <span class="badge badge-category">${escapeHtml(task.category)}</span>
            <span class="badge badge-priority ${priorityClass}">優先度: ${task.priority}</span>
            ${dueDateBadge}
        </div>

        <div class="task-actions">
            <button class="btn btn-primary btn-small" onclick="startEditTask(${task.id})">
                編集
            </button>
            <button class="btn btn-danger btn-small" onclick="deleteTask(${task.id})">
                削除
            </button>
        </div>
    `;

    return card;
}

// フィルター処理
function getFilteredTasks() {
    const categoryFilter = document.getElementById('filterCategory').value;
    const priorityFilter = document.getElementById('filterPriority').value;
    const statusFilter = document.getElementById('filterStatus').value;

    return tasks.filter(task => {
        if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;
        if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
        if (statusFilter === 'active' && task.completed) return false;
        if (statusFilter === 'completed' && !task.completed) return false;
        return true;
    });
}

// フィルタークリア
function clearFilters() {
    document.getElementById('filterCategory').value = 'all';
    document.getElementById('filterPriority').value = 'all';
    document.getElementById('filterStatus').value = 'all';
    renderTasks();
}

// ローカルストレージへの保存
function saveTasksToStorage() {
    localStorage.setItem('todoTasks', JSON.stringify(tasks));
}

// ローカルストレージからの読み込み
function loadTasksFromStorage() {
    const stored = localStorage.getItem('todoTasks');
    if (stored) {
        try {
            tasks = JSON.parse(stored);
        } catch (e) {
            console.error('タスクの読み込みに失敗しました:', e);
            tasks = [];
        }
    }
}

// 通知の表示
function showNotification(message, type = 'success') {
    const container = document.getElementById('notificationContainer');
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;

    container.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// 期限通知のチェック
function startNotificationChecker() {
    // 初回実行
    checkDueDateNotifications();

    // 30分ごとにチェック
    notificationCheckInterval = setInterval(checkDueDateNotifications, 30 * 60 * 1000);
}

function checkDueDateNotifications() {
    const now = new Date();

    tasks.forEach(task => {
        if (task.completed || !task.dueDate) return;

        const dueDate = new Date(task.dueDate);
        const hoursUntilDue = (dueDate - now) / (1000 * 60 * 60);

        // 期限が過ぎている
        if (hoursUntilDue < 0 && hoursUntilDue > -1) {
            showNotification(`⚠️ タスク「${task.title}」の期限が過ぎました！`, 'error');
        }
        // 24時間以内に期限
        else if (hoursUntilDue > 0 && hoursUntilDue < 24) {
            const hours = Math.floor(hoursUntilDue);
            showNotification(`⏰ タスク「${task.title}」の期限まであと${hours}時間です`, 'warning');
        }
    });
}

// ユーティリティ関数
function formatDateTime(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');

    return `${year}/${month}/${day} ${hours}:${minutes}`;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}
