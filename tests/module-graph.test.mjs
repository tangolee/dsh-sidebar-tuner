import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { validateParts } from '../scripts/module-graph.mjs';

function project(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dshst-module-graph-'));
  fs.mkdirSync(path.join(dir, 'src'));
  for (const [name, body] of Object.entries(files)) fs.writeFileSync(path.join(dir, 'src', name), body, 'utf8');
  return dir;
}

function check(files, parts) {
  const dir = project(files);
  try {
    return validateParts(dir, parts).errors;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const A = "function used() { return 1; }\nfunction helper() { return used(); }\n";
const ENTRY = "function run() { return used() + document.title.length; }\nreturn { run };\n";

test('module graph: a manifest matching real scopes passes; ambient globals need no dep', () => {
  const errors = check({ 'a.js': A, 'plugin.js': ENTRY }, [
    { file: 'a.js', deps: [], exports: ['used'] },
    { file: 'plugin.js', deps: ['used'], exports: [], entry: true },
  ]);
  assert.deepEqual(errors, []);
});

test('module graph: missing and unused manifest deps are both reported', () => {
  const missing = check({ 'a.js': A, 'plugin.js': ENTRY }, [
    { file: 'a.js', deps: [], exports: ['used'] },
    { file: 'plugin.js', deps: [], exports: [], entry: true },
  ]);
  assert.ok(missing.some((e) => e.includes('plugin.js: manifest deps missing [used]')));
  const unused = check({ 'a.js': A, 'plugin.js': 'return {};\n' }, [
    { file: 'a.js', deps: [], exports: [] },
    { file: 'plugin.js', deps: ['used'], exports: [], entry: true },
  ]);
  assert.ok(unused.some((e) => e.includes('plugin.js: manifest deps not referenced [used]')));
  // helper() is local; only `used` is exported, and nothing else imports it:
  // a declared export without consumers must be reported as unused surface.
  const unusedExport = check({ 'a.js': A, 'plugin.js': 'return {};\n' }, [
    { file: 'a.js', deps: [], exports: ['used'] },
    { file: 'plugin.js', deps: [], exports: [], entry: true },
  ]);
  assert.ok(unusedExport.some((e) => e.includes('a.js: export "used" is not referenced by any other part')));
});

test('module graph: undeclared free identifiers and writes to imported bindings fail', () => {
  const undeclared = check({ 'a.js': A, 'plugin.js': 'function run() { return missingThing(); }\nreturn { run };\n' }, [
    { file: 'a.js', deps: [], exports: ['used'] },
    { file: 'plugin.js', deps: [], exports: [], entry: true },
  ]);
  assert.ok(undeclared.some((e) => e.includes('undeclared free identifier "missingThing"')));
  const writes = check({ 'a.js': A, 'plugin.js': 'function run() { used = 1; return used; }\nreturn { run };\n' }, [
    { file: 'a.js', deps: [], exports: ['used'] },
    { file: 'plugin.js', deps: ['used'], exports: [], entry: true },
  ]);
  assert.ok(writes.some((e) => e.includes('plugin.js: writes to non-local "used"')));
});

test('module graph: exports must be const/function declarations and top-level var is rejected', () => {
  const mutable = check({ 'a.js': 'let counter = 0;\n', 'plugin.js': 'function run() { return counter; }\nreturn { run };\n' }, [
    { file: 'a.js', deps: [], exports: ['counter'] },
    { file: 'plugin.js', deps: ['counter'], exports: [], entry: true },
  ]);
  assert.ok(mutable.some((e) => e.includes('export "counter" must be a function or const declaration (found let)')));
  const topVar = check({ 'a.js': 'var legacy = 1;\n', 'plugin.js': 'return {};\n' }, [
    { file: 'a.js', deps: [], exports: [] },
    { file: 'plugin.js', deps: [], exports: [], entry: true },
  ]);
  assert.ok(topVar.some((e) => e.includes('top-level "var legacy" is not allowed in a part')));
});

test('module graph: later-part dependency and duplicate export ownership fail', () => {
  const forward = check({
    'a.js': 'function early() { return later(); }\n',
    'b.js': 'function later() { return 1; }\n',
    'plugin.js': 'return {};\n',
  }, [
    { file: 'a.js', deps: ['later'], exports: [] },
    { file: 'b.js', deps: [], exports: ['later'] },
    { file: 'plugin.js', deps: [], exports: [], entry: true },
  ]);
  assert.ok(forward.some((e) => e.includes('a.js: dependency "later" is owned by b.js, which is not an earlier part')));
  const duplicate = check({
    'a.js': 'function dup() { return 1; }\n',
    'b.js': 'function dup() { return 2; }\n',
    'plugin.js': 'return { value: dup };\n',
  }, [
    { file: 'a.js', deps: [], exports: ['dup'] },
    { file: 'b.js', deps: [], exports: ['dup'] },
    { file: 'plugin.js', deps: ['dup'], exports: [], entry: true },
  ]);
  assert.ok(duplicate.some((e) => e.includes('export "dup" is already exported by a.js')));
});

test('module graph: only the entry part may return at top level', () => {
  const errors = check({ 'a.js': 'function f() { return 1; }\nreturn f;\n', 'plugin.js': 'return {};\n' }, [
    { file: 'a.js', deps: [], exports: [] },
    { file: 'plugin.js', deps: [], exports: [], entry: true },
  ]);
  assert.ok(errors.some((e) => e.includes('a.js: non-entry part must not use top-level return')));
  const missing = check({ 'a.js': 'function f() { return 1; }\n' }, [
    { file: 'a.js', deps: [], exports: [] },
    { file: 'a.js', deps: [], exports: [], entry: true },
  ].slice(0, 1));
  assert.ok(missing.some((e) => e.includes('manifest: the last production part must have entry: true')));
});

test('module graph: DEV part deps are validated against production exports', () => {
  const files = {
    'a.js': 'function used() { return 1; }\nconst dshstDevHooks = { start: null };\n',
    'plugin.js': 'return { ok: true };\n',
    'dev.js': 'function boot() { return used() + dshstDevHooks.start; }\n',
  };
  const prod = [
    { file: 'a.js', deps: [], exports: ['used', 'dshstDevHooks'] },
    { file: 'plugin.js', deps: [], exports: [], entry: true },
  ];
  const dir = project(files);
  try {
    const ok = validateParts(dir, prod, [{ file: 'dev.js', deps: ['used', 'dshstDevHooks'], exports: [] }]);
    assert.deepEqual(ok.errors, []);
    const bad = validateParts(dir, prod, [{ file: 'dev.js', deps: ['used'], exports: [] }]);
    assert.ok(bad.errors.some((e) => e.includes('dev.js: manifest deps missing [dshstDevHooks]')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
