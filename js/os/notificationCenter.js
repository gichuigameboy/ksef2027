/**
 * DawamuOS — Notification Centre
 *
 * Clean, distraction-free popover surfacing real academic notifications:
 * - Approaching & overdue assignment deadlines
 * - Important school announcements
 */

import { stateStore } from './state.js';

function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

class NotificationCenter {
  constructor() {
    this.overlayEl = null;
    this._bound = false;
  }

  init(overlayEl) {
    this.overlayEl = overlayEl;
    if (!this.overlayEl) return;

    this.render();
    if (!this._bound) {
      this._bound = true;
      this.attachGlobalEvents();
      stateStore.subscribe(() => {
        if (this.overlayEl?.classList.contains('open')) {
          this.render();
        }
      });
    }
  }

  render() {
    if (!this.overlayEl) return;
    const items = stateStore.getNotifications ? stateStore.getNotifications() : [];
    const unreadCount = items.filter((n) => !n.read).length;

    this.overlayEl.innerHTML = `
      <div class="px-4 py-3.5 flex items-center justify-between" style="border-bottom: 1px solid var(--dm-border);">
        <div class="flex items-center gap-2">
          <i class="fas fa-bell text-xs" style="color: var(--dm-accent);"></i>
          <span class="text-sm font-semibold" style="color: var(--dm-text);">Notifications</span>
          ${unreadCount > 0 ? `<span class="dm-pill dm-pill-gold text-[10px]">${unreadCount} new</span>` : ''}
        </div>
        ${unreadCount > 0 ? `
          <button type="button" id="dm-notif-mark-all" class="dm-btn-ghost text-[11px] py-1 px-2" style="color: var(--dm-accent);">
            Mark all read
          </button>
        ` : ''}
      </div>

      <div class="flex-1 overflow-y-auto p-3 space-y-2">
        ${items.length === 0 ? `
          <div class="dm-empty-state py-10 text-xs space-y-1.5">
            <i class="far fa-bell-slash text-xl" style="color: var(--dm-text-muted);"></i>
            <div class="font-medium" style="color: var(--dm-text);">All caught up</div>
            <div style="color: var(--dm-text-secondary);">No pending deadline alerts or new announcements.</div>
          </div>
        ` : items.map((n) => {
          const icon = n.type === 'urgent'
            ? 'fa-circle-exclamation'
            : n.type === 'deadline'
            ? 'fa-calendar-check'
            : 'fa-bullhorn';
          const iconColor = n.type === 'urgent' ? 'color: var(--dm-danger);' : 'color: var(--dm-accent);';
          return `
            <button type="button" class="dm-notif-item w-full text-left p-3 rounded-xl transition-colors cursor-pointer flex items-start gap-3" data-notif-id="${esc(n.id)}" data-target-app="${esc(n.targetApp || 'classroom')}" style="background: ${n.read ? 'var(--dm-surface-soft)' : 'var(--dm-accent-muted)'}; border: 1px solid ${n.read ? 'var(--dm-border)' : 'var(--dm-accent-border)'};">
              <div class="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5" style="background: var(--dm-surface);">
                <i class="fas ${icon} text-[11px]" style="${iconColor}"></i>
              </div>
              <div class="min-w-0 flex-1 space-y-0.5">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-xs font-semibold truncate" style="color: ${n.read ? 'var(--dm-text-secondary)' : 'var(--dm-text)'};">${esc(n.title)}</span>
                  <span class="text-[10px] shrink-0" style="color: var(--dm-text-secondary);">${esc(n.timeLabel)}</span>
                </div>
                <p class="text-[11px] leading-snug" style="color: var(--dm-text-secondary);">${esc(n.body)}</p>
              </div>
              ${!n.read ? `<span class="w-1.5 h-1.5 rounded-full shrink-0 mt-1.5" style="background: var(--dm-accent);"></span>` : ''}
            </button>
          `;
        }).join('')}
      </div>
    `;

    this.overlayEl.querySelector('#dm-notif-mark-all')?.addEventListener('click', () => {
      stateStore.markAllNotificationsRead?.();
      this.render();
    });

    this.overlayEl.querySelectorAll('.dm-notif-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nid = btn.getAttribute('data-notif-id');
        const targetApp = btn.getAttribute('data-target-app');
        stateStore.markNotificationRead?.(nid);
        this.close();
        if (targetApp && window.dawamuOS?.openApp) {
          window.dawamuOS.openApp(targetApp);
        }
      });
    });
  }

  attachGlobalEvents() {
    document.addEventListener('click', (e) => {
      if (
        this.overlayEl &&
        !this.overlayEl.contains(e.target) &&
        !e.target.closest('#tray-notif-btn')
      ) {
        this.close();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.overlayEl?.classList.contains('open')) {
        this.close();
      }
    });
  }

  open() {
    document.getElementById('launcher-overlay')?.classList.remove('open');
    document.getElementById('quick-settings-overlay')?.classList.remove('open');
    this.render();
    this.overlayEl?.classList.add('open');
  }

  close() {
    this.overlayEl?.classList.remove('open');
  }

  toggle() {
    if (this.overlayEl?.classList.contains('open')) this.close();
    else this.open();
  }
}

export const notificationCenter = new NotificationCenter();
