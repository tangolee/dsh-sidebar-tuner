import test from 'node:test';
import assert from 'node:assert/strict';
import { MIN_COVERAGE_NODE, coverageNodeError, missingCoverageSources } from '../scripts/coverage-policy.mjs';

test('coverage policy: requires Node 22.8.0+ for in-process node:test isolation', () => {
  assert.deepEqual(MIN_COVERAGE_NODE, [22, 8, 0]);
  assert.equal(coverageNodeError('22.23.4'), null);
  assert.equal(coverageNodeError('v24.22.3'), null);
  assert.equal(coverageNodeError('26.13.1'), null);
  assert.match(coverageNodeError('20.19.0'), /requires Node >= 22\.8\.0/);
  assert.match(coverageNodeError('21.7.3'), /requires Node >= 22\.8\.0/);
  assert.match(coverageNodeError('22.7.9'), /requires Node >= 22\.8\.0/);
  assert.match(coverageNodeError('not-a-version'), /unrecognized version/);
});

test('coverage policy: every threshold source must be present in captured VM scripts', () => {
  const thresholds = { 'src/store.js': 95, 'src/i18n.js': 97, 'src/rail.js': 26 };
  assert.deepEqual(missingCoverageSources(new Set(Object.keys(thresholds)), thresholds), []);
  assert.deepEqual(missingCoverageSources(new Map(Object.keys(thresholds).map((key) => [key, []])), thresholds), []);
  assert.deepEqual(missingCoverageSources(new Set(['src/store.js', 'src/i18n.js']), thresholds), ['src/rail.js']);
  assert.deepEqual(missingCoverageSources([], thresholds), ['src/i18n.js', 'src/rail.js', 'src/store.js']);
  assert.deepEqual(missingCoverageSources(new Set(['src/extra.js']), {}), []);
});
