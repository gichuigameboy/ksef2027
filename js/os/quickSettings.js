/**
 * DawamuOS - Quick Settings Popover Menu
 * Real-time hardware toggles (Network, Bluetooth, Night Light, Curfew Lock),
 * interactive display brightness and audio volume sliders, and power controls.
 */

import { stateStore } from './state.js';

class QuickSettings {
  constructor() {
    this.overlayEl = null;
    this.openAdmin = null;
  }

  init(overlayElement, openAdminCallback) {
    this.overlayEl = overlayElement;
    this.openAdmin = openAdminCallback;

    this.render();
    this.attachEvents();

    stateStore.subscribe(() => this.updateUI());
  }

  render() {
    const state = stateStore.getState();
    const settings = state.systemSettings;
    const currentUser = state.currentUser || { name: 'Brian Ochieng', admNo: '1001', grade: 'Form 1' };
    const isDesktopNative = window.electronAPI && window.electronAPI.isElectron;
    const initials = currentUser.name
      ? currentUser.name.split(' ').map((n) => n[0]).join('').substring(0, 2).toUpperCase()
      : 'ST';

    this.overlayEl.innerHTML = `
      <div class="flex items-center justify-between pb-3" style="border-bottom: 1px solid var(--dm-border);">
        <div class="flex items-center gap-3 cursor-pointer" id="qs-user-header" title="Open Account Settings">
          <div class="w-10 h-10 rounded-xl flex items-center justify-center font-semibold text-sm" style="background: var(--dm-accent-muted); border: 1px solid var(--dm-accent-border); color: var(--dm-accent);">
            ${initials}
          </div>
          <div>
            <div class="font-semibold text-sm flex items-center gap-1.5" style="color: var(--dm-text);">
              <span>${currentUser.name || 'Student Account'}</span>
              <span class="dm-pill dm-pill-gold text-[9px] uppercase">${currentUser.role || 'student'}</span>
            </div>
            <div class="text-[11px]" style="color: var(--dm-text-secondary);">Adm ${currentUser.admNo || '1001'} &bull; ${currentUser.grade || 'Student'}</div>
          </div>
        </div>

        <button id="qs-admin-btn" class="dm-btn-secondary py-1.5 px-2.5 text-[11px]" title="Parental & District Policy">
          <i class="fas fa-shield-halved text-xs" style="color: var(--dm-accent);"></i>
          <span>Policy</span>
        </button>
      </div>

      <!-- Quick Profile Actions -->
      <div class="grid grid-cols-2 gap-2">
        <button id="qs-account-settings-btn" class="dm-btn-secondary py-2 px-3 text-[11px] justify-start">
          <i class="fas fa-user-gear text-xs" style="color: var(--dm-accent);"></i>
          <span>Profile &amp; Settings</span>
        </button>
        <button id="qs-theme-studio-btn" class="dm-btn-secondary py-2 px-3 text-[11px] justify-start">
          <i class="fas fa-palette text-xs" style="color: var(--dm-accent);"></i>
          <span>Theme Studio</span>
        </button>
      </div>

      <!-- Quick Toggles Grid -->
      <div class="grid grid-cols-2 gap-2">
        <button id="toggle-wifi" class="qs-tile flex items-center gap-2.5 p-2.5 rounded-xl transition-all cursor-pointer" style="background: ${settings.wifiConnected ? 'var(--dm-accent-muted)' : 'var(--dm-surface-soft)'}; border: 1px solid ${settings.wifiConnected ? 'var(--dm-accent-border)' : 'var(--dm-border)'};">
          <div id="toggle-wifi-icon-box" class="w-8 h-8 rounded-lg flex items-center justify-center text-xs" style="background: ${settings.wifiConnected ? 'var(--dm-accent)' : 'var(--dm-surface)'}; color: ${settings.wifiConnected ? 'var(--dm-accent-contrast)' : 'var(--dm-text-muted)'};">
            <i id="toggle-wifi-icon" class="fas ${settings.wifiConnected ? 'fa-wifi' : 'fa-wifi-slash'}"></i>
          </div>
          <div class="text-left">
            <div class="text-xs font-semibold leading-tight" style="color: var(--dm-text);">Wi-Fi</div>
            <div id="toggle-wifi-sub" class="text-[10px]" style="color: var(--dm-text-secondary);">${settings.wifiConnected ? (navigator.onLine ? 'Connected' : 'Offline') : 'Disabled'}</div>
          </div>
        </button>

        <button id="toggle-bt" class="qs-tile flex items-center gap-2.5 p-2.5 rounded-xl transition-all cursor-pointer" style="background: ${settings.bluetoothConnected ? 'var(--dm-accent-muted)' : 'var(--dm-surface-soft)'}; border: 1px solid ${settings.bluetoothConnected ? 'var(--dm-accent-border)' : 'var(--dm-border)'};">
          <div id="toggle-bt-icon-box" class="w-8 h-8 rounded-lg flex items-center justify-center text-xs" style="background: ${settings.bluetoothConnected ? 'var(--dm-accent)' : 'var(--dm-surface)'}; color: ${settings.bluetoothConnected ? 'var(--dm-accent-contrast)' : 'var(--dm-text-muted)'};">
            <i class="fab fa-bluetooth-b"></i>
          </div>
          <div class="text-left">
            <div class="text-xs font-semibold leading-tight" style="color: var(--dm-text);">Bluetooth</div>
            <div id="toggle-bt-sub" class="text-[10px]" style="color: var(--dm-text-secondary);">${settings.bluetoothConnected ? 'On' : 'Off'}</div>
          </div>
        </button>

        <button id="toggle-night" class="qs-tile flex items-center gap-2.5 p-2.5 rounded-xl transition-all cursor-pointer" style="background: ${settings.nightLight ? 'var(--dm-accent-muted)' : 'var(--dm-surface-soft)'}; border: 1px solid ${settings.nightLight ? 'var(--dm-accent-border)' : 'var(--dm-border)'};">
          <div id="toggle-night-icon-box" class="w-8 h-8 rounded-lg flex items-center justify-center text-xs" style="background: ${settings.nightLight ? 'var(--dm-accent)' : 'var(--dm-surface)'}; color: ${settings.nightLight ? 'var(--dm-accent-contrast)' : 'var(--dm-text-muted)'};">
            <i class="fas fa-moon"></i>
          </div>
          <div class="text-left">
            <div class="text-xs font-semibold leading-tight" style="color: var(--dm-text);">Night Shift</div>
            <div id="toggle-night-sub" class="text-[10px]" style="color: var(--dm-text-secondary);">${settings.nightLight ? 'Warm' : 'Off'}</div>
          </div>
        </button>

        <button id="lock-screen-btn" class="qs-tile flex items-center gap-2.5 p-2.5 rounded-xl transition-all cursor-pointer" style="background: var(--dm-surface-soft); border: 1px solid var(--dm-border);">
          <div class="w-8 h-8 rounded-lg flex items-center justify-center text-xs" style="background: rgba(248,113,113,0.14); color: var(--dm-danger);">
            <i class="fas fa-lock"></i>
          </div>
          <div class="text-left">
            <div class="text-xs font-semibold leading-tight" style="color: var(--dm-text);">Lock Screen</div>
            <div class="text-[10px]" style="color: var(--dm-text-secondary);">Curfew Shield</div>
          </div>
        </button>
      </div>

      <!-- Audio & Brightness Sliders -->
      <div class="space-y-2.5 pt-2" style="border-top: 1px solid var(--dm-border);">
        <div class="p-2.5 rounded-xl space-y-1.5" style="background: var(--dm-surface-soft); border: 1px solid var(--dm-border);">
          <div class="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider px-1" style="color: var(--dm-text-secondary);">
            <span>Sound</span>
            <span id="qs-volume-label" class="font-mono" style="color: var(--dm-accent);">${settings.volume}%</span>
          </div>
          <div class="flex items-center gap-2.5 text-xs px-1">
            <i class="fas fa-volume-up w-4 text-center" style="color: var(--dm-accent);"></i>
            <input type="range" id="volume-slider" min="0" max="100" value="${settings.volume}" class="w-full cursor-pointer h-1.5 rounded-lg" style="accent-color: var(--dm-accent);">
          </div>
        </div>

        <div class="p-2.5 rounded-xl space-y-1.5" style="background: var(--dm-surface-soft); border: 1px solid var(--dm-border);">
          <div class="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider px-1" style="color: var(--dm-text-secondary);">
            <span>Display</span>
            <span id="qs-brightness-label" class="font-mono" style="color: var(--dm-accent);">${settings.brightness}%</span>
          </div>
          <div class="flex items-center gap-2.5 text-xs px-1">
            <i class="fas fa-sun w-4 text-center" style="color: var(--dm-accent);"></i>
            <input type="range" id="brightness-slider" min="20" max="100" value="${settings.brightness}" class="w-full cursor-pointer h-1.5 rounded-lg" style="accent-color: var(--dm-accent);">
          </div>
        </div>
      </div>

      <!-- Power & Session Controls -->
      <div class="grid grid-cols-3 gap-2 pt-2.5" style="border-top: 1px solid var(--dm-border);">
        <button id="qs-signout-btn" class="dm-btn-secondary py-2 px-2 flex-col gap-1" title="Sign Out">
          <i class="fas fa-sign-out-alt text-xs" style="color: var(--dm-accent);"></i>
          <span class="text-[10px]">Sign Out</span>
        </button>
        <button id="qs-reboot-btn" class="dm-btn-secondary py-2 px-2 flex-col gap-1" title="Restart OS">
          <i class="fas fa-redo text-xs" style="color: var(--dm-text-secondary);"></i>
          <span class="text-[10px]">Restart</span>
        </button>
        <button id="qs-shutdown-btn" class="dm-btn-secondary py-2 px-2 flex-col gap-1" style="border-color: rgba(248,113,113,0.3); color: var(--dm-danger);" title="Shut Down OS">
          <i class="fas fa-power-off text-xs"></i>
          <span class="text-[10px]">Power Off</span>
        </button>
      </div>
    `;

    this.bindSliders();
  }

