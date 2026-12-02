import { useEffect, useState } from 'react';
import { BatteryLow, SlidersHorizontal, WifiOff } from 'lucide-react';
import {
  AccentPreset,
  AppConfig,
  shouldShowBatteryBadge,
  shouldShowWifiBadge,
} from '../core/config';
import { SystemState } from '../core/systemState';
import { PanelButtonGlyph } from './PanelIcons';

interface DesktopPanelProps {
  config: AppConfig;
  system: SystemState;
  accent: AccentPreset;
  popupOpen: boolean;
  settingsOpen: boolean;
  onTogglePopup: () => void;
  onToggleSettings: () => void;
}

export function DesktopPanel({
  config,
  system,
  accent,
  popupOpen,
  settingsOpen,
  onTogglePopup,
  onToggleSettings,
}: DesktopPanelProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const hours = String(now.getHours()).padStart(2, '0');
  const mins = String(now.getMinutes()).padStart(2, '0');

  const showBatteryBadge = shouldShowBatteryBadge(
    config.indicators,
    true,
    system.batteryCharging,
    system.batteryPercent,
  );

  const sinceLostSeconds =
    system.wifiLostAt !== null ? (now.getTime() - system.wifiLostAt) / 1000 : null;
  const showWifiBadge = shouldShowWifiBadge(config.indicators, sinceLostSeconds);

  const badges = (showBatteryBadge || showWifiBadge) && (
    <div
      data-testid="panel-badges"
      className="flex items-center gap-1 px-1"
      aria-label="Panel status badges"
    >
      {showBatteryBadge && (
        <span
          title={`Low battery (${system.batteryPercent}%)`}
          className="inline-flex items-center text-red-500"
        >
          <BatteryLow size={15} strokeWidth={2.2} />
        </span>
      )}
      {showWifiBadge && (
        <span
          title="Wi-Fi disconnected"
          className="inline-flex items-center text-red-500"
        >
          <WifiOff size={14} strokeWidth={2.2} />
        </span>
      )}
    </div>
  );

  const dark = system.darkMode;

  return (
    <footer
      aria-label="COSMIC desktop panel"
      className={`fixed bottom-0 inset-x-0 z-40 h-10 px-3 flex items-center justify-between border-t select-none ${
        dark
          ? 'bg-[#08080a] border-white/10 text-zinc-100'
          : 'bg-[#e9e7ee]/95 border-black/10 text-zinc-900'
      }`}
    >
      {/* Left: Settings trigger */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleSettings}
          aria-pressed={settingsOpen}
          className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-lg text-[12px] font-medium transition-colors ${
            settingsOpen
              ? 'text-zinc-950'
              : dark
                ? 'hover:bg-white/10 text-zinc-200'
                : 'hover:bg-black/8 text-zinc-800'
          }`}
          style={
            settingsOpen
              ? { backgroundColor: accent.hex, color: accent.onAccent }
              : undefined
          }
        >
          <SlidersHorizontal size={13} />
          <span>Settings</span>
        </button>
      </div>

      {/* Center: Clock */}
      <div className="absolute left-1/2 -translate-x-1/2 text-[13px] font-medium tabular-nums tracking-tight">
        {hours}:{mins}
      </div>

      {/* Right: Control Center panel button + optional badges */}
      <div className="flex items-center gap-0.5">
        {config.indicators.side === 'left' && badges}
        <button
          type="button"
          onClick={onTogglePopup}
          onContextMenu={(e) => {
            e.preventDefault();
            onToggleSettings();
          }}
          aria-expanded={popupOpen}
          aria-label="Toggle Control Center"
          title="Control Center (right-click for Settings)"
          className={`inline-flex items-center justify-center h-7 w-8 rounded-lg ${
            popupOpen
              ? dark
                ? 'bg-white/14 text-white'
                : 'bg-black/14 text-zinc-950'
              : dark
                ? 'hover:bg-white/10 text-zinc-200'
                : 'hover:bg-black/10 text-zinc-900'
          }`}
        >
          <PanelButtonGlyph icon={config.appearance.icon} size={16} />
        </button>
        {config.indicators.side === 'right' && badges}
      </div>
    </footer>
  );
}
