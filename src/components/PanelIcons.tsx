import {
  Activity,
  Battery,
  BatteryCharging,
  BatteryLow,
  Bell,
  BellOff,
  Bluetooth,
  BluetoothOff,
  Camera,
  Coffee,
  Globe,
  Keyboard,
  LayoutGrid,
  LogOut,
  MessageSquarePlus,
  Mic,
  MicOff,
  Moon,
  Power,
  RotateCcw,
  Settings,
  Shield,
  Sliders,
  Square,
  Sun,
  Sunset,
  Terminal,
  Volume1,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wrench,
} from 'lucide-react';
import { PanelIcon } from '../core/config';
import { TileKey } from '../core/tileLayout';

export function PanelButtonGlyph({
  icon,
  size = 18,
  className = '',
}: {
  icon: PanelIcon;
  size?: number;
  className?: string;
}) {
  if (icon.kind === 'system') {
    return <Settings size={size} className={className} strokeWidth={2} />;
  }
  if (icon.kind === 'custom') {
    return <Sliders size={size} className={className} strokeWidth={2} />;
  }

  switch (icon.value) {
    case 'toggles':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
          <path d="M4.5 1.5h7a3 3 0 0 1 0 6h-7a3 3 0 0 1 0-6zm7 1.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z" />
          <path d="M4.5 8.5h7a3 3 0 0 1 0 6h-7a3 3 0 0 1 0-6zm0 1.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z" />
        </svg>
      );
    case 'sliders':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
          <rect x="1" y="4.25" width="14" height="1.5" rx="0.75" />
          <rect x="1" y="10.25" width="14" height="1.5" rx="0.75" />
          <circle cx="5" cy="5" r="2.75" />
          <circle cx="11" cy="11" r="2.75" />
        </svg>
      );
    case 'dials':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
          <rect x="4.25" y="1" width="1.5" height="14" rx="0.75" />
          <rect x="10.25" y="1" width="1.5" height="14" rx="0.75" />
          <circle cx="5" cy="10.5" r="2.75" />
          <circle cx="11" cy="5.5" r="2.75" />
        </svg>
      );
    case 'grid':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
          <rect x="1" y="1" width="6" height="6" rx="1.5" />
          <rect x="9" y="1" width="6" height="6" rx="1.5" />
          <rect x="1" y="9" width="6" height="6" rx="1.5" />
          <rect x="9" y="9" width="6" height="6" rx="1.5" />
        </svg>
      );
  }
}

export function BuiltinTileIcon({
  tileKey,
  size = 18,
  active,
  muted,
  charging,
  lowBattery,
  darkMode,
  tiling,
}: {
  tileKey: TileKey;
  size?: number;
  active?: boolean;
  muted?: boolean;
  charging?: boolean;
  lowBattery?: boolean;
  darkMode?: boolean;
  tiling?: boolean;
}) {
  const props = { size, strokeWidth: 1.9, 'aria-hidden': true as const };

  switch (tileKey) {
    case 'wifi':
      return active ? <Wifi {...props} /> : <WifiOff {...props} />;
    case 'bluetooth':
      return active ? <Bluetooth {...props} /> : <BluetoothOff {...props} />;
    case 'vpn':
      return <Shield {...props} />;
    case 'dark-mode':
      return darkMode ? <Moon {...props} /> : <Sun {...props} />;
    case 'night-light':
      return <Sunset {...props} />;
    case 'tiling':
      return tiling ? <LayoutGrid {...props} /> : <Square {...props} />;
    case 'do-not-disturb':
      return active ? <BellOff {...props} /> : <Bell {...props} />;
    case 'keep-awake':
      return <Coffee {...props} />;
    case 'keyboard-backlight':
      return <Keyboard {...props} />;
    case 'battery':
      if (charging) return <BatteryCharging {...props} />;
      if (lowBattery) return <BatteryLow {...props} />;
      return <Battery {...props} />;
    case 'dns':
      return <Globe {...props} />;
    case 'volume':
      if (muted) return <VolumeX {...props} />;
      return active ? <Volume2 {...props} /> : <Volume1 {...props} />;
    case 'brightness':
      return <Sun {...props} />;
    case 'microphone':
      return muted ? <MicOff {...props} /> : <Mic {...props} />;
    case 'connectivity':
      return <Wifi {...props} />;
    default:
      return <Sliders {...props} />;
  }
}

export function CustomTileIcon({
  iconName,
  size = 18,
}: {
  iconName: string;
  size?: number;
}) {
  const props = { size, strokeWidth: 1.9, 'aria-hidden': true as const };
  switch (iconName) {
    case 'settings':
      return <Wrench {...props} />;
    case 'terminal':
      return <Terminal {...props} />;
    case 'message':
      return <MessageSquarePlus {...props} />;
    case 'power':
      return <Power {...props} />;
    case 'rotate-ccw':
      return <RotateCcw {...props} />;
    case 'log-out':
      return <LogOut {...props} />;
    case 'camera':
      return <Camera {...props} />;
    case 'monitor':
      return <Activity {...props} />;
    default:
      return <Terminal {...props} />;
  }
}

export const CUSTOM_ICON_CHOICES = [
  { id: 'terminal', label: 'Terminal' },
  { id: 'settings', label: 'Settings' },
  { id: 'camera', label: 'Camera' },
  { id: 'monitor', label: 'Monitor' },
  { id: 'message', label: 'Notes' },
  { id: 'power', label: 'Power' },
  { id: 'rotate-ccw', label: 'Restart' },
  { id: 'log-out', label: 'Log out' },
] as const;
