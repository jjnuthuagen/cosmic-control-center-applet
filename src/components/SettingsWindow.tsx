import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Minus,
  Plus,
  RotateCcw,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  ACCENT_PRESETS,
  AccentPreset,
  AppConfig,
  BadgeSide,
  BadgeTimeout,
  CustomTile,
  PanelIconPreset,
  SidebarSide,
  TileFinish,
  TileStyle,
  createDefaultConfig,
  serializeConfigToml,
  tileDisplayName,
} from '../core/config';
import { SystemState } from '../core/systemState';
import {
  Control,
  GRID_COLUMNS,
  Instance,
  PLACEABLE_BUILTINS,
  TileShape,
  addControl,
  allowedShapes,
  controlKeyString,
  controlsEqual,
  defaultShape,
  freeAt,
  gridRowCount,
  moveInstance,
  removeInstance,
  resizeInstance,
  shapeColumns,
  shapeRows,
} from '../core/tileLayout';
import {
  getIconBaseStyle,
  getTileSurfaceStyle,
} from './ControlCenterPopup';
import {
  BuiltinTileIcon,
  CUSTOM_ICON_CHOICES,
  CustomTileIcon,
  PanelButtonGlyph,
} from './PanelIcons';

type SettingsTab = 'tiles' | 'styling' | 'about';

interface SettingsWindowProps {
  config: AppConfig;
  system: SystemState;
  accent: AccentPreset;
  onUpdateConfig: (updater: (prev: AppConfig) => AppConfig) => void;
  onUpdateSystem: (updater: (prev: SystemState) => SystemState) => void;
  onClose: () => void;
}

