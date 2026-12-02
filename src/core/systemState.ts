// Simulated COSMIC desktop hardware and module states for the web edition
import { NightLightSchedule } from './config';

export type PowerProfile = 'power-saver' | 'balanced' | 'performance';
export type KeyboardLevel = 0 | 1 | 2 | 3; // Off, Low, Medium, High

export interface WifiNetwork {
  ssid: string;
  signal: number; // 0..100
  secured: boolean;
  known: boolean;
  enterprise?: boolean;
}

export interface BluetoothDevice {
  id: string;
  name: string;
  kind: 'headphones' | 'mouse' | 'keyboard' | 'speaker';
  connected: boolean;
  paired: boolean;
  battery?: number;
}

export interface VpnProfile {
  id: string;
  name: string;
  protocol: 'WireGuard' | 'OpenVPN';
  region: string;
  connected: boolean;
}

export interface MediaTrack {
  title: string;
  artist: string;
  player: string;
}

export interface SystemState {
  // Theme & desktop
  darkMode: boolean;
  nightLightEnabled: boolean;
  nightLightTemp: number; // Kelvin (1700..6500)
  nightLightSchedule: NightLightSchedule;
  nightLightStart: string; // HH:MM
  nightLightEnd: string; // HH:MM
  tiling: boolean;
  doNotDisturb: boolean;
  keepAwake: boolean;
  keepAwakeHeldBy: string | null;
  keyboardBacklight: KeyboardLevel;

  // Wi-Fi
  wifiEnabled: boolean;
  airplaneMode: boolean;
  wifiConnectedSsid: string | null;
  wifiIpv4: string;
  wifiMac: string;
  wifiLostAt: number | null; // epoch ms when disconnected
  wifiNetworks: WifiNetwork[];

  // Bluetooth
  bluetoothEnabled: boolean;
  bluetoothDevices: BluetoothDevice[];

  // VPN
  vpnProfiles: VpnProfile[];

  // Battery & Power
  batteryPercent: number;
  batteryCharging: boolean;
  batteryTimeRemaining: string;
  powerProfile: PowerProfile;
  gameMode: boolean;
  chargeLimit: boolean;

  // DNS
  dnsServers: string[];
  dnsConnectionName: string;

  // Audio & Display
  volume: number; // 0..100
  muted: boolean;
  brightness: number; // 10..100
  dimmed: boolean;
  microphone: number; // 0..100
  microphoneMuted: boolean;

  // Media
  mediaPlaying: boolean;
  mediaTrackIndex: number;
  mediaTracks: MediaTrack[];
}

export const INITIAL_SYSTEM_STATE: SystemState = {
  darkMode: true,
  nightLightEnabled: false,
  nightLightTemp: 3500,
  nightLightSchedule: 'sunset',
  nightLightStart: '20:00',
  nightLightEnd: '06:30',
  tiling: false,
  doNotDisturb: false,
  keepAwake: false,
  keepAwakeHeldBy: null,
  keyboardBacklight: 0,

  wifiEnabled: true,
  airplaneMode: false,
  wifiConnectedSsid: 'Fjord-5G',
  wifiIpv4: '192.168.1.42',
  wifiMac: 'A4:83:E7:2B:91:0F',
  wifiLostAt: null,
  wifiNetworks: [
    { ssid: 'Fjord-5G', signal: 92, secured: true, known: true },
    { ssid: 'COSMIC-Lab', signal: 78, secured: true, known: true },
    { ssid: 'Nordic-Guest', signal: 64, secured: false, known: false },
    { ssid: 'Studio-WiFi6', signal: 53, secured: true, known: false },
    { ssid: 'Eduroam-Corp', signal: 48, secured: true, known: false, enterprise: true },
    { ssid: 'Mesh-Office-2', signal: 37, secured: true, known: false },
    { ssid: 'CoffeeRoasters', signal: 24, secured: false, known: false },
  ],

  bluetoothEnabled: true,
  bluetoothDevices: [
    { id: 'bt-1', name: 'Sony WH-1000XM5', kind: 'headphones', connected: true, paired: true, battery: 84 },
    { id: 'bt-2', name: 'MX Master 3S', kind: 'mouse', connected: true, paired: true, battery: 62 },
    { id: 'bt-3', name: 'Keychron Q1 Pro', kind: 'keyboard', connected: false, paired: true },
    { id: 'bt-4', name: 'Sonos Roam', kind: 'speaker', connected: false, paired: true },
  ],

  vpnProfiles: [
    { id: 'vpn-1', name: 'Oslo WireGuard', protocol: 'WireGuard', region: 'NO-OSL', connected: false },
    { id: 'vpn-2', name: 'Work Bastion', protocol: 'OpenVPN', region: 'EU-WEST', connected: false },
    { id: 'vpn-3', name: 'Mullvad SE-STO', protocol: 'WireGuard', region: 'SE-STO', connected: false },
  ],

  batteryPercent: 80,
  batteryCharging: false,
  batteryTimeRemaining: '5h 42m',
  powerProfile: 'balanced',
  gameMode: false,
  chargeLimit: true,

  dnsServers: [], // Automatic (DHCP)
  dnsConnectionName: 'Fjord-5G',

  volume: 90,
  muted: false,
  brightness: 100,
  dimmed: false,
  microphone: 72,
  microphoneMuted: false,

  mediaPlaying: true,
  mediaTrackIndex: 0,
  mediaTracks: [
    { title: 'Fjord Lights (Ambient Mix)', artist: 'Aurora Borealis', player: 'Amberol' },
    { title: 'Midnight Wayland', artist: 'System76 Synth', player: 'Amberol' },
    { title: 'Nordic Rain', artist: 'Oslo Sessions', player: 'Amberol' },
  ],
};

export function keyboardLevelLabel(level: KeyboardLevel): string {
  switch (level) {
    case 0:
      return 'Off';
    case 1:
      return 'Low';
    case 2:
      return 'Medium';
    case 3:
      return 'High';
  }
}

export function powerProfileLabel(profile: PowerProfile): string {
  switch (profile) {
    case 'power-saver':
      return 'Power Saver';
    case 'balanced':
      return 'Balanced';
    case 'performance':
      return 'Performance';
  }
}
