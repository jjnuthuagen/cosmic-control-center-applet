// Configuration, Indicators, DNS parsing, Accent themes, and TOML serialization
// Ported faithfully from src/config.rs, src/modules/dns.rs, and src/modules/custom.rs

import { Instance, TileKey, TileShape } from './tileLayout';

export type TileStyle = 'high' | 'medium' | 'low';
export type TileFinish = 'solid' | 'frosted' | 'outline';
export type SidebarSide = 'left' | 'right';
export type BadgeSide = 'left' | 'right';
export type BadgeTimeout = '30s' | '1m' | '5m' | 'never';
export type PanelIconPreset = 'toggles' | 'sliders' | 'dials' | 'grid';
export type NightLightSchedule = 'manual' | 'sunset' | 'custom';

export const NIGHT_LIGHT_MIN_K = 1700;
export const NIGHT_LIGHT_MAX_K = 6500;

export function clampKelvin(kelvin: number): number {
  if (!Number.isFinite(kelvin)) return 3500;
  return Math.max(NIGHT_LIGHT_MIN_K, Math.min(NIGHT_LIGHT_MAX_K, Math.round(kelvin)));
}

/**
 * Pure color-temperature tint calculator for the Night Light desktop overlay.
 * Returns null when disabled or neutral daylight (6500K).
 */
export function nightLightOverlayRgba(enabled: boolean, kelvin: number): string | null {
  if (!enabled) return null;
  const k = clampKelvin(kelvin);
  const warmth = (NIGHT_LIGHT_MAX_K - k) / (NIGHT_LIGHT_MAX_K - NIGHT_LIGHT_MIN_K); // 0..1
  if (warmth <= 0.01) return null;
  const alpha = Number((0.06 + warmth * 0.28).toFixed(3));
  const green = Math.round(188 - warmth * 68);
  const blue = Math.round(96 - warmth * 76);
  return `rgba(255, ${green}, ${blue}, ${alpha})`;
}

/**
 * Check whether `minuteOfDay` (0..1439) falls inside a start..end schedule,
 * correctly supporting overnight ranges like 20:00 -> 06:30.
 */
export function parseTimeToMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

export function isTimeInSchedule(
  minuteOfDay: number,
  startHHMM: string,
  endHHMM: string,
): boolean {
  const start = parseTimeToMinutes(startHHMM);
  const end = parseTimeToMinutes(endHHMM);
  if (start === null || end === null || start === end) return false;
  if (start < end) {
    return minuteOfDay >= start && minuteOfDay < end;
  }
  // Overnight wrap (e.g. 20:00 -> 06:30)
  return minuteOfDay >= start || minuteOfDay < end;
}

export type PanelIcon =
  | { kind: 'preset'; value: PanelIconPreset }
  | { kind: 'system' }
  | { kind: 'custom'; value: string };

export interface AccentPreset {
  id: string;
  name: string;
  hex: string;
  onAccent: string;
  softDark: string;
  softLight: string;
}

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  {
    id: 'amber',
    name: 'COSMIC Amber',
    hex: '#f5a600',
    onAccent: '#111113',
    softDark: 'rgba(245, 166, 0, 0.28)',
    softLight: 'rgba(245, 166, 0, 0.36)',
  },
  {
    id: 'coral',
    name: 'Pop Coral',
    hex: '#e04f4f',
    onAccent: '#111113',
    softDark: 'rgba(224, 79, 79, 0.30)',
    softLight: 'rgba(224, 79, 79, 0.30)',
  },
  {
    id: 'violet',
    name: 'Nebula Violet',
    hex: '#9b6be8',
    onAccent: '#111113',
    softDark: 'rgba(155, 107, 232, 0.32)',
    softLight: 'rgba(155, 107, 232, 0.28)',
  },
  {
    id: 'mint',
    name: 'Aurora Mint',
    hex: '#4cc38a',
    onAccent: '#111113',
    softDark: 'rgba(76, 195, 138, 0.28)',
    softLight: 'rgba(76, 195, 138, 0.32)',
  },
  {
    id: 'cyan',
    name: 'COSMIC Cyan',
    hex: '#48b8d0',
    onAccent: '#111113',
    softDark: 'rgba(72, 184, 208, 0.28)',
    softLight: 'rgba(72, 184, 208, 0.32)',
  },
];

