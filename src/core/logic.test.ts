import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRID_COLUMNS,
  Instance,
  addControl,
  firstFree,
  freeAt,
  isPlaceable,
  moveInstance,
  pack,
  removeInstance,
  resizeInstance,
  shapeColumns,
  shapeRows,
  shapeWith,
  validateLayout,
} from './tileLayout';
import {
  BUILTIN_DNS_PROVIDERS,
  clampKelvin,
  createDefaultConfig,
  isTimeInSchedule,
  matchDnsProvider,
  nightLightOverlayRgba,
  parseDnsServers,
  serializeConfigToml,
  shouldShowBatteryBadge,
  shouldShowWifiBadge,
} from './config';

function inst(
  key: 'battery' | 'dns' | 'volume' | 'connectivity',
  shape: 'half' | 'small' | 'wide' | 'tall',
  col: number,
  row: number,
  id = `${key}-${col}-${row}`,
): Instance {
  return { id, control: { kind: 'builtin', key }, shape, col, row };
}

test('shapes measure in sub-columns where a small is two', () => {
  assert.equal(shapeColumns('half'), 1);
  assert.equal(shapeColumns('small'), 2);
  assert.equal(shapeColumns('tall'), 2);
  assert.equal(shapeColumns('wide'), GRID_COLUMNS);
  assert.equal(shapeRows('tall'), 2);
  assert.equal(shapeRows('half'), 1);
  assert.equal(shapeRows('small'), 1);
  assert.equal(shapeRows('wide'), 1);
});

test('half override is only honoured for small-default tiles', () => {
  assert.equal(shapeWith('battery', { battery: 'half' }), 'half');
  assert.equal(shapeWith('volume', { volume: 'half' }), 'wide');
  assert.equal(shapeWith('connectivity', { connectivity: 'half' }), 'tall');
});

test('freeAt checks bounds and overlaps accurately', () => {
  assert.equal(freeAt([], 'wide', 0, 0), true);
  assert.equal(freeAt([], 'small', 3, 0), false); // hangs past right edge
  assert.equal(freeAt([], 'wide', 1, 0), false);

  const layout = [inst('battery', 'small', 0, 0), inst('connectivity', 'tall', 2, 0)];
  assert.equal(freeAt(layout, 'half', 1, 0), false);
  assert.equal(freeAt(layout, 'small', 0, 1), true);
  assert.equal(freeAt(layout, 'small', 2, 1), false); // blocked by Tall from row 0
});

test('firstFree scans row-major and fills gaps before growing', () => {
  const withGap = [inst('battery', 'half', 0, 0), inst('dns', 'small', 2, 0)];
  assert.deepEqual(firstFree(withGap, 'half'), [1, 0]);
  assert.deepEqual(firstFree(withGap, 'small'), [0, 1]);
  assert.deepEqual(firstFree([], 'wide'), [0, 0]);
});

test('validateLayout drops overlaps first-wins and keeps gaps', () => {
  const layout = [
    inst('battery', 'small', 0, 0),
    inst('dns', 'small', 1, 0), // overlaps battery
    inst('dns', 'small', 2, 0), // fits
    inst('volume', 'wide', 0, 5), // gap rows 1-4 preserved
  ];
  const kept = validateLayout(layout);
  assert.equal(kept.length, 3);
  assert.equal(kept[0].col, 0);
  assert.equal(kept[1].col, 2);
  assert.equal(kept[2].row, 5);
});

test('moveInstance lifts tile out so short nudges succeed and collisions fail', () => {
  const layout = [inst('volume', 'wide', 0, 0), inst('dns', 'small', 0, 1)];
  const nudged = moveInstance(layout, 1, 1, 1);
  assert.ok(nudged !== null);
  assert.equal(nudged[1].col, 1);
  assert.equal(nudged[1].row, 1);

  // Blocked by Wide on row 0
  const blocked = moveInstance(layout, 1, 0, 0);
  assert.equal(blocked, null);
});

test('removeInstance leaves other tiles untouched and addControl lands in first gap', () => {
  const layout = [inst('battery', 'small', 0, 0), inst('dns', 'small', 2, 0)];
  const afterRemove = removeInstance(layout, 0);
  assert.equal(afterRemove.length, 1);
  assert.equal(afterRemove[0].col, 2); // did not shift left!

  const afterAdd = addControl(afterRemove, { kind: 'builtin', key: 'battery' }, 'small');
  assert.equal(afterAdd[1].col, 0);
  assert.equal(afterAdd[1].row, 0);
});

test('resizeInstance adapts footprint cleanly without overlaps', () => {
  const layout = [inst('battery', 'small', 2, 0)];
  const widened = resizeInstance(layout, 0, 'wide');
  assert.equal(widened[0].shape, 'wide');
  assert.equal(widened[0].col, 0);
  assert.equal(widened[0].row, 0);
});

