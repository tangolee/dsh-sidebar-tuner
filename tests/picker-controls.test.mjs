import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, 'src', 'picker-controls.js'), 'utf8');
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(source + '\nthis.__api = { dshstCreatePickerRequestBus, dshstColorGridTargetIndex };', sandbox, { filename: 'src/picker-controls.js' });
const api = sandbox.__api;

test('picker request bus: icon and colour requests share one queue, stay independent by kind, and flush once on mount', () => {
  const bus = api.dshstCreatePickerRequestBus();
  const icon = { id: 'alpha', label: 'Alpha Workspace' };
  const color = { id: 'beta', label: 'Beta Workspace' };
  assert.equal(bus.request('icon', icon), false, 'unmounted icon request is queued');
  assert.equal(bus.request('color', color), false, 'unmounted colour request is queued');
  const seen = [];
  const unsubscribe = bus.subscribe((kind, request) => seen.push([kind, request]));
  assert.deepEqual(seen, [['icon', icon], ['color', color]], 'one subscriber receives both pending kinds');
  assert.equal(bus.request('icon', { id: 'gamma', label: 'Gamma' }), true, 'mounted request is delivered live');
  assert.equal(seen.at(-1)[1].id, 'gamma');
  unsubscribe();
  assert.equal(bus.request('color', color), false, 'after unsubscribe a request waits for the next mount');
});

test('picker request bus: declined or throwing listeners leave the request queued for a later subscriber only', () => {
  const bus = api.dshstCreatePickerRequestBus();
  const first = [];
  const second = [];
  bus.subscribe((kind, request) => { first.push(request.id); return false; });
  assert.equal(bus.request('icon', { id: 'held' }), false);
  assert.deepEqual(first, ['held']);
  bus.subscribe((kind, request) => second.push(request.id));
  assert.deepEqual(first, ['held'], 'an existing listener that declined is not called a second time');
  assert.deepEqual(second, ['held'], 'the mounting subscriber drains the pending request');
  const throwing = api.dshstCreatePickerRequestBus();
  throwing.subscribe(() => { throw new Error('listener failed'); });
  throwing.subscribe(() => true);
  assert.equal(throwing.request('color', { id: 'ok' }), true, 'a failed listener does not block delivery to healthy ones');
});

test('colour grid: arrows follow the 8-column layout, Home/End reach the edges, and boundaries do not wrap', () => {
  const next = api.dshstColorGridTargetIndex;
  assert.equal(next('ArrowRight', 0, 24, 8), 1);
  assert.equal(next('ArrowRight', 7, 24, 8), 8, 'right crosses to the next row in reading order');
  assert.equal(next('ArrowRight', 23, 24, 8), 23, 'right stays at the final swatch');
  assert.equal(next('ArrowLeft', 8, 24, 8), 7);
  assert.equal(next('ArrowLeft', 0, 24, 8), 0);
  assert.equal(next('ArrowDown', 0, 24, 8), 8);
  assert.equal(next('ArrowDown', 20, 24, 8), 20, 'no row below the last row');
  assert.equal(next('ArrowUp', 20, 24, 8), 12);
  assert.equal(next('ArrowUp', 6, 24, 8), 6, 'no row above the first row');
  assert.equal(next('Home', 17, 24, 8), 0);
  assert.equal(next('End', 3, 24, 8), 23);
  assert.equal(next('ArrowDown', 11, 20, 8), 19, 'partial final row still accepts an existing lower cell');
});

test('colour grid: non-grid keys and invalid focus positions are ignored', () => {
  const next = api.dshstColorGridTargetIndex;
  for (const key of ['Enter', ' ', 'Tab', 'Escape', 'a', 'PageDown']) assert.equal(next(key, 0, 24, 8), null);
  assert.equal(next('ArrowDown', -1, 24, 8), null);
  assert.equal(next('ArrowUp', 24, 24, 8), null);
  assert.equal(next('Home', 0, 0, 8), null);
});