export interface CustomTile {
  id: string;
  name: string;
  icon: string;
  command: string[];
  status: string[];
  detail?: string;
  shape: TileShape;
  confirm: boolean;
  enabled: boolean;
}

export interface IndicatorsConfig {
  batteryLow: boolean;
  batteryLowPercent: number;
  wifiDisconnected: boolean;
  wifiTimeout: BadgeTimeout;
  side: BadgeSide;
}

export interface ExtrasConfig {
  media: boolean;
  gamemode: boolean;
  chargeThreshold: boolean;
}

export interface AppearanceConfig {
  style: TileStyle;
  finish: TileFinish;
  icon: PanelIcon;
  sidebar: boolean;
  sidebarSide: SidebarSide;
  tooltips: boolean;
  accentId: string;
  layout: Instance[];
}

export interface AppConfig {
  appearance: AppearanceConfig;
  indicators: IndicatorsConfig;
  extras: ExtrasConfig;
  custom: CustomTile[];
}

export const DEFAULT_CUSTOM_TILES: CustomTile[] = [
  {
    id: 'custom-settings',
    name: 'Settings',
    icon: 'settings',
    command: ['cosmic-settings'],
    status: [],
    shape: 'half',
    confirm: false,
    enabled: true,
  },
  {
    id: 'custom-terminal',
    name: 'Terminal',
    icon: 'terminal',
    command: ['cosmic-term'],
    status: [],
    shape: 'half',
    confirm: false,
    enabled: true,
  },
  {
    id: 'custom-assistant',
    name: 'Notes',
    icon: 'message',
    command: ['cosmic-edit'],
    status: [],
    shape: 'half',
    confirm: false,
    enabled: true,
  },
  {
    id: 'custom-power',
    name: 'Power off',
    icon: 'power',
    command: ['systemctl', 'poweroff'],
    status: [],
    detail: 'Shuts down now',
    shape: 'half',
    confirm: true,
    enabled: true,
  },
  {
    id: 'custom-reboot',
    name: 'Restart',
    icon: 'rotate-ccw',
    command: ['systemctl', 'reboot'],
    status: [],
    detail: 'Reboots now',
    shape: 'half',
    confirm: true,
    enabled: false,
  },
  {
    id: 'custom-logout',
    name: 'Log out',
    icon: 'log-out',
    command: ['loginctl', 'terminate-user', 'cosmic'],
    status: [],
    detail: 'Ends the session',
    shape: 'half',
    confirm: true,
    enabled: false,
  },
];

// Matches docs/media/hero.png and docs/media/styles-grid.png cell-for-cell!
export function createDefaultLayout(): Instance[] {
  return [
    { id: 'def-conn', control: { kind: 'builtin', key: 'connectivity' }, shape: 'tall', col: 0, row: 0 },
    { id: 'def-dark', control: { kind: 'builtin', key: 'dark-mode' }, shape: 'small', col: 2, row: 0 },
    { id: 'def-tile', control: { kind: 'builtin', key: 'tiling' }, shape: 'small', col: 2, row: 1 },
    { id: 'def-dnd', control: { kind: 'builtin', key: 'do-not-disturb' }, shape: 'small', col: 0, row: 2 },
    { id: 'def-awake', control: { kind: 'builtin', key: 'keep-awake' }, shape: 'small', col: 2, row: 2 },
    { id: 'def-night', control: { kind: 'builtin', key: 'night-light' }, shape: 'small', col: 0, row: 3 },
    { id: 'def-bat', control: { kind: 'builtin', key: 'battery' }, shape: 'small', col: 2, row: 3 },
    { id: 'def-vol', control: { kind: 'builtin', key: 'volume' }, shape: 'wide', col: 0, row: 4 },
    { id: 'def-bri', control: { kind: 'builtin', key: 'brightness' }, shape: 'wide', col: 0, row: 5 },
    { id: 'def-c0', control: { kind: 'custom', index: 0 }, shape: 'half', col: 0, row: 6 },
    { id: 'def-c1', control: { kind: 'custom', index: 1 }, shape: 'half', col: 1, row: 6 },
    { id: 'def-c2', control: { kind: 'custom', index: 2 }, shape: 'half', col: 2, row: 6 },
    { id: 'def-c3', control: { kind: 'custom', index: 3 }, shape: 'half', col: 3, row: 6 },
  ];
}

