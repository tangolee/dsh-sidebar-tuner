import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, 'src', 'store.js'), 'utf8');
const memory = new Map([['dst-foot-folded', '1']]);
const logs = [];
const sandbox = {
  window: {
    localStorage: {
      getItem: (key) => (memory.has(key) ? memory.get(key) : null),
      setItem: (key, value) => { memory.set(key, String(value)); },
    },
  },
  DSHST_LIBRARY: { folder: {}, palette: {}, star: {}, generic: {} },
  console,
  dshstLog: (...args) => logs.push(args),
};
vm.createContext(sandbox);
vm.runInContext(source + '\nthis.__api = { dshstDefaultState, dshstSanitizeState, dshstCloneState, dshstResetCustomState, dshstHasCustomState, dshstGetState, dshstSetState, dshstSubscribeState, dshstMapLegacyOverride, dshstOrderEntries, dshstNormalizeColor };', sandbox, { filename: 'src/store.js' });
const api = sandbox.__api;

test('defaults: new density/typography/migration-era fields and no custom map', () => {
  const s = api.dshstDefaultState();
  assert.equal(s.version, 3);
  assert.equal(s.enabled, true);
  assert.equal(s.rowHeight, 32);
  assert.equal(s.railGap, null);
  assert.equal(s.terminalLigatures, false);
  assert.equal(s.listScale, 1);
  assert.equal(s.footerScale, 1);
  assert.equal(s.accountScale, 1);
  assert.equal(s.rainbowFolders, 'off');
  assert.equal(s.rainbowActiveSession, true);
  assert.deepEqual({ ...s.railColors }, {});
  assert.deepEqual({ ...s.workspaceColors }, {});
  assert.equal(s.contentLineHeight, 0);
  assert.deepEqual(Array.from(s.fontFeatures), []);
  assert.deepEqual({ ...s.workspaceIcons }, {});
  assert.equal(s.timelineStyle, 'native');
  assert.equal(s.timelinePosition, 'right');
  assert.equal(s.surfaceDepth, 'restrained');
  assert.equal(s.cardDepth, 'restrained');
});

test('surface depth: defaults to restrained, accepts only the three tiers, and resetCustom keeps the appearance choice', () => {
  for (const mode of ['flat', 'restrained', 'tactile']) {
    assert.equal(api.dshstSanitizeState({ surfaceDepth: mode }).surfaceDepth, mode);
  }
  for (const invalid of ['', 'flat-plus', 'TACTILE', null, true, 1, {}, []]) {
    assert.equal(api.dshstSanitizeState({ surfaceDepth: invalid }).surfaceDepth, 'restrained');
  }
  const tactile = api.dshstSanitizeState({ surfaceDepth: 'tactile' });
  assert.equal(api.dshstHasCustomState(tactile), false);
  assert.equal(api.dshstResetCustomState(tactile).surfaceDepth, 'tactile');
  assert.equal(api.dshstSanitizeState({ cardDepth: 'flat' }).cardDepth, 'flat');
  assert.equal(api.dshstSanitizeState({ cardDepth: 'bad' }).cardDepth, 'restrained');
  assert.equal(api.dshstResetCustomState(api.dshstSanitizeState({ cardDepth: 'tactile' })).cardDepth, 'tactile');
  // Alpha states with the old shared control seed the card control once.
  const migrated = api.dshstSanitizeState({ surfaceDepth: 'flat' });
  assert.equal(migrated.surfaceDepth, 'flat');
  assert.equal(migrated.cardDepth, 'flat');
  const split = api.dshstSanitizeState({ surfaceDepth: 'flat', cardDepth: 'tactile' });
  assert.equal(split.surfaceDepth, 'flat');
  assert.equal(split.cardDepth, 'tactile');
  assert.equal(api.dshstDefaultState().surfaceDepth, 'restrained');
  assert.equal(api.dshstDefaultState().cardDepth, 'restrained');
});

