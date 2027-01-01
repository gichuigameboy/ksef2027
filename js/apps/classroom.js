/**
 * DawamuOS — Assignments
 *
 * Focused academic assignment manager:
 * - Title, subject, description, due date, priority, and completion status
 * - Approaching & overdue deadline visual indicators
 * - Search, subject filter, status filter, and sorting
 */

import { stateStore } from '../os/state.js';

const KENYAN_SUBJECTS = [
  'Mathematics',
  'English',
  'Kiswahili',
  'Biology',
  'Chemistry',
  'Physics',
  'History',
  'Geography',
  'Computer Studies',
  'Business Studies',
  'Agriculture'
];

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function getDeadlineMeta(dueDateStr, completed = false) {
  if (completed) return { text: 'Completed', pill: 'dm-pill dm-pill-success', urgent: false, diff: 999 };
  if (!dueDateStr) return { text: 'No due date', pill: 'dm-pill', urgent: false, diff: 999 };
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(dueDateStr);
  due.setHours(0, 0, 0, 0);
  const diff = Math.round((due - now) / 86400000);

  if (diff < 0) return { text: `Overdue ${Math.abs(diff)}d`, pill: 'dm-pill dm-pill-danger', urgent: true, diff };
  if (diff === 0) return { text: 'Due Today', pill: 'dm-pill dm-pill-danger', urgent: true, diff };
  if (diff === 1) return { text: 'Due Tomorrow', pill: 'dm-pill dm-pill-warn', urgent: true, diff };
  if (diff <= 3) return { text: `Due in ${diff} days`, pill: 'dm-pill dm-pill-gold', urgent: true, diff };
  return { text: `Due in ${diff} days`, pill: 'dm-pill', urgent: false, diff };
}

