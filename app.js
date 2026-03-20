'use strict';

class TodoApp {
  constructor() {
    this.todos = this.load();
    this.filter = 'all';
    this.dragSrcId = null;

    this.el = {
      input:         document.getElementById('todoInput'),
      priority:      document.getElementById('prioritySelect'),
      addBtn:        document.getElementById('addBtn'),
      list:          document.getElementById('todoList'),
      emptyState:    document.getElementById('emptyState'),
      itemCount:     document.getElementById('itemCount'),
      statsText:     document.getElementById('statsText'),
      clearBtn:      document.getElementById('clearCompleted'),
      filterBtns:    document.querySelectorAll('.filter-btn'),
      currentDate:   document.getElementById('currentDate'),
    };

    this.bindEvents();
    this.updateDate();
    this.render();
  }

  /* ── Data ─────────────────────────────────────── */

  load() {
    try {
      return JSON.parse(localStorage.getItem('todos')) || [];
    } catch {
      return [];
    }
  }

  save() {
    localStorage.setItem('todos', JSON.stringify(this.todos));
  }

  /* ── Events ───────────────────────────────────── */

  bindEvents() {
    this.el.addBtn.addEventListener('click', () => this.addTodo());

    this.el.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.addTodo();
    });

    this.el.clearBtn.addEventListener('click', () => {
      this.todos = this.todos.filter(t => !t.completed);
      this.save();
      this.render();
    });

    this.el.filterBtns.forEach(btn => {
      btn.addEventListener('click', (e) => {
        this.filter = e.currentTarget.dataset.filter;
        this.el.filterBtns.forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        this.render();
      });
    });
  }

  /* ── CRUD ─────────────────────────────────────── */

  addTodo() {
    const text = this.el.input.value.trim();
    if (!text) {
      this.el.input.focus();
      return;
    }

    this.todos.unshift({
      id:        Date.now(),
      text,
      completed: false,
      priority:  this.el.priority.value,
      createdAt: new Date().toISOString(),
    });

    this.save();
    this.render();
    this.el.input.value = '';
    this.el.input.focus();
  }

  toggleTodo(id) {
    const todo = this.todos.find(t => t.id === id);
    if (todo) { todo.completed = !todo.completed; this.save(); this.render(); }
  }

  deleteTodo(id) {
    this.todos = this.todos.filter(t => t.id !== id);
    this.save();
    this.render();
  }

  editTodo(id, newText) {
    const todo = this.todos.find(t => t.id === id);
    if (todo && newText.trim()) {
      todo.text = newText.trim();
      this.save();
    }
    this.render();
  }

  /* ── Render ───────────────────────────────────── */

  getFiltered() {
    switch (this.filter) {
      case 'active':    return this.todos.filter(t => !t.completed);
      case 'completed': return this.todos.filter(t =>  t.completed);
      default:          return this.todos;
    }
  }

  render() {
    const filtered = this.getFiltered();
    const activeCount = this.todos.filter(t => !t.completed).length;
    const totalCount  = this.todos.length;

    this.el.itemCount.textContent = `${activeCount}件の未完了タスク`;
    this.el.statsText.textContent = `${totalCount}件`;

    // Clear list except the empty-state sentinel
    [...this.el.list.children].forEach(li => {
      if (li.id !== 'emptyState') li.remove();
    });

    if (filtered.length === 0) {
      this.el.emptyState.style.display = 'flex';
      return;
    }

    this.el.emptyState.style.display = 'none';
    filtered.forEach(todo => this.el.list.appendChild(this.createItem(todo)));
  }

  createItem(todo) {
    const li = document.createElement('li');
    li.className = `todo-item priority-${todo.priority}${todo.completed ? ' completed' : ''}`;
    li.draggable = true;
    li.dataset.id = String(todo.id);

    // Checkbox
    const checkbox = document.createElement('div');
    checkbox.className = `todo-checkbox${todo.completed ? ' checked' : ''}`;
    checkbox.addEventListener('click', () => this.toggleTodo(todo.id));

    // Text
    const textSpan = document.createElement('span');
    textSpan.className = 'todo-text';
    textSpan.textContent = todo.text;
    textSpan.title = 'ダブルクリックで編集';
    textSpan.addEventListener('dblclick', () => this.startEdit(li, textSpan, todo.id, todo.text));

    // Priority badge
    const badge = document.createElement('span');
    badge.className = `priority-badge priority-${todo.priority}`;
    badge.textContent = { high: '高', medium: '中', low: '低' }[todo.priority];

    // Delete button
    const delBtn = document.createElement('button');
    delBtn.className = 'delete-btn';
    delBtn.textContent = '×';
    delBtn.title = '削除';
    delBtn.addEventListener('click', () => this.deleteTodo(todo.id));

    li.append(checkbox, textSpan, badge, delBtn);

    this.bindDragEvents(li, todo.id);
    return li;
  }

  startEdit(li, textSpan, id, currentText) {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'edit-input';
    input.value = currentText;
    textSpan.replaceWith(input);
    input.focus();
    input.select();

    let saved = false;
    const finish = () => {
      if (saved) return;
      saved = true;
      this.editTodo(id, input.value);
    };

    input.addEventListener('blur', finish);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter')  { e.preventDefault(); finish(); }
      if (e.key === 'Escape') { saved = true; this.render(); }
    });
  }

  /* ── Drag & Drop ──────────────────────────────── */

  bindDragEvents(li, id) {
    li.addEventListener('dragstart', (e) => {
      this.dragSrcId = id;
      li.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
    });

    li.addEventListener('dragend', () => {
      this.dragSrcId = null;
      li.classList.remove('dragging');
      document.querySelectorAll('.todo-item').forEach(el => el.classList.remove('drag-over'));
    });

    li.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      if (this.dragSrcId !== id) li.classList.add('drag-over');
    });

    li.addEventListener('dragleave', () => {
      li.classList.remove('drag-over');
    });

    li.addEventListener('drop', (e) => {
      e.preventDefault();
      li.classList.remove('drag-over');
      if (this.dragSrcId === null || this.dragSrcId === id) return;

      const srcIdx = this.todos.findIndex(t => t.id === this.dragSrcId);
      const dstIdx = this.todos.findIndex(t => t.id === id);
      if (srcIdx === -1 || dstIdx === -1) return;

      const [moved] = this.todos.splice(srcIdx, 1);
      this.todos.splice(dstIdx, 0, moved);
      this.save();
      this.render();
    });
  }

  /* ── Utilities ────────────────────────────────── */

  updateDate() {
    this.el.currentDate.textContent = new Date().toLocaleDateString('ja-JP', {
      year: 'numeric', month: 'long', day: 'numeric', weekday: 'long',
    });
  }
}

document.addEventListener('DOMContentLoaded', () => new TodoApp());
