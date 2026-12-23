import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const source = fs.readFileSync(path.join(root, 'src', 'i18n.js'), 'utf8');
const sandbox = { console, Intl, navigator: { language: 'en-US' } };
vm.createContext(sandbox);
vm.runInContext(source + `
  this.__api = {
    messages: DSHST_MESSAGES,
    t: dshstT,
    locale: dshstLocaleId,
    isZh: dshstIsZh,
    fmtPercent: dshstFmtPercent,
    fmtPx: dshstFmtPx,
    fmtEm: dshstFmtEm,
    fmtTimes: dshstFmtTimes,
    fmtNumber: dshstFmtNumber,
    fmtDate: dshstFmtDate,
    plural: dshstPlural,
  };
  this.__setLocale = (id) => {
    dshstLocaleService = { getSnapshot: () => ({ active: id }), subscribe: () => () => {} };
  };
`, sandbox);
const api = sandbox.__api;
const settings = api.messages.settings;
const uiMessages = api.messages.ui;
const LOCALES = ['en', 'zh', 'ja', 'es', 'fr', 'de', 'ru', 'pt'];

test('settings catalog: all 8 DSH locales present and each covers every English key', () => {
  assert.deepEqual(Object.keys(settings).sort(), LOCALES.slice().sort());
  const englishKeys = Object.keys(settings.en).sort();
  for (const locale of LOCALES) {
    const missing = englishKeys.filter((key) => typeof settings[locale][key] !== 'string' || settings[locale][key] === '');
    assert.deepEqual(missing, [], `${locale} missing settings keys`);
  }
});

test('settings catalog: placeholders in every translation match the English template', () => {
  const placeholders = (text) => Array.from(text.matchAll(/\{(\w+)\}/g), (m) => m[1]).sort();
  for (const locale of LOCALES) {
    for (const key of Object.keys(settings.en)) {
      assert.deepEqual(placeholders(settings[locale][key]), placeholders(settings.en[key]), `${locale} ${key} placeholders`);
    }
  }
});

test('conversation timeline settings: both switches and descriptions exist in all eight locales', () => {
  const keys = [
    'group.timeline',
    'timeline.style.label', 'timeline.style.desc', 'timeline.style.studio', 'timeline.style.native',
    'timeline.position.label', 'timeline.position.desc', 'timeline.position.right', 'timeline.position.left',
    'aria.timelineStyle', 'aria.timelinePosition',
  ];
  for (const locale of LOCALES) {
    for (const key of keys) assert.ok(typeof settings[locale][key] === 'string' && settings[locale][key].trim() !== '', `${locale} ${key}`);
    assert.notEqual(settings[locale]['timeline.style.studio'], settings[locale]['timeline.style.native']);
    assert.notEqual(settings[locale]['timeline.position.right'], settings[locale]['timeline.position.left']);
  }
  assert.equal(settings.zh['timeline.style.studio'], '清透星轨（实验性）');
  assert.equal(settings.zh['timeline.style.native'], '原生');
  assert.equal(settings.en['timeline.style.studio'], 'Clear Starlight (Experimental)');
  assert.match(settings.zh['timeline.style.desc'], /实验性样式，默认关闭/);
  assert.match(settings.en['timeline.style.desc'], /Experimental, off by default/);
  assert.equal(settings.zh['timeline.position.right'], '右侧');
  assert.equal(settings.zh['timeline.position.left'], '左侧');
  assert.match(settings.zh['timeline.style.desc'], /空心圆点/);
  assert.match(settings.zh['timeline.style.desc'], /沿用原生/);
  assert.match(settings.zh['timeline.position.desc'], /两种样式都生效/);
  assert.doesNotMatch(settings.zh['timeline.position.desc'], /仅对清透星轨生效/);
  assert.match(settings.en['timeline.position.desc'], /both styles/i);
});

