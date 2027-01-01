/**
 * Dawamu OS - Modern Desktop Taskbar & System Tray
 * Handles pinned applications, dynamic running window lifecycle, window states, and system tray.
 */

import { windowManager } from './windowManager.js';
import { stateStore } from './state.js';
import { launcher } from './launcher.js';
import { quickSettings } from './quickSettings.js';
import { commandPalette } from './commandPalette.js';
import { notificationCenter } from './notificationCenter.js';

const DEFAULT_PINNED_APP_IDS = ['eduguard', 'learningHub', 'classroom', 'explorer', 'browser', 'settings'];
const PINNED_STORAGE_KEY = 'dawamu_pinned_apps_v3';

class Shelf {
  constructor() {
    this.shelfEl = null;
    this.apps = [];
    this.hotzoneEl = null;
    this._hideDockTimer = null;
    this._isHoveringShelf = false;
    this._autoHideBound = false;
    this.pinnedAppIds = this.loadPinnedApps();
  }

  loadPinnedApps() {
    try {
      const saved = localStorage.getItem(PINNED_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter(id => id !== 'home');
        }
      }
    } catch (_) {}
    return [...DEFAULT_PINNED_APP_IDS];
  }

  savePinnedApps() {
    try {
      localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(this.pinnedAppIds));
    } catch (_) {}
  }

  getPinnedApps() {
    return [...this.pinnedAppIds];
  }

  isPinned(appId) {
    return this.pinnedAppIds.includes(appId);
  }

  pinApp(appId) {
    if (!appId || this.isPinned(appId)) return;
    this.pinnedAppIds.push(appId);
    this.savePinnedApps();
    this.updateTaskbarApps();
  }

  unpinApp(appId) {
    if (!appId || !this.isPinned(appId)) return;
    this.pinnedAppIds = this.pinnedAppIds.filter(id => id !== appId);
    this.savePinnedApps();
    this.updateTaskbarApps();
  }

  togglePinApp(appId) {
    if (this.isPinned(appId)) {
      this.unpinApp(appId);
    } else {
      this.pinApp(appId);
    }
  }

  init(shelfElement, appRegistry) {
    this.shelfEl = shelfElement;
    this.apps = appRegistry;

    this.render();
    this.startClock();
    this.setupBattery();
    this.setupFullscreenAutoHide();

    // Subscribe to window changes to update dynamic running tasks, active pills, and fullscreen dock auto-hide
    windowManager.subscribe(() => {
      this.updateTaskbarApps();
      this.updateAppIndicators();
      this.syncFullscreenDockState();
    });

    stateStore.subscribe(() => this.updateStatusTray());
    this.syncFullscreenDockState();
  }

  setupFullscreenAutoHide() {
    if (typeof document === 'undefined') return;

    let hotzone = document.getElementById('dock-hotzone');
    if (!hotzone) {
      hotzone = document.createElement('div');
      hotzone.id = 'dock-hotzone';
      hotzone.setAttribute('aria-hidden', 'true');
      document.body.appendChild(hotzone);
    }
    this.hotzoneEl = hotzone;

    if (this._autoHideBound) return;
    this._autoHideBound = true;

    const onBottomEdgeTrigger = () => {
      if (document.body.classList.contains('has-fullscreen-window')) {
        this.revealDock();
      }
    };

    this.hotzoneEl.addEventListener('mouseenter', onBottomEdgeTrigger);
    this.hotzoneEl.addEventListener('mousemove', onBottomEdgeTrigger, { passive: true });

    this.shelfEl?.addEventListener('mouseenter', () => {
      this._isHoveringShelf = true;
      if (document.body.classList.contains('has-fullscreen-window')) {
        this.revealDock();
      }
    });

    this.shelfEl?.addEventListener('mouseleave', () => {
      this._isHoveringShelf = false;
      if (document.body.classList.contains('has-fullscreen-window')) {
        this.scheduleHideDock(240);
      }
    });

    window.addEventListener('mousemove', (e) => {
      if (!document.body.classList.contains('has-fullscreen-window')) return;
      const distFromBottom = window.innerHeight - e.clientY;
      if (distFromBottom <= 14) {
        this.revealDock();
      } else if (document.body.classList.contains('dock-revealed')) {
        if (distFromBottom <= 82 || this._isHoveringShelf) {
          clearTimeout(this._hideDockTimer);
        } else {
          this.scheduleHideDock(220);
        }
      }
    }, { passive: true });

    window.addEventListener('wheel', (e) => {
      if (!document.body.classList.contains('has-fullscreen-window')) return;
      const distFromBottom = window.innerHeight - e.clientY;
      if (e.deltaY > 0 && distFromBottom <= 96) {
        this.revealDock();
      }
    }, { passive: true });
  }

  revealDock() {
    if (!document.body.classList.contains('has-fullscreen-window')) return;
    clearTimeout(this._hideDockTimer);
    document.body.classList.add('dock-revealed');
    this.shelfEl?.classList.add('dock-revealed');
  }

  scheduleHideDock(delay = 220) {
    clearTimeout(this._hideDockTimer);
    this._hideDockTimer = setTimeout(() => {
      if (!document.body.classList.contains('has-fullscreen-window')) return;
      const launcherOpen = document.getElementById('launcher-overlay')?.classList.contains('open');
      const qsOpen = document.getElementById('quick-settings-overlay')?.classList.contains('open');
      if (launcherOpen || qsOpen || this._isHoveringShelf) return;
      document.body.classList.remove('dock-revealed');
      this.shelfEl?.classList.remove('dock-revealed');
    }, delay);
  }

  syncFullscreenDockState() {
    if (typeof document === 'undefined') return;
    const isFullscreen = windowManager.hasFullscreenWindow();
    const wasFullscreen = document.body.classList.contains('has-fullscreen-window');

    document.body.classList.toggle('has-fullscreen-window', isFullscreen);
    this.shelfEl?.classList.toggle('dock-autohide', isFullscreen);

    if (!isFullscreen) {
      clearTimeout(this._hideDockTimer);
      document.body.classList.remove('dock-revealed');
      this.shelfEl?.classList.remove('dock-revealed');
    } else if (!wasFullscreen && isFullscreen) {
      clearTimeout(this._hideDockTimer);
      document.body.classList.remove('dock-revealed');
      this.shelfEl?.classList.remove('dock-revealed');
    }
  }

  render() {
    this.shelfEl.innerHTML = `
      <div class="flex items-center gap-2 h-full">
        <!-- Dawamu Launcher Button -->
        <button id="everything-btn" class="win-start-btn flex items-center justify-center p-1.5 cursor-pointer group" title="Applications (DawamuOS)">
          <img src="assets/dawamu-logo.png" alt="DawamuOS" class="h-5 w-auto object-contain">
        </button>

        <!-- Command Palette / Global Search Pill -->
        <button id="taskbar-search-btn" class="flex items-center gap-2 text-xs transition-all cursor-pointer" title="Global Search & Command Palette (Ctrl+K)">
          <i class="fas fa-search text-[11px]" style="color: var(--dm-accent);"></i>
          <span class="hidden sm:inline text-[11px] font-medium">Search</span>
          <span class="dm-kbd">Ctrl+K</span>
        </button>

        <div class="dock-divider w-[1px] mx-0.5"></div>

        <!-- Dynamic & Pinned Dock Apps -->
        <div id="shelf-pinned-apps" class="flex items-center gap-1.5"></div>
      </div>

      <div class="dock-divider w-[1px] mx-0.5"></div>

      <!-- Notification Centre & User Profile / System Tray -->
      <div class="flex items-center gap-1.5 h-full">
        <button id="tray-notif-btn" class="dm-tray-icon-btn" title="Notifications">
          <i class="fas fa-bell"></i>
          <span id="tray-notif-badge" class="dm-notif-dot hidden">0</span>
        </button>

        <div id="status-tray" class="flex items-center gap-2.5 cursor-pointer transition-all" title="Control Center & User Profile">
          <!-- Restriction Badge -->
          <div id="focus-mode-badge" class="hidden text-[10px] px-2 py-0.5 rounded-full font-semibold flex items-center gap-1" style="background: var(--dm-accent-muted); color: var(--dm-accent); border: 1px solid var(--dm-accent-border);">
            <i class="fas fa-lock text-[9px]"></i> Focus
          </div>

          <div class="flex items-center gap-2 text-xs" style="color: var(--dm-text-secondary);">
            <i id="tray-wifi-icon" class="fas fa-wifi text-[11px]" style="color: var(--dm-accent);"></i>
            <span id="tray-battery" class="hidden sm:flex items-center gap-1 text-[11px] font-medium">
              <i class="fas fa-battery-full text-[11px]" style="color: var(--dm-accent);"></i> 100%
            </span>
          </div>

          <!-- Stacked Time & Date -->
          <div class="flex flex-col items-end text-[10px] leading-tight pl-2" style="border-left: 1px solid var(--dm-border-strong);">
            <span id="tray-clock" class="font-semibold text-[11px] font-mono" style="color: var(--dm-text);">10:24 AM</span>
            <span id="tray-date" class="text-[9px]" style="color: var(--dm-text-secondary);">9/29/2026</span>
          </div>

          <!-- Compact Profile Initials Badge -->
          <div id="tray-user-avatar" class="w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-semibold" style="background: var(--dm-accent-muted); border: 1px solid var(--dm-accent-border); color: var(--dm-accent);">
            ST
          </div>
        </div>

        <!-- Show Desktop Pill -->
        <button id="win-show-desktop-btn" class="w-2 h-7 rounded-full transition-all ml-0.5 cursor-pointer" style="border: 1px solid var(--dm-border-strong); background: var(--dm-surface-soft);" title="Show Desktop (Minimize All)"></button>
      </div>
    `;

    this.attachEvents();
    this.updateTaskbarApps();
    this.updateStatusTray();
  }

  /**
   * Render pinned applications + open running windows (no duplicate registrations or stale icons)
   */
  updateTaskbarApps() {
    const container = this.shelfEl?.querySelector('#shelf-pinned-apps');
    if (!container) return;

    // 1. Gather all pinned apps
    const currentPinned = this.getPinnedApps();
    const taskbarAppIds = new Set(currentPinned);

    // 2. Add any running unpinned window ID
    windowManager.windows.forEach((_, id) => {
      taskbarAppIds.add(id);
    });

    // 3. Resolve app metadata
    const items = [];
    taskbarAppIds.forEach(id => {
      const registered = this.apps.find(a => a.id === id);
      const runningWin = windowManager.windows.get(id);

      if (registered) {
        items.push({
          id: registered.id,
          title: registered.title,
          icon: registered.icon,
          isPinned: currentPinned.includes(id),
          isRunning: !!runningWin,
          isFocused: windowManager.activeWindowId === id && !runningWin?.minimized,
          isMinimized: runningWin?.minimized
        });
      } else if (runningWin) {
        // App launched dynamically that wasn't in static registry
        items.push({
          id,
          title: runningWin.title || id,
          icon: runningWin.icon || '<i class="fas fa-window-maximize text-emerald-400"></i>',
          isPinned: false,
          isRunning: true,
          isFocused: windowManager.activeWindowId === id && !runningWin.minimized,
          isMinimized: runningWin.minimized
        });
      }
    });

    container.innerHTML = items.map(app => `
      <button class="app-shelf-btn relative p-2 flex items-center justify-center transition-all group cursor-pointer ${app.isRunning ? (app.isFocused ? 'dock-app-focused' : 'dock-app-running') : ''}" data-app-id="${app.id}" title="${app.title} ${app.isRunning ? (app.isFocused ? '(Active)' : '(Running)') : ''}">
        <span class="dock-tooltip">${app.title}</span>
        <span class="text-base flex items-center justify-center dock-icon-glyph">${app.icon}</span>
        <span class="win-app-pill absolute bottom-0.5 rounded-full transition-all duration-200 ${app.isRunning ? (app.isFocused ? 'w-3.5 h-[3px] opacity-100' : 'w-1.5 h-1.5 opacity-75') : 'w-1 h-1 opacity-0'}"></span>
      </button>
    `).join('');

    this.updateAppIndicators();
  }

  attachEvents() {
    const launcherBtn = this.shelfEl.querySelector('#everything-btn');
    const searchBtn   = this.shelfEl.querySelector('#taskbar-search-btn');

    const toggleStart = (e) => {
      e.stopPropagation();
      launcher.toggle();
    };

    launcherBtn?.addEventListener('click', toggleStart);
    searchBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      commandPalette.toggle();
    });

    const notifBtn = this.shelfEl.querySelector('#tray-notif-btn');
    notifBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      notificationCenter.toggle();
    });

    // Keyboard shortcut to toggle launcher
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Meta' || (e.ctrlKey && e.code === 'Space')) {
        e.preventDefault();
        launcher.toggle();
      }
    });

    const pinnedContainer = this.shelfEl.querySelector('#shelf-pinned-apps');
    pinnedContainer?.addEventListener('click', (e) => {
      const btn = e.target.closest('.app-shelf-btn');
      if (!btn) return;

      const appId = btn.dataset.appId;
      const appData = this.apps.find((a) => a.id === appId);
      const activeWin = windowManager.windows.get(appId);

      if (activeWin) {
        if (windowManager.activeWindowId === appId && !activeWin.minimized) {
          windowManager.minimizeWindow(appId);
        } else {
          windowManager.restoreWindow(appId);
        }
      } else if (appData) {
        appData.launch();
      }
    });

    const statusTray = this.shelfEl.querySelector('#status-tray');
    statusTray?.addEventListener('click', (e) => {
      e.stopPropagation();
      quickSettings.toggle();
    });

    const showDesktopBtn = this.shelfEl.querySelector('#win-show-desktop-btn');
    showDesktopBtn?.addEventListener('click', () => {
      windowManager.windows.forEach((win, id) => {
        windowManager.minimizeWindow(id);
      });
    });
  }

  updateAppIndicators() {
    const buttons = this.shelfEl?.querySelectorAll('.app-shelf-btn') || [];
    buttons.forEach((btn) => {
      const appId = btn.dataset.appId;
      const win = windowManager.windows.get(appId);
      const pill = btn.querySelector('.win-app-pill');

      btn.classList.remove('bg-white/20', 'bg-white/15', 'bg-white/10', 'bg-white/5', 'dock-app-focused', 'dock-app-running');
      if (win) {
        const isFocused = windowManager.activeWindowId === appId && !win.minimized;
        btn.classList.add(isFocused ? 'bg-white/20' : 'bg-white/10');
        btn.classList.add(isFocused ? 'dock-app-focused' : 'dock-app-running');
        if (pill) {
          pill.className = `win-app-pill absolute bottom-0.5 rounded-full transition-all duration-200 ${isFocused ? 'w-3.5 h-[3px] opacity-100' : 'w-1.5 h-1.5 opacity-75'}`;
        }
      } else {
        if (pill) {
          pill.className = 'win-app-pill absolute bottom-0.5 w-1 h-1 opacity-0 rounded-full transition-all duration-200';
        }
      }
    });
  }

  updateStatusTray() {
    const state = stateStore.getState();
    const focusBadge = this.shelfEl?.querySelector('#focus-mode-badge');
    const wifiIcon = this.shelfEl?.querySelector('#tray-wifi-icon');
    const notifBadge = this.shelfEl?.querySelector('#tray-notif-badge');
    const avatarEl = this.shelfEl?.querySelector('#tray-user-avatar');

    if (focusBadge) {
      if (state.restrictions.focusMode) {
        focusBadge.classList.remove('hidden');
      } else {
        focusBadge.classList.add('hidden');
      }
    }

    if (wifiIcon) {
      wifiIcon.className = state.systemSettings.wifiConnected
        ? 'fas fa-wifi text-[11px]'
        : 'fas fa-wifi-slash text-[11px] text-slate-500';
      wifiIcon.style.color = state.systemSettings.wifiConnected ? 'var(--dm-accent)' : '';
    }

    if (notifBadge && stateStore.getNotifications) {
      const unread = stateStore.getNotifications().filter((n) => !n.read).length;
      if (unread > 0) {
        notifBadge.textContent = unread > 9 ? '9+' : String(unread);
        notifBadge.classList.remove('hidden');
      } else {
        notifBadge.classList.add('hidden');
      }
    }

    if (avatarEl) {
      const user = state.currentUser || { name: 'Student' };
      const initials = (user.name || 'ST').split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase();
      avatarEl.textContent = initials;
    }
  }

  startClock() {
    const updateTime = () => {
      const clockEl = this.shelfEl?.querySelector('#tray-clock');
      const dateEl  = this.shelfEl?.querySelector('#tray-date');
      const now = new Date();
      if (clockEl) clockEl.textContent = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (dateEl)  dateEl.textContent  = now.toLocaleDateString([], { month: 'numeric', day: 'numeric', year: 'numeric' });
    };
    updateTime();
    setInterval(updateTime, 1000);
  }

  setupBattery() {
    const batteryEl = this.shelfEl?.querySelector('#tray-battery');
    if ('getBattery' in navigator && typeof navigator.getBattery === 'function') {
      navigator.getBattery().then((battery) => {
        const updateBatt = () => {
          const pct = Math.round(battery.level * 100);
          const charging = battery.charging ? '⚡' : '';
          if (batteryEl) {
            batteryEl.innerHTML = `<i class="fas fa-battery-${pct > 80 ? 'full' : pct > 40 ? 'half' : 'quarter'} text-xs text-emerald-400"></i> ${pct}% ${charging}`;
          }
        };
        updateBatt();
        battery.addEventListener('levelchange', updateBatt);
        battery.addEventListener('chargingchange', updateBatt);
      }).catch(() => {
        if (batteryEl) batteryEl.innerHTML = `<i class="fas fa-plug text-xs text-emerald-400"></i> AC`;
      });
    } else {
      if (batteryEl) batteryEl.innerHTML = `<i class="fas fa-plug text-xs text-emerald-400"></i> AC`;
    }
  }
}

export const shelf = new Shelf();