export function createClassroomApp() {
  const container = document.createElement('div');
  container.className = 'dm-app-shell select-none';

  let currentSubject = 'All';
  let currentStatus = 'All';
  let searchQuery = '';
  let sortBy = 'due-asc';
  let isAsgFormOpen = false;

  const render = () => {
    const state = stateStore.getState();
    const assignments = state.assignments || [];

    const total = assignments.length;
    const completedCount = assignments.filter((a) => a.completed).length;
    const pendingCount = total - completedCount;
    const urgentCount = assignments.filter((a) => !a.completed && getDeadlineMeta(a.dueDate, false).urgent).length;
    const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;

    let filtered = assignments.filter((a) => {
      const matchSub = currentSubject === 'All' || a.subject === currentSubject;
      const matchStat = currentStatus === 'All' || (currentStatus === 'Pending' ? !a.completed : a.completed);
      const q = searchQuery.trim().toLowerCase();
      const matchSearch = !q ||
        (a.title && a.title.toLowerCase().includes(q)) ||
        (a.notes && a.notes.toLowerCase().includes(q)) ||
        (a.subject && a.subject.toLowerCase().includes(q));
      return matchSub && matchStat && matchSearch;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'due-asc') return (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
      if (sortBy === 'due-desc') return (b.dueDate || '').localeCompare(a.dueDate || '');
      if (sortBy === 'priority') {
        const pOrder = { high: 3, medium: 2, low: 1 };
        return (pOrder[b.priority] || 0) - (pOrder[a.priority] || 0);
      }
      if (sortBy === 'title') return (a.title || '').localeCompare(b.title || '');
      return 0;
    });

    container.innerHTML = `
      <!-- Header -->
      <header class="dm-app-header">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style="background: var(--dm-accent-muted); border: 1px solid var(--dm-accent-border); color: var(--dm-accent);">
            <i class="fas fa-list-check text-sm"></i>
          </div>
          <div>
            <h1 class="text-sm font-semibold text-white tracking-tight">Assignments</h1>
            <p class="text-[11px]" style="color: var(--dm-text-secondary);">Track coursework, deadlines, and completion progress</p>
          </div>
        </div>

        <button type="button" id="add-asg-toggle-btn" class="dm-btn-primary py-1.5 px-3.5 text-xs">
          <i class="fas fa-plus text-[10px]"></i> New Assignment
        </button>
      </header>

      <!-- Workspace Body -->
      <div class="flex-1 overflow-y-auto p-6" style="background: var(--dm-bg);">
        <div class="max-w-5xl mx-auto space-y-5">
          <!-- Compact Summary Bar -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="dm-card p-4 flex items-center justify-between">
              <div>
                <div class="text-[11px]" style="color: var(--dm-text-secondary);">Pending Tasks</div>
                <div class="text-xl font-semibold text-white font-mono mt-0.5">${pendingCount}</div>
              </div>
              <span class="dm-pill">${total} total</span>
            </div>
            <div class="dm-card p-4 flex items-center justify-between">
              <div>
                <div class="text-[11px]" style="color: var(--dm-text-secondary);">Approaching Deadlines</div>
                <div class="text-xl font-semibold font-mono mt-0.5" style="color: ${urgentCount > 0 ? 'var(--dm-warning)' : 'var(--dm-text)'};">${urgentCount}</div>
              </div>
              <span class="${urgentCount > 0 ? 'dm-pill dm-pill-warn' : 'dm-pill'}">Within 3 days</span>
            </div>
            <div class="dm-card p-4 space-y-2">
              <div class="flex items-center justify-between text-[11px]">
                <span style="color: var(--dm-text-secondary);">Completion</span>
                <span class="font-mono text-white font-semibold">${percent}%</span>
              </div>
              <div class="w-full h-1.5 rounded-full overflow-hidden" style="background: var(--dm-bg-deep);">
                <div class="h-full rounded-full transition-all duration-300" style="width: ${percent}%; background: var(--dm-accent);"></div>
              </div>
            </div>
          </div>

          <!-- Toolbar -->
          <div class="dm-card p-3.5 space-y-3">
            <div class="flex items-center justify-between flex-wrap gap-2.5 text-xs">
              <div class="relative flex-1 min-w-[200px] max-w-xs">
                <i class="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-[11px]" style="color: var(--dm-text-muted);"></i>
                <input type="text" id="asg-search" class="dm-input dm-input-icon pr-8 py-1.5 text-xs" placeholder="Search assignments…" value="${esc(searchQuery)}">
                ${searchQuery ? `<button type="button" id="clear-search-btn" class="absolute right-2.5 top-1/2 -translate-y-1/2" style="color: var(--dm-text-secondary);"><i class="fas fa-times-circle"></i></button>` : ''}
              </div>

              <div class="flex items-center flex-wrap gap-2">
                <select id="status-select" class="dm-input dm-select-inline py-1.5 px-2.5 text-xs">
                  <option value="All" ${currentStatus === 'All' ? 'selected' : ''}>All Statuses</option>
                  <option value="Pending" ${currentStatus === 'Pending' ? 'selected' : ''}>Pending (${pendingCount})</option>
                  <option value="Completed" ${currentStatus === 'Completed' ? 'selected' : ''}>Completed (${completedCount})</option>
                </select>

                <select id="sort-select" class="dm-input dm-select-inline py-1.5 px-2.5 text-xs">
                  <option value="due-asc" ${sortBy === 'due-asc' ? 'selected' : ''}>Earliest Due</option>
                  <option value="due-desc" ${sortBy === 'due-desc' ? 'selected' : ''}>Latest Due</option>
                  <option value="priority" ${sortBy === 'priority' ? 'selected' : ''}>Highest Priority</option>
                  <option value="title" ${sortBy === 'title' ? 'selected' : ''}>Title (A–Z)</option>
                </select>
              </div>
            </div>

            <!-- Subject Filter Pills -->
            <div class="flex items-center gap-1.5 overflow-x-auto pb-0.5 text-xs">
              <button type="button" class="sub-filter-btn dm-tab-btn py-1 px-2.5 text-[11px] shrink-0 ${currentSubject === 'All' ? 'active' : ''}" data-subject="All">
                All (${total})
              </button>
              ${KENYAN_SUBJECTS.map((sub) => {
                const count = assignments.filter((a) => a.subject === sub).length;
                if (count === 0 && currentSubject !== sub) return '';
                return `
                  <button type="button" class="sub-filter-btn dm-tab-btn py-1 px-2.5 text-[11px] shrink-0 ${currentSubject === sub ? 'active' : ''}" data-subject="${esc(sub)}">
                    ${esc(sub)} (${count})
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <!-- Add Assignment Form -->
          <div id="asg-form-container" class="${isAsgFormOpen ? '' : 'hidden'} dm-card p-5 space-y-4" style="border-color: var(--dm-accent-border);">
            <div class="flex items-center justify-between pb-2" style="border-bottom: 1px solid var(--dm-border);">
              <h3 class="text-sm font-semibold text-white">New Assignment</h3>
              <button type="button" id="close-form-btn" class="dm-btn-ghost p-1"><i class="fas fa-times"></i></button>
            </div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label class="block mb-1 font-medium" style="color: var(--dm-text-secondary);">Title <span style="color: var(--dm-danger);">*</span></label>
                <input type="text" id="new-asg-title" class="dm-input text-xs" placeholder="e.g. Form 4 Calculus Problem Set">
              </div>
              <div>
                <label class="block mb-1 font-medium" style="color: var(--dm-text-secondary);">Subject</label>
                <select id="new-asg-subject" class="dm-input text-xs">
                  ${KENYAN_SUBJECTS.map((sub) => `<option value="${esc(sub)}">${esc(sub)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block mb-1 font-medium" style="color: var(--dm-text-secondary);">Due Date</label>
                <input type="date" id="new-asg-date" class="dm-input text-xs" value="${new Date(Date.now() + 86400000).toISOString().split('T')[0]}">
              </div>
              <div>
                <label class="block mb-1 font-medium" style="color: var(--dm-text-secondary);">Priority</label>
                <select id="new-asg-priority" class="dm-input text-xs">
                  <option value="low">Low</option>
                  <option value="medium" selected>Medium</option>
                  <option value="high">High</option>
                </select>
              </div>
            </div>
            <div class="text-xs">
              <label class="block mb-1 font-medium" style="color: var(--dm-text-secondary);">Description / Instructions</label>
              <textarea id="new-asg-notes" rows="2" class="dm-input text-xs resize-none" placeholder="Key exercises, page references, or submission notes…"></textarea>
            </div>
            <div class="flex justify-end gap-2">
              <button type="button" id="cancel-asg-btn" class="dm-btn-secondary">Cancel</button>
              <button type="button" id="save-asg-btn" class="dm-btn-primary">Save Assignment</button>
            </div>
          </div>

          <!-- Assignments List -->
          <div class="space-y-2.5">
            ${filtered.length === 0 ? `
              <div class="dm-empty-state space-y-2">
                <i class="fas fa-clipboard-check text-2xl" style="color: var(--dm-text-muted);"></i>
                <div class="text-sm font-semibold text-white">No assignments match your filters</div>
                <p class="text-xs" style="color: var(--dm-text-secondary);">Add a new assignment or reset your search filters.</p>
              </div>
            ` : filtered.map((asg) => {
              const dl = getDeadlineMeta(asg.dueDate, asg.completed);
              return `
                <div class="asg-card dm-card p-4 flex items-start justify-between gap-4" style="${dl.urgent && !asg.completed ? 'border-color: var(--dm-accent-border);' : ''} ${asg.completed ? 'opacity: 0.72;' : ''}">
                  <div class="flex items-start gap-3.5 flex-1 min-w-0">
                    <input type="checkbox" class="asg-chk w-4 h-4 mt-1 cursor-pointer rounded shrink-0" style="accent-color: var(--dm-accent);" data-id="${esc(asg.id)}" ${asg.completed ? 'checked' : ''} title="Toggle completion">
                    <div class="flex-1 min-w-0 space-y-1.5">
                      <div class="flex items-center flex-wrap gap-2">
                        <span class="text-sm font-semibold ${asg.completed ? 'line-through text-slate-400' : 'text-white'}">${esc(asg.title)}</span>
                        <span class="dm-pill dm-pill-gold text-[10px]">${esc(asg.subject)}</span>
                        <span class="${dl.pill} text-[10px]">${dl.text}</span>
                        ${asg.priority === 'high' && !asg.completed ? `<span class="dm-pill dm-pill-danger text-[10px]">High Priority</span>` : ''}
                      </div>
                      ${asg.notes ? `<p class="text-xs leading-relaxed" style="color: var(--dm-text-secondary);">${esc(asg.notes)}</p>` : ''}
                      <div class="flex items-center flex-wrap gap-4 text-[11px]" style="color: var(--dm-text-muted);">
                        <span><i class="far fa-calendar mr-1"></i>Due ${esc(asg.dueDate || 'Unscheduled')}</span>
                        <span>Status: <strong style="color: ${asg.completed ? 'var(--dm-success)' : 'var(--dm-text)'};">${asg.completed ? 'Completed' : 'In Progress'}</strong></span>
                      </div>
                    </div>
                  </div>
                  <button type="button" class="asg-del-btn dm-btn-ghost p-2 hover:text-rose-400" data-id="${esc(asg.id)}" data-title="${encodeURIComponent(asg.title)}" title="Delete assignment">
                    <i class="fas fa-trash-can text-xs"></i>
                  </button>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    `;

    attachEvents();
  };

  const attachEvents = () => {
    container.querySelectorAll('.sub-filter-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentSubject = btn.dataset.subject;
        render();
      });
    });

    const searchInput = container.querySelector('#asg-search');
    searchInput?.addEventListener('input', (e) => {
      const pos = e.target.selectionStart || e.target.value.length;
      searchQuery = e.target.value;
      render();
      const reInput = container.querySelector('#asg-search');
      if (reInput) {
        reInput.focus();
        try { reInput.setSelectionRange(pos, pos); } catch (_) {}
      }
    });

    container.querySelector('#clear-search-btn')?.addEventListener('click', () => {
      searchQuery = '';
      render();
    });

    container.querySelector('#status-select')?.addEventListener('change', (e) => {
      currentStatus = e.target.value;
      render();
    });

    container.querySelector('#sort-select')?.addEventListener('change', (e) => {
      sortBy = e.target.value;
      render();
    });

    container.querySelectorAll('.asg-chk').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const id = e.target.dataset.id;
        stateStore.toggleAssignmentCompleted(id);
        const item = (stateStore.getState().assignments || []).find((a) => a.id === id);
        if (window.dawamuDialogs?.toast) {
          window.dawamuDialogs.toast(item && item.completed ? 'Assignment completed' : 'Marked as pending', item && item.completed ? 'success' : 'info');
        }
        render();
      });
    });

    container.querySelectorAll('.asg-del-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const title = decodeURIComponent(btn.dataset.title || 'this assignment');
        if (window.dawamuDialogs?.confirm) {
          const ok = await window.dawamuDialogs.confirm({
            title: 'Delete Assignment',
            message: `Delete "${title}"?`,
            confirmText: 'Delete',
            danger: true
          });
          if (!ok) return;
        }
        stateStore.deleteAssignment(id);
        render();
      });
    });

    container.querySelector('#add-asg-toggle-btn')?.addEventListener('click', () => {
      isAsgFormOpen = !isAsgFormOpen;
      render();
    });
    container.querySelector('#close-form-btn')?.addEventListener('click', () => {
      isAsgFormOpen = false;
      render();
    });
    container.querySelector('#cancel-asg-btn')?.addEventListener('click', () => {
      isAsgFormOpen = false;
      render();
    });
    container.querySelector('#save-asg-btn')?.addEventListener('click', () => {
      const titleInput = container.querySelector('#new-asg-title');
      const title = titleInput ? titleInput.value.trim() : '';
      if (!title) {
        if (window.dawamuDialogs?.toast) window.dawamuDialogs.toast('Please enter an assignment title.', 'warning');
        titleInput?.focus();
        return;
      }
      stateStore.addAssignment({
        title,
        subject: container.querySelector('#new-asg-subject')?.value || 'Mathematics',
        dueDate: container.querySelector('#new-asg-date')?.value || new Date().toISOString().split('T')[0],
        priority: container.querySelector('#new-asg-priority')?.value || 'medium',
        notes: container.querySelector('#new-asg-notes')?.value.trim() || ''
      });
      isAsgFormOpen = false;
      if (window.dawamuDialogs?.toast) window.dawamuDialogs.toast(`Added "${title}"`, 'success');
      render();
    });
  };

  render();
  return container;
}
