import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, 'src', 'store.js'), 'utf8');
const memory = new Map([['dst-foot-folded', '1']]);
const sandbox = {
  window: {
    localStorage: {
      getItem: (key) => (memory.has(key) ? memory.get(key) : null),
      setItem: (key, value) => { memory.set(key, String(value)); },
    },
  },
  DSHST_LIBRARY: { folder: {}, palette: {}, star: {}, generic: {} },
  console,
};
vm.createContext(sandbox);
vm.runInContext(source + '\nthis.__api = { dshstDefaultState, dshstSanitizeState, dshstMapLegacyOverride, dshstOrderEntries, dshstNormalizeColor, dshstGetState, dshstSetState, dshstSubscribeState };', sandbox);
const api = sandbox.__api;

test('defaults: new density/typography/migration-era fields and no custom map', () => {
  const s = api.dshstDefaultState();
  assert.equal(s.version, 1);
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

test('conversation thread rail: default left, off/left/right survive sanitize, invalid or older records fall back to left', () => {
  assert.equal(api.dshstDefaultState().threadRail, 'left');
  for (const mode of ['off', 'left', 'right']) {
    assert.equal(api.dshstSanitizeState({ threadRail: mode }).threadRail, mode);
  }
  for (const invalid of [true, false, 0, 1, 'center', 'LEFT', '', null, {}, []]) {
    assert.equal(api.dshstSanitizeState({ threadRail: invalid }).threadRail, 'left');
  }
  assert.equal(api.dshstSanitizeState({}).threadRail, 'left');
  const older = api.dshstSanitizeState({ rainbowFolders: 'surfaces', rowHeight: 30 });
  assert.equal(older.threadRail, 'left', 'older stored state without threadRail adopts the default placement');
  assert.equal(api.dshstSanitizeState({ threadRail: 'right', rainbowFolders: 'off' }).threadRail, 'right');
});

test('conversation thread rail: state updates persist off/left/right and notify subscribers', () => {
  const seen = [];
  const off = api.dshstSubscribeState((state) => seen.push(state.threadRail));
  for (const mode of ['right', 'off', 'left']) {
    const next = api.dshstSetState((s) => { s.threadRail = mode; return s; });
    assert.equal(next.threadRail, mode);
    assert.equal(api.dshstGetState().threadRail, mode);
    assert.equal(JSON.parse(memory.get('dsh-sidebar-tuner:state')).threadRail, mode);
  }
  assert.deepEqual(seen, ['right', 'off', 'left']);
  off();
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
