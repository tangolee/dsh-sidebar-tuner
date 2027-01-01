#!/usr/bin/env node
/**
 * Real line-coverage report for source files loaded as ES modules through
 * vm.SourceTextModule (run this script with --experimental-vm-modules).
 *
 * This runner enables V8 precise coverage in-process, runs the node:test files
 * with isolation:'none', and maps the module script ranges back to source lines.
 *
 * tests/helpers/vm-modules.mjs compiles each src module with identifier
 * 'src/<file>.js' so inspector coverage reports the original module URL.
 * Blank/comment-only lines plus import statements and re-export lists are not
 * counted as executable lines.
 */
import fs from 'node:fs';
import path from 'node:path';
import inspector from 'node:inspector';
import { run } from 'node:test';
import { fileURLToPath } from 'node:url';
import { coverageNodeError, missingCoverageSources } from './coverage-policy.mjs';

const nodeError = coverageNodeError();
if (nodeError !== null) {
  console.error(nodeError);
  process.exit(1);
}

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const testsDir = path.join(root, 'tests');
const testFiles = fs.readdirSync(testsDir).filter((name) => name.endsWith('.test.mjs')).sort().map((name) => path.join(testsDir, name));

/** Replace comment characters with spaces while preserving newlines/offsets. */
function maskComments(source) {
  const out = source.split('');
  let state = 'code';
  let i = 0;
  while (i < source.length) {
    const c = source[i];
    const n = source[i + 1];
    if (state === 'code') {
      if (c === '/' && n === '/') { out[i] = ' '; out[i + 1] = ' '; i += 2; state = 'line'; continue; }
      if (c === '/' && n === '*') { out[i] = ' '; out[i + 1] = ' '; i += 2; state = 'block'; continue; }
      if (c === '"' || c === "'" || c === '`') state = c;
      i += 1;
      continue;
    }
    if (state === 'line') {
      if (c === '\n') state = 'code'; else out[i] = ' ';
      i += 1;
      continue;
    }
    if (state === 'block') {
      if (c === '*' && n === '/') { out[i] = ' '; out[i + 1] = ' '; i += 2; state = 'code'; continue; }
      if (c !== '\n') out[i] = ' ';
      i += 1;
      continue;
    }
    // String / template literal: comments inside strings are not comments.
    if (c === '\\') { i += 2; continue; }
    if (c === state) state = 'code';
    i += 1;
  }
  return out.join('');
}

function executableLines(source) {
  const masked = maskComments(source);
  const lines = masked.split('\n');
  let offset = 0;
  const out = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();
    const skip = trimmed === ''
      || /^import\s/.test(trimmed)
      || /^export\s+(?:\{[^}]*\}|\*)\s+from\s/.test(trimmed)
      || /^export\s*\{[^}]*\}\s*;?$/.test(trimmed);
    if (skip) { offset += line.length + 1; continue; }
    const first = line.search(/\S/);
    if (first !== -1) out.push({ line: index + 1, offset: offset + first });
    offset += line.length + 1;
  }
  return out;
}

function collectRanges(script) {
  const ranges = [];
  for (const fn of script.functions || []) {
    for (const range of fn.ranges || []) ranges.push(range);
  }
  return ranges;
}

function countAtOffset(ranges, offset) {
  let best = null;
  for (const range of ranges) {
    if (range.startOffset <= offset && offset < range.endOffset) {
      if (best === null || range.startOffset > best.startOffset
        || (range.startOffset === best.startOffset && (range.endOffset - range.startOffset) < (best.endOffset - best.startOffset))) best = range;
    }
  }
  return best ? best.count : 0;
}

const session = new inspector.Session();
session.connect();
const post = (method, params = {}) => new Promise((resolve, reject) => {
  session.post(method, params, (error, result) => (error ? reject(error) : resolve(result)));
});
await post('Profiler.enable');
await post('Profiler.startPreciseCoverage', { callCount: true, detailed: true });

