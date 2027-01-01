import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSourceModules } from './helpers/vm-modules.mjs';

async function makeSandbox(initial) {
  const state = { enabled: true, workspaceIcons: {}, workspaceColors: {}, railColors: {}, ...initial };
  const frames = [];
  let nextFrame = 1;
  let listener = null;
  const mkStyle = () => {
    const values = new Map();
    return {
      setProperty(name, value) { values.set(name, String(value)); },
      removeProperty(name) { values.delete(name); },
      getPropertyValue(name) { return values.get(name) || ''; },
    };
  };
  const mkEl = (tagName, className, key, withAttrs = true) => {
    const el = {
      tagName, className, children: [], parentElement: null, style: mkStyle(), _attrs: key === undefined ? {} : { 'data-row-key': key },
      getAttribute(name) { return Object.prototype.hasOwnProperty.call(this._attrs, name) ? this._attrs[name] : null; },
      setAttribute(name, value) { this._attrs[name] = String(value); },
      hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this._attrs, name); },
      removeAttribute(name) { delete this._attrs[name]; },
      querySelector() { return null; }, append(child) { child.parentElement = this; this.children.push(child); },
    };
    return withAttrs ? el : el;
  };
  const groups = [];
  const rows = [];
  const sessions = [];
  for (let i = 0; i < 8; i++) {
    const children = i === 3 ? [] : [mkEl('SPAN', 'hashed_folder_slot')];
    const workspace = mkEl('DIV', '', `workspace:w${i + 1}`);
    workspace.children = children;
    for (const child of children) child.parentElement = workspace;
    const group = { tagName: 'DIV', className: 'hashed_groupSection', children: [], parentElement: null };
    const workspaceWrapper = mkEl('SPAN', 'hashed_hoverCardRoot');
    workspaceWrapper.parentElement = group;
    workspaceWrapper.children = [workspace];
    workspace.parentElement = workspaceWrapper;
    group.children.push(workspaceWrapper);
    const ownSessions = ['a', 'b'].map((suffix) => {
      const session = mkEl('DIV', '', `session:s${i + 1}${suffix}`);
      const wrapper = mkEl('SPAN', 'hashed_hoverCardRoot');
      wrapper.parentElement = group;
      wrapper.children = [session];
      session.parentElement = wrapper;
      group.children.push(wrapper);
      return session;
    });
    groups.push(group);
    rows.push(workspace);
    sessions.push(ownSessions);
  }
  const allRows = rows.concat(...sessions);
  const document = {
    querySelectorAll(sel) {
      if (sel === '[data-row-key^="workspace:"]') return rows;
      if (sel === '[data-dshst-rainbow-index]') return allRows.filter((r) => r.hasAttribute('data-dshst-rainbow-index'));
      if (sel === '[data-dshst-ws-icon]') return [];
      return [];
    },
  };
  const window = {
    requestAnimationFrame(fn) { const id = nextFrame++; frames.push({ id, fn }); return id; },
    cancelAnimationFrame(id) { const i = frames.findIndex((f) => f.id === id); if (i >= 0) frames.splice(i, 1); },
  };
  const sandbox = {
    document, window, console,
    React: { createElement() {} }, ReactDOM: {},
    DSHST_RAINBOW_MODES: Object.freeze(['off', 'icons', 'labels', 'surfaces']),
    DSHST_RAINBOW_TONES: 6,
    DSHST_LIBRARY: Object.freeze({ star: {} }),
    dshstNormalizeColor(value) {
      if (typeof value !== 'string') return null;
      const color = value.trim().toLowerCase();
      return /^#[0-9a-f]{6}$/.test(color) ? color : null;
    },
    dshstGetState: () => state,
    dshstSubscribeState(fn) { listener = fn; return () => { listener = null; }; },
    dshstWatchSidebar() { return () => {}; },
    dshstGlyphMarkup() { return '<svg></svg>'; },
  };
  const synthetic = {
    './element.js': { h: sandbox.React.createElement },
    './store.js': {
      dshstGetState: sandbox.dshstGetState,
      dshstSetState() {},
      dshstSubscribeState: sandbox.dshstSubscribeState,
      DSHST_RAINBOW_MODES: sandbox.DSHST_RAINBOW_MODES,
      DSHST_RAINBOW_TONES: sandbox.DSHST_RAINBOW_TONES,
      dshstNormalizeColor: sandbox.dshstNormalizeColor,
      dshstOrderEntries() {},
      DSHST_RAIL_WIDTHS: {},
      DSHST_ICON_SIZES: {},
    },
    './i18n.js': {
      dshstLocaleLive: () => null, dshstLocaleWaiters: new Set(), dshstUseLocaleRevision() {},
      dshstT: () => '', dshstLocaleBase: () => 'en',
    },
    './bridge.js': { dshstWatchSidebar: sandbox.dshstWatchSidebar },
    './icons.js': {
      DSHST_LIBRARY: sandbox.DSHST_LIBRARY, dshstGlyphMarkup: sandbox.dshstGlyphMarkup,
      dshstGlyphName: () => 'generic', dshstGlyph: () => null,
    },
    './rail-host.js': { useDshstRailStore: null, useDshstRailEntries: null, useDshstRailBodyPublishers: null, useDshstNativeCollapsedFlag: null },
    './rail-geometry.js': { useDshstRailGeometry: null },
    './timeline.js': { useDshstTimelineAppearance: null },
    './rail-overlays.js': { useDshstRailOverlays: null },
    './rail-drag.js': { useDshstRailDrag: null },
    './rail-actions.js': { useDshstRailActions: null },
    './rail-grip.js': { useDshstRailGripMove: null },
    './newyear.js': { useDshstNewYearSpark: null },
    './rail-surface-view.js': { RailSurfaceView: null },
  };
  const api = await loadSourceModules(sandbox, ['rail.js', 'rail-shared.js'], { synthetic });
  const attr = (i) => rows[i].getAttribute('data-dshst-rainbow-index');
  return {
    api,
    rows, sessions, attr,
    sessionAttr(i, j = 0) { return sessions[i][j].getAttribute('data-dshst-rainbow-index'); },
    toneColor(node) { return node.style.getPropertyValue('--dshst-rainbow'); },
    change(patch) { Object.assign(state, patch); listener && listener(state); },
    pump() { while (frames.length) frames.shift().fn(); },
  };
}

