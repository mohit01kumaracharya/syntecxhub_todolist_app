'use strict';

let tasks  = [];
let filter = 'all'; 

const taskInput          = document.getElementById('task-input');
const addBtn             = document.getElementById('add-btn');
const taskList           = document.getElementById('task-list');
const emptyState         = document.getElementById('empty-state');
const clearCompletedBtn  = document.getElementById('clear-completed-btn');
const totalCount         = document.getElementById('total-count');
const doneCount          = document.getElementById('done-count');
const pendingCount       = document.getElementById('pending-count');
const progressBar        = document.getElementById('progress-bar');
const filterTabs         = document.querySelectorAll('.tab');

const STORAGE_KEY = 'taskflow_tasks';

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function loadTasks() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    tasks = stored ? JSON.parse(stored) : [];
  } catch {
    tasks = [];
  }
}

function createTask(text) {
  return {
    id:        crypto.randomUUID(),
    text:      text.trim(),
    completed: false,
    createdAt: Date.now(),
  };
}

function addTask() {
  const text = taskInput.value.trim();
  if (!text) {
    shakeInput();
    return;
  }

  const task = createTask(text);
  tasks.unshift(task);
  saveTasks();
  taskInput.value = '';
  taskInput.focus();
  render();
}

function shakeInput() {
  const wrap = taskInput.closest('.input-wrap');
  wrap.style.animation = 'none';
  wrap.offsetHeight;             // reflow
  wrap.style.animation = 'shake 0.35s ease';
  setTimeout(() => (wrap.style.animation = ''), 350);
}

const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
  @keyframes shake {
    0%,100% { transform: translateX(0); }
    20%      { transform: translateX(-6px); }
    40%      { transform: translateX(6px); }
    60%      { transform: translateX(-4px); }
    80%      { transform: translateX(4px); }
  }
`;
document.head.appendChild(shakeStyle);

function toggleTask(id) {
  const task = tasks.find(t => t.id === id);
  if (!task) return;
  task.completed = !task.completed;
  saveTasks();
  render();
}

function deleteTask(id) {
  const li = taskList.querySelector(`[data-id="${id}"]`);
  if (li) {
    li.classList.add('removing');
    li.addEventListener('animationend', () => {
      tasks = tasks.filter(t => t.id !== id);
      saveTasks();
      render();
    }, { once: true });
  }
}

function startEdit(id) {
  const li = taskList.querySelector(`[data-id="${id}"]`);
  if (!li) return;

  const task     = tasks.find(t => t.id === id);
  const textSpan = li.querySelector('.task-text');
  const actionsDiv = li.querySelector('.task-actions');

  const input = document.createElement('input');
  input.type      = 'text';
  input.value     = task.text;
  input.className = 'edit-input';
  input.maxLength = 120;

  textSpan.replaceWith(input);
  actionsDiv.style.opacity = '1';
  input.focus();
  input.select();

  const editBtn = li.querySelector('.edit-btn');
  editBtn.textContent = '✅';
  editBtn.title = 'Save';

  function commitEdit() {
    const newText = input.value.trim();
    if (newText) task.text = newText;
    saveTasks();
    render();
  }

  editBtn.onclick = commitEdit;
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter')  commitEdit();
    if (e.key === 'Escape') render();   // cancel
  });
  input.addEventListener('blur', commitEdit);
}

function clearCompleted() {
  const completed = taskList.querySelectorAll('.task-item.completed');
  if (completed.length === 0) return;

  completed.forEach(li => {
    li.classList.add('removing');
    li.addEventListener('animationend', () => {
      tasks = tasks.filter(t => !t.completed);
      saveTasks();
      render();
    }, { once: true });
  });
}

function setFilter(newFilter) {
  filter = newFilter;
  filterTabs.forEach(tab => {
    tab.classList.toggle('active', tab.dataset.filter === filter);
  });
  render();
}

function getVisibleTasks() {
  switch (filter) {
    case 'pending':   return tasks.filter(t => !t.completed);
    case 'completed': return tasks.filter(t =>  t.completed);
    default:          return tasks;
  }
}

function updateStats() {
  const total   = tasks.length;
  const done    = tasks.filter(t => t.completed).length;
  const pending = total - done;
  const pct     = total > 0 ? Math.round((done / total) * 100) : 0;

  totalCount.textContent   = total;
  doneCount.textContent    = done;
  pendingCount.textContent = pending;
  progressBar.style.width  = `${pct}%`;

  [totalCount, doneCount, pendingCount].forEach(el => {
    el.style.transform = 'scale(1.2)';
    el.style.color     = '#f7b84a';
    setTimeout(() => {
      el.style.transform = '';
      el.style.color     = '';
    }, 200);
  });
}

function buildTaskItem(task) {
  const li = document.createElement('li');
  li.className = `task-item${task.completed ? ' completed' : ''}`;
  li.dataset.id = task.id;

  const check = document.createElement('button');
  check.className  = 'task-check';
  check.title      = task.completed ? 'Mark as pending' : 'Mark as done';
  check.textContent = task.completed ? '✓' : '';
  check.setAttribute('aria-label', task.completed ? 'Undo task' : 'Complete task');
  check.addEventListener('click', () => toggleTask(task.id));

  const span = document.createElement('span');
  span.className   = 'task-text';
  span.textContent = task.text;

  const actions = document.createElement('div');
  actions.className = 'task-actions';

  const editBtn = document.createElement('button');
  editBtn.className = 'action-btn edit-btn';
  editBtn.textContent = '✏️';
  editBtn.title = 'Edit task';
  editBtn.setAttribute('aria-label', 'Edit task');
  editBtn.addEventListener('click', () => startEdit(task.id));

  const delBtn = document.createElement('button');
  delBtn.className = 'action-btn delete-btn';
  delBtn.textContent = '🗑️';
  delBtn.title = 'Delete task';
  delBtn.setAttribute('aria-label', 'Delete task');
  delBtn.addEventListener('click', () => deleteTask(task.id));

  actions.appendChild(editBtn);
  actions.appendChild(delBtn);
  li.appendChild(check);
  li.appendChild(span);
  li.appendChild(actions);

  return li;
}

function render() {
  const visible = getVisibleTasks();

  const existingIds = new Set(
    [...taskList.querySelectorAll('.task-item')].map(li => li.dataset.id)
  );

  taskList.innerHTML = '';

  if (visible.length === 0) {
    emptyState.hidden = false;
  } else {
    emptyState.hidden = true;
    visible.forEach(task => {
      const li = buildTaskItem(task);
      if (existingIds.has(task.id)) {
        li.style.animationDuration = '0s';
      }
      taskList.appendChild(li);
    });
  }

  updateStats();
}

addBtn.addEventListener('click', addTask);

taskInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addTask();
});

clearCompletedBtn.addEventListener('click', clearCompleted);

filterTabs.forEach(tab => {
  tab.addEventListener('click', () => setFilter(tab.dataset.filter));
});

loadTasks();
render();