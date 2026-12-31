import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, 'src', 'newyear.js'), 'utf8');
const sandbox = {
  window: {
    matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ color: 'rgb(12, 34, 56)' }),
  },
};
vm.createContext(sandbox);
vm.runInContext(source + '\nthis.__api = { dshstNewYearWindow, dshstNewYearClaim, dshstNewYearParticles, useDshstNewYearSpark, DSHST_NEWYEAR_SEEN_KEY, DSHST_NEWYEAR_TOTAL_MS };', sandbox, { filename: 'src/newyear.js' });
const api = sandbox.__api;
const resetPlayed = () => vm.runInContext('dshstNewYearPlayedYear = null', sandbox);
const local = (year, month, day, hour = 0, minute = 0, second = 0) => new Date(year, month, day, hour, minute, second).getTime();
function memoryStorage() {
  const values = new Map();
  return { getItem: (key) => values.has(key) ? values.get(key) : null, setItem: (key, value) => values.set(key, String(value)), values };
}

test('new year spark: local window covers Dec 31 evening through Jan 3 end, including Jan 1 evening', () => {
  resetPlayed();
  assert.deepEqual({ ...api.dshstNewYearWindow(local(2026, 11, 31, 19, 59, 59)) }, { active: false, year: null });
  assert.deepEqual({ ...api.dshstNewYearWindow(local(2026, 11, 31, 20)) }, { active: true, year: 2027 });
  assert.deepEqual({ ...api.dshstNewYearWindow(local(2026, 11, 31, 23, 59, 59)) }, { active: true, year: 2027 });
  assert.deepEqual({ ...api.dshstNewYearWindow(local(2027, 0, 1, 0)) }, { active: true, year: 2027 });
  assert.deepEqual({ ...api.dshstNewYearWindow(local(2027, 0, 1, 20)) }, { active: true, year: 2027 });
  assert.deepEqual({ ...api.dshstNewYearWindow(local(2027, 0, 3, 23, 59, 59)) }, { active: true, year: 2027 });
  assert.deepEqual({ ...api.dshstNewYearWindow(local(2027, 0, 4, 0)) }, { active: false, year: null });
  assert.deepEqual({ ...api.dshstNewYearWindow(local(2027, 6, 1, 12)) }, { active: false, year: null });
  assert.deepEqual({ ...api.dshstNewYearWindow('not-a-date') }, { active: false, year: null });
});

test('new year spark: claims once per year, persists the marker and tolerates storage failure', () => {
  resetPlayed();
  const storage = memoryStorage();
  assert.deepEqual({ ...api.dshstNewYearClaim(storage, local(2027, 6, 1)) }, { play: false, year: null });
  assert.equal(storage.getItem(api.DSHST_NEWYEAR_SEEN_KEY), null);
  assert.deepEqual({ ...api.dshstNewYearClaim(storage, local(2027, 0, 1, 20)) }, { play: true, year: 2027 });
  assert.equal(storage.getItem(api.DSHST_NEWYEAR_SEEN_KEY), '2027');
  assert.deepEqual({ ...api.dshstNewYearClaim(storage, local(2027, 0, 2, 12)) }, { play: false, year: null });
  resetPlayed();
  assert.deepEqual({ ...api.dshstNewYearClaim(storage, local(2027, 0, 3, 12)) }, { play: false, year: null }, 'new page load in the same year stays quiet');
  assert.deepEqual({ ...api.dshstNewYearClaim(storage, local(2028, 0, 1, 9)) }, { play: true, year: 2028 });

  resetPlayed();
  const broken = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } };
  assert.deepEqual({ ...api.dshstNewYearClaim(broken, local(2029, 0, 1, 9)) }, { play: true, year: 2029 });
  assert.deepEqual({ ...api.dshstNewYearClaim(broken, local(2029, 0, 1, 10)) }, { play: false, year: null }, 'in-memory guard still prevents repeats on one page');
});

test('new year spark: particles follow actual colored buttons, include gold gear and vanish for reduced motion', () => {
  const button = (left, top, color, gear = false) => ({
    classList: { contains: (name) => gear && name === 'dshst-railSettings' },
    getBoundingClientRect: () => ({ left, top, width: 28, height: 28 }),
  });
  const buttons = [button(10, 20, 'rgb(12, 34, 56)'), button(10, 80, 'rgb(200, 100, 50)', true)];
  const nav = { querySelectorAll: () => buttons };
  const particles = api.dshstNewYearParticles(nav, 2027);
  assert.equal(particles.length, 4);
  assert.equal(particles[0].color, 'rgb(12, 34, 56)');
  assert.equal(particles[1].color, 'rgb(12, 34, 56)');
  assert.equal(particles[2].color, '#fbbf24');
  assert.equal(particles[3].color, '#fbbf24');
  assert.equal(particles[0].left, 24);
  assert.equal(particles[0].top, 34);
  assert.ok(particles.every((p) => p.dx > 0 && p.size >= 3 && p.delay >= 0 && p.midDx > 0));
  assert.ok(particles.some((p) => p.star) && particles.some((p) => !p.star));
  sandbox.window.matchMedia = () => ({ matches: true });
  assert.equal(api.dshstNewYearParticles(nav, 2027).length, 0);
  sandbox.window.matchMedia = () => ({ matches: false });
  assert.equal(api.dshstNewYearParticles(null, 2027).length, 0);
});