test('rainbow row tags: workspace order cycles six tones; each group shares its tone with active/other sessions; missing folder slots still advance', async () => {
  const h = await makeSandbox({ rainbowFolders: 'surfaces' });
  const stop = h.api.dshstInstallWorkspaceIcons();
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => h.attr(i)), ['0', '1', '2', '3', '4', '5', '0', '1']);
  for (let i = 0; i < 8; i++) {
    assert.equal(h.sessionAttr(i, 0), h.attr(i), `session a of workspace ${i + 1}`);
    assert.equal(h.sessionAttr(i, 1), h.attr(i), `session b of workspace ${i + 1}`);
  }
  stop();
  assert.equal(h.rows.every((r) => !r.hasAttribute('data-dshst-rainbow-index')), true);
  assert.equal(h.sessions.flat().every((r) => !r.hasAttribute('data-dshst-rainbow-index')), true);
});

test('rainbow row tags: live mode changes keep tones; off/master off/bad modes clear workspaces and sessions; re-enable restores', async () => {
  const h = await makeSandbox({ rainbowFolders: 'off' });
  const stop = h.api.dshstInstallWorkspaceIcons();
  const cleared = () => h.rows.every((r) => !r.hasAttribute('data-dshst-rainbow-index')) && h.sessions.flat().every((r) => !r.hasAttribute('data-dshst-rainbow-index'));
  assert.equal(cleared(), true);

  h.change({ rainbowFolders: 'icons' });
  h.pump();
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => h.attr(i)), ['0', '1', '2', '3', '4', '5', '0', '1']);
  assert.equal(h.sessionAttr(0), '0');
  h.change({ rainbowFolders: 'labels' });
  h.pump();
  assert.equal(h.attr(5), '5');
  assert.equal(h.sessionAttr(6, 1), '0');

  h.change({ enabled: false });
  h.pump();
  assert.equal(cleared(), true);
  h.change({ enabled: true, rainbowFolders: 'surfaces' });
  h.pump();
  assert.equal(h.attr(6), '0');
  assert.equal(h.sessionAttr(6), '0');

  h.change({ rainbowFolders: 'unknown' });
  h.pump();
  assert.equal(cleared(), true);
  stop();
});

