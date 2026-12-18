import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, 'src', 'bridge.js'), 'utf8');

function makeSandbox() {
  let slot = null;
  const intervals = new Map();
  let nextId = 1;
  const observers = [];
  class FakeMO {
    constructor(cb) { this.cb = cb; this.target = null; observers.push(this); }
    observe(target, options) { this.target = target; this.options = options; }
    disconnect() { this.target = null; }
  }
  const sandbox = {
    console,
    MutationObserver: FakeMO,
    document: {
      querySelector(sel) { return sel === '[data-slot="sidebar"]' ? slot : null; },
      querySelectorAll() { return []; },
      body: { nodeType: 1 },
    },
    window: {
      setInterval(fn, ms) { const id = nextId++; intervals.set(id, { fn, ms }); return id; },
      clearInterval(id) { intervals.delete(id); },
      requestAnimationFrame() { return 0; },
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(source + '\n;this.__api = { dshstWatchSidebar };', sandbox);
  return {
    api: sandbox.__api,
    observers,
    intervals,
    setSlot(next) { slot = next; },
    tickIntervals() { for (const { fn } of [...intervals.values()]) fn(); },
  };
}

test('dshstWatchSidebar: slot arrives later → attach notifies the owner once with the existing slot', () => {
  const h = makeSandbox();
  const calls = [];
  const stop = h.api.dshstWatchSidebar((records, attachedSlot) => calls.push({ records, attachedSlot }), { attributes: true });

  // Slot not mounted yet (early apply): only a short retry interval, no callback, no observer.
  assert.equal(calls.length, 0);
  assert.equal(h.observers.length, 0);
  assert.equal(h.intervals.size, 1);
  assert.equal([...h.intervals.values()][0].ms, 200);

  // The shell mounts later; the retry finds the fully built slot.
  const slot = { nodeType: 1, isConnected: true };
  h.setSlot(slot);
  h.tickIntervals();

  // Without this initial callback the owner never walks the subtree that is
  // already inside the slot (observers only report later mutations).
  assert.equal(calls.length, 1);
  assert.equal(calls[0].records.length, 0);
  assert.equal(calls[0].attachedSlot, slot);
  assert.equal(h.intervals.size, 0, 'retry interval stops once the slot is found');
  assert.equal(h.observers.length, 1);
  assert.equal(h.observers[0].target, slot);

  // Later mutations go through the normal records path (no second "initial").
  h.observers[0].cb([{ type: 'childList' }]);
  assert.equal(calls.length, 2);
  assert.equal(calls[1].attachedSlot, undefined);
  assert.equal(calls[1].records.length, 1);
  assert.equal(calls[1].records[0].type, 'childList');

  stop();
});

test('dshstWatchSidebar: slot already present at apply → initial callback runs synchronously', () => {
  const h = makeSandbox();
  const slot = { nodeType: 1, isConnected: true };
  h.setSlot(slot);
  const calls = [];
  const stop = h.api.dshstWatchSidebar((records, attachedSlot) => calls.push({ records, attachedSlot }));
  assert.equal(calls.length, 1);
  assert.equal(calls[0].attachedSlot, slot);
  stop();
});

function makeDomSandbox() {
  const intervals = new Map();
  let nextId = 1;
  class FakeMO { constructor(cb) { this.cb = cb; } observe() {} disconnect() {} }
  const mk = (tag) => {
    const el = {
      nodeType: 1, tagName: tag.toUpperCase(), parentElement: null, children: [], _attrs: {}, classList: [],
      setAttribute(k, v) { this._attrs[k] = String(v); },
      getAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; },
      hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); },
      removeAttribute(k) { delete this._attrs[k]; },
      matches(sel) {
        if (sel === '[data-slot="sidebar"]') return this._attrs['data-slot'] === 'sidebar';
        if (sel === '[class]') return this.classList.length > 0;
        if (sel === '[class*="centerCol"]') return this.classList.some((c) => String(c).includes('centerCol'));
        return false;
      },
      closest(sel) { let cur = this; while (cur) { if (cur.matches(sel)) return cur; cur = cur.parentElement; } return null; },
      querySelectorAll(sel) {
        const out = [];
        const visit = (node) => {
          for (const c of node.children) {
            let hit = false;
            if (sel === '[class]') hit = c.classList.length > 0;
            else if (sel === '[class*="centerCol"]') hit = c.classList.some((t) => String(t).includes('centerCol'));
            if (hit) out.push(c);
            visit(c);
          }
        };
        visit(this);
        return out;
      },
      querySelector(sel) { return this.querySelectorAll(sel)[0] || null; },
      append(child) { child.parentElement = this; this.children.push(child); return child; },
    };
    return el;
  };
  const body = mk('body');
  let slot = null;
  const sandbox = {
    console, MutationObserver: FakeMO,
    document: {
      body,
      querySelector(sel) {
        if (sel === '[data-slot="sidebar"]') return slot;
        if (sel === '[class*="centerCol"]') return body.querySelector(sel);
        return null;
      },
      querySelectorAll() { return []; },
    },
    window: {
      setInterval(fn, ms) { const id = nextId++; intervals.set(id, { fn, ms }); return id; },
      clearInterval(id) { intervals.delete(id); },
      requestAnimationFrame() { return 0; }, cancelAnimationFrame() {},
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(source + '\n;this.__api = { dshstInstallParts };', sandbox);
  return { api: sandbox.__api, intervals, mk, mountSlot(el) { slot = el; }, getSlot: () => slot };
}

test('dshstInstallParts: slot mounted after apply → its existing subtree is tagged immediately, no further mutation needed', () => {
  const h = makeDomSandbox();
  const stop = h.api.dshstInstallParts();
  // Early apply: no sidebar slot yet, the bridge is only retrying.
  assert.equal(h.intervals.size, 1);
  assert.equal([...h.intervals.values()][0].ms, 200);

  // Shell mounts later with the whole sidebar already rendered inside the slot.
  const slot = h.mk('div'); slot.setAttribute('data-slot', 'sidebar');
  const root = h.mk('div'); root.classList = ['abc123_root', 'abc123_collapsed'];
  const scroll = h.mk('div'); scroll.classList = ['abc123_scrollRegion'];
  const leaf = h.mk('span'); leaf.classList = ['abc123_panelList'];
  slot.append(root); root.append(scroll); scroll.append(leaf);
  h.mountSlot(slot);

  for (const { fn } of [...h.intervals.values()]) fn();

  // The old behaviour left all three untagged until an unrelated later class
  // change happened to walk an ancestor; now the retry's attach call tags them.
  assert.equal(root.getAttribute('data-dshst-part'), 'sidebar-collapsed sidebar-root');
  assert.equal(scroll.getAttribute('data-dshst-part'), 'scroll-region');
  assert.equal(leaf.getAttribute('data-dshst-part'), 'panel-list');
  stop();
});
