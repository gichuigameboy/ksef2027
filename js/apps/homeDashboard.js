/**
 * DawamuOS — Home / Dashboard
 *
 * Central landing experience designed for clarity and purpose:
 * - Personalised welcome message & live date/time
 * - Today's lesson schedule (with active/next lesson highlight)
 * - Upcoming assignments (with deadline indicators & quick toggle)
 * - Important school announcements
 * - Compact academic progress overview (real assignment + EduGuard mastery data)
 */

import { stateStore } from '../os/state.js';
import { EduGuardClient } from '../services/eduguardClient.js';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

function getGreetingPrefix() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function getEffectiveWeekday() {
  const dayIdx = new Date().getDay(); // 0 Sun .. 6 Sat
  if (dayIdx >= 1 && dayIdx <= 5) {
    return { day: WEEKDAYS[dayIdx - 1], isToday: true };
  }
  return { day: 'Monday', isToday: false };
}

function parseMinutes(hhmm = '08:00') {
  const [h, m] = String(hhmm).split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

function getDueBadge(dueDateStr) {
  if (!dueDateStr) return { text: 'No date', cls: 'dm-pill' };
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(dueDateStr);
  due.setHours(0, 0, 0, 0);
  const diff = Math.round((due - now) / 86400000);
  if (diff < 0) return { text: `Overdue ${Math.abs(diff)}d`, cls: 'dm-pill dm-pill-danger' };
  if (diff === 0) return { text: 'Due Today', cls: 'dm-pill dm-pill-warn' };
  if (diff === 1) return { text: 'Tomorrow', cls: 'dm-pill dm-pill-gold' };
  return { text: `In ${diff} days`, cls: 'dm-pill' };
}

function computeProgressSummary(state) {
  const assignments = state.assignments || [];
  const totalAsg = assignments.length;
  const doneAsg = assignments.filter((a) => a.completed).length;
  const asgPct = totalAsg > 0 ? Math.round((doneAsg / totalAsg) * 100) : 0;

  let attemptsCount = 0;
  let avgMastery = null;
  let assessedTopics = 0;
  try {
    const client = new EduGuardClient(state.currentUser || undefined);
    const history = client.getLearningHistory();
    attemptsCount = history.length;
    if (attemptsCount > 0) {
      const overview = client._computeLocalMastery().filter((t) => t.attempts_count > 0);
      assessedTopics = overview.length;
      if (assessedTopics > 0) {
        avgMastery = Math.round(overview.reduce((s, t) => s + t.mastery_score, 0) / assessedTopics);
      }
    }
  } catch (_) {}

  const focusSessions = state.focusTimerStats?.sessionsCompleted || 0;
  return { totalAsg, doneAsg, asgPct, attemptsCount, avgMastery, assessedTopics, focusSessions };
}

function renderHomeMarkup({ compact = false } = {}) {
  const state = stateStore.getState();
  const user = state.currentUser || { name: 'Student', admNo: '1001', grade: 'Form 1', role: 'student' };
  const firstName = (user.name || 'Student').split(' ')[0];

  const now = new Date();
  const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const { day: activeDay, isToday } = getEffectiveWeekday();
  const allSchedule = state.schedule || [];
  const dayLessons = allSchedule
    .filter((s) => s.day === activeDay)
    .sort((a, b) => (a.startTime || '').localeCompare(b.startTime || ''));

  const nowMins = now.getHours() * 60 + now.getMinutes();

  const upcomingAssignments = (state.assignments || [])
    .filter((a) => !a.completed)
    .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
    .slice(0, compact ? 3 : 5);

  const announcements = (state.announcements || []).slice(0, compact ? 2 : 4);
  const progress = computeProgressSummary(state);

  const destinations = [
    {
      id: 'eduguard',
      title: 'Dawamu AI',
      subtitle: 'Academic tutor & revision',
      icon: 'fas fa-wand-magic-sparkles'
    },
    {
      id: 'learningHub',
      title: 'Learning Hub',
      subtitle: 'Notes, books & past papers',
      icon: 'fas fa-book-open'
    },
    {
      id: 'classroom',
      title: 'Assignments & Schedule',
      subtitle: 'Deadlines & timetable',
      icon: 'fas fa-calendar-check'
    }
  ];

  return `
    <div class="${compact ? 'dm-home-surface' : 'p-6 md:p-8 max-w-6xl mx-auto w-full space-y-6'}">
      <!-- Top Greeting & Clock Row -->
      <div class="dm-card p-5 flex flex-col md:flex-row md:items-center justify-between gap-4" style="background: var(--dm-card-translucent);">
        <div class="space-y-1">
          <div class="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.14em]" style="color: var(--dm-accent);">
            <span>Dawamu School</span>
            <span style="color: var(--dm-text-muted);">&bull;</span>
            <span style="color: var(--dm-text-secondary);">${esc(user.grade || 'Student')} &middot; Adm ${esc(user.admNo || '—')}</span>
          </div>
          <h1 class="text-xl md:text-2xl font-semibold text-white tracking-tight">
            ${getGreetingPrefix()}, ${esc(firstName)}
          </h1>
          <p class="text-xs" style="color: var(--dm-text-secondary);">
            ${upcomingAssignments.length > 0
              ? `You have ${upcomingAssignments.length} pending assignment${upcomingAssignments.length === 1 ? '' : 's'} and ${dayLessons.length} scheduled lessons ${isToday ? 'today' : `for ${activeDay}`}.`
              : `All assignments are caught up. ${dayLessons.length} lessons scheduled ${isToday ? 'today' : `for ${activeDay}`}.`}
          </p>
        </div>

        <div class="flex flex-col items-end justify-center gap-0.5 shrink-0 text-right">
          <div class="dm-live-clock text-2xl md:text-3xl font-semibold text-white tracking-tight font-mono">${timeStr}</div>
          <div class="dm-live-date text-xs" style="color: var(--dm-text-secondary);">${dateStr}</div>
        </div>
      </div>

      <!-- Core Destinations Quick Access -->
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
        ${destinations.map((d) => `
          <button type="button" class="dm-home-launch dm-card dm-card-interactive p-4 text-left flex items-center gap-3.5" data-launch-app="${d.id}">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style="background: var(--dm-accent-muted); border: 1px solid var(--dm-accent-border); color: var(--dm-accent);">
              <i class="${d.icon} text-sm"></i>
            </div>
            <div class="min-w-0 flex-1">
              <div class="text-sm font-semibold text-white truncate">${d.title}</div>
              <div class="text-[11px] truncate" style="color: var(--dm-text-secondary);">${d.subtitle}</div>
            </div>
            <i class="fas fa-arrow-right text-[11px]" style="color: var(--dm-text-muted);"></i>
          </button>
        `).join('')}
      </div>

      <!-- Main Two-Column Content Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <!-- Left Column (7 cols): Today's Schedule + Upcoming Assignments -->
        <div class="lg:col-span-7 space-y-4">
          <!-- Today's Lesson Schedule -->
          <div class="dm-card p-5 space-y-3.5" style="background: var(--dm-card-translucent);">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <i class="fas fa-clock text-xs" style="color: var(--dm-accent);"></i>
                <h2 class="text-sm font-semibold text-white">${isToday ? "Today's Schedule" : `${activeDay} Timetable`}</h2>
                <span class="dm-pill">${activeDay}</span>
              </div>
              <button type="button" class="dm-btn-ghost text-[11px] dm-home-launch" data-launch-app="classroom" data-launch-tab="schedule">
                Full timetable <i class="fas fa-chevron-right text-[9px]"></i>
              </button>
            </div>

            ${dayLessons.length === 0 ? `
              <div class="dm-empty-state py-6 text-xs">
                No lessons scheduled for ${activeDay}. Open Schedule to add your timetable.
              </div>
            ` : `
              <div class="space-y-2">
                ${dayLessons.slice(0, compact ? 4 : 6).map((lesson) => {
                  const startM = parseMinutes(lesson.startTime);
                  const endM = parseMinutes(lesson.endTime);
                  const isCurrent = isToday && nowMins >= startM && nowMins <= endM;
                  const isNext = !isCurrent && isToday && startM > nowMins &&
                    dayLessons.find((l) => parseMinutes(l.startTime) > nowMins)?.id === lesson.id;
                  return `
                    <div class="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl" style="background: ${isCurrent ? 'var(--dm-accent-muted)' : 'var(--dm-surface-soft)'}; border: 1px solid ${isCurrent ? 'var(--dm-accent-border)' : 'var(--dm-border)'};">
                      <div class="flex items-center gap-3 min-w-0">
                        <span class="text-[11px] font-mono shrink-0" style="color: ${isCurrent ? 'var(--dm-accent)' : 'var(--dm-text-secondary)'};">
                          ${esc(lesson.startTime)} – ${esc(lesson.endTime)}
                        </span>
                        <div class="min-w-0">
                          <div class="text-xs font-semibold text-white truncate">${esc(lesson.subject)}</div>
                          <div class="text-[11px] truncate" style="color: var(--dm-text-muted);">${esc(lesson.room || 'Classroom')}${lesson.teacher ? ` &middot; ${esc(lesson.teacher)}` : ''}</div>
                        </div>
                      </div>
                      ${isCurrent
                        ? `<span class="dm-pill dm-pill-gold shrink-0">Now</span>`
                        : isNext
                        ? `<span class="dm-pill shrink-0">Next</span>`
                        : ''}
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>

          <!-- Upcoming Assignments -->
          <div class="dm-card p-5 space-y-3.5" style="background: var(--dm-card-translucent);">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <i class="fas fa-list-check text-xs" style="color: var(--dm-accent);"></i>
                <h2 class="text-sm font-semibold text-white">Upcoming Assignments</h2>
              </div>
              <button type="button" class="dm-btn-ghost text-[11px] dm-home-launch" data-launch-app="classroom" data-launch-tab="assignments">
                Manage all <i class="fas fa-chevron-right text-[9px]"></i>
              </button>
            </div>

            ${upcomingAssignments.length === 0 ? `
              <div class="dm-empty-state py-6 text-xs">
                <i class="fas fa-check-circle text-lg mb-2 block" style="color: var(--dm-accent);"></i>
                No pending assignments. You're all caught up.
              </div>
            ` : `
              <div class="space-y-2">
                ${upcomingAssignments.map((asg) => {
                  const badge = getDueBadge(asg.dueDate);
                  return `
                    <div class="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl transition-colors" style="background: var(--dm-surface-soft); border: 1px solid var(--dm-border);">
                      <div class="flex items-center gap-3 min-w-0">
                        <input type="checkbox" class="dm-home-asg-chk w-4 h-4 rounded cursor-pointer shrink-0" style="accent-color: var(--dm-accent);" data-asg-id="${esc(asg.id)}" title="Mark completed">
                        <div class="min-w-0">
                          <div class="text-xs font-medium text-white truncate">${esc(asg.title)}</div>
                          <div class="text-[11px] truncate" style="color: var(--dm-text-muted);">${esc(asg.subject)}</div>
                        </div>
                      </div>
                      <span class="${badge.cls} shrink-0">${badge.text}</span>
                    </div>
                  `;
                }).join('')}
              </div>
            `}
          </div>
        </div>

        <!-- Right Column (5 cols): Academic Progress + School Announcements -->
        <div class="lg:col-span-5 space-y-4">
          <!-- Small Academic Progress Overview -->
          <div class="dm-card p-5 space-y-4" style="background: var(--dm-card-translucent);">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <i class="fas fa-chart-simple text-xs" style="color: var(--dm-accent);"></i>
                <h2 class="text-sm font-semibold text-white">Academic Overview</h2>
              </div>
              <button type="button" class="dm-btn-ghost text-[11px] dm-home-launch" data-launch-app="eduguard">
                Diagnostics <i class="fas fa-chevron-right text-[9px]"></i>
              </button>
            </div>

            <div class="space-y-3">
              <!-- Coursework completion -->
              <div class="p-3.5 rounded-xl space-y-2" style="background: var(--dm-surface-soft); border: 1px solid var(--dm-border);">
                <div class="flex items-center justify-between text-xs">
                  <span style="color: var(--dm-text-secondary);">Assignments completed</span>
                  <span class="font-semibold text-white font-mono">${progress.doneAsg}/${progress.totalAsg} (${progress.asgPct}%)</span>
                </div>
                <div class="w-full h-1.5 rounded-full overflow-hidden" style="background: var(--dm-bg-deep);">
                  <div class="h-full rounded-full transition-all duration-300" style="width: ${progress.asgPct}%; background: var(--dm-accent);"></div>
                </div>
              </div>

              <!-- Mastery snapshot -->
              <div class="grid grid-cols-2 gap-2.5">
                <div class="p-3.5 rounded-xl" style="background: var(--dm-surface-soft); border: 1px solid var(--dm-border);">
                  <div class="text-[11px]" style="color: var(--dm-text-muted);">Diagnostic Mastery</div>
                  <div class="text-lg font-semibold text-white mt-0.5 font-mono">
                    ${progress.avgMastery !== null ? `${progress.avgMastery}%` : '—'}
                  </div>
                  <div class="text-[10px] mt-0.5" style="color: var(--dm-text-secondary);">
                    ${progress.attemptsCount > 0 ? `${progress.assessedTopics} topic${progress.assessedTopics === 1 ? '' : 's'} assessed` : 'No quiz taken yet'}
                  </div>
                </div>
                <div class="p-3.5 rounded-xl" style="background: var(--dm-surface-soft); border: 1px solid var(--dm-border);">
                  <div class="text-[11px]" style="color: var(--dm-text-muted);">Study Notes</div>
                  <div class="text-lg font-semibold text-white mt-0.5 font-mono">
                    ${(state.documents || []).length + (stateStore.getFolderFiles ? stateStore.getFolderFiles('documents').length : 0)}
                  </div>
                  <div class="text-[10px] mt-0.5" style="color: var(--dm-text-secondary);">Saved in Learning Hub</div>
                </div>
              </div>
            </div>
          </div>

          <!-- Important School Announcements -->
          <div class="dm-card p-5 space-y-3.5" style="background: var(--dm-card-translucent);">
            <div class="flex items-center justify-between">
              <div class="flex items-center gap-2">
                <i class="fas fa-bullhorn text-xs" style="color: var(--dm-accent);"></i>
                <h2 class="text-sm font-semibold text-white">School Announcements</h2>
              </div>
              <span class="dm-pill">${announcements.length} active</span>
            </div>

            ${announcements.length === 0 ? `
              <div class="dm-empty-state py-6 text-xs">No announcements at this time.</div>
            ` : `
              <div class="space-y-2.5">
                ${announcements.map((ann) => `
                  <div class="p-3.5 rounded-xl space-y-1" style="background: var(--dm-surface-soft); border: 1px solid var(--dm-border);">
                    <div class="flex items-center justify-between gap-2">
                      <span class="text-xs font-semibold text-white">${esc(ann.title)}</span>
                      <span class="text-[10px] shrink-0" style="color: var(--dm-text-muted);">${esc(ann.dateLabel || '')}</span>
                    </div>
                    <p class="text-[11px] leading-relaxed" style="color: var(--dm-text-secondary);">${esc(ann.body)}</p>
                    <div class="text-[10px] pt-0.5" style="color: var(--dm-accent);">${esc(ann.author || 'Dawamu School')}</div>
                  </div>
                `).join('')}
              </div>
            `}
          </div>
        </div>
      </div>
    </div>
  `;
}

function wireHomeEvents(containerEl, onRerender) {
  containerEl.querySelectorAll('.dm-home-launch').forEach((btn) => {
    btn.addEventListener('click', () => {
      const appId = btn.getAttribute('data-launch-app');
      const tab = btn.getAttribute('data-launch-tab');
      if (window.dawamuOS?.openApp && appId) {
        window.dawamuOS.openApp(appId, tab ? { initialTab: tab } : {});
      }
    });
  });

  containerEl.querySelectorAll('.dm-home-asg-chk').forEach((chk) => {
    chk.addEventListener('change', () => {
      const id = chk.getAttribute('data-asg-id');
      if (id) {
        stateStore.toggleAssignmentCompleted(id);
        if (window.dawamuDialogs?.toast) {
          window.dawamuDialogs.toast('Assignment updated', 'success');
        }
        if (typeof onRerender === 'function') onRerender();
      }
    });
  });
}

function startLiveClock(containerEl) {
  const tick = () => {
    const now = new Date();
    const clockEl = containerEl.querySelector('.dm-live-clock');
    const dateEl = containerEl.querySelector('.dm-live-date');
    if (clockEl) clockEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (dateEl) dateEl.textContent = now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  };
  return setInterval(tick, 15000);
}

/**
 * Full Home / Dashboard application window
 */
export function createHomeDashboardApp() {
  const root = document.createElement('div');
  root.className = 'dm-app-shell overflow-y-auto';

  const render = () => {
    root.innerHTML = renderHomeMarkup({ compact: false });
    wireHomeEvents(root, render);
  };

  const unsubscribe = stateStore.subscribe(render);
  const timerId = startLiveClock(root);

  root.__dawamuAppController = {
    onDestroy: () => {
      unsubscribe();
      clearInterval(timerId);
    }
  };

  render();
  return root;
}

/**
 * Non-blocking Home Overview mounted on the desktop canvas beside desktop icons
 */
let desktopHomeUnsub = null;
let desktopHomeTimer = null;

export function mountDesktopHomeCanvas(containerEl) {
  if (!containerEl) return;

  if (desktopHomeUnsub) desktopHomeUnsub();
  if (desktopHomeTimer) clearInterval(desktopHomeTimer);

  const render = () => {
    if (!stateStore.getCurrentStudent()) {
      containerEl.innerHTML = '';
      return;
    }
    containerEl.innerHTML = renderHomeMarkup({ compact: true });
    wireHomeEvents(containerEl, render);
  };

  desktopHomeUnsub = stateStore.subscribe(render);
  desktopHomeTimer = startLiveClock(containerEl);
  render();
}
