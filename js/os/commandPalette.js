/**
 * DawamuOS — Global Search & Command Palette (Ctrl+K / Cmd+K)
 *
 * Unified keyboard-first navigation across:
 * - Core Destinations & Applications
 * - Learning Hub Coursebooks & Set Books
 * - Student Assignments & Notes
 * - OS System Actions
 */

import { stateStore } from './state.js';
import { windowManager } from './windowManager.js';
import { BOOKS_844_CATALOG } from '../apps/books844.js';

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

class CommandPalette {
  constructor() {
    this.backdropEl = null;
    this.apps = [];
    this.query = '';
    this.selectedIndex = 0;
    this.flatResults = [];
    this._bound = false;
  }

  init(backdropEl, appRegistry) {
    this.backdropEl = backdropEl;
    this.apps = appRegistry || [];
    if (!this.backdropEl) return;

    this.renderShell();
    if (!this._bound) {
      this._bound = true;
      this.bindGlobalShortcuts();
    }
  }

  renderShell() {
    this.backdropEl.innerHTML = `
      <div class="dm-cmd-modal" role="document">
        <div class="dm-cmd-input-row">
          <i class="fas fa-search text-xs" style="color: var(--dm-accent);"></i>
          <input type="text" id="dm-cmd-input" class="dm-cmd-input" placeholder="Search apps, coursebooks, assignments, notes, or commands…" autocomplete="off">
          <span class="dm-kbd">Esc</span>
        </div>
        <div id="dm-cmd-results" class="dm-cmd-results"></div>
        <div class="dm-cmd-footer">
          <div class="flex items-center gap-3">
            <span><span class="dm-kbd">↑</span> <span class="dm-kbd">↓</span> Navigate</span>
            <span><span class="dm-kbd">↵</span> Open</span>
          </div>
          <span>DawamuOS Command Palette</span>
        </div>
      </div>
    `;

    this.backdropEl.addEventListener('click', (e) => {
      if (e.target === this.backdropEl) this.close();
    });

    const input = this.backdropEl.querySelector('#dm-cmd-input');
    input?.addEventListener('input', (e) => {
      this.query = e.target.value;
      this.selectedIndex = 0;
      this.renderResults();
    });

    input?.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (this.flatResults.length > 0) {
          this.selectedIndex = (this.selectedIndex + 1) % this.flatResults.length;
          this.highlightSelected();
        }
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (this.flatResults.length > 0) {
          this.selectedIndex = (this.selectedIndex - 1 + this.flatResults.length) % this.flatResults.length;
          this.highlightSelected();
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = this.flatResults[this.selectedIndex];
        if (chosen && typeof chosen.run === 'function') {
          this.close();
          chosen.run();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.close();
      }
    });