test('rainbow folder settings: colors, follow switch and reset copy cover all eight locales', () => {
  const keys = ['rainbow.label', 'rainbow.desc', 'rainbow.off', 'rainbow.icons', 'rainbow.labels', 'rainbow.surfaces', 'rainbowActive.label', 'rainbowActive.desc', 'rainbowActive.on', 'rainbowActive.off'];
  for (const locale of LOCALES) {
    for (const key of keys) assert.equal(typeof settings[locale][key], 'string', `${locale} ${key}`);
    for (const key of keys) assert.ok(settings[locale][key].trim().length > 0, `${locale} ${key} empty`);
    const labels = ['off', 'icons', 'labels', 'surfaces'].map((mode) => settings[locale]['rainbow.' + mode]);
    assert.equal(new Set(labels).size, 4, `${locale} rainbow mode labels must be distinct`);
  }
  const resetTerms = { en: 'rainbow workspace folders', zh: '工作区彩虹文件夹', ja: 'レインボーフォルダー', de: 'regenbogen-ordner', es: 'arcoíris', fr: 'arc-en-ciel', ru: 'радужные', pt: 'arco-íris' };
  for (const locale of LOCALES) assert.ok(settings[locale]['reset.all.desc'].toLowerCase().includes(resetTerms[locale]), `${locale} reset describes rainbow folders`);
  assert.equal(settings.zh['rainbow.label'], '工作区彩虹文件夹');
  assert.equal(settings.en['rainbow.surfaces'], 'Add tint');
  assert.equal(settings.zh['rainbow.desc'], '按工作区在会话树里的顺序，循环使用彩虹颜色，三档由浅至深，右键工作区也可自定义颜色；实时生效并自动保存。');
  assert.match(settings.en['rainbow.desc'], /Cycles rainbow colors across workspaces/);
  assert.match(settings.en['rainbow.desc'], /Applies live and saves automatically\.$/);
  assert.equal(settings.zh['rainbowActive.label'], '活动会话跟随工作区配色');
  assert.equal(settings.zh['rainbowActive.on'], '已开启');
  assert.equal(settings.zh['rainbowActive.off'], '已关闭');
  assert.notEqual(settings.en['rainbowActive.on'], settings.en['rainbowActive.off']);
});

test('ui catalog: rail, menus, picker, workspace menu and legacy alert cover all 8 locales', () => {
  assert.deepEqual(Object.keys(uiMessages).sort(), LOCALES.slice().sort());
  const englishKeys = Object.keys(uiMessages.en).sort();
  assert.deepEqual(englishKeys, [
    'color.apply', 'color.auto.rail', 'color.auto.workspace', 'color.custom', 'color.hex',
    'color.note.rail', 'color.note.workspace', 'color.palette', 'color.title',
    'fold', 'footer.collapse', 'footer.expand', 'grip', 'home', 'legacy.alert',
    'menu.change', 'menu.color', 'menu.hide', 'menu.reset', 'menu.show', 'menu.title', 'nav',
    'picker.close', 'picker.library', 'picker.native', 'picker.note', 'picker.restore',
    'picker.search', 'picker.title', 'picker.useNative', 'settings', 'unfold',
    'workspace.change', 'workspace.color', 'workspace.native', 'workspace.note',
  ]);
  for (const locale of LOCALES) {
    const missing = englishKeys.filter((key) => typeof uiMessages[locale][key] !== 'string' || uiMessages[locale][key] === '');
    assert.deepEqual(missing, [], `${locale} missing ui keys`);
  }
});

test('ui catalog: placeholders match English and rail copy follows locale', () => {
  const placeholders = (text) => Array.from(text.matchAll(/\{(\w+)\}/g), (m) => m[1]).sort();
  for (const locale of LOCALES) {
    for (const key of Object.keys(uiMessages.en)) {
      assert.deepEqual(placeholders(uiMessages[locale][key]), placeholders(uiMessages.en[key]), `${locale} ${key} placeholders`);
    }
  }
  sandbox.__setLocale('zh-CN');
  assert.equal(api.t('ui', 'picker.title', { name: '对话' }), '更改图标 · 对话');
  sandbox.__setLocale('de-DE');
  assert.equal(api.t('ui', 'footer.expand'), 'Fußzeilenaktionen ausklappen');
  assert.equal(api.t('ui', 'picker.title', { name: 'Chat' }), 'Symbol ändern · Chat');
  sandbox.__setLocale('ja');
  assert.equal(api.t('ui', 'menu.title'), 'アイコン列の管理');
  sandbox.__setLocale('ru-RU');
  assert.equal(api.t('ui', 'workspace.change'), 'Сменить значок папки…');
  sandbox.__setLocale('pt-BR');
  assert.equal(api.t('ui', 'fold'), 'Recolher a barra de ícones');
});

