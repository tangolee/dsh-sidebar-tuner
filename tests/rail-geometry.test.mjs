import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, 'src', 'rail-geometry.js'), 'utf8');
const sandbox = { Math };
vm.createContext(sandbox);
vm.runInContext(source + '\nthis.__api = { dshstRailGeometryFromRect, dshstRailCollapsedBoxFromRect, dshstRailHasLocalClass, dshstRailFallbackCollapsedGeometry, dshstSameGeometry, dshstFloatingTopBounds, dshstFloatingEffectiveOffset, dshstFloatingNudgeOffset, dshstFloatingDragOffset, dshstRailDropIndex, dshstRailMoveId, dshstRailCommitOrder, dshstComputeRailPlacement, useDshstRailGeometry };', sandbox, { filename: 'src/rail-geometry.js' });
const api = sandbox.__api;

test('rail geometry: scroll-rect measurements round the same four edges used by placement', () => {
  assert.deepEqual({ ...api.dshstRailGeometryFromRect({ left: 12.4, top: 39.6, height: 598.5 }) }, { left: 12, top: 40, maxHeight: 599 });
  assert.deepEqual({ ...api.dshstRailGeometryFromRect({ left: -0.6, top: 0, height: 24 }) }, { left: -1, top: 0, maxHeight: 24 });
  assert.deepEqual({ ...api.dshstRailCollapsedBoxFromRect({ top: 42.2, height: 560.7, left: 9, width: 90 }) }, { top: 35, maxHeight: 561 });
});

test('rail geometry: collapsed fallback uses titlebar height and a 240px minimum height', () => {
  assert.deepEqual({ ...api.dshstRailFallbackCollapsedGeometry(800, 0) }, { left: 8, top: 136, maxHeight: 652 });
  assert.deepEqual({ ...api.dshstRailFallbackCollapsedGeometry(800, 32) }, { left: 8, top: 128, maxHeight: 660 });
  assert.deepEqual({ ...api.dshstRailFallbackCollapsedGeometry(800, -20) }, { left: 8, top: 136, maxHeight: 652 });
  assert.deepEqual({ ...api.dshstRailFallbackCollapsedGeometry(300, 0) }, { left: 8, top: 136, maxHeight: 240 });
  const a = { left: 20, top: 40, maxHeight: 600 };
  assert.equal(api.dshstSameGeometry(a, { ...a }), true);
  assert.equal(api.dshstSameGeometry(a, { ...a, top: 41 }), false);
  assert.equal(api.dshstSameGeometry(null, a), false);
});

test('rail geometry: native collapsed class is detected synchronously without waiting for part tags', () => {
  assert.equal(api.dshstRailHasLocalClass(['wtg9ga_root', 'wtg9ga_collapsed', 'wtg9ga_railIn'], 'collapsed'), true);
  assert.equal(api.dshstRailHasLocalClass(['_abc123_collapsed'], 'collapsed'), true);
  assert.equal(api.dshstRailHasLocalClass(['wtg9ga_root', 'wtg9ga_railIn'], 'collapsed'), false);
  assert.equal(api.dshstRailHasLocalClass(['collapsed'], 'collapsed'), false, 'unhashed unrelated classes are ignored');
  assert.equal(api.dshstRailHasLocalClass(null, 'collapsed'), false);
});

test('rail geometry: Floating bounds keep the anchor floor and footer clearance ceiling', () => {
  assert.deepEqual({ ...api.dshstFloatingTopBounds(100, 700, 200) }, { minTop: 100, maxTop: 492 });
  assert.deepEqual({ ...api.dshstFloatingTopBounds(100, 700.4, 200) }, { minTop: 100, maxTop: 492 });
  assert.deepEqual({ ...api.dshstFloatingTopBounds(100, 701, 0) }, { minTop: 100, maxTop: 693 });
  assert.deepEqual({ ...api.dshstFloatingTopBounds(100, 300, 400) }, { minTop: 100, maxTop: 100 });
});

test('rail geometry: effective offset clamps negative/overflowing values and handles rounding', () => {
  assert.equal(api.dshstFloatingEffectiveOffset(40, 100, 500), 40);
  assert.equal(api.dshstFloatingEffectiveOffset(500, 100, 500), 400);
  assert.equal(api.dshstFloatingEffectiveOffset(-80, 100, 500), 0);
  assert.equal(api.dshstFloatingEffectiveOffset(12.6, 100, 500), 13);
  assert.equal(api.dshstFloatingEffectiveOffset(0, 100, 100), 0);
});

test('rail geometry: ArrowUp/ArrowDown nudges 8px, clamps at bounds and ignores other keys', () => {
  assert.equal(api.dshstFloatingNudgeOffset(8, 180, 'ArrowDown', 100, 300), 16);
  assert.equal(api.dshstFloatingNudgeOffset(8, 180, 'ArrowUp', 100, 300), 0);
  assert.equal(api.dshstFloatingNudgeOffset(12, 220, 'ArrowDown', 100, 220), 12, 'already at the upper bound');
  assert.equal(api.dshstFloatingNudgeOffset(0, 100, 'ArrowUp', 100, 300), 0, 'already at the anchor');
  assert.equal(api.dshstFloatingNudgeOffset(8, 180, 'Home', 100, 300), 8);
  assert.equal(api.dshstFloatingNudgeOffset(20, 160, 'ArrowUp', 100, 300), 12);
});