  bindSliders() {
    const volumeSlider = this.overlayEl.querySelector('#volume-slider');
    if (volumeSlider) {
      volumeSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        const lbl = this.overlayEl.querySelector('#qs-volume-label');
        if (lbl) lbl.textContent = `${val}%`;
        stateStore.updateSettings({ volume: val });
      });
    }

    const brightnessSlider = this.overlayEl.querySelector('#brightness-slider');
    if (brightnessSlider) {
      brightnessSlider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        const lbl = this.overlayEl.querySelector('#qs-brightness-label');
        if (lbl) lbl.textContent = `${val}%`;
        stateStore.updateSettings({ brightness: val });
        stateStore.applyDisplaySettings();
      });
    }
  }

  attachEvents() {
    this.overlayEl.addEventListener('click', async (e) => {
      const adminBtn = e.target.closest('#qs-admin-btn');
      if (adminBtn) {
        this.close();
        if (this.openAdmin) this.openAdmin();
        return;
      }

      const accBtn = e.target.closest('#qs-account-settings-btn, #qs-user-header');
      if (accBtn) {
        this.close();
        window.dawamuOS?.openApp('settings', { category: 'accounts' });
        return;
      }

      const themeBtn = e.target.closest('#qs-theme-studio-btn');
      if (themeBtn) {
        this.close();
        window.dawamuOS?.openApp('settings', { category: 'personalization' });
        return;
      }

      const lockBtn = e.target.closest('#lock-screen-btn');
      if (lockBtn) {
        this.close();
        const curfewOverlay = document.getElementById('curfew-lockout-screen');
        if (curfewOverlay) curfewOverlay.classList.add('active');
        return;
      }

      const signOutBtn = e.target.closest('#qs-signout-btn');
      if (signOutBtn) {
        this.close();
        if (window.dawamuDialogs?.confirm) {
          const ok = await window.dawamuDialogs.confirm({
            title: 'Sign Out Student',
            message: 'Are you sure you want to sign out?',
            confirmText: 'Sign Out'
          });
          if (!ok) return;
        }
        if (window.dawamuPower) window.dawamuPower.signOut();
        return;
      }

      const rebootBtn = e.target.closest('#qs-reboot-btn');
      if (rebootBtn) {
        this.close();
        if (window.dawamuDialogs?.confirm) {
          const ok = await window.dawamuDialogs.confirm({
            title: 'Restart DawamuOS',
            message: 'Are you sure you want to restart the operating system?',
            confirmText: 'Restart'
          });
          if (!ok) return;
        }
        if (window.dawamuPower) window.dawamuPower.reboot();
        return;
      }

      const shutdownBtn = e.target.closest('#qs-shutdown-btn');
      if (shutdownBtn) {
        this.close();
        if (window.dawamuDialogs?.confirm) {
          const ok = await window.dawamuDialogs.confirm({
            title: 'Shut Down DawamuOS',
            message: 'Are you sure you want to shut down the computer?',
            confirmText: 'Shut Down',
            danger: true
          });
          if (!ok) return;
        }
        if (window.dawamuPower) window.dawamuPower.shutdown();
        return;
      }

      const wifiBtn = e.target.closest('#toggle-wifi');
      if (wifiBtn) {
        const current = stateStore.getState().systemSettings.wifiConnected;
        stateStore.updateSettings({ wifiConnected: !current });
        return;
      }

      const btBtn = e.target.closest('#toggle-bt');
      if (btBtn) {
        const current = stateStore.getState().systemSettings.bluetoothConnected;
        stateStore.updateSettings({ bluetoothConnected: !current });
        return;
      }

      const nightBtn = e.target.closest('#toggle-night');
      if (nightBtn) {
        const current = stateStore.getState().systemSettings.nightLight;
        stateStore.updateSettings({ nightLight: !current });
        stateStore.applyDisplaySettings();
        return;
      }
    });

    document.addEventListener('click', (e) => {
      if (!this.overlayEl.contains(e.target) && !e.target.closest('#status-tray')) {
        this.close();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.overlayEl.classList.contains('open')) {
        this.close();
      }
    });
  }

  updateUI() {
    if (!this.overlayEl) return;
    this.render();
  }

  close() {
    this.overlayEl.classList.remove('open');
  }

  toggle() {
    if (this.overlayEl.classList.contains('open')) {
      this.close();
    } else {
      document.getElementById('launcher-overlay')?.classList.remove('open');
      document.getElementById('notification-center-overlay')?.classList.remove('open');
      this.updateUI();
      this.overlayEl.classList.add('open');
    }
  }
}

export const quickSettings = new QuickSettings();