test('conversation timeline: experimental studio is off by default (native/right), accepts only known style and position values', () => {
  assert.equal(api.dshstDefaultState().timelineStyle, 'native');
  assert.equal(api.dshstDefaultState().timelinePosition, 'right');
  assert.equal(api.dshstSanitizeState({}).timelineStyle, 'native');
  assert.equal(api.dshstSanitizeState({}).timelinePosition, 'right');
  for (const mode of ['studio', 'native']) {
    assert.equal(api.dshstSanitizeState({ timelineStyle: mode }).timelineStyle, mode);
  }
  for (const side of ['right', 'left']) {
    assert.equal(api.dshstSanitizeState({ timelinePosition: side }).timelinePosition, side);
  }
  for (const invalid of ['', 'native-plus', 'STUDIO', null, true, 1, {}, []]) {
    assert.equal(api.dshstSanitizeState({ timelineStyle: invalid }).timelineStyle, 'native');
    assert.equal(api.dshstSanitizeState({ timelinePosition: invalid }).timelinePosition, 'right');
  }
  const legacy = api.dshstSanitizeState({ version: 1, enabled: true, listScale: 1.2 });
  assert.equal(legacy.version, 3);
  assert.equal(legacy.listScale, 1.2);
  assert.equal(legacy.timelineStyle, 'native');
  assert.equal(legacy.timelinePosition, 'right');
});

test('master switch: enabled defaults true, accepts explicit false, ignores non-boolean values', () => {
  assert.equal(api.dshstDefaultState().enabled, true);
  assert.equal(api.dshstSanitizeState({ enabled: false }).enabled, false);
  assert.equal(api.dshstSanitizeState({ enabled: true }).enabled, true);
  assert.equal(api.dshstSanitizeState({ enabled: 'off' }).enabled, true);
  assert.equal(api.dshstSanitizeState({}).enabled, true);
});

test('rainbow folders: default off, valid modes survive sanitize, invalid or older values fall back to off', () => {
  assert.equal(api.dshstDefaultState().rainbowFolders, 'off');
  for (const mode of ['off', 'icons', 'labels', 'surfaces']) {
    assert.equal(api.dshstSanitizeState({ rainbowFolders: mode }).rainbowFolders, mode);
  }
  for (const invalid of [true, 1, 'rainbow', 'ICONS', '', null, {}, []]) {
    assert.equal(api.dshstSanitizeState({ rainbowFolders: invalid }).rainbowFolders, 'off');
  }
  assert.equal(api.dshstSanitizeState({}).rainbowFolders, 'off');
});

test('active-session follow switch: default on, explicit off/on preserved, non-boolean/old records stay on', () => {
  assert.equal(api.dshstDefaultState().rainbowActiveSession, true);
  assert.equal(api.dshstSanitizeState({ rainbowActiveSession: false }).rainbowActiveSession, false);
  assert.equal(api.dshstSanitizeState({ rainbowActiveSession: true }).rainbowActiveSession, true);
  for (const invalid of ['false', 0, 1, null, {}, []]) {
    assert.equal(api.dshstSanitizeState({ rainbowActiveSession: invalid }).rainbowActiveSession, true);
  }
  const legacy = api.dshstSanitizeState({ rainbowFolders: 'surfaces', workspaceColors: { w1: '#112233' } });
  assert.equal(legacy.rainbowActiveSession, true, 'older stored state adopts the current follow-on behaviour');
});

test('custom colors: only #rrggbb is kept; workspace and rail maps normalise case and drop invalid entries', () => {
  assert.equal(api.dshstNormalizeColor(' #AbCdEf '), '#abcdef');
  for (const invalid of ['abcdef', '#abc', '#1234567', '#gggggg', 'red', 'rgb(1,2,3)', '', null, 123, {}]) {
    assert.equal(api.dshstNormalizeColor(invalid), null);
  }
  const s = api.dshstSanitizeState({
    rainbowFolders: 'off',
    workspaceColors: { w1: ' #FF00AA ', w2: 'red', w3: '#1234567', w4: null },
    railColors: { home: '#00FF88', market: '#1122CC', tool: 'blue', empty: '#abc' },
  });
  assert.equal(s.rainbowFolders, 'off', 'custom colours do not change the colour level');
  assert.deepEqual({ ...s.workspaceColors }, { w1: '#ff00aa' });
  assert.deepEqual({ ...s.railColors }, { home: '#00ff88', market: '#1122cc' });
  assert.deepEqual({ ...api.dshstSanitizeState({ workspaceColors: ['#112233'], railColors: ['#445566'] }).workspaceColors }, {});
});

