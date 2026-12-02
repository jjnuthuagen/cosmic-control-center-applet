import { useEffect, useMemo, useState } from 'react';
import {
  ACCENT_PRESETS,
  AppConfig,
  createDefaultConfig,
  nightLightOverlayRgba,
} from './core/config';
import { INITIAL_SYSTEM_STATE, SystemState } from './core/systemState';
import { validateLayout } from './core/tileLayout';
import { ControlCenterPopup } from './components/ControlCenterPopup';
import { PopupPage } from './components/ControlCenterSubpages';
import { DesktopPanel } from './components/DesktopPanel';
import { SettingsWindow } from './components/SettingsWindow';

const STORAGE_KEY = 'cosmic-control-center-config-v2';

function loadConfig(): AppConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultConfig();
    const parsed = JSON.parse(raw) as Partial<AppConfig>;
    const defaults = createDefaultConfig();
    const merged: AppConfig = {
      appearance: {
        ...defaults.appearance,
        ...(parsed.appearance ?? {}),
        layout: Array.isArray(parsed.appearance?.layout)
          ? validateLayout(parsed.appearance.layout)
          : defaults.appearance.layout,
      },
      indicators: {
        ...defaults.indicators,
        ...(parsed.indicators ?? {}),
      },
      extras: {
        ...defaults.extras,
        ...(parsed.extras ?? {}),
      },
      custom: Array.isArray(parsed.custom) ? parsed.custom : defaults.custom,
    };
    return merged;
  } catch {
    return createDefaultConfig();
  }
}

export function App() {
  const [config, setConfig] = useState<AppConfig>(() => loadConfig());
  const [system, setSystem] = useState<SystemState>(INITIAL_SYSTEM_STATE);
  const [popupOpen, setPopupOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [page, setPage] = useState<PopupPage>({ kind: 'root' });
  const [toast, setToast] = useState<string | null>(null);

  const accent = useMemo(
    () =>
      ACCENT_PRESETS.find((a) => a.id === config.appearance.accentId) ??
      ACCENT_PRESETS[0],
    [config.appearance.accentId],
  );

  // Persist config changes to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  // Sync CSS custom properties for sliders & focus rings
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--cosmic-accent', accent.hex);
    root.style.setProperty('--cosmic-on-accent', accent.onAccent);
    root.style.setProperty(
      '--cosmic-accent-soft',
      system.darkMode ? accent.softDark : accent.softLight,
    );
  }, [accent, system.darkMode]);

  // Escape navigates back or closes active dialog
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (page.kind !== 'root') {
        setPage({ kind: 'root' });
      } else if (settingsOpen) {
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page.kind, settingsOpen]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2800);
  };

  const handleExecuteCustom = (index: number) => {
    const tile = config.custom[index];
    if (!tile) return;
    showToast(`${tile.name} — ran \`${tile.command.join(' ')}\``);
  };

  const handleTogglePopup = () => {
    setPopupOpen((prev) => {
      if (prev) setPage({ kind: 'root' });
      return !prev;
    });
  };

  // Subtle wallpaper dimming mapped to brightness slider (keeps UI legible)
  const wallpaperDimOpacity = Math.max(
    0,
    Math.min(0.45, ((100 - system.brightness) / 90) * 0.45),
  );

  // Realistic Night Light warm color-temperature overlay
  const nightLightTint = nightLightOverlayRgba(
    system.nightLightEnabled,
    system.nightLightTemp,
  );

  return (
    <main
      data-night-light={system.nightLightEnabled ? 'on' : 'off'}
      data-night-light-kelvin={system.nightLightTemp}
      className={`relative h-screen w-screen overflow-hidden select-none transition-colors duration-300 ${
        system.darkMode ? 'cosmic-wallpaper-dark' : 'cosmic-wallpaper-light'
      }`}
    >
      {/* Subtle diagonal glass-test stripes in bottom-right so Solid/Frosted/Outline finishes read clearly */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 cosmic-wallpaper-stripes"
      />

      {/* Simulated display brightness overlay on the wallpaper layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-black transition-opacity duration-150"
        style={{ opacity: wallpaperDimOpacity }}
      />

      {/* Subtle command execution toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl text-[13px] font-medium shadow-xl border backdrop-blur-xl ${
            system.darkMode
              ? 'bg-zinc-950/85 border-white/15 text-zinc-100'
              : 'bg-white/90 border-black/10 text-zinc-900'
          }`}
        >
          {toast}
        </div>
      )}

      {/* Control Center Settings Window */}
      {settingsOpen && (
        <SettingsWindow
          config={config}
          system={system}
          accent={accent}
          onUpdateConfig={setConfig}
          onUpdateSystem={setSystem}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Control Center Popup or Sidebar */}
      {popupOpen && (
        <ControlCenterPopup
          config={config}
          system={system}
          accent={accent}
          page={page}
          onNavigate={setPage}
          onUpdateSystem={setSystem}
          onOpenSettings={() => setSettingsOpen(true)}
          onExecuteCustom={handleExecuteCustom}
        />
      )}

      {/* Bottom COSMIC Desktop Panel */}
      <DesktopPanel
        config={config}
        system={system}
        accent={accent}
        popupOpen={popupOpen}
        settingsOpen={settingsOpen}
        onTogglePopup={handleTogglePopup}
        onToggleSettings={() => setSettingsOpen((prev) => !prev)}
      />

      {/* Full-screen warm Night Light color-temperature filter */}
      {nightLightTint && (
        <div
          aria-hidden="true"
          data-testid="night-light-overlay"
          className="pointer-events-none fixed inset-0 z-50 mix-blend-multiply transition-colors duration-200"
          style={{ backgroundColor: nightLightTint }}
        />
      )}
    </main>
  );
}

export default App;