test('right-click colour card copy covers all locales and keeps the name placeholder', () => {
  for (const locale of LOCALES) {
    for (const key of ['menu.color', 'workspace.color', 'color.title', 'color.note.rail', 'color.note.workspace', 'color.auto.rail', 'color.auto.workspace', 'color.palette', 'color.custom', 'color.hex', 'color.apply']) {
      assert.ok(typeof uiMessages[locale][key] === 'string' && uiMessages[locale][key].trim().length > 0, `${locale} ${key}`);
    }
    assert.ok(uiMessages[locale]['color.auto.rail'] !== uiMessages[locale]['color.auto.workspace'], `${locale} automatic labels distinguish rail and workspace`);
  }
  sandbox.__setLocale('zh-CN');
  assert.equal(api.t('ui', 'menu.color'), '更改图标颜色…');
  assert.equal(api.t('ui', 'workspace.color'), '更改文件夹颜色…');
  assert.equal(api.t('ui', 'color.title', { name: '开发' }), '更改颜色 · 开发');
  sandbox.__setLocale('en');
  assert.equal(api.t('ui', 'color.title', { name: 'Research' }), 'Change color · Research');
  assert.equal(api.t('ui', 'color.apply'), 'Apply custom color');
});

test('settings UI source has no hardcoded CJK copy; visible strings come through keys', () => {
  const ui = fs.readFileSync(path.join(root, 'src', 'settings.js'), 'utf8');
  assert.equal(/[\u3400-\u9fff]/.test(ui), false, 'settings.js contains hardcoded CJK text');
  assert.equal(/S\('title'\)/.test(ui), true);
  assert.equal(/S\('reset\.all\.button'\)/.test(ui), true);
  assert.equal(ui.includes('DSHST_VERSION'), true);
});

test('locale follows DSH locale service dynamically (not navigator.language)', () => {
  sandbox.__setLocale('zh-CN');
  assert.equal(api.locale(), 'zh-CN');
  assert.equal(api.isZh(), true);
  assert.equal(api.t('settings', 'style.floating'), '悬浮风格');
  sandbox.__setLocale('ja');
  assert.equal(api.isZh(), false);
  assert.equal(api.t('settings', 'style.floating'), 'フローティング');
  sandbox.__setLocale('de-DE');
  assert.equal(api.t('settings', 'group.typography'), 'Texttypografie');
  assert.equal(api.t('settings', 'terminal.on'), 'An');
  sandbox.__setLocale('en-GB');
  assert.equal(api.t('settings', 'style.floating'), 'Floating');
  sandbox.__setLocale('fr-FR');
  assert.equal(api.t('settings', 'style.floating'), 'Flottant');
  sandbox.__setLocale('pt-BR');
  assert.equal(api.t('settings', 'style.floating'), 'Flutuante');
  sandbox.__setLocale('es-ES');
  assert.equal(api.t('settings', 'style.floating'), 'Flotante');
  sandbox.__setLocale('ru-RU');
  assert.equal(api.t('settings', 'style.floating'), 'Плавающий');
});

test('unknown locale falls back to English; placeholders interpolate', () => {
  sandbox.__setLocale('ar-SA');
  assert.equal(api.t('settings', 'style.floating'), 'Floating');
  assert.equal(api.t('settings', 'subtitle', { version: '0.5.0' }), 'Sidebar icon rail · 0.5.0');
  assert.equal(api.t('settings', 'missing.key'), 'missing.key');
});

test('Intl formatting: percent, px, em sign, times and date localize', () => {
  sandbox.__setLocale('en-US');
  assert.equal(api.fmtPercent(0.95), '95%');
  assert.equal(api.fmtPx(32), '32px');
  assert.equal(api.fmtEm(0.01), '+0.010em');
  assert.equal(api.fmtEm(0), '0.000em');
  assert.equal(api.fmtTimes(1.5), '1.50×');
  sandbox.__setLocale('de-DE');
  assert.equal(api.fmtPercent(0.95), '95\u00a0%');
  assert.match(api.fmtNumber(1234.5, { maximumFractionDigits: 1 }), /1\.234,5/);
  assert.match(api.fmtDate(new Date('2026-12-19T00:00:00Z'), { dateStyle: 'medium', timeZone: 'UTC' }), /2026/);
});

test('plural helper uses Intl.PluralRules categories', () => {
  sandbox.__setLocale('en');
  assert.equal(api.plural('settings', 1, 'missingBase'), 'missingBase.other');
  sandbox.__setLocale('ru');
  assert.equal(api.plural('settings', 2, 'missingBase'), 'missingBase.other');
});
