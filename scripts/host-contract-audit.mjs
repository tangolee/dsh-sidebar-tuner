/**
 * 0.5.16 host-contract audit.
 *
 * One registry (src/host-contract.js) owns every host-provided name the plugin
 * depends on. This audit proves the registry stays single-sourced:
 *   - the contract loads, is deeply frozen, matches package.json engines.dsh,
 *     its fallback ids resolve, and the Chromium floor covers every CSS feature;
 *   - production CSS uses no host data attribute / ARIA attribute / CSS custom
 *     property / class hook that is not registered, and every registered entry
 *     is actually used (no stale registry rows);
 *   - no JS part outside host-contract.js repeats a host selector, slot name,
 *     service name, plugin id, legacy-host marker or data-slot/row-key literal.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import * as acorn from 'acorn';

export function loadHostContract(rootDir) {
  const file = path.join(rootDir, 'src', 'host-contract.js');
  // host-contract.js has no imports; strip ESM export prefixes for this
  // synchronous VM probe (the production build consumes the real ESM module).
  const source = fs.readFileSync(file, 'utf8').replace(/^export\s+/gm, '');
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(source + '\n;this.__hostContract = DSHST_HOST;', sandbox, { filename: 'src/host-contract.js' });
  return sandbox.__hostContract;
}

function isDeepFrozen(value, seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return true;
  seen.add(value);
  if (!Object.isFrozen(value)) return false;
  return Reflect.ownKeys(value).every((key) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (!descriptor || !('value' in descriptor)) return true;
    return isDeepFrozen(descriptor.value, seen);
  });
}

function walk(node, visit) {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { for (const item of node) walk(item, visit); return; }
  if (typeof node.type === 'string') visit(node);
  for (const key of Object.keys(node)) {
    if (key === 'loc' || key === 'range' || key === 'start' || key === 'end') continue;
    walk(node[key], visit);
  }
}

export function collectStringLiterals(source, filename) {
  const ast = acorn.parse(source, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  const out = [];
  walk(ast, (node) => {
    if (node.type === 'Literal' && typeof node.value === 'string') out.push({ value: node.value, line: node.loc.start.line });
    else if (node.type === 'TemplateElement') out.push({ value: node.value.cooked ?? node.value.raw, line: node.loc.start.line });
  });
  return { ast, literals: out };
}

export function auditCssTexts(cssTexts, cssContract) {
  const errors = [];
  const registered = {
    dataAttrs: new Set(cssContract.dataAttrs),
    dataSlotValues: new Set(cssContract.dataSlotValues),
    dataSlotPrefixes: new Set(cssContract.dataSlotPrefixes),
    ariaAttrs: new Set(cssContract.ariaAttrs),
    vars: new Set(cssContract.vars),
    classAttrHooks: new Set(cssContract.classAttrHooks),
  };
  const used = {
    dataAttrs: new Set(), dataSlotValues: new Set(), dataSlotPrefixes: new Set(),
    ariaAttrs: new Set(), vars: new Set(), classAttrHooks: new Set(), classes: new Set(),
  };
  const allText = Object.values(cssTexts).join('\n');
  for (const [name, text] of Object.entries(cssTexts)) {
    for (const m of text.matchAll(/\[(data-[a-z0-9-]+)/g)) {
      const attr = m[1];
      if (attr.startsWith('data-dshst')) continue;
      used.dataAttrs.add(attr);
      if (!registered.dataAttrs.has(attr)) errors.push(`${name}: unregistered host data attribute "${attr}"`);
    }
    for (const m of text.matchAll(/\[(data-slot)([*^$~|]?=)"([^"]*)"/g)) {
      const op = m[2]; const value = m[3];
      if (op === '=') {
        used.dataSlotValues.add(value);
        if (!registered.dataSlotValues.has(value)) errors.push(`${name}: unregistered data-slot value "${value}"`);
      } else if (op === '^=') {
        used.dataSlotPrefixes.add(value);
        if (!registered.dataSlotPrefixes.has(value)) errors.push(`${name}: unregistered data-slot prefix "${value}"`);
      }
    }
    for (const m of text.matchAll(/\[(aria-[a-z-]+)/g)) {
      const attr = m[1];
      used.ariaAttrs.add(attr);
      if (!registered.ariaAttrs.has(attr)) errors.push(`${name}: unregistered host ARIA attribute "${attr}"`);
    }
    for (const m of text.matchAll(/var\((--[a-zA-Z0-9-]+)/g)) {
      const name2 = m[1];
      if (name2.startsWith('--dshst') || name2.startsWith('--ny-')) continue;
      used.vars.add(name2);
      if (!registered.vars.has(name2)) errors.push(`${name}: unregistered host CSS variable "${name2}"`);
    }
    for (const m of text.matchAll(/\[class[*^$~|]?="?([^"\]]+)"?\]/g)) {
      const hook = m[1];
      used.classAttrHooks.add(hook);
      if (!registered.classAttrHooks.has(hook)) errors.push(`${name}: unregistered host class hook "${hook}"`);
    }
  }
  for (const [key, set] of Object.entries(registered)) {
    for (const value of set) {
      if (!used[key].has(value)) errors.push(`host-contract.css.${key}: "${value}" is registered but not used by any production stylesheet`);
    }
  }
  for (const cls of cssContract.classes) {
    const re = new RegExp('\\.' + cls.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![\\w-])');
    if (!re.test(allText)) errors.push(`host-contract.css.classes: ".${cls}" is registered but not used by any production stylesheet`);
    else used.classes.add(cls);
  }
  return { errors, used };
}

const HOST_STRING_PATTERNS = [
  ['host data-slot selector', /data-slot\s*=/],
  ['host settings-dialog marker', /data-shortcut-modal/],
  ['host row-key attribute', /data-row-key/],
  ['host menu exclusion attribute', /data-(?:context|model)-menu/],
  ['host sidebar drawer attribute', /data-sidebar-drawer/],
  ['legacy host marker', /data-dst-(?:active|rail|ui)|dst-rail-entry|\/sidebar-tuner\/tuner\.css/],
  ['host centerCol class hook', /centerCol/],
  ['host aria-haspopup selector', /aria-haspopup/],
];

export function auditJsSources(sources, contract) {
  const errors = [];
  const reserved = new Set([
    ...Object.values(contract.services),
    ...Object.values(contract.slots),
    ...Object.values(contract.pluginIds),
    ...Object.values(contract.selectors),
    ...contract.legacyHost.attributes,
    contract.legacyHost.entryId,
    contract.legacyHost.stylesheetSelector,
    contract.settings.sectionId,
  ]);
  // The bare section id "sidebar-tuner" is also user-visible copy in the i18n
  // catalog (the settings entry label), so equality alone is not a duplicated
  // host dependency. It remains in host-contract.js for selector/registration
  // use; the distinctive ids (rail, menu keys) are still audited.
  reserved.delete(contract.settings.sectionId);
  reserved.delete(contract.pluginIds.settingsSection);
  for (const [file, source] of Object.entries(sources)) {
    const { literals } = collectStringLiterals(source, file);
    for (const { value, line } of literals) {
      for (const [label, pattern] of HOST_STRING_PATTERNS) {
        if (pattern.test(value)) errors.push(`${file}:${line}: ${label} literal "${value.slice(0, 80)}" must live in host-contract.js`);
      }
      if (reserved.has(value)) errors.push(`${file}:${line}: host-contract value "${value}" is repeated as a literal`);
    }
  }
  return errors;
}

export function auditHostContract(rootDir, productionFiles, devFiles = []) {
  const errors = [];
  let contract;
  try { contract = loadHostContract(rootDir); } catch (error) {
    return { errors: ['host-contract.js failed to load: ' + error.message], contract: null, cssUsed: null };
  }
  if (!isDeepFrozen(contract)) errors.push('host-contract.js: DSHST_HOST is not deeply frozen');
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  if (contract.engineRange !== (pkg.engines && pkg.engines.dsh)) errors.push('host-contract.engineRange must equal package.json engines.dsh');
  const fallbackIds = new Set([
    ...contract.fallbacks.settingsEntry.map((entry) => entry.id),
    ...contract.fallbacks.settingsReveal.map((entry) => entry.id),
  ]);
  for (const row of contract.versionMatrix) {
    for (const id of [...row.settingsEntry, ...row.settingsReveal]) {
      if (!fallbackIds.has(id)) errors.push(`host-contract.versionMatrix: "${row.range}" references unknown fallback id "${id}"`);
    }
    if (!Array.isArray(row.verifiedAgainst) || row.verifiedAgainst.length === 0) errors.push(`host-contract.versionMatrix: "${row.range}" has no verified host probe`);
  }
  const minFeature = Math.max(...Object.values(contract.engineBaseline.cssFeatures));
  if (!(contract.engineBaseline.minChromium >= minFeature)) errors.push('host-contract.engineBaseline.minChromium is below the highest CSS feature requirement');

  const cssDir = path.join(rootDir, 'src', 'styles');
  const cssTexts = {};
  for (const file of fs.readdirSync(cssDir).filter((f) => f.endsWith('.css') && f !== 'dev.css').sort()) {
    cssTexts[`src/styles/${file}`] = fs.readFileSync(path.join(cssDir, file), 'utf8');
  }
  const cssResult = auditCssTexts(cssTexts, contract.css);
  errors.push(...cssResult.errors);

  const jsSources = {};
  for (const part of [...productionFiles, ...devFiles]) {
    const file = typeof part === 'string' ? part : part.file;
    if (file === 'host-contract.js') continue;
    jsSources['src/' + file] = fs.readFileSync(path.join(rootDir, 'src', file), 'utf8');
  }
  errors.push(...auditJsSources(jsSources, contract));
  return { errors, contract, cssUsed: cssResult.used };
}
