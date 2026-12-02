import React from 'react';
import {
  Bluetooth,
  Music,
  Pause,
  Play,
  Shield,
  SkipBack,
  SkipForward,
  Wifi,
} from 'lucide-react';
import {
  AccentPreset,
  AppConfig,
  BUILTIN_DNS_PROVIDERS,
  TileFinish,
  TileStyle,
  matchDnsProvider,
  tileDisplayName,
} from '../core/config';
import {
  KeyboardLevel,
  SystemState,
  keyboardLevelLabel,
  powerProfileLabel,
} from '../core/systemState';
import {
  Instance,
  TileKey,
  gridRowCount,
  shapeColumns,
  shapeRows,
} from '../core/tileLayout';
import { ControlCenterSubpages, PopupPage } from './ControlCenterSubpages';
import { BuiltinTileIcon, CustomTileIcon } from './PanelIcons';

interface ControlCenterPopupProps {
  config: AppConfig;
  system: SystemState;
  accent: AccentPreset;
  page: PopupPage;
  onNavigate: (page: PopupPage) => void;
  onUpdateSystem: (updater: (prev: SystemState) => SystemState) => void;
  onOpenSettings: () => void;
  onExecuteCustom: (index: number) => void;
}

export function getTileSurfaceStyle(
  dark: boolean,
  finish: TileFinish,
  style: TileStyle,
  active: boolean,
  accent: AccentPreset,
): React.CSSProperties {
  const signalled = active && style !== 'low';
  if (signalled && style === 'high') {
    return {
      backgroundColor: accent.hex,
      color: accent.onAccent,
      border: '1px solid transparent',
    };
  }

  if (finish === 'outline') {
    return {
      backgroundColor: 'transparent',
      color: dark ? '#f4f4f6' : '#18181b',
      border: dark
        ? '1px solid rgba(255, 255, 255, 0.16)'
        : '1px solid rgba(24, 24, 27, 0.18)',
    };
  }

  if (finish === 'solid') {
    return {
      backgroundColor: dark ? 'rgba(11, 11, 13, 0.92)' : 'rgba(232, 230, 236, 0.94)',
      color: dark ? '#f4f4f6' : '#18181b',
      border: dark
        ? '1px solid rgba(255, 255, 255, 0.06)'
        : '1px solid rgba(24, 24, 27, 0.08)',
    };
  }

  // frosted (default)
  return {
    backgroundColor: dark ? 'rgba(8, 8, 10, 0.56)' : 'rgba(255, 255, 255, 0.52)',
    color: dark ? '#f4f4f6' : '#18181b',
    border: dark
      ? '1px solid rgba(255, 255, 255, 0.06)'
      : '1px solid rgba(255, 255, 255, 0.45)',
  };
}

export function getIconBaseStyle(
  dark: boolean,
  style: TileStyle,
  active: boolean,
  accent: AccentPreset,
): React.CSSProperties | undefined {
  if (style !== 'medium') return undefined;
  if (active) {
    return {
      backgroundColor: dark ? accent.softDark : accent.softLight,
      color: dark ? '#f8f8fa' : '#111113',
    };
  }
  return {
    backgroundColor: dark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(0, 0, 0, 0.09)',
    color: dark ? '#d4d4d8' : '#27272a',
  };
}