test('custom workspace colours: override only that workspace and its sessions; automatic neighbours keep CSS tone; reset/off clears inline var', async () => {
  const h = await makeSandbox({ rainbowFolders: 'off', workspaceColors: { w2: '#123456', w7: '#aBcDeF' } });
  const stop = h.api.dshstInstallWorkspaceIcons();
  assert.equal(h.toneColor(h.rows[1]), '', 'custom colors stay hidden while the feature is off');
  h.change({ rainbowFolders: 'icons' });
  h.pump();
  assert.equal(h.attr(1), '1');
  assert.equal(h.attr(6), '0');
  assert.equal(h.toneColor(h.rows[1]), '#123456');
  assert.equal(h.rows[1].hasAttribute('data-dshst-rainbow-custom'), true);
  assert.equal(h.toneColor(h.sessions[1][0]), '#123456');
  assert.equal(h.toneColor(h.sessions[1][1]), '#123456');
  assert.equal(h.sessions[1][1].hasAttribute('data-dshst-rainbow-custom'), true);
  assert.equal(h.toneColor(h.rows[6]), '#abcdef');
  assert.equal(h.toneColor(h.sessions[6][0]), '#abcdef');
  assert.equal(h.toneColor(h.rows[0]), '', 'neighbour without override falls back to its palette tone');
  assert.equal(h.rows[0].hasAttribute('data-dshst-rainbow-custom'), false);

  h.change({ workspaceColors: { w2: '#00AA55' } });
  h.pump();
  assert.equal(h.toneColor(h.rows[1]), '#00aa55');
  assert.equal(h.toneColor(h.sessions[1][0]), '#00aa55');
  assert.equal(h.toneColor(h.rows[6]), '', 'removed override returns to automatic palette');
  assert.equal(h.rows[6].hasAttribute('data-dshst-rainbow-custom'), false);

  h.change({ workspaceColors: { w1: '#112233' }, rainbowFolders: 'surfaces' });
  h.pump();
  assert.equal(h.toneColor(h.rows[0]), '#112233');
  assert.equal(h.toneColor(h.sessions[0][1]), '#112233');
  assert.equal(h.toneColor(h.rows[1]), '');

  h.change({ enabled: false });
  h.pump();
  assert.equal(h.rows.concat(h.sessions.flat()).every((r) => !r.hasAttribute('data-dshst-rainbow-index') && !r.hasAttribute('data-dshst-rainbow-custom') && r.style.getPropertyValue('--dshst-rainbow') === ''), true);
  stop();
});

test('active-session follow switch: off clears only session tints while workspaces and custom colours stay; re-enable restores live', async () => {
  const h = await makeSandbox({ rainbowFolders: 'surfaces', workspaceColors: { w2: '#a1b2c3' } });
  const stop = h.api.dshstInstallWorkspaceIcons();
  assert.equal(h.sessionAttr(1, 0), '1');
  assert.equal(h.toneColor(h.sessions[1][0]), '#a1b2c3');

  h.change({ rainbowActiveSession: false });
  h.pump();
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => h.attr(i)), ['0', '1', '2', '3', '4', '5', '0', '1']);
  assert.equal(h.toneColor(h.rows[1]), '#a1b2c3', 'custom workspace colour stays while sessions stop following');
  assert.equal(h.sessions.flat().every((r) => !r.hasAttribute('data-dshst-rainbow-index') && !r.hasAttribute('data-dshst-rainbow-custom') && r.style.getPropertyValue('--dshst-rainbow') === ''), true);

  h.change({ workspaceColors: { w2: '#00aa55' } });
  h.pump();
  assert.equal(h.toneColor(h.rows[1]), '#00aa55', 'workspace colours keep updating live while follow is off');
  assert.equal(h.sessions.flat().every((r) => !r.hasAttribute('data-dshst-rainbow-index')), true);

  h.change({ rainbowActiveSession: true });
  h.pump();
  assert.equal(h.sessionAttr(1, 1), '1');
  assert.equal(h.toneColor(h.sessions[1][1]), '#00aa55', 're-enabling restores custom colour on owned sessions');
  assert.equal(h.sessionAttr(0, 0), '0');

  h.change({ rainbowActiveSession: false, rainbowFolders: 'off' });
  h.pump();
  assert.equal(h.rows.concat(...h.sessions).every((r) => !r.hasAttribute('data-dshst-rainbow-index')), true);
  h.change({ rainbowActiveSession: true });
  h.pump();
  assert.equal(h.rows.concat(...h.sessions).every((r) => !r.hasAttribute('data-dshst-rainbow-index')), true, 'follow alone never enables the folder mode');
  h.change({ rainbowFolders: 'icons' });
  h.pump();
  assert.equal(h.sessionAttr(0, 1), '0');
  assert.equal(h.toneColor(h.sessions[1][0]), '#00aa55');

  h.change({ enabled: false });
  h.pump();
  assert.equal(h.rows.concat(...h.sessions).every((r) => !r.hasAttribute('data-dshst-rainbow-index')), true);
  stop();
});

test('rail colour props: only normalised custom hex adds the marker and inline variable; absent/invalid returns empty', async () => {
  const h = await makeSandbox({});
  const api = h.api;
  const plain = (value) => JSON.parse(JSON.stringify(value));
  assert.deepEqual(plain(api.dshstRailColorProps(undefined, 'home')), {});
  assert.deepEqual(plain(api.dshstRailColorProps({ home: '#A1B2C3', tool: 'red' }, 'home')), { 'data-dshst-color': '', style: { '--dshst-rail-color': '#a1b2c3' } });
  assert.deepEqual(plain(api.dshstRailColorProps({ tool: 'red' }, 'tool')), {});
  assert.deepEqual(plain(api.dshstRailColorProps({}, 'missing')), {});
});
