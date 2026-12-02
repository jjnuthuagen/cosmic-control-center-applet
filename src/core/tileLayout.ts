// Free-placement 4-sub-column tile layout engine, ported faithfully from src/tile_layout.rs

export const GRID_COLUMNS = 4;

export type TileKey =
  | 'connectivity'
  | 'wifi'
  | 'bluetooth'
  | 'vpn'
  | 'battery'
  | 'dns'
  | 'dark-mode'
  | 'night-light'
  | 'tiling'
  | 'gamemode'
  | 'media'
  | 'do-not-disturb'
  | 'keep-awake'
  | 'charge-threshold'
  | 'keyboard-backlight'
  | 'volume'
  | 'brightness'
  | 'microphone';

export type TileShape = 'half' | 'small' | 'wide' | 'tall';

export type Control =
  | { kind: 'builtin'; key: TileKey }
  | { kind: 'custom'; index: number };

export interface Instance {
  id: string;
  control: Control;
  shape: TileShape;
  col: number; // 0-based sub-column (0..3)
  row: number; // 0-based row (unbounded)
}

export interface Placement {
  column: number; // 1-based
  row: number; // 1-based
  width: number;
  height: number;
}

export interface Pack {
  tiles: Placement[];
  ghosts: Placement[];
  rows: number;
}

export const DEFAULT_ORDER: readonly TileKey[] = [
  'connectivity',
  'wifi',
  'bluetooth',
  'vpn',
  'dark-mode',
  'night-light',
  'tiling',
  'do-not-disturb',
  'keep-awake',
  'keyboard-backlight',
  'battery',
  'dns',
  'gamemode',
  'media',
  'charge-threshold',
  'volume',
  'brightness',
  'microphone',
];

export const PLACEABLE_BUILTINS: readonly TileKey[] = [
  'connectivity',
  'wifi',
  'bluetooth',
  'vpn',
  'dark-mode',
  'night-light',
  'tiling',
  'do-not-disturb',
  'keep-awake',
  'keyboard-backlight',
  'battery',
  'dns',
  'volume',
  'brightness',
  'microphone',
];

export function shapeColumns(shape: TileShape): number {
  switch (shape) {
    case 'half':
      return 1;
    case 'small':
    case 'tall':
      return 2;
    case 'wide':
      return 4;
  }
}

export function shapeRows(shape: TileShape): number {
  return shape === 'tall' ? 2 : 1;
}

export function defaultShape(key: TileKey): TileShape {
  if (key === 'connectivity') return 'tall';
  if (key === 'volume' || key === 'brightness' || key === 'microphone') return 'wide';
  return 'small';
}

export function allowedShapes(control: Control): TileShape[] {
  if (control.kind === 'custom') {
    return ['half', 'small', 'wide', 'tall'];
  }
  const def = defaultShape(control.key);
  if (def === 'tall') return ['tall'];
  if (def === 'wide') return ['wide'];
  return ['half', 'small', 'wide'];
}

export function shapeWith(
  key: TileKey,
  overrides: Partial<Record<TileKey, TileShape>>,
): TileShape {
  const def = defaultShape(key);
  const override = overrides[key];
  if (!override) return def;
  if (override === 'half' && def !== 'small') return def;
  return override;
}

export function isPlaceable(control: Control): boolean {
  if (control.kind === 'custom') return true;
  return (
    control.key !== 'gamemode' &&
    control.key !== 'media' &&
    control.key !== 'charge-threshold'
  );
}

export function controlsEqual(a: Control, b: Control): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'builtin' && b.kind === 'builtin') return a.key === b.key;
  if (a.kind === 'custom' && b.kind === 'custom') return a.index === b.index;
  return false;
}

export function controlKeyString(control: Control): string {
  return control.kind === 'builtin' ? control.key : `custom:${control.index}`;
}

export function cellsFor(shape: TileShape, col: number, row: number): Array<[number, number]> {
  const w = shapeColumns(shape);
  const h = shapeRows(shape);
  const out: Array<[number, number]> = [];
  for (let dc = 0; dc < w; dc++) {
    for (let dr = 0; dr < h; dr++) {
      out.push([col + dc, row + dr]);
    }
  }
  return out;
}

export function inBounds(shape: TileShape, col: number): boolean {
  return col >= 0 && col + shapeColumns(shape) <= GRID_COLUMNS;
}

export function freeAt(
  layout: readonly Instance[],
  shape: TileShape,
  col: number,
  row: number,
): boolean {
  if (row < 0 || !inBounds(shape, col)) return false;
  const taken = new Set<string>();
  for (const inst of layout) {
    for (const [c, r] of cellsFor(inst.shape, inst.col, inst.row)) {
      taken.add(`${c},${r}`);
    }
  }
  return cellsFor(shape, col, row).every(([c, r]) => !taken.has(`${c},${r}`));
}