export function ControlCenterPopup({
  config,
  system,
  accent,
  page,
  onNavigate,
  onUpdateSystem,
  onOpenSettings,
  onExecuteCustom,
}: ControlCenterPopupProps) {
  const dark = system.darkMode;
  const { style, finish, sidebar, sidebarSide, tooltips, layout } = config.appearance;

  const popupSurfaceStyle: React.CSSProperties = {
    backgroundColor: dark
      ? finish === 'solid'
        ? 'rgba(22, 22, 26, 0.95)'
        : 'rgba(20, 20, 24, 0.78)'
      : finish === 'solid'
        ? 'rgba(235, 233, 239, 0.96)'
        : 'rgba(234, 231, 239, 0.86)',
    backdropFilter: 'blur(26px) saturate(145%)',
    WebkitBackdropFilter: 'blur(26px) saturate(145%)',
    border: dark
      ? '1px solid rgba(255, 255, 255, 0.11)'
      : '1px solid rgba(255, 255, 255, 0.65)',
    color: dark ? '#f4f4f6' : '#18181b',
  };

  const connectedVpn = system.vpnProfiles.find((p) => p.connected);
  const connectedBtCount = system.bluetoothDevices.filter((d) => d.connected).length;
  const activeDns = matchDnsProvider(BUILTIN_DNS_PROVIDERS, system.dnsServers);
  const dnsLabel = activeDns
    ? activeDns.name
    : system.dnsServers[0] ?? 'Automatic';
  const wifiActive = system.wifiEnabled && !system.airplaneMode && Boolean(system.wifiConnectedSsid);

  const totalRows = Math.max(1, gridRowCount(layout));

  const renderTileContent = (inst: Instance) => {
    const colSpan = shapeColumns(inst.shape);
    const rowSpan = shapeRows(inst.shape);
    const gridStyle: React.CSSProperties = {
      gridColumn: `${inst.col + 1} / span ${colSpan}`,
      gridRow: `${inst.row + 1} / span ${rowSpan}`,
    };

    if (inst.control.kind === 'custom') {
      const idx = inst.control.index;
      const customTile = config.custom[idx];
      if (!customTile || !customTile.enabled) return null;
      const tileStyle = getTileSurfaceStyle(dark, finish, style, false, accent);
      const isHalf = inst.shape === 'half';
      const iconBoxStyle = getIconBaseStyle(dark, style, false, accent);

      const handleClick = () => {
        if (customTile.id === 'custom-settings') {
          onOpenSettings();
          return;
        }
        if (customTile.confirm) {
          onNavigate({ kind: 'confirm-custom', index: idx });
        } else {
          onExecuteCustom(idx);
        }
      };

      return (
        <button
          key={inst.id}
          type="button"
          onClick={handleClick}
          title={isHalf || tooltips ? customTile.name : undefined}
          aria-label={customTile.name}
          style={{ ...gridStyle, ...tileStyle }}
          className={`group relative flex items-center rounded-[14px] transition-all duration-150 hover:brightness-110 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 ${
            isHalf ? 'justify-center p-2' : 'gap-2.5 px-3 py-2 text-left'
          }`}
        >
          <span
            style={iconBoxStyle}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px]"
          >
            <CustomTileIcon iconName={customTile.icon} size={18} />
          </span>
          {!isHalf && (
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-medium truncate">{customTile.name}</div>
              {inst.shape === 'wide' && customTile.detail && (
                <div className="text-[11px] opacity-70 truncate">{customTile.detail}</div>
              )}
            </div>
          )}
        </button>
      );
    }

    const key = inst.control.key;

    // Connectivity Tall group (Wi-Fi + Bluetooth + VPN)
    if (key === 'connectivity') {
      const cardStyle = getTileSurfaceStyle(dark, finish, 'low', false, accent);
      const rows: Array<{
        id: string;
        label: string;
        active: boolean;
        icon: React.ReactNode;
        onClick: () => void;
      }> = [
        {
          id: 'wifi',
          label: 'Wi-Fi',
          active: wifiActive,
          icon: <Wifi size={16} strokeWidth={2} />,
          onClick: () => onNavigate({ kind: 'wifi' }),
        },
        {
          id: 'bluetooth',
          label: 'Bluetooth',
          active: system.bluetoothEnabled,
          icon: <Bluetooth size={16} strokeWidth={2} />,
          onClick: () => onNavigate({ kind: 'bluetooth' }),
        },
        {
          id: 'vpn',
          label: 'VPN',
          active: Boolean(connectedVpn),
          icon: <Shield size={16} strokeWidth={2} />,
          onClick: () => onNavigate({ kind: 'vpn' }),
        },
      ];

      return (
        <div
          key={inst.id}
          style={{ ...gridStyle, ...cardStyle }}
          className="flex flex-col justify-between p-1.5 rounded-[14px] gap-1 overflow-hidden"
          aria-label="Connectivity"
        >
          {rows.map((r) => {
            const highOn = style === 'high' && r.active;
            const iconBox = getIconBaseStyle(dark, style, r.active, accent);
            return (
              <button
                key={r.id}
                type="button"
                onClick={r.onClick}
                aria-label={`Open ${r.label}`}
                style={
                  highOn
                    ? { backgroundColor: accent.hex, color: accent.onAccent }
                    : undefined
                }
                className={`flex items-center gap-2 w-full h-[33px] rounded-[9px] px-1.5 text-left ${
                  highOn
                    ? 'hover:brightness-105'
                    : dark
                      ? 'hover:bg-white/[0.07]'
                      : 'hover:bg-black/[0.06]'
                }`}
              >
                <span
                  style={!highOn ? iconBox : undefined}
                  className="inline-flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-[7px]"
                >
                  {r.icon}
                </span>
                <span className="text-[13px] font-medium truncate">{r.label}</span>
              </button>
            );
          })}
        </div>
      );
    }

    // Wide Slider tiles (Volume, Brightness, Microphone)
    if (key === 'volume' || key === 'brightness' || key === 'microphone') {
      const cardStyle = getTileSurfaceStyle(dark, finish, 'low', false, accent);
      const value =
        key === 'volume'
          ? system.volume
          : key === 'brightness'
            ? system.brightness
            : system.microphone;
      const muted =
        key === 'volume'
          ? system.muted
          : key === 'microphone'
            ? system.microphoneMuted
            : system.dimmed;
      const min = key === 'brightness' ? 10 : 0;
      const fillPct = ((value - min) / (100 - min)) * 100;

      const handleIconClick = () => {
        if (key === 'volume') {
          onUpdateSystem((prev) => ({ ...prev, muted: !prev.muted }));
        } else if (key === 'microphone') {
          onUpdateSystem((prev) => ({
            ...prev,
            microphoneMuted: !prev.microphoneMuted,
          }));
        } else {
          onUpdateSystem((prev) => ({
            ...prev,
            dimmed: !prev.dimmed,
            brightness: prev.dimmed ? 100 : 30,
          }));
        }
      };

      const handleChange = (v: number) => {
        if (key === 'volume') {
          onUpdateSystem((prev) => ({ ...prev, volume: v, muted: v === 0 }));
        } else if (key === 'brightness') {
          onUpdateSystem((prev) => ({ ...prev, brightness: v, dimmed: v <= 20 }));
        } else {
          onUpdateSystem((prev) => ({
            ...prev,
            microphone: v,
            microphoneMuted: v === 0,
          }));
        }
      };

      const label = tileDisplayName(key);
      return (
        <div
          key={inst.id}
          style={{ ...gridStyle, ...cardStyle }}
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-[14px]"
        >
          <button
            type="button"
            onClick={handleIconClick}
            aria-label={key === 'brightness' ? 'Toggle dim' : `Toggle ${label} mute`}
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors ${
              dark ? 'hover:bg-white/10' : 'hover:bg-black/8'
            }`}
          >
            <BuiltinTileIcon
              tileKey={key}
              size={17}
              active={value > 45}
              muted={muted}
            />
          </button>
          <input
            type="range"
            min={min}
            max={100}
            value={muted && key !== 'brightness' ? 0 : value}
            aria-label={label}
            onChange={(e) => handleChange(Number(e.target.value))}
            className="cosmic-slider flex-1"
            style={{
              background: `linear-gradient(to right, ${accent.hex} ${
                muted && key !== 'brightness' ? 0 : fillPct
              }%, ${
                dark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.18)'
              } ${muted && key !== 'brightness' ? 0 : fillPct}%)`,
            }}
          />
          <span className="w-10 text-right text-[12px] font-medium tabular-nums opacity-85">
            {muted && key !== 'brightness' ? 'Muted' : `${value}%`}
          </span>
        </div>
      );
    }

    // Standard toggle / drill-down tiles
    let stateText = '';
    let wideDetail: string | undefined;
    let active = false;
    let onClick: () => void = () => {};

    switch (key as TileKey) {
      case 'dark-mode':
        active = system.darkMode;
        stateText = system.darkMode ? 'Dark' : 'Light';
        onClick = () => onUpdateSystem((prev) => ({ ...prev, darkMode: !prev.darkMode }));
        break;
      case 'night-light':
        active = system.nightLightEnabled;
        stateText = system.nightLightEnabled ? `${system.nightLightTemp}K` : 'Off';
        wideDetail =
          system.nightLightSchedule === 'sunset'
            ? 'Sunset – Sunrise'
            : system.nightLightSchedule === 'custom'
              ? `${system.nightLightStart} – ${system.nightLightEnd}`
              : 'Manual';
        onClick = () => onNavigate({ kind: 'night-light' });
        break;
      case 'tiling':
        active = system.tiling;
        stateText = system.tiling ? 'Tiled' : 'Floating';
        onClick = () => onUpdateSystem((prev) => ({ ...prev, tiling: !prev.tiling }));
        break;
      case 'do-not-disturb':
        active = system.doNotDisturb;
        stateText = system.doNotDisturb ? 'On' : 'Off';
        onClick = () => onUpdateSystem((prev) => ({ ...prev, doNotDisturb: !prev.doNotDisturb }));
        break;
      case 'keep-awake':
        active = system.keepAwake;
        stateText = system.keepAwake ? 'On' : 'Off';
        onClick = () => onUpdateSystem((prev) => ({ ...prev, keepAwake: !prev.keepAwake }));
        break;
      case 'keyboard-backlight':
        active = system.keyboardBacklight > 0;
        stateText = keyboardLevelLabel(system.keyboardBacklight);
        onClick = () =>
          onUpdateSystem((prev) => ({
            ...prev,
            keyboardBacklight: (((prev.keyboardBacklight + 1) % 4) as KeyboardLevel),
          }));
        break;
      case 'battery':
        active = false; // Battery never signals accent on the grid (just like src/app.rs!)
        stateText = system.batteryCharging
          ? `${system.batteryPercent}% ⚡`
          : `${system.batteryPercent}%`;
        wideDetail = powerProfileLabel(system.powerProfile);
        onClick = () => onNavigate({ kind: 'battery' });
        break;
      case 'dns':
        active = !activeDns?.isAutomatic;
        stateText = dnsLabel;
        wideDetail = system.dnsServers.join(', ') || 'DHCP';
        onClick = () => onNavigate({ kind: 'dns' });
        break;
      case 'wifi':
        active = wifiActive;
        stateText = system.airplaneMode
          ? 'Airplane'
          : !system.wifiEnabled
            ? 'Off'
            : system.wifiConnectedSsid ?? 'Not connected';
        wideDetail = system.wifiConnectedSsid ? system.wifiIpv4 : undefined;
        onClick = () => onNavigate({ kind: 'wifi' });
        break;
      case 'bluetooth':
        active = system.bluetoothEnabled;
        stateText = !system.bluetoothEnabled
          ? 'Off'
          : connectedBtCount === 0
            ? 'No devices'
            : connectedBtCount === 1
              ? '1 device'
              : `${connectedBtCount} devices`;
        onClick = () => onNavigate({ kind: 'bluetooth' });
        break;
      case 'vpn':
        active = Boolean(connectedVpn);
        stateText = connectedVpn ? connectedVpn.name : 'Off';
        onClick = () => onNavigate({ kind: 'vpn' });
        break;
      default:
        stateText = tileDisplayName(key);
    }

    const name = tileDisplayName(key);
    const tileSurface = getTileSurfaceStyle(dark, finish, style, active, accent);
    const iconBoxStyle = getIconBaseStyle(dark, style, active, accent);
    const isHalf = inst.shape === 'half';
    const isWide = inst.shape === 'wide';

    return (
      <button
        key={inst.id}
        type="button"
        onClick={onClick}
        title={isHalf || tooltips ? `${name}: ${stateText}` : undefined}
        aria-label={`${name}: ${stateText}`}
        style={{ ...gridStyle, ...tileSurface }}
        className={`flex items-center rounded-[14px] transition-all duration-150 hover:brightness-110 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 ${
          isHalf ? 'justify-center p-2' : 'gap-2.5 px-3 py-2 text-left'
        }`}
      >
        <span
          style={iconBoxStyle}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px]"
        >
          <BuiltinTileIcon
            tileKey={key}
            size={18}
            active={active}
            charging={system.batteryCharging}
            lowBattery={system.batteryPercent <= config.indicators.batteryLowPercent}
            darkMode={system.darkMode}
            tiling={system.tiling}
          />
        </span>
        {!isHalf && (
          <div className="flex items-center justify-between gap-2 min-w-0 flex-1">
            <span className="text-[13px] font-medium truncate">{stateText}</span>
            {isWide && wideDetail && (
              <span className="text-[11px] opacity-70 truncate shrink-0">{wideDetail}</span>
            )}
          </div>
        )}
      </button>
    );
  };

  const track = system.mediaTracks[system.mediaTrackIndex] ?? system.mediaTracks[0];
  const mediaSurface = getTileSurfaceStyle(dark, finish, 'low', false, accent);

  const containerPositionClasses = sidebar
    ? `fixed top-0 bottom-10 z-30 w-[360px] max-w-[calc(100vw-16px)] flex flex-col ${
        sidebarSide === 'left'
          ? 'left-0 rounded-r-none border-l-0'
          : 'right-0 rounded-l-none border-r-0'
      }`
    : 'fixed right-3 bottom-13 z-30 w-[360px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-72px)] rounded-[20px] shadow-2xl';

  return (
    <aside
      aria-label="COSMIC Control Center"
      data-testid="control-center-surface"
      data-surface-mode={sidebar ? `sidebar-${sidebarSide}` : 'popup'}
      style={popupSurfaceStyle}
      className={`${containerPositionClasses} overflow-y-auto cosmic-scroll p-3`}
    >
      {page.kind === 'root' ? (
        <div className="flex flex-col gap-2.5">
          {layout.length === 0 ? (
            <div className="py-10 text-center text-[13px] opacity-70">
              No tiles placed. Open Settings to add controls to the grid.
            </div>
          ) : (
            <div
              data-testid="popup-tile-grid"
              className="grid grid-cols-4 gap-2"
              style={{
                gridTemplateRows: `repeat(${totalRows}, 56px)`,
              }}
            >
              {layout.map((inst) => renderTileContent(inst))}
            </div>
          )}

          {config.extras.media && track && (
            <div
              style={mediaSurface}
              className="flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-[14px]"
              aria-label="Media player"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px]"
                  style={{
                    backgroundColor: dark
                      ? 'rgba(255,255,255,0.09)'
                      : 'rgba(0,0,0,0.08)',
                    color: system.mediaPlaying ? accent.hex : undefined,
                  }}
                >
                  <Music size={16} />
                </span>
                <div className="min-w-0">
                  <div className="text-[12px] font-medium truncate">{track.title}</div>
                  <div className="text-[11px] opacity-65 truncate">
                    {track.artist} · {track.player}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  aria-label="Previous track"
                  onClick={() =>
                    onUpdateSystem((prev) => ({
                      ...prev,
                      mediaTrackIndex:
                        (prev.mediaTrackIndex - 1 + prev.mediaTracks.length) %
                        prev.mediaTracks.length,
                    }))
                  }
                  className={`p-1.5 rounded-lg transition-colors ${
                    dark ? 'hover:bg-white/10' : 'hover:bg-black/8'
                  }`}
                >
                  <SkipBack size={14} />
                </button>
                <button
                  type="button"
                  aria-label={system.mediaPlaying ? 'Pause media' : 'Play media'}
                  onClick={() =>
                    onUpdateSystem((prev) => ({
                      ...prev,
                      mediaPlaying: !prev.mediaPlaying,
                    }))
                  }
                  className={`p-1.5 rounded-lg transition-colors ${
                    dark ? 'hover:bg-white/10' : 'hover:bg-black/8'
                  }`}
                >
                  {system.mediaPlaying ? <Pause size={15} /> : <Play size={15} />}
                </button>
                <button
                  type="button"
                  aria-label="Next track"
                  onClick={() =>
                    onUpdateSystem((prev) => ({
                      ...prev,
                      mediaTrackIndex:
                        (prev.mediaTrackIndex + 1) % prev.mediaTracks.length,
                    }))
                  }
                  className={`p-1.5 rounded-lg transition-colors ${
                    dark ? 'hover:bg-white/10' : 'hover:bg-black/8'
                  }`}
                >
                  <SkipForward size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <ControlCenterSubpages
          page={page}
          system={system}
          config={config}
          accent={accent}
          onNavigate={onNavigate}
          onUpdateSystem={onUpdateSystem}
          onExecuteCustom={onExecuteCustom}
        />
      )}
    </aside>
  );
}
