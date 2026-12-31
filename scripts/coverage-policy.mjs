/** Pure policy checks for scripts/coverage.mjs (kept separate for unit tests). */

/** node:test's in-process `isolation: 'none'` option was added in Node 22.8.0. */
export const MIN_COVERAGE_NODE = [22, 8, 0];

/** Return a clear error message when the developer Node cannot run coverage. */
export function coverageNodeError(version = process.versions.node) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)/.exec(String(version));
  if (match === null) return `coverage requires Node >= 22.8.0 (unrecognized version: ${version})`;
  const [major, minor] = match.slice(1, 3).map(Number);
  if (major < 22 || (major === 22 && minor < 8)) {
    return `coverage requires Node >= 22.8.0 (running ${version}); node:test isolation:'none' is unavailable below 22.8`;
  }
  return null;
}

/** Threshold keys must all be captured by the VM tests, not silently absent. */
export function missingCoverageSources(capturedUrls, thresholds) {
  const captured = capturedUrls instanceof Map ? new Set(capturedUrls.keys())
    : capturedUrls instanceof Set ? capturedUrls : new Set(capturedUrls || []);
  return Object.keys(thresholds || {}).filter((url) => !captured.has(url)).sort();
}
