import React, { useState } from 'react';
import {
  AlertTriangle,
  BatteryCharging,
  Bluetooth,
  Check,
  ChevronLeft,
  Clock,
  Gamepad2,
  Headphones,
  Keyboard,
  Lock,
  Mouse,
  Plane,
  Shield,
  Speaker,
  Sunset,
  Wifi,
  Zap,
} from 'lucide-react';
import {
  AccentPreset,
  AppConfig,
  BUILTIN_DNS_PROVIDERS,
  NIGHT_LIGHT_MAX_K,
  NIGHT_LIGHT_MIN_K,
  NightLightSchedule,
  matchDnsProvider,
  parseDnsServers,
} from '../core/config';
import {
  BluetoothDevice,
  PowerProfile,
  SystemState,
  WifiNetwork,
} from '../core/systemState';

export type PopupPage =
  | { kind: 'root' }
  | { kind: 'wifi' }
  | { kind: 'wifi-connect'; ssid: string }
  | { kind: 'bluetooth' }
  | { kind: 'battery' }
  | { kind: 'dns' }
  | { kind: 'vpn' }
  | { kind: 'night-light' }
  | { kind: 'confirm-custom'; index: number };

interface SubpageProps {
  page: Exclude<PopupPage, { kind: 'root' }>;
  system: SystemState;
  config: AppConfig;
  accent: AccentPreset;
  onNavigate: (page: PopupPage) => void;
  onUpdateSystem: (updater: (prev: SystemState) => SystemState) => void;
  onExecuteCustom: (index: number) => void;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
  accentHex,
  darkMode,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  accentHex: string;
  darkMode: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2"
      style={{
        backgroundColor: checked
          ? accentHex
          : darkMode
            ? 'rgba(255,255,255,0.16)'
            : 'rgba(0,0,0,0.16)',
      }}
    >
      <span
        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform duration-150 ${
          checked ? 'translate-x-5.5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

function PageHeader({
  title,
  onBack,
  darkMode,
}: {
  title: string;
  onBack: () => void;
  darkMode: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-2 pb-3 mb-2 border-b ${
        darkMode ? 'border-white/10' : 'border-black/10'
      }`}
    >
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className={`inline-flex items-center justify-center h-8 w-8 rounded-lg transition-colors ${
          darkMode
            ? 'hover:bg-white/10 text-zinc-200'
            : 'hover:bg-black/8 text-zinc-800'
        }`}
      >
        <ChevronLeft size={18} />
      </button>
      <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
    </div>
  );
}

export function ControlCenterSubpages({
  page,
  system,
  config,
  accent,
  onNavigate,
  onUpdateSystem,
  onExecuteCustom,
}: SubpageProps) {
  const [wifiRows, setWifiRows] = useState(5);
  const [wifiPassword, setWifiPassword] = useState('');
  const [wifiError, setWifiError] = useState<string | null>(null);
  const [manualDns, setManualDns] = useState(system.dnsServers.join(', '));
  const [dnsError, setDnsError] = useState<string | null>(null);

  const dark = system.darkMode;
  const rowBg = dark
    ? 'bg-white/[0.045] hover:bg-white/[0.085]'
    : 'bg-black/[0.04] hover:bg-black/[0.08]';
  const cardBg = dark ? 'bg-white/[0.04]' : 'bg-black/[0.04]';
  const mutedText = dark ? 'text-zinc-400' : 'text-zinc-600';

  if (page.kind === 'wifi') {
    const sortedNetworks = [...system.wifiNetworks].sort((a, b) => {
      if (a.ssid === system.wifiConnectedSsid) return -1;
      if (b.ssid === system.wifiConnectedSsid) return 1;
      if (a.known !== b.known) return a.known ? -1 : 1;
      return b.signal - a.signal;
    });

    const visibleNetworks = sortedNetworks.slice(0, wifiRows);
    const remaining = sortedNetworks.length - visibleNetworks.length;

    const handleSelectNetwork = (net: WifiNetwork) => {
      if (net.enterprise) return;
      if (net.ssid === system.wifiConnectedSsid) {
        onUpdateSystem((prev) => ({
          ...prev,
          wifiConnectedSsid: null,
          wifiLostAt: Date.now(),
        }));
        return;
      }
      if (!net.secured || net.known) {
        onUpdateSystem((prev) => ({
          ...prev,
          wifiConnectedSsid: net.ssid,
          dnsConnectionName: net.ssid,
          wifiLostAt: null,
        }));
      } else {
        setWifiPassword('');
        setWifiError(null);
        onNavigate({ kind: 'wifi-connect', ssid: net.ssid });
      }
    };

    return (
      <div className="flex flex-col">
        <PageHeader title="Wi-Fi" onBack={() => onNavigate({ kind: 'root' })} darkMode={dark} />

        <div className="space-y-2">
          <div className={`flex items-center justify-between px-3 py-2.5 rounded-xl ${cardBg}`}>
            <span className="text-[13px] font-medium">Wi-Fi</span>
            <ToggleSwitch
              checked={system.wifiEnabled && !system.airplaneMode}
              label="Toggle Wi-Fi"
              accentHex={accent.hex}
              darkMode={dark}
              onChange={() =>
                onUpdateSystem((prev) => {
                  const nextOn = !(prev.wifiEnabled && !prev.airplaneMode);
                  return {
                    ...prev,
                    wifiEnabled: nextOn,
                    airplaneMode: nextOn ? false : prev.airplaneMode,
                    wifiConnectedSsid: nextOn ? prev.wifiConnectedSsid ?? 'Fjord-5G' : null,
                    wifiLostAt: nextOn ? null : Date.now(),
                  };
                })
              }
            />
          </div>

          <div className={`flex items-center justify-between px-3 py-2.5 rounded-xl ${cardBg}`}>
            <div className="flex items-center gap-2">
              <Plane size={15} className={mutedText} />
              <span className="text-[13px] font-medium">Airplane mode</span>
            </div>
            <ToggleSwitch
              checked={system.airplaneMode}
              label="Toggle Airplane mode"
              accentHex={accent.hex}
              darkMode={dark}
              onChange={() =>
                onUpdateSystem((prev) => {
                  const next = !prev.airplaneMode;
                  return {
                    ...prev,
                    airplaneMode: next,
                    wifiConnectedSsid: next ? null : prev.wifiEnabled ? 'Fjord-5G' : null,
                    wifiLostAt: next ? Date.now() : null,
                    bluetoothEnabled: next ? false : prev.bluetoothEnabled,
                  };
                })
              }
            />
          </div>

          {system.wifiEnabled && !system.airplaneMode && system.wifiConnectedSsid && (
            <div className={`px-3 py-2.5 rounded-xl text-[12px] space-y-1 ${cardBg}`}>
              <div className="flex justify-between">
                <span className={mutedText}>IPv4</span>
                <span className="font-mono">{system.wifiIpv4}</span>
              </div>
              <div className="flex justify-between">
                <span className={mutedText}>MAC</span>
                <span className="font-mono">{system.wifiMac}</span>
              </div>
            </div>
          )}

          {system.wifiEnabled && !system.airplaneMode && (
            <div className="pt-1">
              <p className={`text-[11px] font-semibold uppercase tracking-wider px-1 mb-1.5 ${mutedText}`}>
                Visible networks
              </p>
              <div className="space-y-1.5">
                {visibleNetworks.map((net) => {
                  const isConnected = net.ssid === system.wifiConnectedSsid;
                  return (
                    <button
                      key={net.ssid}
                      type="button"
                      disabled={net.enterprise}
                      onClick={() => handleSelectNetwork(net)}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors ${rowBg} disabled:opacity-55 disabled:cursor-not-allowed`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Wifi
                          size={16}
                          style={{ color: isConnected ? accent.hex : undefined }}
                          className={isConnected ? '' : mutedText}
                        />
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium truncate">{net.ssid}</div>
                          <div className={`text-[11px] ${mutedText}`}>
                            {isConnected
                              ? 'Connected — select to disconnect'
                              : net.enterprise
                                ? 'Set up in Settings'
                                : net.known
                                  ? 'Saved'
                                  : `${net.signal}%`}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {net.secured && <Lock size={13} className={mutedText} />}
                        {isConnected && <Check size={15} style={{ color: accent.hex }} />}
                      </div>
                    </button>
                  );
                })}
                {remaining > 0 && (
                  <button
                    type="button"
                    onClick={() => setWifiRows((r) => r + 5)}
                    className={`w-full py-2 rounded-xl text-[12px] font-medium transition-colors ${rowBg}`}
                  >
                    Show {remaining} more
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (page.kind === 'wifi-connect') {
    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      if (wifiPassword.trim().length < 8) {
        setWifiError(`Could not join ${page.ssid} — password must be at least 8 characters`);
        return;
      }
      onUpdateSystem((prev) => ({
        ...prev,
        wifiConnectedSsid: page.ssid,
        dnsConnectionName: page.ssid,
        wifiLostAt: null,
        wifiNetworks: prev.wifiNetworks.map((n) =>
          n.ssid === page.ssid ? { ...n, known: true } : n,
        ),
      }));
      onNavigate({ kind: 'wifi' });
    };

    return (
      <form onSubmit={handleSubmit} className="flex flex-col">
        <PageHeader title={page.ssid} onBack={() => onNavigate({ kind: 'wifi' })} darkMode={dark} />
        <p className={`text-[13px] mb-3 ${mutedText}`}>
          Enter the password for {page.ssid}.
        </p>
        <label className="sr-only" htmlFor="wifi-password-input">
          Password
        </label>
        <input
          id="wifi-password-input"
          type="password"
          value={wifiPassword}
          onChange={(e) => {
            setWifiPassword(e.target.value);
            setWifiError(null);
          }}
          placeholder="Password"
          autoFocus
          className={`w-full px-3 py-2.5 rounded-xl text-[13px] border outline-none mb-2 ${
            dark
              ? 'bg-black/40 border-white/15 text-white placeholder:text-zinc-500 focus:border-white/40'
              : 'bg-white/80 border-black/15 text-zinc-900 placeholder:text-zinc-400 focus:border-black/40'
          }`}
        />
        {wifiError && <p className="text-[12px] text-red-400 mb-2">{wifiError}</p>}
        <div className="flex gap-2 mt-1">
          <button
            type="button"
            onClick={() => onNavigate({ kind: 'wifi' })}
            className={`flex-1 py-2 rounded-xl text-[13px] font-medium ${rowBg}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 py-2 rounded-xl text-[13px] font-semibold"
            style={{ backgroundColor: accent.hex, color: accent.onAccent }}
          >
            Connect
          </button>
        </div>
      </form>
    );
  }

  if (page.kind === 'bluetooth') {
    const deviceIcon = (kind: BluetoothDevice['kind']) => {
      switch (kind) {
        case 'headphones':
          return <Headphones size={16} />;
        case 'mouse':
          return <Mouse size={16} />;
        case 'keyboard':
          return <Keyboard size={16} />;
        case 'speaker':
          return <Speaker size={16} />;
      }
    };

    return (
      <div className="flex flex-col">
        <PageHeader title="Bluetooth" onBack={() => onNavigate({ kind: 'root' })} darkMode={dark} />
        <div className={`flex items-center justify-between px-3 py-2.5 rounded-xl mb-3 ${cardBg}`}>
          <div className="flex items-center gap-2">
            <Bluetooth size={16} style={{ color: system.bluetoothEnabled ? accent.hex : undefined }} />
            <span className="text-[13px] font-medium">Bluetooth</span>
          </div>
          <ToggleSwitch
            checked={system.bluetoothEnabled}
            label="Toggle Bluetooth"
            accentHex={accent.hex}
            darkMode={dark}
            onChange={() =>
              onUpdateSystem((prev) => ({
                ...prev,
                bluetoothEnabled: !prev.bluetoothEnabled,
                bluetoothDevices: prev.bluetoothEnabled
                  ? prev.bluetoothDevices.map((d) => ({ ...d, connected: false }))
                  : prev.bluetoothDevices,
              }))
            }
          />
        </div>

        {system.bluetoothEnabled && (
          <div className="space-y-1.5">
            {system.bluetoothDevices.map((dev) => (
              <button
                key={dev.id}
                type="button"
                onClick={() =>
                  onUpdateSystem((prev) => ({
                    ...prev,
                    bluetoothDevices: prev.bluetoothDevices.map((d) =>
                      d.id === dev.id ? { ...d, connected: !d.connected } : d,
                    ),
                  }))
                }
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors ${rowBg}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span style={{ color: dev.connected ? accent.hex : undefined }} className={dev.connected ? '' : mutedText}>
                    {deviceIcon(dev.kind)}
                  </span>
                  <div className="min-w-0">
                    <div className="text-[13px] font-medium truncate">{dev.name}</div>
                    <div className={`text-[11px] ${mutedText}`}>
                      {dev.connected
                        ? dev.battery
                          ? `Connected · ${dev.battery}%`
                          : 'Connected'
                        : 'Paired'}
                    </div>
                  </div>
                </div>
                {dev.connected && <Check size={15} style={{ color: accent.hex }} />}
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (page.kind === 'battery') {
    const profiles: Array<{ id: PowerProfile; label: string }> = [
      { id: 'power-saver', label: 'Power Saver' },
      { id: 'balanced', label: 'Balanced' },
      { id: 'performance', label: 'Performance' },
    ];

    return (
      <div className="flex flex-col">
        <PageHeader title="Battery" onBack={() => onNavigate({ kind: 'root' })} darkMode={dark} />

        <div className={`px-3.5 py-3 rounded-xl mb-3 ${cardBg}`}>
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2">
              <BatteryCharging size={18} style={{ color: accent.hex }} />
              <span className="text-[18px] font-semibold tabular-nums">
                {system.batteryPercent}%
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSystem((prev) => ({
                  ...prev,
                  batteryCharging: !prev.batteryCharging,
                }))
              }
              className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${rowBg}`}
            >
              {system.batteryCharging ? 'Charging' : 'On battery'}
            </button>
          </div>
          <p className={`text-[12px] mb-2.5 ${mutedText}`}>
            {system.batteryCharging
              ? '48m until full'
              : `${system.batteryTimeRemaining} remaining`}
          </p>
          <div className="flex items-center gap-2">
            <label htmlFor="sim-battery-level" className={`text-[11px] shrink-0 ${mutedText}`}>
              Charge
            </label>
            <input
              id="sim-battery-level"
              type="range"
              min={5}
              max={100}
              value={system.batteryPercent}
              onChange={(e) =>
                onUpdateSystem((prev) => ({
                  ...prev,
                  batteryPercent: Number(e.target.value),
                }))
              }
              className="cosmic-slider"
              style={{
                background: `linear-gradient(to right, ${accent.hex} ${system.batteryPercent}%, ${
                  dark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.14)'
                } ${system.batteryPercent}%)`,
              }}
            />
          </div>
        </div>

        <p className={`text-[11px] font-semibold uppercase tracking-wider px-1 mb-1.5 ${mutedText}`}>
          Power profile
        </p>
        <div className="space-y-1.5 mb-3">
          {profiles.map((p) => {
            const active = system.powerProfile === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  onUpdateSystem((prev) => ({ ...prev, powerProfile: p.id }))
                }
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors ${rowBg}`}
              >
                <span>{p.label}</span>
                {active && <Check size={15} style={{ color: accent.hex }} />}
              </button>
            );
          })}
        </div>

        {config.extras.gamemode && (
          <div className={`flex items-center justify-between px-3 py-2.5 rounded-xl mb-2 ${cardBg}`}>
            <div className="flex items-center gap-2.5 pr-2">
              <Gamepad2 size={16} style={{ color: system.gameMode ? accent.hex : undefined }} className={system.gameMode ? '' : mutedText} />
              <div>
                <div className="text-[13px] font-medium">Game Mode</div>
                <div className={`text-[11px] ${mutedText}`}>
                  Tunes the system for smoother gaming.
                </div>
              </div>
            </div>
            <ToggleSwitch
              checked={system.gameMode}
              label="Toggle Game Mode"
              accentHex={accent.hex}
              darkMode={dark}
              onChange={() =>
                onUpdateSystem((prev) => ({ ...prev, gameMode: !prev.gameMode }))
              }
            />
          </div>
        )}

        {config.extras.chargeThreshold && (
          <div className={`flex items-center justify-between px-3 py-2.5 rounded-xl ${cardBg}`}>
            <div className="flex items-center gap-2.5 pr-2">
              <Zap size={16} style={{ color: system.chargeLimit ? accent.hex : undefined }} className={system.chargeLimit ? '' : mutedText} />
              <div>
                <div className="text-[13px] font-medium">Limit charging</div>
                <div className={`text-[11px] ${mutedText}`}>
                  Stops charging before full, to make the battery last longer.
                </div>
              </div>
            </div>
            <ToggleSwitch
              checked={system.chargeLimit}
              label="Toggle Limit charging"
              accentHex={accent.hex}
              darkMode={dark}
              onChange={() =>
                onUpdateSystem((prev) => ({
                  ...prev,
                  chargeLimit: !prev.chargeLimit,
                }))
              }
            />
          </div>
        )}
      </div>
    );
  }

  if (page.kind === 'dns') {
    const matched = matchDnsProvider(BUILTIN_DNS_PROVIDERS, system.dnsServers);

    const handleApplyManual = (e: React.FormEvent) => {
      e.preventDefault();
      const parsed = parseDnsServers(manualDns);
      if (parsed.length === 0) {
        setDnsError('Enter one or more valid IPv4 addresses (e.g. 1.1.1.1, 1.0.0.1)');
        return;
      }
      setDnsError(null);
      onUpdateSystem((prev) => ({ ...prev, dnsServers: parsed }));
    };

    return (
      <div className="flex flex-col">
        <PageHeader title="DNS" onBack={() => onNavigate({ kind: 'root' })} darkMode={dark} />
        <p className={`text-[12px] px-1 mb-2.5 ${mutedText}`}>
          On {system.dnsConnectionName}
        </p>

        <div className="space-y-1.5 mb-3">
          {BUILTIN_DNS_PROVIDERS.map((provider) => {
            const active = matched?.id === provider.id;
            return (
              <button
                key={provider.id}
                type="button"
                onClick={() => {
                  setDnsError(null);
                  setManualDns(provider.servers.join(', '));
                  onUpdateSystem((prev) => ({
                    ...prev,
                    dnsServers: [...provider.servers],
                  }));
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors ${rowBg}`}
              >
                <div>
                  <div className="text-[13px] font-medium">{provider.name}</div>
                  {provider.servers.length > 0 && (
                    <div className={`text-[11px] font-mono ${mutedText}`}>
                      {provider.servers.join(', ')}
                    </div>
                  )}
                </div>
                {active && <Check size={15} style={{ color: accent.hex }} />}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleApplyManual} className="space-y-1.5">
          <label htmlFor="dns-manual-input" className={`block text-[11px] font-semibold uppercase tracking-wider px-1 ${mutedText}`}>
            Custom IPv4
          </label>
          <div className="flex gap-1.5">
            <input
              id="dns-manual-input"
              type="text"
              value={manualDns}
              onChange={(e) => {
                setManualDns(e.target.value);
                setDnsError(null);
              }}
              placeholder="1.1.1.1, 1.0.0.1"
              className={`flex-1 px-3 py-2 rounded-xl text-[12px] font-mono border outline-none ${
                dark
                  ? 'bg-black/40 border-white/15 text-white placeholder:text-zinc-500'
                  : 'bg-white/80 border-black/15 text-zinc-900 placeholder:text-zinc-400'
              }`}
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl text-[12px] font-semibold shrink-0"
              style={{ backgroundColor: accent.hex, color: accent.onAccent }}
            >
              Apply
            </button>
          </div>
          {dnsError && <p className="text-[11px] text-red-400 px-1">{dnsError}</p>}
        </form>
      </div>
    );
  }

  if (page.kind === 'vpn') {
    return (
      <div className="flex flex-col">
        <PageHeader title="VPN" onBack={() => onNavigate({ kind: 'root' })} darkMode={dark} />
        <div className="space-y-1.5">
          {system.vpnProfiles.map((vpn) => (
            <button
              key={vpn.id}
              type="button"
              onClick={() =>
                onUpdateSystem((prev) => ({
                  ...prev,
                  vpnProfiles: prev.vpnProfiles.map((p) =>
                    p.id === vpn.id ? { ...p, connected: !p.connected } : { ...p, connected: false },
                  ),
                }))
              }
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors ${rowBg}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Shield
                  size={16}
                  style={{ color: vpn.connected ? accent.hex : undefined }}
                  className={vpn.connected ? '' : mutedText}
                />
                <div className="min-w-0">
                  <div className="text-[13px] font-medium truncate">{vpn.name}</div>
                  <div className={`text-[11px] ${mutedText}`}>
                    {vpn.connected ? 'Connected' : `${vpn.protocol} · ${vpn.region}`}
                  </div>
                </div>
              </div>
              {vpn.connected && <Check size={15} style={{ color: accent.hex }} />}
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (page.kind === 'night-light') {
    const tempPct =
      ((system.nightLightTemp - NIGHT_LIGHT_MIN_K) /
        (NIGHT_LIGHT_MAX_K - NIGHT_LIGHT_MIN_K)) *
      100;
    const presets = [
      { label: 'Candle', k: 2200 },
      { label: 'Warm', k: 3500 },
      { label: 'Soft', k: 4500 },
    ];
    const schedules: Array<{ id: NightLightSchedule; label: string; detail: string }> = [
      { id: 'manual', label: 'Manual', detail: 'Switch on and off yourself' },
      { id: 'sunset', label: 'Sunset to sunrise', detail: 'Automatic warm shift at dusk' },
      { id: 'custom', label: 'Custom schedule', detail: `${system.nightLightStart} – ${system.nightLightEnd}` },
    ];

    return (
      <div className="flex flex-col">
        <PageHeader title="Night Light" onBack={() => onNavigate({ kind: 'root' })} darkMode={dark} />

        <div className={`flex items-center justify-between px-3 py-2.5 rounded-xl mb-3 ${cardBg}`}>
          <div className="flex items-center gap-2.5">
            <Sunset
              size={17}
              style={{ color: system.nightLightEnabled ? accent.hex : undefined }}
              className={system.nightLightEnabled ? '' : mutedText}
            />
            <div>
              <div className="text-[13px] font-medium">Night Light</div>
              <div className={`text-[11px] ${mutedText}`}>
                Shifts display colors warmer to ease eye strain.
              </div>
            </div>
          </div>
          <ToggleSwitch
            checked={system.nightLightEnabled}
            label="Toggle Night Light"
            accentHex={accent.hex}
            darkMode={dark}
            onChange={() =>
              onUpdateSystem((prev) => ({
                ...prev,
                nightLightEnabled: !prev.nightLightEnabled,
              }))
            }
          />
        </div>

        {/* Color Temperature Slider */}
        <div className={`px-3.5 py-3 rounded-xl mb-3 ${cardBg}`}>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="night-light-temp" className="text-[12px] font-medium">
              Color temperature
            </label>
            <span className="text-[12px] font-mono tabular-nums font-semibold">
              {system.nightLightTemp}K
            </span>
          </div>
          <input
            id="night-light-temp"
            type="range"
            min={NIGHT_LIGHT_MIN_K}
            max={NIGHT_LIGHT_MAX_K}
            step={100}
            value={system.nightLightTemp}
            aria-label="Color temperature"
            onChange={(e) =>
              onUpdateSystem((prev) => ({
                ...prev,
                nightLightTemp: Number(e.target.value),
                nightLightEnabled: true,
              }))
            }
            className="cosmic-slider mb-2"
            style={{
              background: `linear-gradient(to right, #ff8a2b 0%, #f5b95b ${Math.min(
                100,
                Math.max(0, tempPct),
              )}%, #d6e4ff 100%)`,
            }}
          />
          <div className={`flex justify-between text-[10px] mb-2.5 ${mutedText}`}>
            <span>Warmer (1700K)</span>
            <span>Neutral (6500K)</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {presets.map((p) => {
              const active = system.nightLightTemp === p.k && system.nightLightEnabled;
              return (
                <button
                  key={p.k}
                  type="button"
                  onClick={() =>
                    onUpdateSystem((prev) => ({
                      ...prev,
                      nightLightTemp: p.k,
                      nightLightEnabled: true,
                    }))
                  }
                  style={
                    active
                      ? { backgroundColor: accent.hex, color: accent.onAccent }
                      : undefined
                  }
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-medium ${
                    active ? '' : rowBg
                  }`}
                >
                  {p.label} {p.k}K
                </button>
              );
            })}
          </div>
        </div>

        {/* Schedule */}
        <p className={`text-[11px] font-semibold uppercase tracking-wider px-1 mb-1.5 flex items-center gap-1.5 ${mutedText}`}>
          <Clock size={12} />
          <span>Schedule</span>
        </p>
        <div className="space-y-1.5">
          {schedules.map((s) => {
            const active = system.nightLightSchedule === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() =>
                  onUpdateSystem((prev) => ({
                    ...prev,
                    nightLightSchedule: s.id,
                  }))
                }
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left ${rowBg}`}
              >
                <div>
                  <div className="text-[13px] font-medium">{s.label}</div>
                  <div className={`text-[11px] ${mutedText}`}>{s.detail}</div>
                </div>
                {active && <Check size={15} style={{ color: accent.hex }} />}
              </button>
            );
          })}
        </div>

        {system.nightLightSchedule === 'custom' && (
          <div className={`grid grid-cols-2 gap-2 mt-2 p-3 rounded-xl ${cardBg}`}>
            <div>
              <label htmlFor="night-light-start" className={`block text-[11px] mb-1 ${mutedText}`}>
                From
              </label>
              <input
                id="night-light-start"
                type="time"
                value={system.nightLightStart}
                onChange={(e) =>
                  onUpdateSystem((prev) => ({
                    ...prev,
                    nightLightStart: e.target.value,
                  }))
                }
                className={`w-full px-2.5 py-1.5 rounded-lg text-[12px] font-mono border outline-none ${
                  dark
                    ? 'bg-black/40 border-white/15 text-white'
                    : 'bg-white border-black/15 text-zinc-900'
                }`}
              />
            </div>
            <div>
              <label htmlFor="night-light-end" className={`block text-[11px] mb-1 ${mutedText}`}>
                Until
              </label>
              <input
                id="night-light-end"
                type="time"
                value={system.nightLightEnd}
                onChange={(e) =>
                  onUpdateSystem((prev) => ({
                    ...prev,
                    nightLightEnd: e.target.value,
                  }))
                }
                className={`w-full px-2.5 py-1.5 rounded-lg text-[12px] font-mono border outline-none ${
                  dark
                    ? 'bg-black/40 border-white/15 text-white'
                    : 'bg-white border-black/15 text-zinc-900'
                }`}
              />
            </div>
          </div>
        )}
      </div>
    );
  }

  // confirm-custom
  const tile = config.custom[page.index];
  if (!tile) {
    onNavigate({ kind: 'root' });
    return null;
  }

  return (
    <div className="flex flex-col">
      <PageHeader title={tile.name} onBack={() => onNavigate({ kind: 'root' })} darkMode={dark} />
      <div className={`p-4 rounded-xl mb-4 flex items-start gap-3 ${cardBg}`}>
        <AlertTriangle size={20} className="text-red-400 shrink-0 mt-0.5" />
        <p className={`text-[13px] leading-relaxed ${dark ? 'text-zinc-200' : 'text-zinc-800'}`}>
          {tile.name} cannot be undone. Anything you have not saved will be lost.
        </p>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onNavigate({ kind: 'root' })}
          className={`flex-1 py-2.5 rounded-xl text-[13px] font-medium ${rowBg}`}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onExecuteCustom(page.index);
            onNavigate({ kind: 'root' });
          }}
          className="flex-1 py-2.5 rounded-xl text-[13px] font-semibold bg-red-600 hover:bg-red-500 text-white transition-colors"
        >
          Yes, {tile.name}
        </button>
      </div>
    </div>
  );
}