test('rail geometry: pointer drag follows pixel deltas and clamps at anchor/upper limit', () => {
  assert.equal(api.dshstFloatingDragOffset(8, 188, 200, 224, 180, 500), 32);
  assert.equal(api.dshstFloatingDragOffset(8, 188, 200, 203, 180, 500), 11);
  assert.equal(api.dshstFloatingDragOffset(10, 190, 200, 100, 180, 400), 0, 'cannot drag above anchor');
  assert.equal(api.dshstFloatingDragOffset(10, 190, 200, 800, 180, 400), 220, 'clamps at upper rail bound');
  assert.equal(api.dshstFloatingDragOffset(0, 180, 200, 208, 180, 400), 8);
});

test('rail geometry: drop target chooses the first slot whose midpoint is below the pointer', () => {
  const rects = [
    { top: 10, height: 10 },
    { top: 30, height: 10 },
    { top: 50, height: 10 },
  ];
  assert.equal(api.dshstRailDropIndex(rects, 0), 0);
  assert.equal(api.dshstRailDropIndex(rects, 14.9), 0);
  assert.equal(api.dshstRailDropIndex(rects, 15), 1, 'equal to midpoint is not above it');
  assert.equal(api.dshstRailDropIndex(rects, 34.9), 1);
  assert.equal(api.dshstRailDropIndex(rects, 35), 2);
  assert.equal(api.dshstRailDropIndex(rects, 90), 2);
  assert.equal(api.dshstRailDropIndex([rects[0], null, rects[2]], 20), 2);
  assert.equal(api.dshstRailDropIndex([], 20), -1);
});

test('rail geometry: drag move preserves the existing pre-removal target semantics', () => {
  const ids = ['a', 'b', 'c', 'd'];
  assert.deepEqual(api.dshstRailMoveId(ids, 'a', 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(api.dshstRailMoveId(ids, 'd', 0), ['d', 'a', 'b', 'c']);
  assert.deepEqual(api.dshstRailMoveId(ids, 'b', 1), ids);
  assert.equal(api.dshstRailMoveId(ids, 'missing', 0), ids);
  assert.equal(api.dshstRailMoveId(ids, 'a', 0), ids);
  assert.equal(api.dshstRailMoveId(ids, 'a', -1), ids);
});

test('rail geometry: commit order keeps visible order and appends hidden ids once', () => {
  assert.deepEqual(api.dshstRailCommitOrder(['c', 'a'], ['a', 'b', 'c', 'd']), ['c', 'a', 'b', 'd']);
  assert.deepEqual(api.dshstRailCommitOrder(['a', 'b'], ['a', 'b']), ['a', 'b']);
  assert.deepEqual(api.dshstRailCommitOrder([], ['a', 'b']), ['a', 'b']);
});

test('rail geometry: placement covers native expanded/collapsed and Floating clamp behaviour', () => {
  const base = {
    geom: { left: 20, top: 40, maxHeight: 600 }, collapsedBox: { top: 33, maxHeight: 580 },
    nativeCollapsed: false, floatingStyle: false, savedOffset: 20, liveOffset: 20,
    anchorTop: 40, bottomLimit: 800, railHeight: 200,
  };
  assert.deepEqual({ ...api.dshstComputeRailPlacement(base) }, { effectiveOffset: 20, railLeftPx: 20, railTopPx: 40, railMaxHeightPx: 600 });
  assert.deepEqual({ ...api.dshstComputeRailPlacement({ ...base, nativeCollapsed: true }) }, { effectiveOffset: 20, railLeftPx: 8, railTopPx: 33, railMaxHeightPx: 580 });
  assert.deepEqual({ ...api.dshstComputeRailPlacement({ ...base, floatingStyle: true }) }, { effectiveOffset: 20, railLeftPx: 20, railTopPx: 60, railMaxHeightPx: 600 });
  assert.deepEqual({ ...api.dshstComputeRailPlacement({ ...base, floatingStyle: true, liveOffset: 900 }) }, { effectiveOffset: 552, railLeftPx: 20, railTopPx: 592, railMaxHeightPx: 600 });
  assert.deepEqual({ ...api.dshstComputeRailPlacement({ ...base, floatingStyle: true, liveOffset: -80 }) }, { effectiveOffset: 0, railLeftPx: 20, railTopPx: 40, railMaxHeightPx: 600 });
  assert.deepEqual({ ...api.dshstComputeRailPlacement({ ...base, geom: null, floatingStyle: true, savedOffset: 20, liveOffset: 20, anchorTop: 0 }) }, { effectiveOffset: 20, railLeftPx: 0, railTopPx: 0, railMaxHeightPx: undefined });
  assert.equal(typeof api.useDshstRailGeometry, 'function');
});
