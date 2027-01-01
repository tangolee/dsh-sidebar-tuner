/**
 * 0.5.16 module graph — static scope analysis for the generated client parts.
 *
 * Each src part is still authored as a flat script, but build.mjs wraps every
 * part in its own strict IIFE and passes dependencies explicitly. This module
 * is the single checker used by build.mjs and scripts/check.mjs:
 *
 *   - parses every part with acorn and resolves scopes with eslint-scope;
 *   - verifies the manifest's deps/exports against the real free identifiers
 *     and top-level declarations (no missing, unused or misspelled entries);
 *   - rejects undeclared globals, writes to imported bindings, mutable exports,
 *     top-level `var`, top-level returns in non-entry parts, duplicate owners;
 *   - requires every cross-part dependency to be exported by an earlier part.
 *
 * Build globals (React, ReactDOM, CSS) and browser/JS ambient globals are the
 * only names a part may reference without receiving them from an earlier part.
 */
import fs from 'node:fs';
import path from 'node:path';
import * as acorn from 'acorn';
import * as eslintScope from 'eslint-scope';

export const BUILD_GLOBALS = Object.freeze(['React', 'ReactDOM', 'CSS']);

/** Browser / ECMAScript globals that parts may read without declaration.
 *  Keep this list tight and explicit: an unknown free name is a build error. */
export const AMBIENT_GLOBALS = Object.freeze([
  'Array', 'Boolean', 'CustomEvent', 'Date', 'HTMLElement', 'Infinity', 'Intl',
  'JSON', 'Map', 'Math', 'MutationObserver', 'Number', 'Object', 'ResizeObserver',
  'Set', 'String', 'clearInterval', 'clearTimeout', 'console', 'document',
  'fetch', 'navigator', 'parseFloat', 'parseInt', 'queueMicrotask', 'requestAnimationFrame',
  'cancelAnimationFrame', 'setInterval', 'setTimeout', 'undefined', 'window',
]);

function parseAndAnalyze(source, filename) {
  const ast = acorn.parse(source, {
    ecmaVersion: 'latest',
    sourceType: 'script',
    locations: true,
    ranges: true,
    allowReturnOutsideFunction: true,
  });
  const manager = eslintScope.analyze(ast, {
    ecmaVersion: 2022,
    sourceType: 'script',
    ecmaFeatures: { globalReturn: true },
  });
  const globalScope = manager.globalScope;
  const declared = new Map();
  for (const variable of globalScope.variables) {
    const def = variable.defs[0] || {};
    let kind = 'other';
    if (def.type === 'FunctionName') kind = 'function';
    else if (def.type === 'ClassName') kind = 'class';
    else if (def.type === 'Variable' && def.parent && def.parent.kind) kind = def.parent.kind;
    declared.set(variable.name, { kind, defs: variable.defs.length });
  }
  const free = new Map();
  for (const ref of globalScope.through) {
    const name = ref.identifier.name;
    const entry = free.get(name) || { reads: [], writes: [], top: [] };
    if (ref.isRead()) entry.reads.push(ref.identifier.loc.start.line);
    if (ref.isWrite()) entry.writes.push(ref.identifier.loc.start.line);
    if (ref.from && ref.from.type === 'global') entry.top.push(ref.identifier.loc.start.line);
    free.set(name, entry);
  }
  return { ast, declared, free };
}

function topLevelReturns(ast) {
  const lines = [];
  const visit = (node, insideFunction) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const item of node) visit(item, insideFunction);
      return;
    }
    if (typeof node.type !== 'string') return;
    const fn = node.type === 'FunctionDeclaration' || node.type === 'FunctionExpression' || node.type === 'ArrowFunctionExpression';
    if (node.type === 'ReturnStatement' && !insideFunction) lines.push(node.loc.start.line);
    const nested = insideFunction || fn;
    for (const key of Object.keys(node)) {
      if (key === 'loc' || key === 'range' || key === 'start' || key === 'end') continue;
      visit(node[key], nested);
    }
  };
  visit(ast, false);
  return lines;
}

/**
 * Analyze all parts and validate them against the manifest.
 * @returns {{ errors: string[], info: Array<{file:string, declared:string[], free:Record<string, unknown>}> }}
 */
