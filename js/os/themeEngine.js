/**
 * DawamuOS — Theme Studio Engine
 *
 * Manages:
 * - 5 curated preset themes: Obsidian Gold (default), Arctic Light, Midnight Blue, Violet Haze, Emerald Dark
 * - Light, Dark, and System appearance modes (with live prefers-color-scheme sync)
 * - Custom accent colour computation (hover, muted, border, WCAG-accessible text contrast)
 * - Live theme previews (apply temporary preview and cleanly commit or revert)
 * - Persistent storage via localStorage (both global boot key and per-student stateStore)
 */

export const THEME_STORAGE_KEY = 'dawamu_theme_studio_v1';

export const THEME_PRESETS = [
  {
    id: 'obsidian-gold',
    name: 'Obsidian Gold',
    tagline: 'Dawamu signature charcoal & brushed gold',
    defaultAppearance: 'dark',
    defaultAccent: '#C0A062',
    swatches: ['#1A1A1A', '#2B2B2B', '#C0A062'],
    dark: {
      bg: '#1A1A1A',
      bgDeep: '#141414',
      surface: '#2B2B2B',
      surfaceSoft: '#222222',
      surfaceHover: '#333333',
      windowHeader: '#232323',
      windowHeaderFocused: '#272727',
      dockBg: 'rgba(26, 26, 26, 0.92)',
      popoverBg: '#1F1F1F',
      cardBg: '#232323',
      cardTranslucent: 'rgba(31, 31, 31, 0.94)',
      inputBg: '#161616',
      text: '#FFFFFF',
      textSecondary: '#A1A1AA',
      textMuted: '#71717A',
      border: 'rgba(255, 255, 255, 0.08)',
      borderStrong: 'rgba(255, 255, 255, 0.14)',
      desktopBg: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(192, 160, 98, 0.08) 0%, transparent 58%), linear-gradient(180deg, #1E1E1E 0%, #151515 100%)'
    },
    light: {
      bg: '#F6F4EF',
      bgDeep: '#ECE8DF',
      surface: '#FFFFFF',
      surfaceSoft: '#FAF8F4',
      surfaceHover: '#EFECE4',
      windowHeader: '#EFECE4',
      windowHeaderFocused: '#F7F5EF',
      dockBg: 'rgba(250, 248, 244, 0.92)',
      popoverBg: '#FFFFFF',
      cardBg: '#FFFFFF',
      cardTranslucent: 'rgba(255, 255, 255, 0.92)',
      inputBg: '#F4F1EA',
      text: '#18181B',
      textSecondary: '#52525B',
      textMuted: '#71717A',
      border: 'rgba(24, 24, 27, 0.09)',
      borderStrong: 'rgba(24, 24, 27, 0.16)',
      desktopBg: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(192, 160, 98, 0.16) 0%, transparent 60%), linear-gradient(180deg, #F5F2EB 0%, #E9E4D8 100%)'
    }
  },
  {
    id: 'arctic-light',
    name: 'Arctic Light',
    tagline: 'Crisp porcelain daylight with Nordic blue clarity',
    defaultAppearance: 'light',
    defaultAccent: '#2563EB',
    swatches: ['#F3F6FA', '#FFFFFF', '#2563EB'],
    dark: {
      bg: '#131720',
      bgDeep: '#0E121A',
      surface: '#1F2633',
      surfaceSoft: '#19202B',
      surfaceHover: '#273040',
      windowHeader: '#1A212D',
      windowHeaderFocused: '#1E2634',
      dockBg: 'rgba(19, 23, 32, 0.92)',
      popoverBg: '#181E29',
      cardBg: '#1C222E',
      cardTranslucent: 'rgba(24, 30, 41, 0.94)',
      inputBg: '#10141D',
      text: '#F8FAFC',
      textSecondary: '#94A3B8',
      textMuted: '#64748B',
      border: 'rgba(248, 250, 252, 0.09)',
      borderStrong: 'rgba(248, 250, 252, 0.16)',
      desktopBg: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(37, 99, 235, 0.12) 0%, transparent 58%), linear-gradient(180deg, #161C27 0%, #0F131C 100%)'
    },
    light: {
      bg: '#F3F6FA',
      bgDeep: '#E7EDF5',
      surface: '#FFFFFF',
      surfaceSoft: '#F8FAFC',
      surfaceHover: '#EEF2F7',
      windowHeader: '#EEF2F7',
      windowHeaderFocused: '#F8FAFC',
      dockBg: 'rgba(255, 255, 255, 0.90)',
      popoverBg: '#FFFFFF',
      cardBg: '#FFFFFF',
      cardTranslucent: 'rgba(255, 255, 255, 0.92)',
      inputBg: '#F1F5F9',
      text: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B',
      border: 'rgba(15, 23, 42, 0.09)',
      borderStrong: 'rgba(15, 23, 42, 0.16)',
      desktopBg: 'radial-gradient(ellipse 85% 60% at 50% 0%, rgba(37, 99, 235, 0.10) 0%, transparent 60%), linear-gradient(180deg, #F5F8FC 0%, #E6ECF4 100%)'
    }
  },
  {
    id: 'midnight-blue',
    name: 'Midnight Blue',
    tagline: 'Deep ocean slate & crisp sapphire highlights',
    defaultAppearance: 'dark',
    defaultAccent: '#38BDF8',
    swatches: ['#0F172A', '#1E293B', '#38BDF8'],
    dark: {
      bg: '#0F172A',
      bgDeep: '#0B1120',
      surface: '#1E293B',
      surfaceSoft: '#162033',
      surfaceHover: '#263449',
      windowHeader: '#141E33',
      windowHeaderFocused: '#18243C',
      dockBg: 'rgba(15, 23, 42, 0.92)',
      popoverBg: '#152036',
      cardBg: '#17233A',
      cardTranslucent: 'rgba(21, 32, 54, 0.94)',
      inputBg: '#0C1324',
      text: '#F8FAFC',
      textSecondary: '#94A3B8',
      textMuted: '#64748B',
      border: 'rgba(148, 163, 184, 0.14)',
      borderStrong: 'rgba(148, 163, 184, 0.24)',
      desktopBg: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(56, 189, 248, 0.11) 0%, transparent 58%), linear-gradient(180deg, #111C33 0%, #0A101F 100%)'
    },
    light: {
      bg: '#EEF4FA',
      bgDeep: '#E2EBF5',
      surface: '#FFFFFF',
      surfaceSoft: '#F5F9FD',
      surfaceHover: '#E7F0F9',
      windowHeader: '#E7F0F9',
      windowHeaderFocused: '#F4F8FC',
      dockBg: 'rgba(248, 251, 255, 0.92)',
      popoverBg: '#FFFFFF',
      cardBg: '#FFFFFF',
      cardTranslucent: 'rgba(255, 255, 255, 0.92)',
      inputBg: '#EDF3F9',
      text: '#0F172A',
      textSecondary: '#475569',
      textMuted: '#64748B',
      border: 'rgba(15, 23, 42, 0.10)',
      borderStrong: 'rgba(15, 23, 42, 0.18)',
      desktopBg: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(14, 165, 233, 0.13) 0%, transparent 58%), linear-gradient(180deg, #F0F6FC 0%, #DFEAF5 100%)'
    }
  },
  {
    id: 'violet-haze',
    name: 'Violet Haze',
    tagline: 'Velvet indigo twilight & refined amethyst tone',
    defaultAppearance: 'dark',
    defaultAccent: '#A78BFA',
    swatches: ['#161224', '#241E3A', '#A78BFA'],
    dark: {
      bg: '#161224',
      bgDeep: '#100D1B',
      surface: '#251F3B',
      surfaceSoft: '#1D182F',
      surfaceHover: '#2E2748',
      windowHeader: '#1B162D',
      windowHeaderFocused: '#201A34',
      dockBg: 'rgba(22, 18, 36, 0.92)',
      popoverBg: '#1D1830',
      cardBg: '#201B34',
      cardTranslucent: 'rgba(30, 24, 48, 0.94)',
      inputBg: '#120E1E',
      text: '#F5F3FF',
      textSecondary: '#A8A0C4',
      textMuted: '#787096',
      border: 'rgba(196, 181, 253, 0.12)',
      borderStrong: 'rgba(196, 181, 253, 0.22)',
      desktopBg: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(167, 139, 250, 0.12) 0%, transparent 58%), linear-gradient(180deg, #1B162D 0%, #100D1B 100%)'
    },
    light: {
      bg: '#F6F4FB',
      bgDeep: '#ECE7F7',
      surface: '#FFFFFF',
      surfaceSoft: '#FAF8FD',
      surfaceHover: '#EFEBF8',
      windowHeader: '#EFEBF8',
      windowHeaderFocused: '#F8F6FC',
      dockBg: 'rgba(250, 248, 253, 0.92)',
      popoverBg: '#FFFFFF',
      cardBg: '#FFFFFF',
      cardTranslucent: 'rgba(255, 255, 255, 0.92)',
      inputBg: '#F2EEF9',
      text: '#1E1633',
      textSecondary: '#574C75',
      textMuted: '#7B7099',
      border: 'rgba(30, 22, 51, 0.10)',
      borderStrong: 'rgba(30, 22, 51, 0.18)',
      desktopBg: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(139, 92, 246, 0.13) 0%, transparent 58%), linear-gradient(180deg, #F6F3FC 0%, #EAE4F6 100%)'
    }
  },
  {
    id: 'emerald-dark',
    name: 'Emerald Dark',
    tagline: 'Calm botanical pine & crisp emerald precision',
    defaultAppearance: 'dark',
    defaultAccent: '#10B981',
    swatches: ['#0E1A16', '#192B24', '#10B981'],
    dark: {
      bg: '#0E1A16',
      bgDeep: '#0A1310',
      surface: '#1A2D26',
      surfaceSoft: '#14231D',
      surfaceHover: '#223830',
      windowHeader: '#13221C',
      windowHeaderFocused: '#172821',
      dockBg: 'rgba(14, 26, 22, 0.92)',
      popoverBg: '#14231D',
      cardBg: '#162721',
      cardTranslucent: 'rgba(20, 35, 29, 0.94)',
      inputBg: '#0B1511',
      text: '#ECFDF5',
      textSecondary: '#94B3A7',
      textMuted: '#638075',
      border: 'rgba(167, 243, 208, 0.11)',
      borderStrong: 'rgba(167, 243, 208, 0.20)',
      desktopBg: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(16, 185, 129, 0.11) 0%, transparent 58%), linear-gradient(180deg, #11201B 0%, #0A1410 100%)'
    },
    light: {
      bg: '#F2F8F5',
      bgDeep: '#E5F1EB',
      surface: '#FFFFFF',
      surfaceSoft: '#F7FBF9',
      surfaceHover: '#E9F3EE',
      windowHeader: '#E9F3EE',
      windowHeaderFocused: '#F5FAF7',
      dockBg: 'rgba(247, 251, 249, 0.92)',
      popoverBg: '#FFFFFF',
      cardBg: '#FFFFFF',
      cardTranslucent: 'rgba(255, 255, 255, 0.92)',
      inputBg: '#ECF4F0',
      text: '#0E241C',
      textSecondary: '#3F6255',
      textMuted: '#648578',
      border: 'rgba(14, 36, 28, 0.10)',
      borderStrong: 'rgba(14, 36, 28, 0.18)',
      desktopBg: 'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(16, 185, 129, 0.13) 0%, transparent 58%), linear-gradient(180deg, #F3F9F6 0%, #E3EFE9 100%)'
    }
  }
];

