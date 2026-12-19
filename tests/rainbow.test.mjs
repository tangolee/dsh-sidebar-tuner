import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, 'src', 'rail.js'), 'utf8');

function makeSandbox(initial) {
  const state = { enabled: true, workspaceIcons: {}, ...initial };
  const frames = [];
  let nextFrame = 1;
  let listener = null;
  const mkSpan = (className) => ({
    tagName: 'SPAN', className, children: [], _attrs: {},
    getAttribute(name) { return Object.prototype.hasOwnProperty.call(this._attrs, name) ? this._attrs[name] : null; },
    setAttribute(name, value) { this._attrs[name] = String(value); },
    hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this._attrs, name); },
    removeAttribute(name) { delete this._attrs[name]; },
    querySelector() { return null; }, append() {},
  });
  const row = (key, withFolder = true) => {
    const children = withFolder ? [mkSpan('hashed_folder_slot')] : [];
    return {
      tagName: 'DIV', children, _attrs: { 'data-row-key': key },
      getAttribute(name) { return Object.prototype.hasOwnProperty.call(this._attrs, name) ? this._attrs[name] : null; },
      setAttribute(name, value) { this._attrs[name] = String(value); },
      hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this._attrs, name); },
      removeAttribute(name) { delete this._attrs[name]; },
    };
  };
  const rows = Array.from({ length: 8 }, (_, i) => row(`workspace:w${i + 1}`, i !== 3));
  const document = {
    querySelectorAll(sel) {
      if (sel === '[data-row-key^="workspace:"]') return rows;
      if (sel === '[data-dshst-rainbow-index]') return rows.filter((r) => r.hasAttribute('data-dshst-rainbow-index'));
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
    dshstGetState: () => state,
    dshstSubscribeState(fn) { listener = fn; return () => { listener = null; }; },
    dshstWatchSidebar() { return () => {}; },
    dshstGlyphMarkup() { return '<svg></svg>'; },
  };
  vm.createContext(sandbox);
  vm.runInContext(source + '\n;this.__api = { dshstInstallWorkspaceIcons };', sandbox);
  const attr = (i) => rows[i].getAttribute('data-dshst-rainbow-index');
  return {
    api: sandbox.__api,
    rows, attr,
    change(patch) { Object.assign(state, patch); listener && listener(state); },
    pump() { while (frames.length) frames.shift().fn(); },
  };
}

test('rainbow row tags: workspace order cycles six tones, missing folder slots still advance the cycle', () => {
  const h = makeSandbox({ rainbowFolders: 'surfaces' });
  const stop = h.api.dshstInstallWorkspaceIcons();
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => h.attr(i)), ['0', '1', '2', '3', '4', '5', '0', '1']);
  stop();
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => h.attr(i)), [null, null, null, null, null, null, null, null]);
});

test('rainbow row tags: live mode changes keep tones, default off/master off/bad modes remove them, re-enable restores', () => {
  const h = makeSandbox({ rainbowFolders: 'off' });
  const stop = h.api.dshstInstallWorkspaceIcons();
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => h.attr(i)), [null, null, null, null, null, null, null, null]);

  h.change({ rainbowFolders: 'icons' });
  h.pump();
  assert.deepEqual(Array.from({ length: 8 }, (_, i) => h.attr(i)), ['0', '1', '2', '3', '4', '5', '0', '1']);
  h.change({ rainbowFolders: 'labels' });
  h.pump();
  assert.equal(h.attr(0), '0');
  assert.equal(h.attr(5), '5');

  h.change({ enabled: false });
  h.pump();
  assert.equal(h.rows.every((r) => !r.hasAttribute('data-dshst-rainbow-index')), true);
  h.change({ enabled: true, rainbowFolders: 'surfaces' });
  h.pump();
  assert.equal(h.attr(6), '0');

  h.change({ rainbowFolders: 'unknown' });
  h.pump();
  assert.equal(h.rows.every((r) => !r.hasAttribute('data-dshst-rainbow-index')), true);
  stop();
});