test('sanitize: clamps numeric ranges, de-duplicates features, keeps valid icons only', () => {
  const s = api.dshstSanitizeState({
    rowHeight: 99,
    railGap: 77,
    listScale: 0.2,
    footerScale: 0.2,
    accountScale: 9,
    contentLineHeight: 9,
    letterSpacing: -9,
    fontWeight: 1234,
    fontFeatures: ['tnum', 'bad', 'tnum', 'calt'],
    terminalLigatures: true,
    icons: { a: 'palette', b: 'missing', c: 'native' },
    workspaceIcons: { ws1: 'star', ws2: 'missing' },
  });
  assert.equal(s.rowHeight, 40);
  assert.equal(s.railGap, 12);
  assert.equal(s.listScale, 0.7);
  assert.equal(s.footerScale, 0.7);
  assert.equal(s.accountScale, 1.6);
  assert.equal(s.contentLineHeight, 2.4);
  assert.equal(s.letterSpacing, -0.05);
  assert.equal(s.fontWeight, 900);
  assert.deepEqual(Array.from(s.fontFeatures), ['calt', 'tnum']);
  assert.equal(s.terminalLigatures, true);
  assert.deepEqual({ ...s.icons }, { a: 'palette', c: 'native' });
  assert.deepEqual({ ...s.workspaceIcons }, { ws1: 'star' });
});

test('sanitize: low bounds and invalid values fall back safely', () => {
  const s = api.dshstSanitizeState({
    rowHeight: 1,
    railGap: -4,
    listScale: 9,
    footerScale: 1.234,
    accountScale: 0.876,
    contentLineHeight: -2,
    letterSpacing: 9,
    fontWeight: -5,
    fontFeatures: 'tnum',
  });
  assert.equal(s.rowHeight, 24);
  assert.equal(s.railGap, 0);
  assert.equal(s.listScale, 1.6);
  assert.equal(s.footerScale, 1.23);
  assert.equal(s.accountScale, 0.88);
  assert.equal(s.contentLineHeight, 0);
  assert.equal(s.letterSpacing, 0.08);
  assert.equal(s.fontWeight, 0);
  assert.deepEqual(Array.from(s.fontFeatures), []);
});

test('sanitize: icon maps drop dangerous keys and use null-prototype maps', () => {
  const raw = JSON.parse('{"__proto__":"palette","constructor":"star","prototype":"folder","ok":"star","fallback":"native"}');
  const s = api.dshstSanitizeState({ icons: raw, workspaceIcons: raw });
  assert.deepEqual(Object.keys(s.icons), ['ok', 'fallback']);
  assert.equal(s.icons.ok, 'star');
  assert.equal(s.icons.fallback, 'native');
  assert.deepEqual(Object.keys(s.workspaceIcons), ['ok']);
  assert.equal(s.workspaceIcons.ok, 'star');
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    assert.equal(Object.hasOwn(s.icons, key), false);
    assert.equal(Object.hasOwn(s.workspaceIcons, key), false);
  }
  assert.equal(Object.getPrototypeOf(s.icons), null);
  assert.equal(Object.getPrototypeOf(s.workspaceIcons), null);
  const arrays = api.dshstSanitizeState({ icons: [], workspaceIcons: [] });
  assert.deepEqual(Object.keys(arrays.icons), []);
  assert.deepEqual(Object.keys(arrays.workspaceIcons), []);
});

test('legacy override.json mapping: listScale/railWidth/foldedGap/typography/terminal; old icon rowHeight is not mapped', () => {
  const raw = {
    listScale: 0.95,
    panelScale: 0.8,
    railWidth: 46,
    rowHeight: 36,
    foldedGap: 0,
    contentLineHeight: 1.6,
    letterSpacing: 0.01,
    fontWeight: 500,
    fontFeatures: ['tnum', 'nope', 'cv11'],
    terminalLigatures: true,
    terminalLetterSpacing: 2,
    fontExclude: ['x'],
    lineHeight: 2,
  };
  const mapped = api.dshstMapLegacyOverride(raw);
  assert.equal(mapped.listScale, 0.95);
  assert.equal(mapped.railWidth, 'wide');
  assert.equal(mapped.railGap, 0);
  assert.equal(mapped.contentLineHeight, 1.6);
  assert.equal(mapped.letterSpacing, 0.01);
  assert.equal(mapped.fontWeight, 500);
  assert.deepEqual(Array.from(mapped.fontFeatures), ['tnum', 'cv11']);
  assert.equal(mapped.terminalLigatures, true);
  assert.equal(Object.hasOwn(mapped, 'rowHeight'), false);
  assert.equal(Object.hasOwn(mapped, 'panelScale'), false);
  assert.equal(Object.hasOwn(mapped, 'terminalLetterSpacing'), false);
  assert.equal(Object.hasOwn(mapped, 'lineHeight'), false);
  assert.equal(Object.hasOwn(mapped, 'fontExclude'), false);
});