export const CURATED_ACCENTS = [
  { name: 'Dawamu Gold',  hex: '#C0A062' },
  { name: 'Nordic Blue',  hex: '#2563EB' },
  { name: 'Sky Sapphire', hex: '#38BDF8' },
  { name: 'Violet',       hex: '#A78BFA' },
  { name: 'Emerald',      hex: '#10B981' },
  { name: 'Amber',        hex: '#F59E0B' },
  { name: 'Rose',         hex: '#F43F5E' },
  { name: 'Teal',         hex: '#14B8A6' }
];

export const DEFAULT_THEME_CONFIG = {
  themeId: 'obsidian-gold',
  appearanceMode: 'dark', // 'dark' | 'light' | 'system'
  accentHex: '#C0A062'
};

export function normalizeHex(hex, fallback = '#C0A062') {
  const raw = String(hex || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(raw)) return raw.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(raw)) {
    return ('#' + raw[1] + raw[1] + raw[2] + raw[2] + raw[3] + raw[3]).toUpperCase();
  }
  return fallback;
}

function hexToRgb(hex) {
  const clean = normalizeHex(hex).slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16)
  };
}

function rgbToHex(r, g, b) {
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return '#' + [clamp(r), clamp(g), clamp(b)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function getAccessibleContrast(hex) {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return lum > 0.42 ? '#141414' : '#FFFFFF';
}

export function adjustAccentHover(hex, isLight) {
  const { r, g, b } = hexToRgb(hex);
  if (isLight) {
    // Slightly darker hover in light mode
    return rgbToHex(r * 0.88, g * 0.88, b * 0.88);
  }
  // Slightly lighter hover in dark mode
  return rgbToHex(r + (255 - r) * 0.16, g + (255 - g) * 0.16, b + (255 - b) * 0.16);
}

export function getSystemAppearance() {
  if (typeof window !== 'undefined' && window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return 'dark';
}

export function getThemePreset(themeId) {
  return THEME_PRESETS.find((t) => t.id === themeId) || THEME_PRESETS[0];
}

export function resolveAppearance(appearanceMode = 'dark') {
  if (appearanceMode === 'light') return 'light';
  if (appearanceMode === 'system') return getSystemAppearance();
  return 'dark';
}

export function buildResolvedTokens(config = {}) {
  const preset = getThemePreset(config.themeId || DEFAULT_THEME_CONFIG.themeId);
  const appearanceMode = ['dark', 'light', 'system'].includes(config.appearanceMode)
    ? config.appearanceMode
    : preset.defaultAppearance;
  const effectiveAppearance = resolveAppearance(appearanceMode);
  const palette = effectiveAppearance === 'light' ? preset.light : preset.dark;
  const accent = normalizeHex(config.accentHex || preset.defaultAccent, preset.defaultAccent);
  const { r, g, b } = hexToRgb(accent);
  const isLight = effectiveAppearance === 'light';

  return {
    preset,
    themeId: preset.id,
    appearanceMode,
    effectiveAppearance,
    isLight,
    accent,
    accentHover: adjustAccentHover(accent, isLight),
    accentContrast: getAccessibleContrast(accent),
    accentMuted: `rgba(${r}, ${g}, ${b}, ${isLight ? 0.12 : 0.15})`,
    accentBorder: `rgba(${r}, ${g}, ${b}, ${isLight ? 0.34 : 0.36})`,
    accentGlow: `rgba(${r}, ${g}, ${b}, ${isLight ? 0.20 : 0.26})`,
    palette
  };
}

class ThemeEngine {
  constructor() {
    this.activeConfig = this.loadStoredTheme();
    this.previewConfig = null;
    this._mediaBound = false;
    this._transitionTimer = null;
    this.listeners = new Set();
  }

  loadStoredTheme() {
    try {
      const raw = localStorage.getItem(THEME_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          ...DEFAULT_THEME_CONFIG,
          ...parsed
        };
      }
    } catch (_) {}
    return { ...DEFAULT_THEME_CONFIG };
  }

  saveStoredTheme(config) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify({
        themeId: config.themeId,
        appearanceMode: config.appearanceMode,
        accentHex: config.accentHex
      }));
    } catch (_) {}
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  notify(resolved) {
    this.listeners.forEach((fn) => {
      try { fn(resolved); } catch (_) {}
    });
  }

  bindSystemPreferenceWatcher() {
    if (this._mediaBound || typeof window === 'undefined' || !window.matchMedia) return;
    this._mediaBound = true;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    const handler = () => {
      const cfg = this.previewConfig || this.activeConfig;
      if (cfg.appearanceMode === 'system') {
        this.applyToDOM(cfg, { animate: true });
      }
    };
    if (mq.addEventListener) mq.addEventListener('change', handler);
    else if (mq.addListener) mq.addListener(handler);
  }

  applyToDOM(config, { animate = true, hasCustomWallpaper = false } = {}) {
    if (typeof document === 'undefined') return buildResolvedTokens(config);
    this.bindSystemPreferenceWatcher();

    const resolved = buildResolvedTokens(config);
    const { palette, effectiveAppearance, themeId, accent, accentHover, accentContrast, accentMuted, accentBorder, accentGlow, isLight } = resolved;

    const root = document.documentElement;
    const body = document.body;

    if (animate && body) {
      body.classList.add('dm-theme-transitioning');
      clearTimeout(this._transitionTimer);
      this._transitionTimer = setTimeout(() => {
        body.classList.remove('dm-theme-transitioning');
      }, 260);
    }

    root.setAttribute('data-theme', themeId);
    root.setAttribute('data-appearance', effectiveAppearance);
    if (body) {
      body.classList.toggle('dark-mode', !isLight);
      body.classList.toggle('light-mode', isLight);
    }

    const s = root.style;
    s.setProperty('--dm-bg', palette.bg);
    s.setProperty('--dm-bg-deep', palette.bgDeep);
    s.setProperty('--dm-surface', palette.surface);
    s.setProperty('--dm-surface-soft', palette.surfaceSoft);
    s.setProperty('--dm-surface-hover', palette.surfaceHover);
    s.setProperty('--dm-window-header', palette.windowHeader);
    s.setProperty('--dm-window-header-focused', palette.windowHeaderFocused);
    s.setProperty('--dm-dock-bg', palette.dockBg);
    s.setProperty('--dm-popover-bg', palette.popoverBg);
    s.setProperty('--dm-card-bg', palette.cardBg);
    s.setProperty('--dm-card-translucent', palette.cardTranslucent);
    s.setProperty('--dm-input-bg', palette.inputBg);
    s.setProperty('--dm-text', palette.text);
    s.setProperty('--dm-text-secondary', palette.textSecondary);
    s.setProperty('--dm-text-muted', palette.textMuted);
    s.setProperty('--dm-border', palette.border);
    s.setProperty('--dm-border-strong', palette.borderStrong);

    s.setProperty('--dm-accent', accent);
    s.setProperty('--dm-accent-hover', accentHover);
    s.setProperty('--dm-accent-contrast', accentContrast);
    s.setProperty('--dm-accent-muted', accentMuted);
    s.setProperty('--dm-accent-border', accentBorder);
    s.setProperty('--dm-accent-glow', accentGlow);

    // Sync legacy OS CSS tokens so every existing app & component updates together
    s.setProperty('--primary', accent);
    s.setProperty('--primary-dim', accentMuted);
    s.setProperty('--primary-glow', accentGlow);
    s.setProperty('--surface', palette.surfaceSoft);
    s.setProperty('--surface-low', palette.bg);
    s.setProperty('--surface-high', palette.surface);
    s.setProperty('--text', palette.text);
    s.setProperty('--text-dim', palette.textSecondary);
    s.setProperty('--text-muted', palette.textMuted);
    s.setProperty('--border', palette.border);
    s.setProperty('--border-med', palette.borderStrong);

    if (!hasCustomWallpaper) {
      s.setProperty('--desktop-bg', palette.desktopBg);
      const desktopEl = document.getElementById('desktop');
      if (desktopEl) {
        desktopEl.style.background = palette.desktopBg;
      }
    }

    this.notify(resolved);
    return resolved;
  }

  commit(config, options = {}) {
    this.previewConfig = null;
    this.activeConfig = {
      ...DEFAULT_THEME_CONFIG,
      ...this.activeConfig,
      ...config
    };
    this.saveStoredTheme(this.activeConfig);
    return this.applyToDOM(this.activeConfig, options);
  }

  preview(partialConfig, options = {}) {
    this.previewConfig = {
      ...this.activeConfig,
      ...partialConfig
    };
    return this.applyToDOM(this.previewConfig, { animate: true, ...options });
  }

  clearPreview(options = {}) {
    if (!this.previewConfig) return null;
    this.previewConfig = null;
    return this.applyToDOM(this.activeConfig, { animate: true, ...options });
  }
}

export const themeEngine = new ThemeEngine();

// Apply stored theme immediately on script load so the login screen matches the user's saved theme
if (typeof document !== 'undefined') {
  themeEngine.applyToDOM(themeEngine.activeConfig, { animate: false });
}