    const resultsEl = this.backdropEl.querySelector('#dm-cmd-results');
    resultsEl?.addEventListener('click', (e) => {
      const btn = e.target.closest('.dm-cmd-item');
      if (!btn) return;
      const idx = parseInt(btn.getAttribute('data-idx'), 10);
      const item = this.flatResults[idx];
      if (item && typeof item.run === 'function') {
        this.close();
        item.run();
      }
    });
  }

  bindGlobalShortcuts() {
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        this.toggle();
      } else if (e.key === 'Escape' && this.isOpen()) {
        this.close();
      }
    });
  }

  buildGroups(rawQuery) {
    const q = (rawQuery || '').trim().toLowerCase();
    const state = stateStore.getState();
    const user = stateStore.getCurrentStudent() || { role: 'student' };
    const isStudent = (user.role || 'student').toLowerCase() === 'student';

    const groups = [];

    // 1. Applications
    const visibleApps = this.apps.filter((a) => !(isStudent && a.id === 'registry'));
    const matchedApps = visibleApps
      .filter((a) => !q || a.title.toLowerCase().includes(q) || (a.keywords || []).some((k) => k.toLowerCase().includes(q)))
      .slice(0, q ? 8 : 5)
      .map((a) => ({
        title: a.title,
        subtitle: 'Application',
        iconHtml: a.icon,
        shortcut: a.id === 'home' ? 'Core' : (a.id === 'eduguard' ? 'AI' : ''),
        run: () => a.launch()
      }));
    if (matchedApps.length) groups.push({ label: 'Destinations & Apps', items: matchedApps });

    // 2. Learning Hub Materials (books & set books)
    if (q) {
      const matchedBooks = BOOKS_844_CATALOG
        .filter((b) =>
          b.title.toLowerCase().includes(q) ||
          b.subject.toLowerCase().includes(q) ||
          b.summary.toLowerCase().includes(q)
        )
        .slice(0, 5)
        .map((b) => ({
          title: b.title,
          subtitle: `${b.subject} · ${b.form}`,
          iconHtml: '<i class="fas fa-book-open" style="color: var(--dm-accent);"></i>',
          shortcut: 'Learning Hub',
          run: () => window.dawamuOS?.openApp('learningHub', { bookId: b.id })
        }));
      if (matchedBooks.length) groups.push({ label: 'Learning Hub', items: matchedBooks });
    }

    // 3. Assignments
    const matchedAsg = (state.assignments || [])
      .filter((asg) => !q || asg.title.toLowerCase().includes(q) || (asg.subject || '').toLowerCase().includes(q))
      .slice(0, q ? 4 : 2)
      .map((asg) => ({
        title: asg.title,
        subtitle: `${asg.subject} · Due ${asg.dueDate || 'Unscheduled'}`,
        iconHtml: `<i class="fas ${asg.completed ? 'fa-circle-check text-emerald-400' : 'fa-calendar-check'}" style="${asg.completed ? '' : 'color: var(--dm-accent);'}"></i>`,
        shortcut: asg.completed ? 'Done' : 'Pending',
        run: () => window.dawamuOS?.openApp('classroom', { initialTab: 'assignments' })
      }));
    if (matchedAsg.length) groups.push({ label: 'Assignments', items: matchedAsg });

    // 4. Quick System Commands
    const commands = [
      {
        title: 'Ask Dawamu AI a Question',
        subtitle: 'Open AI Study Assistant',
        keywords: 'ai tutor explain homework study',
        iconHtml: '<i class="fas fa-wand-magic-sparkles" style="color: var(--dm-accent);"></i>',
        shortcut: 'Dawamu AI',
        run: () => window.dawamuOS?.openApp('eduguard', { initialTab: 'tutor' })
      },
      {
        title: 'View Today’s Lesson Schedule',
        subtitle: 'Open Assignments & Schedule timetable',
        keywords: 'timetable lessons schedule calendar classes',
        iconHtml: '<i class="fas fa-clock" style="color: var(--dm-accent);"></i>',
        shortcut: 'Schedule',
        run: () => window.dawamuOS?.openApp('classroom', { initialTab: 'schedule' })
      },
      {
        title: 'Toggle Night Shift',
        subtitle: 'Warm display color temperature for evening study',
        keywords: 'night light shift display warm eyes',
        iconHtml: '<i class="fas fa-moon text-slate-300"></i>',
        shortcut: 'Display',
        run: () => {
          const cur = stateStore.getState().systemSettings.nightLight;
          stateStore.updateSettings({ nightLight: !cur });
          stateStore.applyDisplaySettings();
        }
      },
      {
        title: 'Show Desktop (Minimize All Windows)',
        subtitle: 'Return cleanly to the Home desktop canvas',
        keywords: 'minimize desktop home hide windows',
        iconHtml: '<i class="fas fa-window-minimize text-slate-300"></i>',
        shortcut: 'OS',
        run: () => {
          windowManager.windows.forEach((_, id) => windowManager.minimizeWindow(id));
        }
      },
      {
        title: 'Open Theme Studio',
        subtitle: 'Customize preset themes, appearance mode & accent colour',
        keywords: 'theme studio dark light arctic midnight violet emerald accent color',
        iconHtml: '<i class="fas fa-palette" style="color: var(--dm-accent);"></i>',
        shortcut: 'Themes',
        run: () => window.dawamuOS?.openApp('settings', { category: 'personalization' })
      },
      {
        title: 'Open System Settings',
        subtitle: 'Theme, network, display & policy controls',
        keywords: 'preferences wallpaper network account',
        iconHtml: '<i class="fas fa-sliders text-slate-300"></i>',
        shortcut: 'Settings',
        run: () => window.dawamuOS?.openApp('settings')
      }
    ].filter((cmd) => !q || cmd.title.toLowerCase().includes(q) || cmd.keywords.includes(q));

    if (commands.length) groups.push({ label: 'Quick Actions', items: commands });

    return groups;
  }

  renderResults() {
    const resultsEl = this.backdropEl?.querySelector('#dm-cmd-results');
    if (!resultsEl) return;

    const groups = this.buildGroups(this.query);
    this.flatResults = [];

    if (groups.length === 0) {
      resultsEl.innerHTML = `
        <div class="py-10 text-center text-xs" style="color: #9A9AA2;">
          No results found for "<span class="text-white">${esc(this.query)}</span>".
        </div>
      `;
      return;
    }

    let html = '';
    groups.forEach((g) => {
      html += `<div class="dm-cmd-group-label">${esc(g.label)}</div>`;
      g.items.forEach((item) => {
        const idx = this.flatResults.length;
        this.flatResults.push(item);
        const isSel = idx === this.selectedIndex;
        html += `
          <button type="button" class="dm-cmd-item ${isSel ? 'selected' : ''}" data-idx="${idx}">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs" style="background: var(--dm-surface); border: 1px solid var(--dm-border);">
                ${item.iconHtml}
              </div>
              <div class="min-w-0">
                <div class="text-xs font-medium truncate" style="color: var(--dm-text);">${esc(item.title)}</div>
                <div class="text-[11px] truncate" style="color: var(--dm-text-secondary);">${esc(item.subtitle)}</div>
              </div>
            </div>
            ${item.shortcut ? `<span class="dm-kbd shrink-0">${esc(item.shortcut)}</span>` : ''}
          </button>
        `;
      });
    });

    resultsEl.innerHTML = html;
  }

  highlightSelected() {
    const items = this.backdropEl?.querySelectorAll('.dm-cmd-item') || [];
    items.forEach((el, idx) => {
      el.classList.toggle('selected', idx === this.selectedIndex);
      if (idx === this.selectedIndex) {
        el.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  isOpen() {
    return Boolean(this.backdropEl?.classList.contains('open'));
  }

  open() {
    if (!this.backdropEl) return;
    document.getElementById('launcher-overlay')?.classList.remove('open');
    document.getElementById('quick-settings-overlay')?.classList.remove('open');
    document.getElementById('notification-center-overlay')?.classList.remove('open');

    this.query = '';
    this.selectedIndex = 0;
    const input = this.backdropEl.querySelector('#dm-cmd-input');
    if (input) input.value = '';
    this.renderResults();
    this.backdropEl.classList.add('open');
    setTimeout(() => input?.focus(), 30);
  }

  close() {
    this.backdropEl?.classList.remove('open');
  }

  toggle() {
    if (this.isOpen()) this.close();
    else this.open();
  }
}

export const commandPalette = new CommandPalette();