test('new year spark: one-shot duration stays below two seconds so cleanup bounds the decoration', () => {
  assert.ok(api.DSHST_NEWYEAR_TOTAL_MS > 1000 && api.DSHST_NEWYEAR_TOTAL_MS < 2000);
});

test('new year spark hook: auto claim, colored particle snapshot, replay timer replacement and unmount cleanup', () => {
  const activeNow = new Date(2027, 0, 1, 20, 0, 0).getTime();
  const RealDate = Date;
  class FixedDate extends RealDate {
    constructor(...args) { if (args.length === 0) super(activeNow); else super(...args); }
    static now() { return activeNow; }
  }
  sandbox.Date = FixedDate;
  resetPlayed();
  const storage = memoryStorage();
  const timers = new Map();
  let nextTimer = 1;
  sandbox.window.localStorage = storage;
  sandbox.window.innerWidth = 1200;
  sandbox.window.innerHeight = 800;
  sandbox.window.setTimeout = (fn, ms) => { const id = nextTimer++; timers.set(id, { fn, ms }); return id; };
  sandbox.window.clearTimeout = (id) => { timers.delete(id); };
  sandbox.window.getComputedStyle = () => ({ color: 'rgb(220, 80, 40)' });
  const button = { classList: { contains: () => false }, getBoundingClientRect: () => ({ left: 20, top: 100, width: 28, height: 28 }) };
  const nav = {
    querySelectorAll: () => [button],
    getBoundingClientRect: () => ({ left: 8, top: 90, right: 48, width: 40, height: 80 }),
  };
  const states = [];
  const refs = [];
  let cursor = 0;
  let registered = [];
  sandbox.React = {
    useState(initial) {
      const at = cursor++;
      if (!(at in states)) states[at] = initial;
      return [states[at], (value) => { states[at] = typeof value === 'function' ? value(states[at]) : value; }];
    },
    useRef(initial) {
      const at = cursor++;
      if (!(at in refs)) refs[at] = { current: initial };
      return refs[at];
    },
    useCallback(fn) { return fn; },
    useEffect(fn) { registered.push(fn); },
  };
  const renderHook = (available) => {
    cursor = 0;
    registered = [];
    const result = api.useDshstNewYearSpark({ available, navRef: { current: nav } });
    const cleanups = registered.map((fn) => fn()).filter((fn) => typeof fn === 'function');
    return { result, cleanups };
  };
  const first = renderHook(false);
  assert.equal(first.result.spark, null);
  assert.equal(first.result.activeYear, 2027);
  first.cleanups.forEach((fn) => fn());
  const second = renderHook(true);
  assert.equal(storage.getItem(api.DSHST_NEWYEAR_SEEN_KEY), '2027');
  assert.equal(timers.size, 1);
  const afterAuto = renderHook(true);
  assert.equal(afterAuto.result.spark.year, 2027);
  assert.equal(afterAuto.result.spark.particles.length, 2);
  assert.equal(afterAuto.result.spark.particles[0].color, 'rgb(220, 80, 40)');
  assert.equal(afterAuto.result.spark.toastLeft, 58);
  assert.equal(afterAuto.result.spark.toastTop, 96);
  assert.equal(afterAuto.result.replay(), true);
  assert.equal(timers.size, 1, 'replay clears the previous one-shot timer before starting another');
  const [beforeFireId, beforeFire] = [...timers.entries()][0];
  assert.ok(beforeFire.ms > 1000 && beforeFire.ms < 2000);
  timers.delete(beforeFireId);
  beforeFire.fn();
  const afterEnd = renderHook(true);
  assert.equal(afterEnd.result.spark, null);
  const noNav = api.useDshstNewYearSpark({ available: false, navRef: { current: null } });
  assert.equal(noNav.spark, null);
  afterAuto.cleanups.forEach((fn) => fn());
  second.cleanups.forEach((fn) => fn());
  assert.equal(timers.size, 0, 'unmount cleans any pending timer');
  sandbox.Date = RealDate;
  sandbox.window.matchMedia = () => ({ matches: false });
});