test('legacy mapping edge cases: absent/null returns null; tiny railWidth compact; 40 comfortable', () => {
  assert.equal(api.dshstMapLegacyOverride(null), null);
  assert.equal(api.dshstMapLegacyOverride({}), null);
  assert.equal(api.dshstMapLegacyOverride({ railWidth: 38 }).railWidth, 'compact');
  assert.equal(api.dshstMapLegacyOverride({ railWidth: 40 }).railWidth, 'comfortable');
  assert.equal(api.dshstMapLegacyOverride({ railWidth: 44 }).railWidth, 'comfortable');
  assert.equal(api.dshstMapLegacyOverride({ railWidth: 45 }).railWidth, 'wide');
});

test('order entries: stored order first, unknown ids ignored, new entries appended in registration order', () => {
  const entries = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const ordered = api.dshstOrderEntries(entries, ['c', 'ghost', 'a']).map((e) => e.id);
  assert.deepEqual(ordered, ['c', 'a', 'b', 'd']);
});

test('schema: defaults use fresh factories; clone copies mutable fields without sharing', () => {
  const a = api.dshstDefaultState();
  const b = api.dshstDefaultState();
  a.order.push('x');
  a.workspaceColors.w1 = '#112233';
  assert.deepEqual(Array.from(b.order), []);
  assert.deepEqual({ ...b.workspaceColors }, {});
  const draft = api.dshstCloneState(b);
  draft.fontFeatures.push('tnum');
  draft.order.push('a');
  draft.hidden.push('b');
  draft.icons.a = 'palette';
  draft.workspaceIcons.w = 'star';
  draft.railColors.home = '#abcdef';
  draft.workspaceColors.w = '#abcdef';
  assert.deepEqual(Array.from(b.fontFeatures), []);
  assert.deepEqual(Array.from(b.order), []);
  assert.deepEqual(Array.from(b.hidden), []);
  assert.deepEqual({ ...b.icons }, {});
  assert.deepEqual({ ...b.workspaceIcons }, {});
  assert.deepEqual({ ...b.railColors }, {});
  assert.deepEqual({ ...b.workspaceColors }, {});
});

test('schema: custom-state helper/reset cover only layout/icon/folder customization, keeping typography and timeline', () => {
  const fresh = api.dshstSanitizeState({});
  assert.equal(api.dshstHasCustomState(fresh), false);
  const custom = api.dshstSanitizeState({
    enabled: true, railStyle: 'floating', listScale: 1.2, fontWeight: 600, fontFeatures: ['calt'], terminalLigatures: true,
    timelineStyle: 'studio', timelinePosition: 'left',
    floatingOffset: 14, railFolded: true, rainbowFolders: 'surfaces', rainbowActiveSession: false,
    workspaceColors: { w1: '#112233' }, railColors: { home: '#445566' },
    workspaceIcons: { w1: 'star' }, order: ['a'], hidden: ['b'], icons: { a: 'palette' },
  });
  assert.equal(api.dshstHasCustomState(custom), true);
  const reset = api.dshstResetCustomState(custom);
  assert.equal(api.dshstHasCustomState(reset), false);
  for (const key of ['order', 'hidden']) assert.deepEqual(Array.from(reset[key]), []);
  for (const key of ['icons', 'workspaceIcons', 'railColors', 'workspaceColors']) assert.deepEqual({ ...reset[key] }, {});
  assert.equal(reset.floatingOffset, 0);
  assert.equal(reset.railFolded, false);
  assert.equal(reset.rainbowFolders, 'off');
  assert.equal(reset.rainbowActiveSession, true);
  // Appearance/typography choices outside the customisation subset survive.
  assert.equal(reset.railStyle, 'floating');
  assert.equal(reset.listScale, 1.2);
  assert.equal(reset.fontWeight, 600);
  assert.deepEqual(Array.from(reset.fontFeatures), ['calt']);
  assert.equal(reset.terminalLigatures, true);
  assert.equal(reset.timelineStyle, 'studio');
  assert.equal(reset.timelinePosition, 'left');
  // Only the persistent subset counts as customised, not style/typography/timeline prefs.
  assert.equal(api.dshstHasCustomState(api.dshstSanitizeState({ railStyle: 'floating', listScale: 1.2, timelineStyle: 'studio' })), false);
});