export function createDefaultConfig(): AppConfig {
  return {
    appearance: {
      style: 'medium',
      finish: 'frosted',
      icon: { kind: 'preset', value: 'toggles' },
      sidebar: false,
      sidebarSide: 'right',
      tooltips: false,
      accentId: 'amber',
      layout: createDefaultLayout(),
    },
    indicators: {
      batteryLow: false,
      batteryLowPercent: 20,
      wifiDisconnected: false,
      wifiTimeout: '1m',
      side: 'right',
    },
    extras: {
      media: true,
      gamemode: true,
      chargeThreshold: true,
    },
    custom: DEFAULT_CUSTOM_TILES.map((t) => ({ ...t, command: [...t.command], status: [...t.status] })),
  };
}

export function badgeTimeoutSeconds(timeout: BadgeTimeout): number | null {
  switch (timeout) {
    case '30s':
      return 30;
    case '1m':
      return 60;
    case '5m':
      return 300;
    case 'never':
      return null;
  }
}

/**
 * Pure badge rule from src/config.rs:
 * Charging is never low, however few percent it is at.
 */
export function shouldShowBatteryBadge(
  indicators: IndicatorsConfig,
  shown: boolean,
  charging: boolean,
  percent: number | null,
): boolean {
  return (
    indicators.batteryLow &&
    shown &&
    !charging &&
    percent !== null &&
    percent <= indicators.batteryLowPercent
  );
}

/**
 * Pure Wi-Fi badge rule from src/config.rs:
 * `sinceLostSeconds === null` means Wi-Fi is up.
 */
export function shouldShowWifiBadge(
  indicators: IndicatorsConfig,
  sinceLostSeconds: number | null,
): boolean {
  if (sinceLostSeconds === null) return false;
  if (!indicators.wifiDisconnected) return false;
  const limit = badgeTimeoutSeconds(indicators.wifiTimeout);
  if (limit === null) return true;
  return sinceLostSeconds < limit;
}

// --- DNS IPv4 parser and matching (ported from src/modules/dns.rs) ---

export interface DnsProvider {
  id: string;
  name: string;
  servers: string[];
  isAutomatic?: boolean;
}

export const BUILTIN_DNS_PROVIDERS: readonly DnsProvider[] = [
  { id: 'automatic', name: 'Automatic', servers: [], isAutomatic: true },
  { id: 'cloudflare', name: 'Cloudflare', servers: ['1.1.1.1', '1.0.0.1'] },
  { id: 'google', name: 'Google', servers: ['8.8.8.8', '8.8.4.4'] },
  { id: 'quad9', name: 'Quad9', servers: ['9.9.9.9', '149.112.112.112'] },
];

export function isValidIpv4(input: string): boolean {
  const parts = input.split('.');
  if (parts.length !== 4) return false;
  return parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    if (part.length > 1 && part.startsWith('0')) return false;
    const n = Number(part);
    return n >= 0 && n <= 255;
  });
}

export function parseDnsServers(input: string): string[] {
  return input
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && isValidIpv4(s));
}

export function matchDnsProvider(
  providers: readonly DnsProvider[],
  currentServers: readonly string[],
): DnsProvider | null {
  return (
    providers.find(
      (provider) =>
        provider.servers.length === currentServers.length &&
        provider.servers.every((srv) => currentServers.includes(srv)),
    ) ?? null
  );
}