export function firstFree(layout: readonly Instance[], shape: TileShape): [number, number] {
  const lastRow = layout.reduce((max, i) => Math.max(max, i.row + shapeRows(i.shape)), 0);
  for (let row = 0; row <= lastRow; row++) {
    for (let col = 0; col < GRID_COLUMNS; col++) {
      if (freeAt(layout, shape, col, row)) {
        return [col, row];
      }
    }
  }
  return [0, lastRow];
}

export function validateLayout(layout: readonly Instance[]): Instance[] {
  const kept: Instance[] = [];
  for (const inst of layout) {
    if (!inBounds(inst.shape, inst.col) || inst.row < 0) continue;
    if (!freeAt(kept, inst.shape, inst.col, inst.row)) continue;
    kept.push(inst);
  }
  return kept;
}

export function resolveOrder(
  stored: readonly TileKey[],
  isEnabled: (key: TileKey) => boolean,
): TileKey[] {
  const seen = new Set<TileKey>();
  const order: TileKey[] = [];
  for (const key of stored) {
    if (!seen.has(key)) {
      seen.add(key);
      order.push(key);
    }
  }
  for (const key of DEFAULT_ORDER) {
    if (!seen.has(key)) {
      seen.add(key);
      order.push(key);
    }
  }
  return order.filter(isEnabled);
}

export function pack(shapes: readonly TileShape[], columns = GRID_COLUMNS): Pack {
  const occupied: boolean[][] = [];
  const ensureRow = (r: number) => {
    while (occupied.length <= r) {
      occupied.push(Array<boolean>(columns).fill(false));
    }
  };
  const tiles: Placement[] = [];

  for (const shape of shapes) {
    const width = shapeColumns(shape);
    const height = shapeRows(shape);
    if (width > columns) continue;

    let placedCol = 0;
    let placedRow = 0;
    let row = 0;
    while (true) {
      ensureRow(row + height - 1);
      let foundCol = -1;
      for (let col = 0; col <= columns - width; col++) {
        let ok = true;
        for (let dc = 0; dc < width && ok; dc++) {
          for (let dr = 0; dr < height && ok; dr++) {
            if (occupied[row + dr][col + dc]) ok = false;
          }
        }
        if (ok) {
          foundCol = col;
          break;
        }
      }
      if (foundCol >= 0) {
        placedCol = foundCol;
        placedRow = row;
        break;
      }
      row++;
    }

    for (let dc = 0; dc < width; dc++) {
      for (let dr = 0; dr < height; dr++) {
        occupied[placedRow + dr][placedCol + dc] = true;
      }
    }

    tiles.push({
      column: placedCol + 1,
      row: placedRow + 1,
      width,
      height,
    });
  }

  const ghosts: Placement[] = [];
  for (let r = 0; r < occupied.length; r++) {
    for (let c = 0; c < columns; c++) {
      if (!occupied[r][c]) {
        ghosts.push({ column: c + 1, row: r + 1, width: 1, height: 1 });
      }
    }
  }

  return { tiles, ghosts, rows: occupied.length };
}

export function gridRowCount(layout: readonly Instance[]): number {
  return layout.reduce((max, i) => Math.max(max, i.row + shapeRows(i.shape)), 0);
}

/**
 * Move an instance at `index` to `(col, row)` if those cells are free once
 * the instance itself is lifted out. Returns null if the move is blocked.
 */
export function moveInstance(
  layout: readonly Instance[],
  index: number,
  col: number,
  row: number,
): Instance[] | null {
  if (index < 0 || index >= layout.length) return null;
  const target = layout[index];
  const rest = layout.filter((_, i) => i !== index);
  if (!freeAt(rest, target.shape, col, row)) return null;
  const next = [...layout];
  next[index] = { ...target, col, row };
  return next;
}

/**
 * Change an instance's shape in place if it fits at its current position, or
 * nudge left within the same row if only right-edge overflow occurs, or fall
 * back to firstFree if needed.
 */
export function resizeInstance(
  layout: readonly Instance[],
  index: number,
  nextShape: TileShape,
): Instance[] {
  if (index < 0 || index >= layout.length) return [...layout];
  const target = layout[index];
  const rest = layout.filter((_, i) => i !== index);
  const clampedCol = Math.min(target.col, GRID_COLUMNS - shapeColumns(nextShape));
  let finalCol = clampedCol;
  let finalRow = target.row;
  if (!freeAt(rest, nextShape, clampedCol, target.row)) {
    [finalCol, finalRow] = firstFree(rest, nextShape);
  }
  const next = [...layout];
  next[index] = { ...target, shape: nextShape, col: finalCol, row: finalRow };
  return next;
}

/**
 * Remove an instance without repacking any other tile.
 */
export function removeInstance(layout: readonly Instance[], index: number): Instance[] {
  return layout.filter((_, i) => i !== index);
}

/**
 * Add a control at the first free slot on the grid.
 */
export function addControl(
  layout: readonly Instance[],
  control: Control,
  shape: TileShape,
  idPrefix = 'inst',
): Instance[] {
  const [col, row] = firstFree(layout, shape);
  return [
    ...layout,
    {
      id: `${idPrefix}-${controlKeyString(control)}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      control,
      shape,
      col,
      row,
    },
  ];
}
