import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  loadHostContract, auditHostContract, auditCssTexts, auditJsSources,
} from '../scripts/host-contract-audit.mjs';
import { PRODUCTION_PARTS, DEV_PARTS } from '../scripts/parts-manifest.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test('host contract: registry is deeply frozen, matches package engines, and every fallback id resolves', () => {
  const contract = loadHostContract(root);
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  assert.equal(contract.engineRange, pkg.engines.dsh);
  assert.deepEqual({ ...contract.services }, { slots: 'slots', layout: 'layout', locale: 'locale', contextMenus: 'contextMenus' });
  assert.equal(contract.slots.panelList, 'sidebar.panellist');
  assert.equal(contract.slots.shellOverlay, 'shell.overlay');
  assert.equal(contract.slots.settingsSection, 'settings.section');
  assert.equal(contract.settings.sectionId, 'sidebar-tuner');
  assert.equal(contract.settings.sectionFallbackPattern.test('sidebar-tuner'), true);
  assert.equal(contract.settings.sectionFallbackPattern.test('Sidebar-Tuner'), true);
  const deepFreezeCheck = (value, seen = new Set()) => {
    if (!value || typeof value !== 'object' || seen.has(value)) return true;
    seen.add(value);
    if (!Object.isFrozen(value)) return false;
    return Reflect.ownKeys(value).every((key) => {
      const d = Object.getOwnPropertyDescriptor(value, key);
      return !d || !('value' in d) || deepFreezeCheck(d.value, seen);
    });
  };
  assert.equal(deepFreezeCheck(contract), true);
  const fallbackIds = new Set([
    ...contract.fallbacks.settingsEntry.map((entry) => entry.id),
    ...contract.fallbacks.settingsReveal.map((entry) => entry.id),
  ]);
  for (const row of contract.versionMatrix) {
    for (const id of [...row.settingsEntry, ...row.settingsReveal]) assert.equal(fallbackIds.has(id), true, `unknown fallback ${id}`);
    assert.ok(row.verifiedAgainst.length > 0);
  }
  // R-4 legacy fallback is registered with its applicable host ranges.
  const revealFallback = contract.fallbacks.settingsReveal.find((entry) => entry.id === 'section-name-fallback');
  assert.ok(revealFallback);
  assert.deepEqual([...revealFallback.appliesTo], ['0.3.x', '0.4.x']);
  const minFeature = Math.max(...Object.values(contract.engineBaseline.cssFeatures));
  assert.ok(contract.engineBaseline.minChromium >= minFeature);
  assert.ok(contract.engineBaseline.verified.some((row) => row.electron === '44.11.5'));
});

test('host contract: production JS and CSS audit clean; CSS hook registry has no drift in either direction', () => {
  const report = auditHostContract(root, PRODUCTION_PARTS, DEV_PARTS);
  assert.deepEqual(report.errors, []);
  assert.equal(report.cssUsed.dataAttrs.size, report.contract.css.dataAttrs.length);
  assert.equal(report.cssUsed.vars.size, report.contract.css.vars.length);
  assert.equal(report.cssUsed.ariaAttrs.size, report.contract.css.ariaAttrs.length);
});

test('host contract audit: unknown CSS hooks fail and stale registry rows fail', () => {
  const contract = loadHostContract(root);
  const cssContract = {
    dataAttrs: ['data-foo', 'data-slot', 'data-stale'],
    dataSlotValues: ['conversation.input.model'],
    dataSlotPrefixes: [],
    ariaAttrs: ['aria-selected'],
    vars: ['--host-var'],
    classAttrHooks: ['markUnloaded'],
    classes: ['md-code-block'],
  };
  const good = auditCssTexts({
    'a.css': 'body[data-dshst-ui] [data-foo][data-slot="conversation.input.model"][aria-selected="true"] { color: var(--host-var); background: var(--dshst-tone); }\n'
      + '[class*="markUnloaded"] .md-code-block { content: "x"; }\n',
  }, cssContract);
  assert.ok(good.errors.some((e) => e.includes('data-stale') && e.includes('registered but not used')));
  assert.equal(good.errors.filter((e) => !e.includes('data-stale')).length, 0);
  const bad = auditCssTexts({
    'b.css': '[data-unknown] [aria-weird="1"] { color: var(--unknown-var); }\n[class*="otherHook"] .md-code-block { color: var(--host-var); }\n',
  }, { ...cssContract, dataAttrs: ['data-foo'], classAttrHooks: [] });
  assert.ok(bad.errors.some((e) => e.includes('unregistered host data attribute "data-unknown"')));
  assert.ok(bad.errors.some((e) => e.includes('unregistered host ARIA attribute "aria-weird"')));
  assert.ok(bad.errors.some((e) => e.includes('unregistered host CSS variable "--unknown-var"')));
  assert.ok(bad.errors.some((e) => e.includes('unregistered host class hook "otherHook"')));
  assert.ok(bad.errors.some((e) => e.includes('"data-foo" is registered but not used')));
});

test('host contract audit: JS string literals repeating host selectors/slots/services are rejected', () => {
  const contract = loadHostContract(root);
  const bad = auditJsSources({
    'bad.js': "const a = '[data-row-key^=\"workspace:\"]';\nctx.slots.inject('shell.overlay', () => {});\nconst b = 'data-dst-active';\nconst c = '[class*=\"centerCol\"]';\n",
  }, contract);
  assert.ok(bad.some((e) => e.includes('host row-key attribute')));
  assert.ok(bad.some((e) => e.includes('host-contract value "shell.overlay"')));
  assert.ok(bad.some((e) => e.includes('legacy host marker')));
  assert.ok(bad.some((e) => e.includes('host centerCol class hook')));
  const good = auditJsSources({
    'good.js': "const a = DSHST_HOST.selectors.workspaceRows;\nctx.slots.inject(DSHST_HOST.slots.shellOverlay, () => {});\nconst s = 'sidebar-tuner';\n",
  }, contract);
  assert.deepEqual(good, []);
});