test('non-tile controls are marked not placeable', () => {
  assert.equal(isPlaceable({ kind: 'builtin', key: 'media' }), false);
  assert.equal(isPlaceable({ kind: 'builtin', key: 'gamemode' }), false);
  assert.equal(isPlaceable({ kind: 'builtin', key: 'charge-threshold' }), false);
  assert.equal(isPlaceable({ kind: 'builtin', key: 'battery' }), true);
  assert.equal(isPlaceable({ kind: 'custom', index: 0 }), true);
});

test('pack handles mixed shapes without overlap', () => {
  const p = pack(['tall', 'small', 'small'], GRID_COLUMNS);
  assert.equal(p.rows, 2);
  assert.equal(p.ghosts.length, 0);
  assert.deepEqual(p.tiles[0], { column: 1, row: 1, width: 2, height: 2 });
  assert.deepEqual(p.tiles[1], { column: 3, row: 1, width: 2, height: 1 });
  assert.deepEqual(p.tiles[2], { column: 3, row: 2, width: 2, height: 1 });
});

test('battery badge respects charging and threshold', () => {
  const ind = {
    batteryLow: true,
    batteryLowPercent: 20,
    wifiDisconnected: false,
    wifiTimeout: '1m' as const,
    side: 'right' as const,
  };
  assert.equal(shouldShowBatteryBadge(ind, true, false, 15), true);
  assert.equal(shouldShowBatteryBadge(ind, true, false, 20), true);
  assert.equal(shouldShowBatteryBadge(ind, true, false, 21), false);
  assert.equal(shouldShowBatteryBadge(ind, true, true, 5), false); // charging is never low
});

test('wifi badge respects timeout duration and never', () => {
  const ind = {
    batteryLow: false,
    batteryLowPercent: 20,
    wifiDisconnected: true,
    wifiTimeout: '1m' as const,
    side: 'right' as const,
  };
  assert.equal(shouldShowWifiBadge(ind, null), false);
  assert.equal(shouldShowWifiBadge(ind, 30), true);
  assert.equal(shouldShowWifiBadge(ind, 65), false);
  assert.equal(shouldShowWifiBadge({ ...ind, wifiTimeout: 'never' }, 9999), true);
});

test('DNS parser validates IPv4 only and matches providers order-insensitively', () => {
  assert.deepEqual(parseDnsServers('1.1.1.1, 1.0.0.1'), ['1.1.1.1', '1.0.0.1']);
  assert.deepEqual(parseDnsServers('9.9.9.9 149.112.112.112'), ['9.9.9.9', '149.112.112.112']);
  assert.deepEqual(parseDnsServers('2606:4700:4700::1111'), []);
  assert.deepEqual(parseDnsServers('1.1.1.1, nope, 999.0.0.1'), ['1.1.1.1']);

  const cf = matchDnsProvider(BUILTIN_DNS_PROVIDERS, ['1.0.0.1', '1.1.1.1']);
  assert.equal(cf?.id, 'cloudflare');
  const auto = matchDnsProvider(BUILTIN_DNS_PROVIDERS, []);
  assert.equal(auto?.id, 'automatic');
});

test('default config layout is valid and serializes to readable TOML', () => {
  const config = createDefaultConfig();
  assert.deepEqual(validateLayout(config.appearance.layout), config.appearance.layout);
  const toml = serializeConfigToml(config, {
    enabled: true,
    temperature: 3200,
    schedule: 'custom',
    startTime: '20:30',
    endTime: '06:30',
  });
  assert.ok(toml.includes('[[appearance.layout]]'));
  assert.ok(toml.includes('control = "connectivity"'));
  assert.ok(toml.includes('control = "night-light"'));
  assert.ok(toml.includes('[night_light]'));
  assert.ok(toml.includes('temperature = 3200'));
  assert.ok(toml.includes('control = { custom = 0 }'));
});

test('night light Kelvin clamping and warm overlay RGBA behave accurately', () => {
  assert.equal(clampKelvin(1000), 1700);
  assert.equal(clampKelvin(9000), 6500);
  assert.equal(clampKelvin(3500), 3500);

  assert.equal(nightLightOverlayRgba(false, 2500), null);
  assert.equal(nightLightOverlayRgba(true, 6500), null);

  const warm = nightLightOverlayRgba(true, 3500);
  const candle = nightLightOverlayRgba(true, 1700);
  assert.ok(warm !== null && warm.startsWith('rgba(255,'));
  assert.ok(candle !== null && candle.startsWith('rgba(255,'));
  assert.notEqual(warm, candle);
});

test('night light schedule handles both daytime and overnight wrap-around ranges', () => {
  // Overnight: 20:00 (1200) -> 06:30 (390)
  assert.equal(isTimeInSchedule(22 * 60, '20:00', '06:30'), true);
  assert.equal(isTimeInSchedule(2 * 60, '20:00', '06:30'), true);
  assert.equal(isTimeInSchedule(12 * 60, '20:00', '06:30'), false);

  // Same-day range: 09:00 -> 17:00
  assert.equal(isTimeInSchedule(13 * 60, '09:00', '17:00'), true);
  assert.equal(isTimeInSchedule(20 * 60, '09:00', '17:00'), false);
});