let passed = 0;
let failed = 0;
const liveFailures = [];
const stream = run({ files: testFiles, isolation: 'none', concurrency: 1 });
for await (const event of stream) {
  if (event.type === 'test:pass') passed += 1;
  if (event.type === 'test:fail') {
    failed += 1;
    const err = event.data?.details?.error;
    liveFailures.push(`${event.data?.name || 'test'}: ${err?.message || err?.stack || 'failed'}`);
  }
}
const { result } = await post('Profiler.takePreciseCoverage');
await post('Profiler.stopPreciseCoverage');
session.disconnect();

const srcScripts = new Map();
for (const script of result) {
  if (!/^src\/[A-Za-z0-9_.-]+\.js$/.test(script.url || '')) continue;
  if (!srcScripts.has(script.url)) srcScripts.set(script.url, []);
  srcScripts.get(script.url).push(script);
}

// Thresholds are deliberately set from the measured baseline of executed test
// suites. They guard against regressions; they are not a claim about code that
// these unit tests never execute (UI/React and CSS live in browser smoke).
const MIN_LINE_COVERAGE = {
  'src/store.js': 95,
  'src/i18n.js': 97,
  'src/host-contract.js': 100,
  'src/bridge.js': 77,
  'src/picker-controls.js': 100,
  'src/rail-geometry.js': 50,
  'src/rail.js': 26,
  'src/newyear.js': 95,
};
const MIN_TOTAL_COVERAGE = 80;

const rows = [];
let thresholdFailed = false;
const missingSources = missingCoverageSources(srcScripts, MIN_LINE_COVERAGE);
if (missingSources.length > 0) {
  console.error('\nCoverage threshold source(s) missing from the VM run:');
  for (const url of missingSources) console.error(`  ✗ ${url}`);
  thresholdFailed = true;
}
for (const [url, scripts] of [...srcScripts.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
  const source = fs.readFileSync(path.join(root, url), 'utf8');
  const offsets = executableLines(source);
  const rangeGroups = scripts.map(collectRanges);
  let covered = 0;
  for (const { offset } of offsets) {
    if (rangeGroups.some((ranges) => countAtOffset(ranges, offset) > 0)) covered += 1;
  }
  const pct = offsets.length === 0 ? 100 : (covered / offsets.length) * 100;
  const min = MIN_LINE_COVERAGE[url];
  const pass = min === undefined || pct + 1e-9 >= min;
  if (!pass) thresholdFailed = true;
  rows.push({ url, covered, total: offsets.length, pct, min, pass });
}

console.log('\nVM source coverage (inspector precise ranges):');
for (const row of rows) {
  console.log(`  ${row.pass ? '✓' : '✗'} ${row.url.padEnd(22)} ${String(row.covered).padStart(4)}/${String(row.total).padEnd(4)} ${row.pct.toFixed(1).padStart(5)}%  min ${row.min ?? '-'}%`);
}
const totals = rows.reduce((acc, row) => ({ covered: acc.covered + row.covered, total: acc.total + row.total }), { covered: 0, total: 0 });
if (totals.total > 0) console.log(`  total loaded pure/VM source: ${totals.covered}/${totals.total} ${(totals.covered / totals.total * 100).toFixed(1)}%`);
const totalPct = totals.total === 0 ? 0 : (totals.covered / totals.total) * 100;
if (totalPct + 1e-9 < MIN_TOTAL_COVERAGE) thresholdFailed = true;
console.log(`  tests: ${passed} passed, ${failed} failed`);
if (liveFailures.length) console.log('  failures:\n    ' + liveFailures.join('\n    '));
if (rows.length === 0) {
  console.error('No src/*.js module scripts were captured. Load sources through vm.SourceTextModule with identifier src/<file>.js.');
  process.exitCode = 1;
}
if (failed > 0 || thresholdFailed) process.exitCode = 1;
