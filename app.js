/* Toodoo — Minimal To‑Do (Vanilla JS)
   Features: add, edit (double‑click), toggle, delete, filter, clear completed, reorder (drag & drop), localStorage
*/

(() => {
  const STORAGE_KEY = "toodoo.tasks.v1";

  /** @typedef {{id:string,title:string,completed:boolean,order:number}} Task */

  /** @type {Task[]} */
  let tasks = load();

  const els = {
    form: document.getElementById('newTaskForm'),
    input: document.getElementById('taskInput'),
    list: document.getElementById('taskList'),
    template: document.getElementById('taskTemplate'),
    clearCompleted: document.getElementById('clearCompleted'),
    itemsLeft: document.getElementById('itemsLeft'),
    empty: document.getElementById('emptyState'),
    filters: Array.from(document.querySelectorAll('.filter'))
  };

  let currentFilter = 'all'; // 'all' | 'active' | 'completed'

  // Init render
  renderAll();

  // Add task
  els.form.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = els.input.value.trim();
    if (!title) return;
    const t = /** @type {Task} */ ({
      id: crypto.randomUUID(),
      title,
      completed: false,
      order: tasks.length ? Math.max(...tasks.map(t => t.order)) + 1 : 1,
    });
    tasks.push(t);
    els.input.value = '';
    persist();
    renderAll();
  });

  // Clear completed
  els.clearCompleted.addEventListener('click', () => {
    const before = tasks.length;
    tasks = tasks.filter(t => !t.completed);
    if (tasks.length !== before) {
      renumber();
      persist();
      renderAll();
    }
  });

  // Filters
  els.filters.forEach(btn => {
    btn.addEventListener('click', () => {
      currentFilter = btn.dataset.filter;
      els.filters.forEach(b => b.classList.toggle('is-active', b === btn));
      renderList();
    });
  });

  // Render helpers
  function renderAll(){
    renderList();
    renderCount();
    toggleEmpty();
  }

  function renderCount(){
    const left = tasks.filter(t => !t.completed).length;
    els.itemsLeft.textContent = `${left} item${left===1?'':'s'} left`;
  }

  function toggleEmpty(){
    const has = !!tasks.length;
    els.empty.classList.toggle('hidden', has);
  }

  function filtered(){
    if (currentFilter === 'active') return tasks.filter(t => !t.completed);
    if (currentFilter === 'completed') return tasks.filter(t => t.completed);
    return tasks.slice().sort((a,b) => a.order - b.order);
  }

  function renderList(){
    els.list.innerHTML = '';
    const frag = document.createDocumentFragment();
    filtered().forEach(task => {
      const li = renderItem(task);
      frag.appendChild(li);
    });
    els.list.appendChild(frag);
    attachDnd();
    toggleEmpty();
    renderCount();
  }

  function renderItem(task){
    const node = /** @type {HTMLLIElement} */ (els.template.content.firstElementChild.cloneNode(true));
    node.dataset.id = task.id;
    node.classList.toggle('completed', task.completed);

    // checkbox
    const toggle = node.querySelector('.toggle');
    toggle.checked = task.completed;
    toggle.addEventListener('change', () => {
      task.completed = toggle.checked;
      node.classList.toggle('completed', task.completed);
      persist();
      renderCount();
      // Keep current filter consistent
      if (currentFilter !== 'all') renderList();
    });

    // title + edit
    const titleEl = node.querySelector('.item__title');
    const editEl = node.querySelector('.item__edit');
    titleEl.textContent = task.title;

    // Keyboard: Enter to edit
    titleEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter'){
        e.preventDefault();
        startEdit();
      }
    });

    // Double click to edit
    titleEl.addEventListener('dblclick', startEdit);

    function startEdit(){
      editEl.value = task.title;
      titleEl.classList.add('hidden');
      editEl.classList.remove('hidden');
      editEl.focus();
      editEl.setSelectionRange(editEl.value.length, editEl.value.length);
    }

    function finishEdit(commit){
      titleEl.classList.remove('hidden');
      editEl.classList.add('hidden');
      if (commit){
        const v = editEl.value.trim();
        if (v){
          task.title = v;
          titleEl.textContent = v;
          persist();
        }
      }
    }

    editEl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') finishEdit(true);
      if (e.key === 'Escape') finishEdit(false);
    });
    editEl.addEventListener('blur', () => finishEdit(true));

    // delete
    const delBtn = node.querySelector('.item__delete');
    delBtn.addEventListener('click', () => {
      tasks = tasks.filter(t => t.id !== task.id);
      persist();
      renderList();
    });

    return node;
  }

  // Drag and drop reordering
  function attachDnd(){
    const items = els.list.querySelectorAll('.item');
    items.forEach(el => {
      el.addEventListener('dragstart', onDragStart);
      el.addEventListener('dragend', onDragEnd);
      el.addEventListener('dragover', onDragOver);
      el.addEventListener('drop', onDrop);
    });
  }

  let dragId = null;
  function onDragStart(e){
    dragId = this.dataset.id;
    this.setAttribute('aria-grabbed', 'true');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', dragId);
  }
  function onDragEnd(){
    this.removeAttribute('aria-grabbed');
    dragId = null;
  }
  function onDragOver(e){
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }
  function onDrop(e){
    e.preventDefault();
    const fromId = e.dataTransfer.getData('text/plain') || dragId;
    const toId = this.dataset.id;
    if (!fromId || !toId || fromId === toId) return;

    const fromIndex = tasks.findIndex(t => t.id === fromId);
    const toIndex = tasks.findIndex(t => t.id === toId);
    if (fromIndex < 0 || toIndex < 0) return;

    const [moved] = tasks.splice(fromIndex, 1);
    tasks.splice(toIndex, 0, moved);
    renumber();
    persist();
    renderList();
  }

  function renumber(){
    tasks.forEach((t, i) => t.order = i + 1);
  }

  // Storage
  function load(){
    try{
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((t, i) => ({
        id: String(t.id || crypto.randomUUID()),
        title: String(t.title || ""),
        completed: Boolean(t.completed),
        order: Number.isFinite(t.order) ? t.order : (i+1)
      }));
    }catch(_){ return [] }
  }

  function persist(){
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

})();