function SettingSwitch({
  checked,
  onChange,
  label,
  accentHex,
  dark,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  accentHex: string;
  dark: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
      style={{
        backgroundColor: checked
          ? accentHex
          : dark
            ? 'rgba(255,255,255,0.16)'
            : 'rgba(0,0,0,0.16)',
      }}
    >
      <span
        className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-sm transition-transform ${
          checked ? 'translate-x-5.5' : 'translate-x-0.5'
        }`}
      />
    </button>
  );
}

export function SettingsWindow({
  config,
  system,
  accent,
  onUpdateConfig,
  onUpdateSystem,
  onClose,
}: SettingsWindowProps) {
  const [tab, setTab] = useState<SettingsTab>('tiles');
  const scrollRef = useRef<HTMLDivElement>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [hoverCell, setHoverCell] = useState<{ col: number; row: number } | null>(null);
  const [copiedToml, setCopiedToml] = useState(false);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  // Add custom tile form state
  const [showNewCustom, setShowNewCustom] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCommand, setNewCommand] = useState('');
  const [newIcon, setNewIcon] = useState('terminal');
  const [newShape, setNewShape] = useState<TileShape>('half');
  const [newConfirm, setNewConfirm] = useState(false);
  const [newError, setNewError] = useState<string | null>(null);

  const dark = system.darkMode;
  const layout = config.appearance.layout;
  const previewRows = Math.max(4, gridRowCount(layout) + 1);

  const placedControls = layout.map((i) => i.control);
  const unplacedBuiltins = PLACEABLE_BUILTINS.filter(
    (key) => !placedControls.some((c) => controlsEqual(c, { kind: 'builtin', key })),
  );
  const unplacedCustoms = config.custom
    .map((tile, index) => ({ tile, index }))
    .filter(
      ({ tile, index }) =>
        tile.enabled &&
        !placedControls.some((c) => controlsEqual(c, { kind: 'custom', index })),
    );

  const handleDropAt = (col: number, row: number) => {
    if (dragIndex === null) return;
    onUpdateConfig((prev) => {
      const moved = moveInstance(prev.appearance.layout, dragIndex, col, row);
      if (!moved) return prev;
      return {
        ...prev,
        appearance: { ...prev.appearance, layout: moved },
      };
    });
    setDragIndex(null);
    setHoverCell(null);
  };

  const handleRemove = (index: number) => {
    onUpdateConfig((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        layout: removeInstance(prev.appearance.layout, index),
      },
    }));
  };

  const handleCycleShape = (index: number) => {
    const inst = layout[index];
    if (!inst) return;
    const shapes = allowedShapes(inst.control);
    if (shapes.length <= 1) return;
    const nextShape = shapes[(shapes.indexOf(inst.shape) + 1) % shapes.length];
    onUpdateConfig((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        layout: resizeInstance(prev.appearance.layout, index, nextShape),
      },
    }));
  };

  const handleAddControl = (control: Control, shape: TileShape) => {
    onUpdateConfig((prev) => ({
      ...prev,
      appearance: {
        ...prev.appearance,
        layout: addControl(prev.appearance.layout, control, shape),
      },
    }));
  };

  const handleCreateCustomTile = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    const argv = newCommand
      .trim()
      .split(/\s+/)
      .filter(Boolean);
    if (!trimmedName) {
      setNewError('Enter a name for the tile.');
      return;
    }
    if (argv.length === 0) {
      setNewError('Enter a command to run (e.g. cosmic-screenshot).');
      return;
    }
    const created: CustomTile = {
      id: `custom-${Date.now()}`,
      name: trimmedName,
      icon: newIcon,
      command: argv,
      status: [],
      shape: newShape,
      confirm: newConfirm,
      enabled: true,
    };
    onUpdateConfig((prev) => {
      const nextCustom = [...prev.custom, created];
      const nextIndex = nextCustom.length - 1;
      const nextLayout = addControl(
        prev.appearance.layout,
        { kind: 'custom', index: nextIndex },
        created.shape,
      );
      return {
        ...prev,
        custom: nextCustom,
        appearance: { ...prev.appearance, layout: nextLayout },
      };
    });
    setNewName('');
    setNewCommand('');
    setNewConfirm(false);
    setNewError(null);
    setShowNewCustom(false);
  };

  const handleDeleteCustomTile = (delIndex: number) => {
    onUpdateConfig((prev) => {
      const nextCustom = prev.custom.filter((_, i) => i !== delIndex);
      const nextLayout = prev.appearance.layout
        .filter(
          (inst) =>
            !(inst.control.kind === 'custom' && inst.control.index === delIndex),
        )
        .map((inst) => {
          if (inst.control.kind === 'custom' && inst.control.index > delIndex) {
            return {
              ...inst,
              control: { kind: 'custom' as const, index: inst.control.index - 1 },
            };
          }
          return inst;
        });
      return {
        ...prev,
        custom: nextCustom,
        appearance: { ...prev.appearance, layout: nextLayout },
      };
    });
  };

  const renderPreviewLabel = (inst: Instance): string => {
    if (inst.control.kind === 'custom') {
      return config.custom[inst.control.index]?.name ?? 'Custom';
    }
    return tileDisplayName(inst.control.key);
  };

  const canDropAtHover =
    dragIndex !== null && hoverCell !== null
      ? freeAt(
          layout.filter((_, i) => i !== dragIndex),
          layout[dragIndex].shape,
          hoverCell.col,
          hoverCell.row,
        )
      : false;

  const mutedText = dark ? 'text-zinc-400' : 'text-zinc-600';
  const dividerClass = dark ? 'border-white/10' : 'border-black/10';
  const surfaceBg = dark ? 'bg-[#08080a] text-zinc-100' : 'bg-[#f4f3f7] text-zinc-900';

  const tomlString = serializeConfigToml(config, {
    enabled: system.nightLightEnabled,
    temperature: system.nightLightTemp,
    schedule: system.nightLightSchedule,
    startTime: system.nightLightStart,
    endTime: system.nightLightEnd,
  });

  const handleCopyToml = async () => {
    try {
      await navigator.clipboard.writeText(tomlString);
      setCopiedToml(true);
      window.setTimeout(() => setCopiedToml(false), 1800);
    } catch {
      setCopiedToml(true);
      window.setTimeout(() => setCopiedToml(false), 1800);
    }
  };

  return (
    <section
      role="dialog"
      aria-label="Control Center Settings"
      data-testid="settings-window"
      className={`fixed top-5 left-5 z-20 w-[560px] max-w-[calc(100vw-40px)] h-[calc(100vh-80px)] max-h-[760px] rounded-[18px] flex flex-col overflow-hidden shadow-2xl border-2 ${surfaceBg}`}
      style={{
        borderColor: dark ? 'rgba(116, 210, 224, 0.72)' : 'rgba(100, 116, 139, 0.35)',
      }}
    >
      {/* COSMIC Window Titlebar */}
      <header className="relative flex items-center justify-center h-12 px-4 shrink-0 select-none">
        <h1 className="text-[14px] font-semibold tracking-tight">
          Control Center Settings
        </h1>
        <div className="absolute right-3 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Minimize Settings"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md hover:bg-white/10"
            style={{ color: accent.hex }}
          >
            <Minus size={14} strokeWidth={2.5} />
          </button>
          <span
            aria-hidden="true"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md opacity-75"
            style={{ color: accent.hex }}
          >
            <Square size={11} strokeWidth={2.5} />
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md hover:bg-white/10"
            style={{ color: accent.hex }}
          >
            <X size={14} strokeWidth={2.5} />
          </button>
        </div>
      </header>

      {/* Segmented Tab Bar */}
      <div className="px-6 shrink-0">
        <div
          role="tablist"
          aria-label="Settings sections"
          className="grid grid-cols-3 border-b"
          style={{ borderColor: accent.hex }}
        >
          {(
            [
              { id: 'tiles', label: 'Tiles' },
              { id: 'styling', label: 'Styling' },
              { id: 'about', label: 'About' },
            ] as const
          ).map((item) => {
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(item.id)}
                className={`py-2 text-[14px] font-medium rounded-t-xl transition-colors ${
                  selected
                    ? dark
                      ? 'bg-white/[0.10]'
                      : 'bg-black/[0.08]'
                    : dark
                      ? 'text-zinc-300 hover:bg-white/[0.04]'
                      : 'text-zinc-600 hover:bg-black/[0.04]'
                }`}
                style={
                  selected
                    ? {
                        color: accent.hex,
                        boxShadow: `inset 0 -2px 0 0 ${accent.hex}`,
                      }
                    : undefined
                }
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Tab Content */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto cosmic-scroll px-6 py-5">
        {tab === 'tiles' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-[20px] font-semibold tracking-tight mb-2">
                Controls
              </h2>
              <p className={`text-[13px] leading-relaxed mb-4 ${mutedText}`}>
                This is the grid the panel button opens. Drag a tile to move it — it
                lands only where there is room, and nothing else shifts. Hover a tile
                for the − that removes it, or click its size badge to reshape it.
              </p>

              {/* Free-placement 4-sub-column Grid Editor */}
              <div
                data-testid="settings-tile-grid"
                className={`relative grid grid-cols-4 gap-2 p-2.5 rounded-2xl border ${
                  dark
                    ? 'bg-[#121216] border-white/10'
                    : 'bg-black/[0.04] border-black/10'
                }`}
                style={{
                  gridTemplateRows: `repeat(${previewRows}, 56px)`,
                }}
              >
                {/* Background drop slots (every cell in 4 x previewRows) */}
                {Array.from({ length: previewRows * GRID_COLUMNS }).map((_, idx) => {
                  const row = Math.floor(idx / GRID_COLUMNS);
                  const col = idx % GRID_COLUMNS;
                  const isTarget =
                    hoverCell?.col === col && hoverCell?.row === row;
                  return (
                    <div
                      key={`slot-${col}-${row}`}
                      style={{ gridColumn: col + 1, gridRow: row + 1 }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setHoverCell({ col, row });
                      }}
                      onDragLeave={() => {
                        if (hoverCell?.col === col && hoverCell?.row === row) {
                          setHoverCell(null);
                        }
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropAt(col, row);
                      }}
                      className={`rounded-xl border border-dashed transition-colors ${
                        dragIndex !== null
                          ? isTarget
                            ? canDropAtHover
                              ? 'border-emerald-400 bg-emerald-500/20'
                              : 'border-red-400 bg-red-500/20'
                            : dark
                              ? 'border-white/12 bg-white/[0.015]'
                              : 'border-black/12 bg-black/[0.02]'
                          : 'border-transparent'
                      }`}
                    />
                  );
                })}

                {/* Placed Tile Instances */}
                {layout.map((inst, index) => {
                  const colSpan = shapeColumns(inst.shape);
                  const rowSpan = shapeRows(inst.shape);
                  const isDragging = dragIndex === index;
                  const label = renderPreviewLabel(inst);
                  const shapes = allowedShapes(inst.control);
                  const canResize = shapes.length > 1;
                  const tileSurface = getTileSurfaceStyle(
                    dark,
                    config.appearance.finish,
                    config.appearance.style,
                    inst.control.kind === 'builtin' &&
                      (inst.control.key === 'dark-mode' ||
                        inst.control.key === 'connectivity'),
                    accent,
                  );
                  const iconBox = getIconBaseStyle(
                    dark,
                    config.appearance.style,
                    true,
                    accent,
                  );

                  return (
                    <div
                      key={inst.id}
                      draggable
                      onDragStart={() => setDragIndex(index)}
                      onDragEnd={() => {
                        setDragIndex(null);
                        setHoverCell(null);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setHoverCell({ col: inst.col, row: inst.row });
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        handleDropAt(inst.col, inst.row);
                      }}
                      style={{
                        gridColumn: `${inst.col + 1} / span ${colSpan}`,
                        gridRow: `${inst.row + 1} / span ${rowSpan}`,
                        ...tileSurface,
                        outline: isDragging
                          ? `2px solid ${accent.hex}`
                          : undefined,
                      }}
                      className="group relative flex items-center gap-2.5 px-2.5 py-2 rounded-[13px] cursor-grab active:cursor-grabbing select-none overflow-hidden"
                    >
                      {inst.control.kind === 'builtin' &&
                      inst.control.key === 'connectivity' ? (
                        <div className="flex flex-col justify-between h-full w-full py-0.5 text-[12px]">
                          {(['wifi', 'bluetooth', 'vpn'] as const).map((k) => (
                            <div key={k} className="flex items-center gap-2">
                              <span
                                style={iconBox}
                                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px]"
                              >
                                <BuiltinTileIcon tileKey={k} size={13} active />
                              </span>
                              <span className="truncate font-medium">
                                {tileDisplayName(k)}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <>
                          <span
                            style={iconBox}
                            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] ${
                              inst.shape === 'half' ? 'mx-auto' : ''
                            }`}
                          >
                            {inst.control.kind === 'custom' ? (
                              <CustomTileIcon
                                iconName={
                                  config.custom[inst.control.index]?.icon ??
                                  'terminal'
                                }
                                size={15}
                              />
                            ) : (
                              <BuiltinTileIcon
                                tileKey={inst.control.key}
                                size={15}
                                active
                                darkMode={dark}
                              />
                            )}
                          </span>
                          {inst.shape !== 'half' && (
                            <span className="text-[12px] font-medium truncate">
                              {label}
                            </span>
                          )}
                        </>
                      )}

                      {/* Hover Controls: Resize & Remove */}
                      <div className="absolute top-1 right-1 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        {canResize && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCycleShape(index);
                            }}
                            aria-label={`Change size of ${label}`}
                            title={`Size: ${inst.shape} (click to cycle)`}
                            className="inline-flex h-5 px-1.5 items-center justify-center rounded-md text-[10px] font-semibold uppercase bg-zinc-900/90 text-white border border-white/20 hover:bg-zinc-800"
                          >
                            {inst.shape[0]}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemove(index);
                          }}
                          aria-label={`Remove ${label} from grid`}
                          title={`Remove ${label}`}
                          className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-red-600 hover:bg-red-500 text-white shadow-sm"
                        >
                          <Minus size={12} strokeWidth={2.75} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Not on the grid palette */}
            <div className={`pt-4 border-t ${dividerClass}`}>
              <h3 className="text-[15px] font-semibold mb-1">Not on the grid</h3>
              <p className={`text-[12px] mb-3 ${mutedText}`}>
                Tap one to add it at the first free space.
              </p>

              {unplacedBuiltins.length === 0 && unplacedCustoms.length === 0 ? (
                <p className={`text-[12px] italic ${mutedText}`}>
                  Every available control is already on the grid.
                </p>
              ) : (
                <div
                  data-testid="settings-hidden-palette"
                  className="grid grid-cols-2 gap-2"
                >
                  {unplacedBuiltins.map((key) => {
                    const label = tileDisplayName(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          handleAddControl(
                            { kind: 'builtin', key },
                            defaultShape(key),
                          )
                        }
                        aria-label={`Add ${label} to grid`}
                        className={`flex items-center justify-between px-3 py-2.5 rounded-xl border-2 text-left transition-colors ${
                          dark
                            ? 'border-white/25 hover:border-white/50 bg-white/[0.02]'
                            : 'border-black/25 hover:border-black/50 bg-black/[0.02]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <BuiltinTileIcon tileKey={key} size={16} active />
                          <span className="text-[13px] font-medium truncate">
                            {label}
                          </span>
                        </div>
                        <Plus size={14} className={mutedText} />
                      </button>
                    );
                  })}
                  {unplacedCustoms.map(({ tile, index }) => (
                    <button
                      key={tile.id}
                      type="button"
                      onClick={() =>
                        handleAddControl({ kind: 'custom', index }, tile.shape)
                      }
                      aria-label={`Add ${tile.name} to grid`}
                      className={`flex items-center justify-between px-3 py-2.5 rounded-xl border-2 text-left transition-colors ${
                        dark
                          ? 'border-white/25 hover:border-white/50 bg-white/[0.02]'
                          : 'border-black/25 hover:border-black/50 bg-black/[0.02]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CustomTileIcon iconName={tile.icon} size={16} />
                        <span className="text-[13px] font-medium truncate">
                          {tile.name}
                        </span>
                      </div>
                      <Plus size={14} className={mutedText} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Other controls (non-grid) */}
            <div className={`pt-4 border-t ${dividerClass} space-y-2.5`}>
              <div>
                <h3 className="text-[15px] font-semibold mb-1">Other controls</h3>
                <p className={`text-[12px] ${mutedText}`}>
                  These are not grid tiles: Media is the row under the grid, and Game
                  Mode and the charge limit live inside the Battery page.
                </p>
              </div>
              {(
                [
                  { key: 'media', label: 'Media player row' },
                  { key: 'gamemode', label: 'Game Mode (in Battery page)' },
                  { key: 'chargeThreshold', label: 'Limit charging (in Battery page)' },
                ] as const
              ).map((extra) => (
                <div
                  key={extra.key}
                  className={`flex items-center justify-between px-3 py-2 rounded-xl ${
                    dark ? 'bg-white/[0.04]' : 'bg-black/[0.04]'
                  }`}
                >
                  <span className="text-[13px] font-medium">{extra.label}</span>
                  <SettingSwitch
                    checked={config.extras[extra.key]}
                    label={extra.label}
                    accentHex={accent.hex}
                    dark={dark}
                    onChange={() =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        extras: {
                          ...prev.extras,
                          [extra.key]: !prev.extras[extra.key],
                        },
                      }))
                    }
                  />
                </div>
              ))}
            </div>

            {/* Your custom tiles */}
            <div className={`pt-4 border-t ${dividerClass} space-y-3`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-[15px] font-semibold mb-1">Your tiles</h3>
                  <p className={`text-[12px] ${mutedText}`}>
                    Launchers and command tiles saved in config.toml.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowNewCustom((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[12px] font-semibold shrink-0"
                  style={{ backgroundColor: accent.hex, color: accent.onAccent }}
                >
                  <Plus size={14} />
                  <span>Add tile</span>
                </button>
              </div>

              {showNewCustom && (
                <form
                  onSubmit={handleCreateCustomTile}
                  className={`p-3.5 rounded-xl space-y-2.5 border ${
                    dark
                      ? 'bg-white/[0.04] border-white/10'
                      : 'bg-black/[0.04] border-black/10'
                  }`}
                >
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="custom-name" className={`block text-[11px] mb-1 ${mutedText}`}>
                        Name
                      </label>
                      <input
                        id="custom-name"
                        type="text"
                        value={newName}
                        onChange={(e) => {
                          setNewName(e.target.value);
                          setNewError(null);
                        }}
                        placeholder="Screenshot"
                        className={`w-full px-2.5 py-1.5 rounded-lg text-[12px] border outline-none ${
                          dark
                            ? 'bg-black/40 border-white/15 text-white'
                            : 'bg-white border-black/15 text-zinc-900'
                        }`}
                      />
                    </div>
                    <div>
                      <label htmlFor="custom-cmd" className={`block text-[11px] mb-1 ${mutedText}`}>
                        Command
                      </label>
                      <input
                        id="custom-cmd"
                        type="text"
                        value={newCommand}
                        onChange={(e) => {
                          setNewCommand(e.target.value);
                          setNewError(null);
                        }}
                        placeholder="cosmic-screenshot --interactive=true"
                        className={`w-full px-2.5 py-1.5 rounded-lg text-[12px] font-mono border outline-none ${
                          dark
                            ? 'bg-black/40 border-white/15 text-white'
                            : 'bg-white border-black/15 text-zinc-900'
                        }`}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="custom-icon" className={`block text-[11px] mb-1 ${mutedText}`}>
                        Icon
                      </label>
                      <select
                        id="custom-icon"
                        value={newIcon}
                        onChange={(e) => setNewIcon(e.target.value)}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-[12px] border outline-none ${
                          dark
                            ? 'bg-zinc-900 border-white/15 text-white'
                            : 'bg-white border-black/15 text-zinc-900'
                        }`}
                      >
                        {CUSTOM_ICON_CHOICES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="custom-shape" className={`block text-[11px] mb-1 ${mutedText}`}>
                        Shape
                      </label>
                      <select
                        id="custom-shape"
                        value={newShape}
                        onChange={(e) => setNewShape(e.target.value as TileShape)}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-[12px] border outline-none ${
                          dark
                            ? 'bg-zinc-900 border-white/15 text-white'
                            : 'bg-white border-black/15 text-zinc-900'
                        }`}
                      >
                        <option value="half">Half (icon only)</option>
                        <option value="small">Small</option>
                        <option value="wide">Wide</option>
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-[12px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newConfirm}
                      onChange={(e) => setNewConfirm(e.target.checked)}
                    />
                    <span>Ask for confirmation before running</span>
                  </label>
                  {newError && <p className="text-[11px] text-red-400">{newError}</p>}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowNewCustom(false);
                        setNewError(null);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[12px] ${
                        dark ? 'hover:bg-white/10' : 'hover:bg-black/8'
                      }`}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg text-[12px] font-semibold"
                      style={{ backgroundColor: accent.hex, color: accent.onAccent }}
                    >
                      Create tile
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-1.5">
                {config.custom.map((tile, idx) => (
                  <div
                    key={tile.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl ${
                      dark ? 'bg-white/[0.04]' : 'bg-black/[0.04]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CustomTileIcon iconName={tile.icon} size={15} />
                      <div className="min-w-0">
                        <div className="text-[13px] font-medium truncate">
                          {tile.name}
                        </div>
                        <div className={`text-[11px] font-mono truncate ${mutedText}`}>
                          {tile.command.join(' ')}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <SettingSwitch
                        checked={tile.enabled}
                        label={`Enable ${tile.name}`}
                        accentHex={accent.hex}
                        dark={dark}
                        onChange={() =>
                          onUpdateConfig((prev) => {
                            const nextCustom = prev.custom.map((t, i) =>
                              i === idx ? { ...t, enabled: !t.enabled } : t,
                            );
                            const toggledOn = nextCustom[idx].enabled;
                            let nextLayout = prev.appearance.layout;
                            const hasOnGrid = nextLayout.some(
                              (inst) =>
                                controlKeyString(inst.control) === `custom:${idx}`,
                            );
                            if (toggledOn && !hasOnGrid) {
                              nextLayout = addControl(
                                nextLayout,
                                { kind: 'custom', index: idx },
                                nextCustom[idx].shape,
                              );
                            } else if (!toggledOn && hasOnGrid) {
                              nextLayout = nextLayout.filter(
                                (inst) =>
                                  controlKeyString(inst.control) !== `custom:${idx}`,
                              );
                            }
                            return {
                              ...prev,
                              custom: nextCustom,
                              appearance: { ...prev.appearance, layout: nextLayout },
                            };
                          })
                        }
                      />
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomTile(idx)}
                        aria-label={`Delete ${tile.name}`}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'styling' && (
          <div className="space-y-6">
            {/* Tile style */}
            <div>
              <h2 className="text-[20px] font-semibold tracking-tight mb-1">
                Tile style
              </h2>
              <p className={`text-[13px] mb-3 ${mutedText}`}>
                How strongly a tile shows that its control is on.
              </p>
              <div className="space-y-3" role="radiogroup" aria-label="Tile style">
                {(
                  [
                    {
                      id: 'high',
                      label: 'High contrast',
                      detail:
                        'The whole tile fills with the accent colour when the control is on.',
                    },
                    {
                      id: 'medium',
                      label: 'Medium contrast',
                      detail: 'Only the icon lights up when the control is on.',
                    },
                    {
                      id: 'low',
                      label: 'Low contrast',
                      detail:
                        'Tiles never look switched on. You see what is on after opening it.',
                    },
                  ] as const
                ).map((opt) => {
                  const active = config.appearance.style === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        onUpdateConfig((prev) => ({
                          ...prev,
                          appearance: {
                            ...prev.appearance,
                            style: opt.id as TileStyle,
                          },
                        }))
                      }
                      className="w-full flex items-start gap-3 text-left group"
                    >
                      <span
                        className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2"
                        style={{
                          borderColor: active
                            ? accent.hex
                            : dark
                              ? 'rgba(255,255,255,0.45)'
                              : 'rgba(24,24,27,0.45)',
                          backgroundColor: active ? accent.hex : 'transparent',
                        }}
                      >
                        {active && (
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: accent.onAccent }}
                          />
                        )}
                      </span>
                      <div>
                        <div className="text-[14px] font-medium">{opt.label}</div>
                        <div className={`text-[12px] ${mutedText}`}>{opt.detail}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tile surface (Finish) */}
            <div className={`pt-5 border-t ${dividerClass}`}>
              <h3 className="text-[17px] font-semibold mb-1">Tile surface</h3>
              <p className={`text-[13px] mb-3 ${mutedText}`}>
                How much of the desktop&apos;s frosted glass comes through a tile.
              </p>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tile surface">
                {(
                  [
                    { id: 'solid', label: 'Solid' },
                    { id: 'frosted', label: 'Frosted' },
                    { id: 'outline', label: 'Outline' },
                  ] as const
                ).map((opt) => {
                  const active = config.appearance.finish === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() =>
                        onUpdateConfig((prev) => ({
                          ...prev,
                          appearance: {
                            ...prev.appearance,
                            finish: opt.id as TileFinish,
                          },
                        }))
                      }
                      style={
                        active
                          ? { backgroundColor: accent.hex, color: accent.onAccent }
                          : undefined
                      }
                      className={`py-2 px-3 rounded-xl text-[13px] font-medium ${
                        active
                          ? ''
                          : dark
                            ? 'bg-white/[0.07] text-zinc-100 hover:bg-white/[0.12]'
                            : 'bg-black/[0.07] text-zinc-900 hover:bg-black/[0.12]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Desktop Accent & Theme */}
            <div className={`pt-5 border-t ${dividerClass}`}>
              <h3 className="text-[17px] font-semibold mb-1">COSMIC Theme Accent</h3>
              <p className={`text-[13px] mb-3 ${mutedText}`}>
                Live sync with the desktop accent colour and light/dark appearance.
              </p>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex items-center gap-2.5">
                  {ACCENT_PRESETS.map((preset) => {
                    const selected = config.appearance.accentId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onUpdateConfig((prev) => ({
                            ...prev,
                            appearance: {
                              ...prev.appearance,
                              accentId: preset.id,
                            },
                          }))
                        }
                        aria-label={`Accent color ${preset.name}`}
                        aria-pressed={selected}
                        title={preset.name}
                        style={{ backgroundColor: preset.hex }}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition-transform ${
                          selected
                            ? 'scale-110 ring-2 ring-offset-2 ring-white ring-offset-zinc-900'
                            : 'hover:scale-105'
                        }`}
                      >
                        {selected && <Check size={14} color={preset.onAccent} strokeWidth={3} />}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`text-[12px] ${mutedText}`}>Dark mode</span>
                  <SettingSwitch
                    checked={system.darkMode}
                    label="Toggle desktop dark mode"
                    accentHex={accent.hex}
                    dark={dark}
                    onChange={() =>
                      onUpdateSystem((prev) => ({
                        ...prev,
                        darkMode: !prev.darkMode,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            {/* Panel icon */}
            <div className={`pt-5 border-t ${dividerClass}`}>
              <h3 className="text-[17px] font-semibold mb-1">Panel icon</h3>
              <p className={`text-[13px] mb-3 ${mutedText}`}>
                What the button on the panel shows.
              </p>
              <div className="grid grid-cols-5 gap-2">
                {(
                  [
                    { id: 'system', label: 'System', icon: { kind: 'system' as const } },
                    {
                      id: 'sliders',
                      label: 'Sliders',
                      icon: { kind: 'preset' as const, value: 'sliders' as PanelIconPreset },
                    },
                    {
                      id: 'toggles',
                      label: 'Switches',
                      icon: { kind: 'preset' as const, value: 'toggles' as PanelIconPreset },
                    },
                    {
                      id: 'dials',
                      label: 'Faders',
                      icon: { kind: 'preset' as const, value: 'dials' as PanelIconPreset },
                    },
                    {
                      id: 'grid',
                      label: 'Tiles',
                      icon: { kind: 'preset' as const, value: 'grid' as PanelIconPreset },
                    },
                  ] as const
                ).map((item) => {
                  const selected =
                    item.icon.kind === 'system'
                      ? config.appearance.icon.kind === 'system'
                      : config.appearance.icon.kind === 'preset' &&
                        config.appearance.icon.value === item.icon.value;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        onUpdateConfig((prev) => ({
                          ...prev,
                          appearance: { ...prev.appearance, icon: item.icon },
                        }))
                      }
                      aria-label={`Panel icon ${item.label}`}
                      aria-pressed={selected}
                      style={
                        selected
                          ? { backgroundColor: accent.hex, color: accent.onAccent }
                          : undefined
                      }
                      className={`flex flex-col items-center justify-center gap-1.5 py-3 px-2 rounded-xl transition-colors ${
                        selected
                          ? ''
                          : dark
                            ? 'bg-white/[0.06] hover:bg-white/[0.11]'
                            : 'bg-black/[0.06] hover:bg-black/[0.10]'
                      }`}
                    >
                      <PanelButtonGlyph icon={item.icon} size={20} />
                      <span className="text-[11px] font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Sidebar & Tooltips */}
            <div className={`pt-5 border-t ${dividerClass} space-y-3`}>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[14px] font-medium">Open as a sidebar</div>
                  <div className={`text-[12px] ${mutedText}`}>
                    A full-height strip against the side of the screen instead of a popup.
                  </div>
                </div>
                <SettingSwitch
                  checked={config.appearance.sidebar}
                  label="Open as a sidebar"
                  accentHex={accent.hex}
                  dark={dark}
                  onChange={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      appearance: {
                        ...prev.appearance,
                        sidebar: !prev.appearance.sidebar,
                      },
                    }))
                  }
                />
              </div>

              {config.appearance.sidebar && (
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'left', label: 'Left edge' },
                      { id: 'right', label: 'Right edge' },
                    ] as const
                  ).map((side) => {
                    const active = config.appearance.sidebarSide === side.id;
                    return (
                      <button
                        key={side.id}
                        type="button"
                        onClick={() =>
                          onUpdateConfig((prev) => ({
                            ...prev,
                            appearance: {
                              ...prev.appearance,
                              sidebarSide: side.id as SidebarSide,
                            },
                          }))
                        }
                        style={
                          active
                            ? { backgroundColor: accent.hex, color: accent.onAccent }
                            : undefined
                        }
                        className={`py-2 rounded-xl text-[12px] font-medium ${
                          active
                            ? ''
                            : dark
                              ? 'bg-white/[0.06] hover:bg-white/[0.11]'
                              : 'bg-black/[0.06] hover:bg-black/[0.10]'
                        }`}
                      >
                        {side.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between gap-4 pt-1">
                <div>
                  <div className="text-[14px] font-medium">Show tile tooltips</div>
                  <div className={`text-[12px] ${mutedText}`}>
                    Name the tile when you hover it. Icon-only tiles always show theirs.
                  </div>
                </div>
                <SettingSwitch
                  checked={config.appearance.tooltips}
                  label="Show tile tooltips"
                  accentHex={accent.hex}
                  dark={dark}
                  onChange={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      appearance: {
                        ...prev.appearance,
                        tooltips: !prev.appearance.tooltips,
                      },
                    }))
                  }
                />
              </div>
            </div>

            {/* Panel badges */}
            <div className={`pt-5 border-t ${dividerClass} space-y-3`}>
              <div>
                <h3 className="text-[17px] font-semibold mb-1">Panel badges</h3>
                <p className={`text-[12px] ${mutedText}`}>
                  Small marks beside the panel button, for things worth knowing without
                  opening the popup.
                </p>
              </div>

              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[14px] font-medium">Low battery</div>
                  <div className={`text-[12px] ${mutedText}`}>
                    A red battery at {config.indicators.batteryLowPercent}% or less, unless
                    charging.
                  </div>
                </div>
                <SettingSwitch
                  checked={config.indicators.batteryLow}
                  label="Low battery badge"
                  accentHex={accent.hex}
                  dark={dark}
                  onChange={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      indicators: {
                        ...prev.indicators,
                        batteryLow: !prev.indicators.batteryLow,
                      },
                    }))
                  }
                />
              </div>

              {config.indicators.batteryLow && (
                <div className="flex items-center gap-3 pl-1">
                  <label htmlFor="battery-threshold" className={`text-[12px] ${mutedText}`}>
                    Threshold: {config.indicators.batteryLowPercent}%
                  </label>
                  <input
                    id="battery-threshold"
                    type="range"
                    min={5}
                    max={50}
                    step={5}
                    value={config.indicators.batteryLowPercent}
                    onChange={(e) =>
                      onUpdateConfig((prev) => ({
                        ...prev,
                        indicators: {
                          ...prev.indicators,
                          batteryLowPercent: Number(e.target.value),
                        },
                      }))
                    }
                    className="cosmic-slider flex-1"
                    style={{
                      background: `linear-gradient(to right, ${accent.hex} ${
                        ((config.indicators.batteryLowPercent - 5) / 45) * 100
                      }%, ${
                        dark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.15)'
                      } ${((config.indicators.batteryLowPercent - 5) / 45) * 100}%)`,
                    }}
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[14px] font-medium">Wi-Fi disconnected</div>
                  <div className={`text-[12px] ${mutedText}`}>
                    A red mark when Wi-Fi drops.
                  </div>
                </div>
                <SettingSwitch
                  checked={config.indicators.wifiDisconnected}
                  label="Wi-Fi disconnected badge"
                  accentHex={accent.hex}
                  dark={dark}
                  onChange={() =>
                    onUpdateConfig((prev) => ({
                      ...prev,
                      indicators: {
                        ...prev.indicators,
                        wifiDisconnected: !prev.indicators.wifiDisconnected,
                      },
                    }))
                  }
                />
              </div>

              {config.indicators.wifiDisconnected && (
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: '30s', label: '30s' },
                      { id: '1m', label: '1 min' },
                      { id: '5m', label: '5 min' },
                      { id: 'never', label: 'Until back' },
                    ] as const
                  ).map((t) => {
                    const active = config.indicators.wifiTimeout === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() =>
                          onUpdateConfig((prev) => ({
                            ...prev,
                            indicators: {
                              ...prev.indicators,
                              wifiTimeout: t.id as BadgeTimeout,
                            },
                          }))
                        }
                        style={
                          active
                            ? { backgroundColor: accent.hex, color: accent.onAccent }
                            : undefined
                        }
                        className={`py-1.5 rounded-lg text-[12px] font-medium ${
                          active
                            ? ''
                            : dark
                              ? 'bg-white/[0.06] hover:bg-white/[0.11]'
                              : 'bg-black/[0.06] hover:bg-black/[0.10]'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {(config.indicators.batteryLow || config.indicators.wifiDisconnected) && (
                <div className="flex items-center justify-between pt-1">
                  <span className={`text-[12px] ${mutedText}`}>Which side of the button</span>
                  <div className="flex gap-1.5">
                    {(['left', 'right'] as BadgeSide[]).map((side) => {
                      const active = config.indicators.side === side;
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() =>
                            onUpdateConfig((prev) => ({
                              ...prev,
                              indicators: { ...prev.indicators, side },
                            }))
                          }
                          style={
                            active
                              ? { backgroundColor: accent.hex, color: accent.onAccent }
                              : undefined
                          }
                          className={`px-3 py-1 rounded-lg text-[12px] font-medium capitalize ${
                            active
                              ? ''
                              : dark
                                ? 'bg-white/[0.06] hover:bg-white/[0.11]'
                                : 'bg-black/[0.06] hover:bg-black/[0.10]'
                          }`}
                        >
                          {side}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'about' && (
          <div className="space-y-5">
            <div className="flex flex-col items-center text-center pt-2">
              <div
                className="inline-flex h-16 w-16 items-center justify-center rounded-2xl mb-3 shadow-lg"
                style={{ backgroundColor: accent.hex, color: accent.onAccent }}
              >
                <PanelButtonGlyph
                  icon={{ kind: 'preset', value: 'toggles' }}
                  size={32}
                />
              </div>
              <h2 className="text-[20px] font-semibold tracking-tight">
                Control Center
              </h2>
              <p className={`text-[13px] ${mutedText}`}>Version 0.2.2 · Web Edition</p>
              <p className={`text-[13px] mt-2 max-w-sm ${mutedText}`}>
                For COSMIC. Made in Norway with love. Running in the browser with
                interactive simulated hardware modules, Night Light, and live config.toml
                generation.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <a
                href="/downloads/cosmic-control-center-web_0.2.2_all.deb"
                download="cosmic-control-center-web_0.2.2_all.deb"
                style={{ backgroundColor: accent.hex, color: accent.onAccent }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-semibold hover:brightness-105 transition-all"
              >
                <Download size={14} />
                <span>Download Web Edition (.deb)</span>
              </a>
              <button
                type="button"
                onClick={() => onUpdateConfig(() => createDefaultConfig())}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium ${
                  dark
                    ? 'bg-white/[0.08] hover:bg-white/[0.14]'
                    : 'bg-black/[0.07] hover:bg-black/[0.12]'
                }`}
              >
                <RotateCcw size={14} />
                <span>Reset defaults</span>
              </button>
            </div>

            <div className={`pt-4 border-t ${dividerClass}`}>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-[13px] font-semibold">Live config.toml</h3>
                <button
                  type="button"
                  onClick={handleCopyToml}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[12px] font-medium transition-colors ${
                    dark
                      ? 'bg-white/[0.08] hover:bg-white/[0.14]'
                      : 'bg-black/[0.07] hover:bg-black/[0.12]'
                  }`}
                >
                  {copiedToml ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedToml ? 'Copied' : 'Copy TOML'}</span>
                </button>
              </div>
              <pre
                className={`p-3 rounded-xl text-[11px] font-mono overflow-x-auto max-h-64 cosmic-scroll ${
                  dark
                    ? 'bg-black/60 text-zinc-300 border border-white/10'
                    : 'bg-black/[0.05] text-zinc-800 border border-black/10'
                }`}
              >
                {tomlString}
              </pre>
            </div>
          </div>
        )}
      </div>

      {/* Footer note */}
      <footer
        className={`px-6 py-2.5 border-t text-[11px] flex items-center justify-between shrink-0 ${dividerClass} ${mutedText}`}
      >
        <span>Changes are saved as you make them.</span>
        <span>{layout.length} tiles placed</span>
      </footer>
    </section>
  );
}