export function tileDisplayName(key: TileKey): string {
  switch (key) {
    case 'connectivity':
      return 'Connectivity';
    case 'wifi':
      return 'Wi-Fi';
    case 'bluetooth':
      return 'Bluetooth';
    case 'vpn':
      return 'VPN';
    case 'battery':
      return 'Battery';
    case 'dns':
      return 'DNS';
    case 'dark-mode':
      return 'Dark Mode';
    case 'night-light':
      return 'Night Light';
    case 'tiling':
      return 'Window Tiling';
    case 'gamemode':
      return 'Game Mode';
    case 'media':
      return 'Media';
    case 'do-not-disturb':
      return 'Do Not Disturb';
    case 'keep-awake':
      return 'Keep Awake';
    case 'charge-threshold':
      return 'Limit charging';
    case 'keyboard-backlight':
      return 'Keyboard Backlight';
    case 'volume':
      return 'Volume';
    case 'brightness':
      return 'Brightness';
    case 'microphone':
      return 'Microphone';
  }
}

export interface NightLightTomlSnapshot {
  enabled: boolean;
  temperature: number;
  schedule: NightLightSchedule;
  startTime: string;
  endTime: string;
}

export function serializeConfigToml(
  config: AppConfig,
  nightLight?: NightLightTomlSnapshot,
): string {
  const lines: string[] = [
    '# Control Center configuration.',
    '# Mirrors ~/.config/cosmic-ext-control-center-applet/config.toml',
    '',
    '[modules]',
    `media = ${config.extras.media}`,
    `gamemode = ${config.extras.gamemode}`,
    `charge_threshold = ${config.extras.chargeThreshold}`,
    '',
    '[night_light]',
    `enabled = ${nightLight?.enabled ?? false}`,
    `temperature = ${clampKelvin(nightLight?.temperature ?? 3500)}`,
    `schedule = "${nightLight?.schedule ?? 'sunset'}"`,
    `start_time = "${nightLight?.startTime ?? '20:00'}"`,
    `end_time = "${nightLight?.endTime ?? '06:30'}"`,
    '',
    '[indicators]',
    `battery_low = ${config.indicators.batteryLow}`,
    `battery_low_percent = ${config.indicators.batteryLowPercent}`,
    `wifi_disconnected = ${config.indicators.wifiDisconnected}`,
    `wifi_timeout = "${config.indicators.wifiTimeout}"`,
    `side = "${config.indicators.side}"`,
    '',
    '[appearance]',
    `style = "${config.appearance.style}"`,
    `finish = "${config.appearance.finish}"`,
    `sidebar = ${config.appearance.sidebar}`,
    `sidebar_side = "${config.appearance.sidebarSide}"`,
    `tooltips = ${config.appearance.tooltips}`,
    '',
    '[appearance.icon]',
    `kind = "${config.appearance.icon.kind}"`,
  ];

  if (config.appearance.icon.kind !== 'system') {
    lines.push(`value = "${config.appearance.icon.value}"`);
  }

  for (const inst of config.appearance.layout) {
    lines.push('');
    lines.push('[[appearance.layout]]');
    if (inst.control.kind === 'builtin') {
      lines.push(`control = "${inst.control.key}"`);
    } else {
      lines.push(`control = { custom = ${inst.control.index} }`);
    }
    lines.push(`shape = "${inst.shape}"`);
    lines.push(`col = ${inst.col}`);
    lines.push(`row = ${inst.row}`);
  }

  for (const tile of config.custom) {
    lines.push('');
    lines.push('[[custom]]');
    lines.push(`name = "${tile.name.replace(/"/g, '\\"')}"`);
    lines.push(`icon = "${tile.icon}"`);
    lines.push(`command = [${tile.command.map((c) => `"${c.replace(/"/g, '\\"')}"`).join(', ')}]`);
    lines.push(`shape = "${tile.shape}"`);
    if (tile.detail) {
      lines.push(`detail = "${tile.detail.replace(/"/g, '\\"')}"`);
    }
    if (tile.confirm) {
      lines.push('confirm = true');
    }
    if (!tile.enabled) {
      lines.push('enabled = false');
    }
  }

  return lines.join('\n') + '\n';
}