test('schema: setState clones through the field table, sanitizes, persists, and resets through defaultState', () => {
  const changed = api.dshstSetState((s) => {
    s.listScale = 1.25;
    s.order.push('a');
    s.workspaceColors.w = '#ABCDEF';
    s.timelineStyle = 'studio';
    return s;
  });
  assert.equal(changed.listScale, 1.25);
  assert.deepEqual(Array.from(changed.order), ['a']);
  assert.deepEqual({ ...changed.workspaceColors }, { w: '#abcdef' });
  assert.equal(changed.timelineStyle, 'studio');
  const persisted = JSON.parse(memory.get('dsh-sidebar-tuner:state'));
  assert.equal(persisted.listScale, 1.25);
  assert.deepEqual(persisted.order, ['a']);
  const reset = api.dshstSetState(() => api.dshstDefaultState());
  assert.equal(reset.listScale, 1);
  assert.deepEqual(Array.from(reset.order), []);
  assert.equal(reset.timelineStyle, 'native');
  assert.equal(reset.timelinePosition, 'right');
});

test('floating style: legacy alpha persisted names migrate to canonical keys without losing values', () => {
  const legacyStyle = 'qo' + 'der';
  const legacyOffset = legacyStyle + 'Offset';
  const migrated = api.dshstSanitizeState({ version: 2, railStyle: legacyStyle, [legacyOffset]: 14 });
  assert.equal(migrated.version, 3);
  assert.equal(migrated.railStyle, 'floating');
  assert.equal(migrated.floatingOffset, 14);
  assert.equal(Object.hasOwn(migrated, legacyOffset), false);
  const canonicalWins = api.dshstSanitizeState({ railStyle: 'floating', floatingOffset: 5, [legacyOffset]: 99 });
  assert.equal(canonicalWins.floatingOffset, 5);
  const legacyWidth = api.dshstSanitizeState({ buttonSize: 36, railStyle: legacyStyle, railWidth: undefined });
  assert.equal(legacyWidth.railWidth, 'compact');
});

test('setState: mutator throw rolls back atomically without persist or listeners', () => {
  const before = api.dshstGetState();
  const persistedBefore = memory.get('dsh-sidebar-tuner:state');
  const mirrorBefore = memory.get('dst-foot-folded');
  let calls = 0;
  const off = api.dshstSubscribeState(() => { calls += 1; });
  let result;
  try {
    result = api.dshstSetState((s) => {
      s.listScale = 1.55;
      s.order.push('partial');
      s.icons.a = 'palette';
      throw new Error('boom');
    });
  } finally {
    off();
  }
  assert.equal(result, before);
  assert.equal(api.dshstGetState(), before);
  assert.equal(api.dshstGetState().listScale, before.listScale);
  assert.deepEqual(Array.from(api.dshstGetState().order), Array.from(before.order));
  assert.deepEqual({ ...api.dshstGetState().icons }, { ...before.icons });
  assert.equal(calls, 0);
  assert.equal(memory.get('dsh-sidebar-tuner:state'), persistedBefore);
  assert.equal(memory.get('dst-foot-folded'), mirrorBefore);
  assert.equal(logs.some((args) => args[0] === 'state mutation failed'), true);
});

test('getState: returns a deeply frozen read-only snapshot; nested writes are rejected', () => {
  const state = api.dshstGetState();
  assert.equal(Object.isFrozen(state), true);
  for (const key of ['order', 'hidden', 'fontFeatures', 'icons', 'workspaceIcons', 'workspaceColors', 'railColors']) {
    assert.equal(Object.isFrozen(state[key]), true, `${key} is frozen`);
  }
  assert.throws(() => { state.listScale = 1.33; }, /TypeError/);
  assert.throws(() => { state.order.push('bypass'); }, /TypeError/);
  assert.throws(() => { state.icons.injected = 'star'; }, /TypeError/);
  assert.throws(() => { state.workspaceColors.w1 = '#112233'; }, /TypeError/);
  const next = api.dshstSetState((draft) => { draft.listScale = 1.05; return draft; });
  assert.equal(Object.isFrozen(next), true);
  assert.equal(api.dshstGetState().listScale, 1.05);
});