export function validateParts(rootDir, productionParts, devParts = [], ambient = AMBIENT_GLOBALS, buildGlobals = BUILD_GLOBALS) {
  const errors = [];
  const allParts = [...productionParts, ...devParts];
  const ambientSet = new Set(ambient);
  const buildSet = new Set(buildGlobals);
  const analyzed = new Map();
  for (const part of allParts) {
    const file = path.join(rootDir, 'src', part.file);
    if (!fs.existsSync(file)) { errors.push(`${part.file}: source file missing`); continue; }
    const source = fs.readFileSync(file, 'utf8');
    analyzed.set(part.file, { ...parseAndAnalyze(source, `src/${part.file}`), part });
  }

  // Export ownership: exactly one part, declared, immutable binding.
  const exportOwner = new Map();
  for (const part of productionParts) {
    const data = analyzed.get(part.file);
    if (!data) continue;
    for (const name of part.exports) {
      if (exportOwner.has(name)) errors.push(`${part.file}: export "${name}" is already exported by ${exportOwner.get(name)}`);
      else exportOwner.set(name, part.file);
      if (buildSet.has(name)) errors.push(`${part.file}: export "${name}" collides with a build global`);
      const def = data.declared.get(name);
      if (!def) { errors.push(`${part.file}: exports "${name}" but does not declare it at top level`); continue; }
      if (def.kind !== 'function' && def.kind !== 'const') errors.push(`${part.file}: export "${name}" must be a function or const declaration (found ${def.kind})`);
    }
    for (const name of data.declared.keys()) {
      const def = data.declared.get(name);
      if (def.kind === 'var') errors.push(`${part.file}: top-level "var ${name}" is not allowed in a part`);
      if (def.defs > 1) errors.push(`${part.file}: top-level "${name}" is declared more than once`);
    }
    const returns = topLevelReturns(data.ast);
    if (part.entry) {
      if (returns.length !== 1) errors.push(`${part.file}: entry part must have exactly one top-level return (found ${returns.length})`);
    } else if (returns.length !== 0) {
      errors.push(`${part.file}: non-entry part must not use top-level return (lines ${returns.join(', ')})`);
    }
  }
  if (productionParts.length === 0 || !productionParts[productionParts.length - 1].entry) errors.push('manifest: the last production part must have entry: true');
  for (let i = 0; i < productionParts.length - 1; i += 1) if (productionParts[i].entry) errors.push(`${productionParts[i].file}: only the last production part may be the entry`);

  // Duplicate declarations that shadow an export owned by another part.
  for (const part of allParts) {
    const data = analyzed.get(part.file);
    if (!data) continue;
    for (const name of data.declared.keys()) {
      const owner = exportOwner.get(name);
      if (owner && owner !== part.file) errors.push(`${part.file}: top-level "${name}" shadows the export owned by ${owner}`);
    }
  }

  // Reference checks + usage map for export completeness.
  const usedBy = new Map(); // export name -> Set(consumer files)
  const indexOf = new Map(allParts.map((part, index) => [part.file, index]));
  const freeSummary = [];
  for (const part of allParts) {
    const data = analyzed.get(part.file);
    if (!data) continue;
    const expectedDeps = new Set();
    for (const [name, entry] of data.free) {
      if (entry.writes.length) errors.push(`${part.file}: writes to non-local "${name}" at line(s) ${entry.writes.join(', ')} (use an explicit setter instead)`);
      if (buildSet.has(name)) { expectedDeps.add(name); continue; }
      if (ambientSet.has(name)) continue;
      const owner = exportOwner.get(name);
      if (!owner) { errors.push(`${part.file}: undeclared free identifier "${name}" (lines ${entry.reads.concat(entry.writes).slice(0, 4).join(', ')})`); continue; }
      if (owner === part.file) { errors.push(`${part.file}: "${name}" resolves to itself — declare it or remove the export`); continue; }
      expectedDeps.add(name);
      if (!usedBy.has(name)) usedBy.set(name, new Set());
      usedBy.get(name).add(part.file);
      if (indexOf.get(owner) >= indexOf.get(part.file)) errors.push(`${part.file}: dependency "${name}" is owned by ${owner}, which is not an earlier part`);
    }
    const listed = new Set(part.deps);
    if (listed.size !== part.deps.length) errors.push(`${part.file}: duplicate entries in manifest deps`);
    const missing = [...expectedDeps].filter((name) => !listed.has(name));
    const unused = [...listed].filter((name) => !expectedDeps.has(name));
    if (missing.length) errors.push(`${part.file}: manifest deps missing [${missing.join(', ')}]`);
    if (unused.length) errors.push(`${part.file}: manifest deps not referenced [${unused.join(', ')}]`);
    freeSummary.push({ file: part.file, declared: [...data.declared.keys()], free: Object.fromEntries(data.free) });
  }
  // Exports must be used by at least one other part; unreferenced exports are
  // surface area without a consumer and should stay private.
  for (const part of productionParts) {
    for (const name of part.exports) {
      if (dataHasDeclared(analyzed.get(part.file), name) && !usedBy.has(name)) {
        errors.push(`${part.file}: export "${name}" is not referenced by any other part`);
      }
    }
  }
  // Every used export must be listed by its owner.
  for (const [name, consumers] of usedBy) {
    const owner = exportOwner.get(name);
    if (!owner) continue;
    const ownerPart = productionParts.find((part) => part.file === owner);
    if (ownerPart && !ownerPart.exports.includes(name)) errors.push(`${owner}: "${name}" is referenced by ${[...consumers].join(', ')} but not exported`);
  }
  return { errors, info: freeSummary };
}

function dataHasDeclared(data, name) {
  return Boolean(data && data.declared.has(name));
}

/** Create the canonical manifest entries from the current sources (used only
 *  when the graph changes deliberately; scripts/check.mjs never rewrites it). */
export function suggestManifest(rootDir, files, ambient = AMBIENT_GLOBALS, buildGlobals = BUILD_GLOBALS) {
  const buildSet = new Set(buildGlobals);
  const ambientSet = new Set(ambient);
  const data = new Map();
  for (const file of files) {
    const source = fs.readFileSync(path.join(rootDir, 'src', file), 'utf8');
    data.set(file, parseAndAnalyze(source, file));
  }
  const owner = new Map();
  for (const file of files) for (const name of data.get(file).declared.keys()) owner.set(name, file);
  return files.map((file) => {
    const { declared, free } = data.get(file);
    const deps = [];
    for (const name of free.keys()) {
      if (buildSet.has(name) || (!ambientSet.has(name) && owner.has(name))) deps.push(name);
    }
    const exports = [...declared.keys()].filter((name) => [...data.entries()].some(([other, d]) => other !== file && d.free.has(name)));
    return { file, deps, exports };
  });
}
