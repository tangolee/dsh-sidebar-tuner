import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PKG_VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const HTML = join(ROOT, 'tests', 'browser', 'sidebar-fixture.html');
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const chromePath = CHROME_CANDIDATES.find((candidate) => existsSync(candidate));
if (!chromePath) throw new Error('No local Chrome found. Set CHROME_PATH to run the browser smoke.');

const server = createServer((request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/favicon.ico') {
      response.writeHead(204).end();
      return;
    }
    if (url.pathname === '/sidebar-tuner-legacy/config') {
      response.writeHead(200, { 'content-type': 'application/json' }).end('null');
      return;
    }
    let file = null;
    if (url.pathname === '/') file = HTML;
    else if (url.pathname === '/client.js') file = join(ROOT, 'client.js');
    else if (url.pathname === '/react.js') file = join(ROOT, 'node_modules', 'react', 'umd', 'react.development.js');
    else if (url.pathname === '/react-dom.js') file = join(ROOT, 'node_modules', 'react-dom', 'umd', 'react-dom.development.js');
    if (!file || !existsSync(file)) {
      response.writeHead(404).end('not found');
      return;
    }
    response.writeHead(200, {
      'content-type': extname(file) === '.js' ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8',
      'cache-control': 'no-store',
    });
    response.end(readFileSync(file));
  } catch (error) {
    response.writeHead(500).end(String(error));
  }
});
await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/`;
const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const installMockClock = (initialNow) => {
  const RealDate = Date;
  let now = initialNow;
  class MockDate extends RealDate {
    constructor(...args) {
      if (args.length === 0) super(now);
      else super(...args);
    }
    static now() { return now; }
  }
  Object.setPrototypeOf(MockDate, RealDate);
  window.Date = MockDate;
  window.__dshstSetNow = (value) => { now = value; };
};
const screenshotDir = process.env.SMOKE_SCREENSHOT_DIR ? resolve(process.env.SMOKE_SCREENSHOT_DIR) : null;
async function capture(page, name) {
  if (!screenshotDir) return;
  mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: join(screenshotDir, name) });
}

let failed = false;
try {
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, locale: 'zh-CN', colorScheme: 'light', timezoneId: 'Asia/Shanghai' });
  await context.addInitScript(installMockClock, Date.parse('2026-06-15T12:00:00+08:00'));
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  const infoLogs = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text() + (message.location().url ? ` @ ${message.location().url}` : ''));
    else if (message.type() === 'info' && message.text().includes('[dsh-sidebar-tuner]')) infoLogs.push(message.text());
  });
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state')));
  const waitStored = (predicate, arg) => page.waitForFunction(({ source, arg }) => {
    const raw = localStorage.getItem('dsh-sidebar-tuner:state');
    if (!raw) return false;
    // The predicate is a short pure expression over the persisted state.
    return Function('s', 'arg', 'return (' + source + ')')(JSON.parse(raw), arg);
  }, { source: predicate, arg });
  const boot = async () => {
    await page.waitForFunction(() => window.__sidebarFixtureReady === true || window.__sidebarFixtureError);
    const error = await page.evaluate(() => window.__sidebarFixtureError || null);
    assert.equal(error, null, `sidebar fixture boot failed: ${error}`);
    await page.waitForSelector('.dshst-rail[data-dshst-ready="1"]');
  };
  await page.goto(baseUrl);
  await boot();

  const rail = page.locator('.dshst-rail');
  const settings = page.locator('#settingsRoot');
  const entryIds = () => rail.locator('.dshst-railBtn[data-dshst-id]:not([data-dshst-id="home"])').evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-dshst-id')));
  const customIconKey = (title) => title.split(' · ').pop();

  // Initial native expanded rail is driven by the real built client and real official slot entries.
  assert.equal(await page.locator('body').getAttribute('data-dshst-ui'), '');
  assert.equal(await page.locator('body').getAttribute('data-dshst-off'), null);
  assert.equal(await page.evaluate(() => document.body.hasAttribute('data-dshst-native-collapsed')), false);
  assert.deepEqual(await entryIds(), ['files', 'automation', 'notes']);
  assert.equal(await rail.locator('.dshst-home.is-active').count(), 1);
  for (const id of ['files', 'automation', 'notes']) {
    assert.equal(await rail.locator(`[data-dshst-id="${id}"] [data-native-entry="${id}"]`).count(), 1, `${id} starts with its native entry icon`);
  }
  assert.equal(await rail.evaluate((node) => node.classList.contains('dshst-rail--floating')), false);
  assert.equal(await rail.evaluate((node) => node.classList.contains('dshst-rail--collapsed-native')), false);
  assert.equal(await page.locator('#hostSidebarRoot').getAttribute('data-dshst-part'), 'sidebar-root');
  assert.match(await page.locator('#hostScrollRegion').getAttribute('data-dshst-part'), /scroll-region/);
  assert.equal(await page.locator('.dshst-footToggle').count(), 1);
  assert.equal(await page.locator('.dshst-footToggle').getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('.dshst-railGrip').count(), 0, 'native style has no Floating move grip');
  const settingsCssProbe = await page.evaluate(() => {
    const read = (selector) => getComputedStyle(document.querySelector(selector));
    return {
      setDisplay: read('#settingsRoot .dshst-set').display,
      setDirection: read('#settingsRoot .dshst-set').flexDirection,
      segDisplay: read('#settingsRoot .dshst-seg').display,
      switchWidth: read('#settingsRoot .dshst-switch').width,
      chipHeight: read('#settingsRoot .dshst-chip').height,
      miniHeight: read('#settingsRoot .dshst-miniBtn').height,
    };
  });
  assert.deepEqual(settingsCssProbe, {
    setDisplay: 'flex', setDirection: 'column', segDisplay: 'flex',
    switchWidth: '40px', chipHeight: '26px', miniHeight: '24px',
  }, 'settings.css is loaded in production and keeps original control geometry');
  // The checked team switch slides its thumb 150ms into place on first style.
  // Let that finite transition finish before sampling final computed geometry.
  await page.waitForFunction(
    () => getComputedStyle(document.querySelector('#mockTeamSwitch > span')).transform === 'matrix(1, 0, 0, 1, 16, 0)',
    null,
    { timeout: 3000 },
  );
  const composerProbe = await page.evaluate(() => {
    const read = (selector, pseudo) => getComputedStyle(document.querySelector(selector), pseudo);
    const permission = read('#mockPermission');
    const model = read('#mockModel');
    const menu = read('#mockModelMenu');
    const modelRow = read('#mockModelRow');
    const effortLow = read('#mockEffortLowRow');
    const effortHigh = read('#mockEffortHighRow');
    const search = read('#mockSearch');
    const send = read('#mockSend');
    const eye = read('#mockEye');
    const teamRow = read('#mockTeamRow');
    const teamSwitchRow = read('#mockTeamSwitchRow');
    const teamSwitch = read('#mockTeamSwitch');
    const plus = read('#mockPlus');
    const modern = read('#mockModelModern');
    const modernLabel = read('#mockModelLabel');
    const modernTeam = read('#mockModelTeam');
    const modernCaption = read('#mockEffortModern');
    return {
      permissionRadius: permission.borderRadius,
      permissionHeight: permission.height,
      permissionBorder: permission.borderTopWidth,
      permissionBg: permission.backgroundImage,
      permissionBgColor: permission.backgroundColor,
      permissionIconColor: read('#mockPermission > span:first-of-type').color,
      permissionShadow: permission.boxShadow,
      modelRadius: model.borderRadius,
      modelWidth: model.width,
      modelBg: model.backgroundImage,
      modelBorder: model.borderTopColor,
      modelPaddingLeft: model.paddingLeft,
      modelGap: model.columnGap,
      modelLabelWeight: read('#mockModel > span:first-of-type').fontWeight,
      modelLineHeight: model.lineHeight,
      effortColor: read('#mockEffort').color,
      effortSize: read('#mockEffort').fontSize,
      menuRadius: menu.borderRadius,
      menuWidth: menu.width,
      menuBorder: menu.borderTopWidth,
      menuBg: menu.backgroundImage,
      menuBgColor: menu.backgroundColor,
      menuPadding: menu.paddingTop,
      modelCheckedBg: modelRow.backgroundColor,
      effortUncheckedBg: effortLow.backgroundColor,
      effortCheckedBg: effortHigh.backgroundColor,
      effortDotContent: read('#mockEffortLowRow', '::before').content,
      effortDotWidth: read('#mockEffortLowRow', '::before').width,
      modelDotContent: read('#mockModelRow', '::before').content,
      searchBorder: search.borderTopWidth,
      searchRadius: search.borderRadius,
      sendRadius: send.borderRadius,
      sendWidth: send.width,
      sendBg: send.backgroundImage,
      sendShadow: send.boxShadow,
      eyeWidth: eye.width,
      eyeBg: eye.backgroundImage,
      teamRowRadius: teamRow.borderRadius,
      teamRowFontSize: teamRow.fontSize,
      teamRowMinHeight: teamRow.minHeight,
      teamSwitchRowRadius: teamSwitchRow.borderRadius,
      teamSwitchRowPadding: teamSwitchRow.paddingTop,
      teamSwitchWidth: teamSwitch.width,
      teamSwitchHeight: teamSwitch.height,
      teamSwitchBg: teamSwitch.backgroundImage,
      teamSwitchBgColor: teamSwitch.backgroundColor,
      teamThumbTransform: read('#mockTeamSwitch > span').transform,
      teamDescSize: read('#mockTeamDesc').fontSize,
      plusWidth: plus.width,
      plusHeight: plus.height,
      plusRadius: plus.borderRadius,
      plusBorder: plus.borderTopWidth,
      plusBg: plus.backgroundImage,
      plusBgColor: plus.backgroundColor,
      plusColor: plus.color,
      plusShadow: plus.boxShadow,
      modernColor: modern.color,
      modernWeight: modern.fontWeight,
      modernLineHeight: modern.lineHeight,
      modernGap: modern.columnGap,
      modernWidth: modern.width,
      modernLabelColor: modernLabel.color,
      modernLabelWeight: modernLabel.fontWeight,
      modernLabelPadding: modernLabel.paddingLeft,
      modernLabelDot: read('#mockModelLabel', '::before').content,
      modernStarColor: read('#mockModelIcon > svg').color,
      modernTeamPadding: modernTeam.paddingLeft,
      modernTeamOpacity: modernTeam.opacity,
      modernTeamDot: read('#mockModelTeam', '::before').content,
      modernCaptionColor: modernCaption.color,
      modernCaptionSize: modernCaption.fontSize,
      modernCaptionWeight: modernCaption.fontWeight,
      modernCaptionPadding: modernCaption.paddingLeft,
      modernCaptionOpacity: modernCaption.opacity,
      modernCaptionDot: read('#mockEffortModern', '::before').content,
    };
  });
  assert.equal(composerProbe.permissionRadius, '999px', 'permission trigger uses Quiet Instrument capsule');
  assert.equal(composerProbe.permissionHeight, '30px');
  assert.equal(composerProbe.permissionBorder, '1px');
  assert.match(composerProbe.permissionBg, /linear-gradient/);
  assert.notEqual(composerProbe.permissionShadow, 'none');
  assert.equal(composerProbe.modelRadius, '999px');
  assert.notEqual(composerProbe.modelWidth, '32px', 'model trigger with aria-busy=false is not treated as the send key');
  assert.match(composerProbe.modelBg, /linear-gradient/);
  assert.notEqual(composerProbe.modelBorder, 'rgba(0, 0, 0, 0)');
  assert.equal(composerProbe.modelPaddingLeft, '10px');
  assert.equal(composerProbe.modelGap, '4px');
  assert.equal(composerProbe.modelLabelWeight, '500', 'model label stays medium weight to avoid width-driven clipping');
  assert.equal(composerProbe.modelLineHeight, '20px', 'model trigger line-height leaves room for descenders');
  assert.notEqual(composerProbe.effortColor, 'rgb(100, 108, 124)', 'reasoning label gets accent ink');
  assert.equal(composerProbe.effortSize, '10.5px');
  assert.equal(composerProbe.menuRadius, '16px', 'model menu uses paper panel radius');
  assert.equal(composerProbe.menuWidth, '300px', 'model menu widens beyond host 240px so names remain readable');
  assert.equal(composerProbe.menuBorder, '1px');
  assert.equal(composerProbe.menuBg, 'none', 'model menu uses a flat paper surface, not gradients');
  assert.notEqual(composerProbe.menuBgColor, 'rgba(0, 0, 0, 0)');
  assert.equal(composerProbe.menuPadding, '6px');
  assert.notEqual(composerProbe.modelCheckedBg, 'rgba(0, 0, 0, 0)', 'selected model row is tinted');
  assert.equal(composerProbe.effortUncheckedBg, 'rgba(0, 0, 0, 0)');
  assert.notEqual(composerProbe.effortCheckedBg, 'rgba(0, 0, 0, 0)', 'selected reasoning row is tinted');
  assert.equal(composerProbe.effortDotContent, '""');
  assert.equal(composerProbe.effortDotWidth, '6px');
  assert.equal(composerProbe.modelDotContent, 'none');
  assert.equal(composerProbe.searchBorder, '1px');
  assert.equal(composerProbe.searchRadius, '10px');
  assert.equal(composerProbe.sendRadius, '50%', 'send button is a circular key');
  assert.equal(composerProbe.sendWidth, '32px');
  assert.match(composerProbe.sendBg, /linear-gradient/);
  assert.notEqual(composerProbe.sendShadow, 'none');
  assert.equal(composerProbe.eyeWidth, '24px', 'other conversation.input.* slot buttons are not treated as the send key');
  assert.equal(composerProbe.eyeBg, 'none', 'slot plugin buttons keep their own background');
  assert.equal(composerProbe.teamRowRadius, '10px', 'root menu drill rows are softly rounded');
  assert.equal(composerProbe.teamRowFontSize, '12.5px');
  assert.equal(composerProbe.teamRowMinHeight, '36px');
  assert.equal(composerProbe.teamSwitchRowRadius, '11px', 'third-level switch row is a paper card');
  assert.equal(composerProbe.teamSwitchRowPadding, '8px');
  assert.equal(composerProbe.teamSwitchWidth, '38px');
  assert.equal(composerProbe.teamSwitchHeight, '22px');
  assert.equal(composerProbe.teamSwitchBg, 'none', 'third-level switch is flat solid accent');
  assert.notEqual(composerProbe.teamSwitchBgColor, 'rgba(0, 0, 0, 0)');
  assert.match(composerProbe.teamThumbTransform, /^matrix\(1, 0, 0, 1, 16, 0\)$/);
  assert.equal(composerProbe.teamDescSize, '11px');
  assert.equal(composerProbe.plusWidth, '30px');
  assert.equal(composerProbe.plusHeight, '30px');
  assert.equal(composerProbe.plusRadius, '999px');
  assert.equal(composerProbe.plusBorder, '1px');
  assert.equal(composerProbe.plusBg, composerProbe.permissionBg, 'plus and permission share the same paper sheen');
  assert.equal(composerProbe.plusBgColor, composerProbe.permissionBgColor, 'plus and permission share the same paper color');
  assert.equal(composerProbe.plusColor, composerProbe.permissionIconColor, 'plus glyph and permission icon share the same muted accent ink');
  assert.equal(composerProbe.plusShadow, composerProbe.permissionShadow, 'plus and permission share the same flat tactile edge');
  // DSH 0.4 starts the trigger with an icon-wrapper span. The model label is
  // the next span, optional team icon is visual-only, and only effort copy
  // gets the small accent caption/dot treatment.
  assert.equal(composerProbe.modernWeight, '500');
  assert.equal(composerProbe.modernLineHeight, '20px');
  assert.equal(composerProbe.modernGap, '4px');
  assert.notEqual(composerProbe.modernWidth, '32px');
  assert.equal(composerProbe.modernLabelColor, composerProbe.modernColor, 'real 0.4 model label keeps primary ink');
  assert.equal(composerProbe.modernLabelWeight, '500');
  assert.equal(composerProbe.modernLabelPadding, '0px', 'model label gets no effort-caption inset');
  assert.equal(composerProbe.modernLabelDot, 'none', 'model label gets no effort separator dot');
  assert.notEqual(composerProbe.modernStarColor, composerProbe.modernColor, 'nested 0.4 model icon receives accent ink');
  assert.equal(composerProbe.modernTeamPadding, '0px', 'optional team icon is not treated as effort text');
  assert.equal(composerProbe.modernTeamOpacity, '1');
  assert.equal(composerProbe.modernTeamDot, 'none');
  assert.notEqual(composerProbe.modernCaptionColor, composerProbe.modernLabelColor, 'only effort caption uses soft accent ink');
  assert.equal(composerProbe.modernCaptionSize, '10.5px');
  assert.equal(composerProbe.modernCaptionWeight, '500');
  assert.equal(composerProbe.modernCaptionPadding, '6px');
  assert.equal(composerProbe.modernCaptionOpacity, '0.84');
  assert.equal(composerProbe.modernCaptionDot, '""');
  const disabledSend = await page.evaluate(() => {
    const node = document.querySelector('#mockSend');
    node.disabled = true;
    const style = getComputedStyle(node);
    const result = { opacity: style.opacity, shadow: style.boxShadow, background: style.backgroundImage };
    node.disabled = false;
    return result;
  });
  assert.equal(disabledSend.opacity, '1', 'disabled send keeps its tactile relief instead of fading the shadow away');
  assert.notEqual(disabledSend.shadow, 'none', 'disabled send keeps soft raised shadow');
  assert.match(disabledSend.background, /linear-gradient/);
  await page.locator('#mockSend').hover();
  await page.waitForTimeout(180);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#mockSend')).transform), 'none', 'restrained default does not scale the send button');
  await page.mouse.move(0, 0);
  await page.locator('#mockModel').hover();
  await page.waitForTimeout(220);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#mockModel > svg:first-child')).transform), 'none', 'restrained default does not rotate the model icon');
  await page.mouse.move(0, 0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#mockModel')).transitionDuration), '0s', 'composer controls respect reduced motion');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // Interaction depth: button/slot and floating-card controls are independent.
  assert.equal(await page.evaluate(() => document.body.getAttribute('data-dshst-depth')), 'restrained');
  assert.equal(await page.evaluate(() => document.body.getAttribute('data-dshst-card-depth')), 'restrained');
  const buttonDepth = settings.getByRole('radiogroup', { name: '互动质感档位' });
  const cardDepth = settings.getByRole('radiogroup', { name: '悬浮卡片质感' });
  assert.equal(await buttonDepth.getByRole('radio', { name: '克制', exact: true }).getAttribute('aria-checked'), 'true');
  assert.equal(await cardDepth.getByRole('radio', { name: '克制', exact: true }).getAttribute('aria-checked'), 'true');
  await page.evaluate(() => {
    const header = document.createElement('div');
    header.id = 'depthHeaderProbe';
    header.setAttribute('data-dshst-part', 'section-header');
    header.style.cssText = 'position:fixed;left:600px;top:20px;z-index:2000';
    header.innerHTML = '<button id="depthHeadBtn" type="button" data-dshst-part="section-search-button" style="width:28px;height:28px"><svg id="depthHeadIcon" width="12" height="12" viewBox="0 0 12 12"></svg></button>';
    const fresh = document.createElement('button');
    fresh.id = 'depthNewBtn'; fresh.type = 'button'; fresh.setAttribute('data-dshst-part', 'new-session-button');
    fresh.style.cssText = 'position:fixed;left:640px;top:20px;z-index:2000;width:80px;height:28px';
    fresh.innerHTML = '<svg id="depthNewIcon" width="12" height="12" viewBox="0 0 12 12"></svg>';
    const right = document.createElement('div');
    right.id = 'depthRightProbe'; right.setAttribute('data-rightbar-col', '');
    right.style.cssText = 'position:fixed;left:900px;top:20px;z-index:2000';
    right.innerHTML = '<div data-sidebar-right-panel="push" data-sidebar-right-open><div id="depthRightCard" data-dockkit-host="dock"></div></div>';
    document.body.append(header, fresh, right);
  });
  const depthState = () => page.evaluate(() => {
    const read = (selector) => {
      const node = document.querySelector(selector);
      const style = getComputedStyle(node);
      const icon = node.querySelector('svg');
      return {
        shadow: style.boxShadow, background: style.backgroundImage, transform: style.transform,
        translate: style.translate, icon: icon ? getComputedStyle(icon).transform : null,
      };
    };
    const card = (selector) => {
      const style = getComputedStyle(document.querySelector(selector));
      return { marginTop: style.marginTop, marginLeft: style.marginLeft, radius: style.borderRadius, shadow: style.boxShadow };
    };
    return {
      send: read('#mockSend'), permission: read('#mockPermission'), model: read('#mockModel'), plus: read('#mockPlus'),
      head: read('#depthHeadBtn'), fresh: read('#depthNewBtn'),
      workspace: read('#hostRegionArea [data-row-key^="workspace:"]'),
      session: read('#hostRegionArea [data-row-key^="session:"]'),
      centerCard: card('#composerMock'), rightCard: card('#depthRightCard'),
    };
  });

  const settingsLogic = await page.evaluate(() => {
    const groups = [...document.querySelectorAll('#settingsRoot .dshst-setGroup')];
    const byTitle = (title) => groups.find((group) => group.querySelector('.dshst-setGroupTitle')?.textContent === title);
    const railGroup = byTitle('图标列');
    const treeGroup = byTitle('会话树');
    const follow = document.querySelector('#settingsRoot .dshst-setRow--rainbowFollow button[role="switch"]');
    const state = JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state')) || {};
    return {
      railHasGap: Boolean(railGroup && railGroup.querySelector('[data-dshst-key="railGap"]')),
      treeHasGap: Boolean(treeGroup && treeGroup.querySelector('[data-dshst-key="railGap"]')),
      typographyTitle: Boolean(byTitle('正文与终端')),
      followDisabled: follow ? follow.disabled : null,
      rainbowOff: (state.rainbowFolders || 'off') === 'off',
    };
  });
  assert.equal(settingsLogic.railHasGap, true, 'icon gap lives in the icon-rail group');
  assert.equal(settingsLogic.treeHasGap, false, 'session-tree group no longer owns icon spacing');
  assert.equal(settingsLogic.typographyTitle, true, 'body typography group also names terminal ligatures');
  assert.equal(settingsLogic.followDisabled, settingsLogic.rainbowOff, 'active-session follow is disabled only while rainbow folders are off');

  // Button/slot tier: flat only — cards must stay at their restrained default.
  await buttonDepth.getByRole('radio', { name: '扁平', exact: true }).click();
  await waitStored("s.surfaceDepth === 'flat' && s.cardDepth === 'restrained'");
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-depth') === 'flat' && document.body.getAttribute('data-dshst-card-depth') === 'restrained');
  await page.locator('#mockSend').hover();
  await page.waitForTimeout(180);
  const flatDepth = await depthState();
  for (const name of ['send', 'permission', 'model', 'plus']) {
    assert.equal(flatDepth[name].shadow, 'none', `${name} has no shadow in flat depth`);
    assert.equal(flatDepth[name].background, 'none', `${name} uses a solid fill in flat depth`);
  }
  assert.equal(flatDepth.send.transform, 'none');
  assert.notEqual(flatDepth.centerCard.shadow, 'none', 'flat buttons do not flatten the main card');
  assert.equal(flatDepth.centerCard.radius, '18px');
  assert.notEqual(flatDepth.rightCard.shadow, 'none', 'flat buttons do not flatten the right card');
  assert.equal(flatDepth.rightCard.radius, '18px');
  await page.locator('#depthHeadBtn').hover();
  await page.waitForTimeout(180);
  assert.equal((await depthState()).head.transform, 'none');
  assert.equal((await depthState()).head.icon, 'none');
  assert.equal((await depthState()).head.shadow, 'none');
  await page.locator('#depthNewBtn').hover();
  await page.waitForTimeout(180);
  assert.equal((await depthState()).fresh.transform, 'none');
  assert.equal((await depthState()).fresh.icon, 'none');
  assert.equal((await depthState()).fresh.shadow, 'none');
  await page.locator('#hostRegionArea [data-row-key^="workspace:"]').first().hover();
  await page.waitForTimeout(180);
  assert.equal((await depthState()).workspace.translate, 'none');
  assert.equal((await depthState()).workspace.shadow, 'none');

  // Card tier: flat only — buttons remain flat and cards become flush/square/shadowless.
  await cardDepth.getByRole('radio', { name: '扁平', exact: true }).click();
  await waitStored("s.surfaceDepth === 'flat' && s.cardDepth === 'flat'");
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-card-depth') === 'flat');
  const flatCards = await depthState();
  assert.equal(flatCards.centerCard.shadow, 'none');
  assert.equal(flatCards.centerCard.radius, '0px');
  assert.equal(flatCards.centerCard.marginTop, '0px');
  assert.equal(flatCards.rightCard.shadow, 'none');
  assert.equal(flatCards.rightCard.radius, '0px');
  assert.equal(flatCards.rightCard.marginTop, '0px');
  assert.equal(flatCards.send.shadow, 'none', 'flat card tier leaves flat buttons untouched');

  // Button/slot tier: tactile while cards stay flat.
  await buttonDepth.getByRole('radio', { name: '拟物', exact: true }).click();
  await waitStored("s.surfaceDepth === 'tactile' && s.cardDepth === 'flat'");
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-depth') === 'tactile' && document.body.getAttribute('data-dshst-card-depth') === 'flat');
  await page.locator('#mockSend').hover();
  await page.waitForTimeout(180);
  let tactile = await depthState();
  assert.notEqual(tactile.send.transform, 'none', 'tactile send key lifts on hover');
  assert.notEqual(tactile.send.shadow, 'none');
  assert.equal(tactile.centerCard.shadow, 'none', 'tactile buttons do not elevate a flat card');
  await page.locator('#mockModel').hover();
  await page.waitForTimeout(220);
  tactile = await depthState();
  assert.notEqual(tactile.model.icon, 'none', 'tactile model icon rotates/scales on hover');
  await page.locator('#depthHeadBtn').hover();
  await page.waitForTimeout(220);
  tactile = await depthState();
  assert.notEqual(tactile.head.transform, 'none', 'tactile header button lifts on hover');
  assert.notEqual(tactile.head.icon, 'none', 'tactile header icon rotates/scales on hover');
  await page.locator('#depthNewBtn').hover();
  await page.waitForTimeout(220);
  tactile = await depthState();
  assert.notEqual(tactile.fresh.transform, 'none', 'tactile new-session button lifts on hover');
  assert.notEqual(tactile.fresh.icon, 'none', 'tactile new-session icon nudges on hover');
  await page.locator('#hostRegionArea [data-row-key^="session:"]').first().hover();
  await page.waitForTimeout(220);
  tactile = await depthState();
  assert.notEqual(tactile.session.translate, 'none', 'tactile session slot lifts on hover');
  assert.match(tactile.session.translate, /-2(?:\.\d+)?px/, 'tactile session slot lifts its head by 2px');
  assert.notEqual(tactile.session.shadow, 'none', 'tactile session slot keeps its soft elevation');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('#mockSend').hover();
  await page.locator('#depthHeadBtn').hover();
  await page.waitForTimeout(220);
  const tactileReduced = await depthState();
  assert.equal(tactileReduced.send.transform, 'none', 'reduced motion keeps the tactile edge but removes lift');
  assert.equal(tactileReduced.head.transform, 'none', 'reduced motion removes tactile header-button lift');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // Card tier: tactile while buttons stay tactile.
  await cardDepth.getByRole('radio', { name: '拟物', exact: true }).click();
  await waitStored("s.surfaceDepth === 'tactile' && s.cardDepth === 'tactile'");
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-card-depth') === 'tactile');
  const tactileCards = await depthState();
  assert.notEqual(tactileCards.centerCard.shadow, 'none', 'tactile main card keeps layered elevation');
  assert.notEqual(tactileCards.rightCard.shadow, 'none', 'tactile right card keeps layered elevation');
  const tactileCenterShadow = tactileCards.centerCard.shadow;
  const tactileRightShadow = tactileCards.rightCard.shadow;

  // Card tier: restrained while buttons stay tactile.
  await cardDepth.getByRole('radio', { name: '克制', exact: true }).click();
  await waitStored("s.cardDepth === 'restrained' && s.surfaceDepth === 'tactile'");
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-card-depth') === 'restrained');
  const restrainedCards = await depthState();
  assert.equal(restrainedCards.centerCard.radius, '18px');
  assert.equal(restrainedCards.centerCard.marginTop, '10px');
  assert.notEqual(restrainedCards.centerCard.shadow, 'none');
  assert.notEqual(restrainedCards.centerCard.shadow, tactileCenterShadow, 'restrained main card uses a quieter elevation than tactile');
  assert.equal(restrainedCards.rightCard.radius, '18px');
  assert.equal(restrainedCards.rightCard.marginTop, '10px');
  assert.notEqual(restrainedCards.rightCard.shadow, 'none');
  assert.notEqual(restrainedCards.rightCard.shadow, tactileRightShadow, 'restrained right card uses a quieter elevation than tactile');
  await page.locator('#mockSend').hover();
  await page.waitForTimeout(180);
  assert.notEqual((await depthState()).send.transform, 'none', 'restrained cards leave tactile buttons untouched');

  // Button/slot tier: back to restrained; cards stay restrained.
  await buttonDepth.getByRole('radio', { name: '克制', exact: true }).click();
  await waitStored("s.surfaceDepth === 'restrained' && s.cardDepth === 'restrained'");
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-depth') === 'restrained');
  await page.locator('#mockSend').hover();
  await page.waitForTimeout(180);
  const restrainedDepth = await depthState();
  assert.equal(restrainedDepth.send.transform, 'none');
  assert.notEqual(restrainedDepth.send.shadow, 'none');
  assert.notEqual(restrainedDepth.send.background, 'none');
  await page.locator('#depthHeadBtn').hover();
  await page.waitForTimeout(220);
  const restrainedHead = await depthState();
  assert.equal(restrainedHead.head.transform, 'none');
  assert.equal(restrainedHead.head.icon, 'none');
  assert.notEqual(restrainedHead.head.shadow, 'none');
  await page.locator('#depthNewBtn').hover();
  await page.waitForTimeout(220);
  const restrainedFresh = await depthState();
  assert.notEqual(restrainedFresh.fresh.transform, 'none', 'restrained new-session button allows a 1px lift');
  assert.equal(restrainedFresh.fresh.icon, 'none');
  await page.locator('#hostRegionArea [data-row-key^="workspace:"]').first().hover();
  await page.waitForTimeout(220);
  const restrainedRow = await depthState();
  assert.equal(restrainedRow.workspace.translate, 'none', 'restrained rows never lift');
  assert.notEqual(restrainedRow.workspace.shadow, 'none', 'restrained rows get a single soft hover rim');
  await page.mouse.move(0, 0);
  await page.evaluate(() => {
    document.querySelector('#depthHeaderProbe')?.remove();
    document.querySelector('#depthNewBtn')?.remove();
    document.querySelector('#depthRightProbe')?.remove();
  });

  assert.equal(await page.evaluate(() => document.body.style.getPropertyValue('--dshst-rail-w')), '40px');
  await settings.getByRole('radio', { name: '宽松' }).click();
  await waitStored("s.railWidth === 'wide'");
  assert.equal(await page.evaluate(() => document.body.style.getPropertyValue('--dshst-rail-w')), '48px', 'railWidth host publisher updates its body variable');
  await settings.getByRole('radio', { name: '舒适' }).click();
  await waitStored("s.railWidth === 'comfortable'");
  assert.equal(await page.evaluate(() => document.body.style.getPropertyValue('--dshst-rail-w')), '40px');
  await capture(page, 'sidebar-01-native-expanded.png');

  // Navigation is delegated to the host layout service; no click handler is reimplemented in the test.
  await rail.locator('[data-dshst-id="automation"]').click();
  await rail.locator('.dshst-home').click();
  assert.deepEqual(await page.evaluate(() => window.__sidebarFixture.layout.selectedPanels), ['automation', null]);
  assert.equal(await page.evaluate(() => window.__sidebarFixture.layout.toggleSidebarCalls), 0);

  // Overlay lifecycle: menu focus enters the first action, arrows roam, Escape closes all and restores the trigger; scrim click dismisses.
  const filesButton = rail.locator('[data-dshst-id="files"]');
  await filesButton.focus();
  await filesButton.click({ button: 'right' });
  await page.waitForSelector('.dshst-menu[role="menu"]');
  await page.waitForFunction(() => document.activeElement?.classList.contains('dshst-menuAction'));
  assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /更改图标…/);
  await page.keyboard.press('ArrowDown');
  assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /更改图标颜色…/);
  await page.keyboard.press('ArrowUp');
  assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /更改图标…/);
  await page.keyboard.press('ArrowUp');
  assert.equal(await page.locator('.dshst-menu button').last().evaluate((node) => document.activeElement === node), true, 'ArrowUp from the first action wraps to the last');
  await page.keyboard.press('ArrowDown');
  assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /更改图标…/);
  await page.keyboard.press('End');
  assert.equal(await page.locator('.dshst-menu button').last().evaluate((node) => document.activeElement === node), true, 'End focuses the final action');
  await page.keyboard.press('Home');
  assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /更改图标…/);
  await page.keyboard.press('Escape');
  await page.waitForSelector('.dshst-menu', { state: 'detached' });
  assert.equal(await filesButton.evaluate((node) => document.activeElement === node), true, 'Escape restores focus to the trigger');
  await filesButton.click({ button: 'right' });
  await page.waitForSelector('.dshst-menu[role="menu"]');
  await page.mouse.click(4, 4);
  await page.waitForSelector('.dshst-menu', { state: 'detached' });
  await filesButton.click({ button: 'right' });
  await page.waitForSelector('.dshst-menu[role="menu"]');
  await page.waitForFunction(() => document.activeElement?.classList.contains('dshst-menuAction'));
  await page.keyboard.press('Tab');
  await page.waitForSelector('.dshst-menu', { state: 'detached' });

  // Right-click menu: real icon picker replaces only the picked entry and persists the library key.
  await filesButton.click({ button: 'right' });
  await page.waitForSelector('.dshst-menu[role="menu"]');
  assert.equal(await page.locator('.dshst-menu [role="menuitemcheckbox"]').count(), 3);
  await page.locator('.dshst-menu [role="menuitem"]').filter({ hasText: '更改图标…' }).click();
  await page.waitForSelector('.dshst-picker[role="dialog"]');
  assert.equal(await page.locator('.dshst-picker .dshst-pickerFootBtn').count(), 1, 'icon picker offers one restore-default footer action');
  assert.equal(await page.locator('.dshst-picker .dshst-pickerFootBtn').textContent(), '恢复默认');
  const iconOptions = page.locator('.dshst-picker .dshst-pickerCell');
  assert.ok((await iconOptions.count()) >= 300, 'the bundled Lucide library is available');
  const pickedTitle = await iconOptions.nth(37).getAttribute('title');
  const pickedKey = customIconKey(pickedTitle);
  await iconOptions.nth(37).click();
  await page.waitForSelector('.dshst-picker', { state: 'detached' });
  assert.equal((await stored()).icons.files, pickedKey);
  assert.equal(await rail.locator('[data-dshst-id="files"] [data-native-entry="files"]').count(), 0);
  assert.equal(await rail.locator('[data-dshst-id="files"] svg').count(), 1);

  // Colour listbox: focus enters the selected/first swatch; roving tabindex
  // gives the grid one Tab stop; arrows follow the 8-column grid; Home/End and
  // action keys work; Escape and a committed pick both restore rail focus.
  await rail.locator('[data-dshst-id="files"]').click({ button: 'right' });
  await page.locator('.dshst-menu [role="menuitem"]').filter({ hasText: '更改图标颜色…' }).click();
  await page.waitForSelector('.dshst-colorPicker[role="dialog"]');
  await page.waitForFunction(() => document.activeElement?.classList.contains('dshst-swatch'));
  const focusedColor = () => page.evaluate(() => document.activeElement?.getAttribute('title'));
  assert.equal(await focusedColor(), '#ef4444', 'fresh palette focuses its first swatch');
  assert.equal(await page.locator('.dshst-colorPicker .dshst-swatch[tabindex="0"]').count(), 1, 'only one swatch is in the Tab order');
  assert.equal(await page.locator('.dshst-colorPicker .dshst-swatch[tabindex="-1"]').count(), 23);
  for (const [key, expected] of [
    ['ArrowRight', '#f97316'], ['ArrowDown', '#3b82f6'], ['ArrowLeft', '#0ea5e9'], ['ArrowUp', '#ef4444'],
    ['End', '#475569'], ['ArrowRight', '#475569'], ['Home', '#ef4444'], ['ArrowLeft', '#ef4444'],
  ]) {
    await page.keyboard.press(key);
    assert.equal(await focusedColor(), expected, `${key} moves swatch focus to ${expected}`);
  }
  await page.keyboard.press('Escape');
  await page.waitForSelector('.dshst-colorPicker', { state: 'detached' });
  assert.equal(await filesButton.evaluate((node) => document.activeElement === node), true, 'cancelled colour picker restores rail focus');
  await rail.locator('[data-dshst-id="files"]').click({ button: 'right' });
  await page.locator('.dshst-menu [role="menuitem"]').filter({ hasText: '更改图标颜色…' }).click();
  await page.waitForSelector('.dshst-colorPicker[role="dialog"]');
  await page.waitForFunction(() => document.activeElement?.classList.contains('dshst-swatch'));
  await page.keyboard.press('ArrowRight');
  assert.equal(await focusedColor(), '#f97316');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.dshst-colorPicker', { state: 'detached' });
  await waitStored("s.railColors.files === '#f97316'");
  assert.equal(await filesButton.evaluate((node) => document.activeElement === node), true, 'committed colour pick restores rail focus');
  await rail.locator('[data-dshst-id="files"]').click({ button: 'right' });
  await page.locator('.dshst-menu [role="menuitem"]').filter({ hasText: '更改图标颜色…' }).click();
  await page.waitForSelector('.dshst-colorPicker[role="dialog"]');
  await page.waitForFunction(() => document.activeElement?.classList.contains('dshst-swatch'));
  assert.equal(await focusedColor(), '#f97316', 'reopening focuses the currently selected preset');

  // Custom rail color: hex is normalised and applied only to the chosen button.
  await page.locator('.dshst-colorPicker .dshst-colorHex').fill('#12AB34');
  await page.locator('.dshst-colorPicker .dshst-colorApply').click();
  await page.waitForSelector('.dshst-colorPicker', { state: 'detached' });
  assert.equal(await filesButton.evaluate((node) => document.activeElement === node), true, 'hex-applied colour picker restores rail focus');
  assert.deepEqual((await stored()).railColors, { files: '#12ab34' });
  assert.equal(await rail.locator('[data-dshst-id="files"]').getAttribute('data-dshst-color'), '');
  assert.equal(await rail.locator('[data-dshst-id="files"]').evaluate((node) => node.style.getPropertyValue('--dshst-rail-color')), '#12ab34');
  await page.waitForTimeout(220);
  assert.equal(await rail.locator('[data-dshst-id="files"]').evaluate((node) => getComputedStyle(node).color), 'rgb(18, 171, 52)');

  // Native workspace menu contributions open the shared pickers and drive the host tree.
  const menuIds = await page.evaluate(() => window.__sidebarFixture.menus.map((menu) => menu.id));
  assert.deepEqual(menuIds, ['sidebar-tuner.workspaceIcon']);
  const contributionIds = await page.evaluate(() => window.__sidebarFixture.menus[0]
    .resolve({ workspaceId: 'w1', displayTitle: 'Alpha Workspace' }).map((item) => item.id));
  assert.deepEqual(contributionIds, ['changeFolderIcon', 'changeFolderColor']);
  await page.evaluate(() => window.__sidebarFixture.menus[0]
    .resolve({ workspaceId: 'w1', displayTitle: 'Alpha Workspace' })[0].run());
  await page.waitForSelector('.dshst-picker[role="dialog"]');
  const workspaceIconTitle = await page.locator('.dshst-picker .dshst-pickerCell').nth(5).getAttribute('title');
  const workspaceIconKey = customIconKey(workspaceIconTitle);
  await page.locator('.dshst-picker .dshst-pickerCell').nth(5).click();
  await page.waitForSelector('.dshst-picker', { state: 'detached' });
  assert.equal((await stored()).workspaceIcons.w1, workspaceIconKey);
  await page.waitForFunction((key) => document.querySelector('[data-row-key="workspace:w1"] .ws_folder')?.getAttribute('data-dshst-ws-icon') === key, workspaceIconKey);
  assert.equal(await page.locator('[data-row-key="workspace:w1"] .ws_folder > .dshst-wsGlyphNode').getAttribute('data-key'), workspaceIconKey);

  await page.evaluate(() => window.__sidebarFixture.menus[0]
    .resolve({ workspaceId: 'w1', displayTitle: 'Alpha Workspace' })[1].run());
  await page.waitForSelector('.dshst-colorPicker[role="dialog"]');
  await page.locator('.dshst-colorPicker .dshst-colorHex').fill('#abc123');
  await page.locator('.dshst-colorPicker .dshst-colorApply').click();
  await page.waitForSelector('.dshst-colorPicker', { state: 'detached' });
  const tinted = await stored();
  assert.deepEqual(tinted.workspaceColors, { w1: '#abc123' });
  assert.equal(tinted.rainbowFolders, 'icons', 'picking a workspace color enables icon-only tinting');
  assert.equal(await page.locator('body').getAttribute('data-dshst-rainbow'), 'icons');
  await page.waitForFunction(() => document.querySelector('[data-row-key="workspace:w1"]')?.getAttribute('data-dshst-rainbow-index') === '0');
  assert.equal(await page.locator('[data-row-key="workspace:w1"]').evaluate((node) => node.style.getPropertyValue('--dshst-rainbow')), '#abc123');
  assert.equal(await page.locator('[data-row-key="session:s1"]').getAttribute('data-dshst-rainbow-index'), '0');
  assert.equal(await page.locator('[data-row-key="workspace:w2"]').getAttribute('data-dshst-rainbow-index'), '1');

  // Real pointer drag reorders entries and persists the visible order.
  const srcBox = await rail.locator('[data-dshst-id="notes"]').boundingBox();
  const dstBox = await rail.locator('[data-dshst-id="files"]').boundingBox();
  await page.mouse.move(srcBox.x + srcBox.width / 2, srcBox.y + srcBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(srcBox.x + srcBox.width / 2, srcBox.y + srcBox.height / 2 - 10, { steps: 3 });
  await page.mouse.move(dstBox.x + dstBox.width / 2, dstBox.y + 2, { steps: 10 });
  await page.mouse.up();
  await waitStored("JSON.stringify(s.order) === JSON.stringify(arg)", ['notes', 'files', 'automation']);
  await page.waitForTimeout(220);
  assert.deepEqual(await entryIds(), ['notes', 'files', 'automation']);
  assert.deepEqual(await page.evaluate(() => window.__sidebarFixture.layout.selectedPanels), ['automation', null], 'the click synthesized after drag must be swallowed');

  // Footer fold is an imperative insertion on the real footer area; only footer actions hide.
  const footToggle = page.locator('.dshst-footToggle');
  await footToggle.click();
  await page.waitForFunction(() => document.body.hasAttribute('data-dshst-foot-folded'));
  assert.equal((await stored()).footFolded, true);
  assert.equal(await footToggle.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#nativeFooterActions').evaluate((node) => getComputedStyle(node).display), 'none');
  assert.notEqual(await page.locator('#nativeSettingsArea').evaluate((node) => getComputedStyle(node).display), 'none');

  // Reload rehydrates store prefs, icon/colour rendering, rainbow tags and folded footer.
  await page.reload();
  await boot();
  await page.waitForFunction(() => document.body.hasAttribute('data-dshst-foot-folded'));
  const restored = await stored();
  assert.equal(restored.icons.files, pickedKey);
  assert.equal(restored.railColors.files, '#12ab34');
  assert.equal(restored.workspaceIcons.w1, workspaceIconKey);
  assert.equal(restored.workspaceColors.w1, '#abc123');
  assert.equal(restored.rainbowFolders, 'icons');
  assert.deepEqual(restored.order, ['notes', 'files', 'automation']);
  assert.equal(restored.footFolded, true);
  assert.deepEqual(await entryIds(), ['notes', 'files', 'automation']);
  assert.equal(await rail.locator('[data-dshst-id="files"]').getAttribute('data-dshst-color'), '');
  assert.equal(await rail.locator('[data-dshst-id="files"] svg').count(), 1, 'custom icon stays after reload');
  assert.equal(await rail.locator('[data-dshst-id="files"] [data-native-entry="files"]').count(), 0);
  assert.equal(await page.locator('[data-row-key="workspace:w1"] .ws_folder > .dshst-wsGlyphNode').count(), 1);
  assert.equal(await page.locator('#nativeFooterActions').evaluate((node) => getComputedStyle(node).display), 'none');
  await page.locator('.dshst-footToggle').click();
  await page.waitForFunction(() => !document.body.hasAttribute('data-dshst-foot-folded'));
  assert.equal((await stored()).footFolded, false);
  assert.notEqual(await page.locator('#nativeFooterActions').evaluate((node) => getComputedStyle(node).display), 'none');

  // Native restore clears only this entry's override; picking again makes it custom for the master-switch check.
  await rail.locator('[data-dshst-id="files"]').click({ button: 'right' });
  await page.locator('.dshst-menu [role="menuitem"]').filter({ hasText: '更改图标…' }).click();
  await page.waitForSelector('.dshst-picker[role="dialog"]');
  await page.locator('.dshst-picker .dshst-pickerFootBtn').click();
  await page.waitForSelector('.dshst-picker', { state: 'detached' });
  await waitStored("s.icons.files === undefined");
  assert.equal(await rail.locator('[data-dshst-id="files"] [data-native-entry="files"]').count(), 1, 'native pick restores the entry component');
  assert.equal(await rail.locator('[data-dshst-id="files"] svg').count(), 0);
  assert.equal(await filesButton.evaluate((node) => document.activeElement === node), true, 'closing the icon picker restores focus to its rail trigger');
  await rail.locator('[data-dshst-id="files"]').click({ button: 'right' });
  await page.locator('.dshst-menu [role="menuitem"]').filter({ hasText: '更改图标…' }).click();
  await page.waitForSelector('.dshst-picker[role="dialog"]');
  const repickedTitle = await page.locator('.dshst-picker .dshst-pickerCell').nth(44).getAttribute('title');
  const repickedKey = customIconKey(repickedTitle);
  await page.locator('.dshst-picker .dshst-pickerCell').nth(44).click();
  await page.waitForSelector('.dshst-picker', { state: 'detached' });
  await waitStored('s.icons.files === arg', repickedKey);

  // Slider double-click: each range restores its schema default, including Auto/null.
  const setSlider = async (key, value) => {
    await page.evaluate(({ key, value }) => {
      const input = document.querySelector('#settingsRoot input.dshst-slider[data-dshst-key="' + key + '"]');
      if (!input) throw new Error('missing slider ' + key);
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
      setter.call(input, String(value));
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }, { key, value });
  };
  await setSlider('listScale', 1.4);
  await waitStored('s.listScale === 1.4');
  const listSlider = page.locator('#settingsRoot input.dshst-slider[data-dshst-key="listScale"]');
  assert.equal(await listSlider.getAttribute('title'), '双击滑杆恢复默认值');
  assert.equal(await listSlider.getAttribute('aria-description'), '双击滑杆恢复默认值');
  await listSlider.dispatchEvent('dblclick');
  await waitStored('s.listScale === 1');
  assert.equal(await listSlider.inputValue(), '1');
  await setSlider('railGap', 7);
  await waitStored('s.railGap === 7');
  await page.locator('#settingsRoot input.dshst-slider[data-dshst-key="railGap"]').dispatchEvent('dblclick');
  await waitStored('s.railGap === null');

  // Floating style: real settings radio, grip keyboard nudge, collapse/fold/unfold lifecycle.
  await settings.getByRole('radio', { name: '悬浮条' }).click();
  await page.waitForFunction(() => document.querySelector('.dshst-rail')?.classList.contains('dshst-rail--floating'));
  await waitStored("s.railStyle === 'floating'");
  assert.equal(await rail.locator('.dshst-railGrip').count(), 1);
  assert.equal(await rail.evaluate((node) => getComputedStyle(node).backdropFilter), 'none');
  assert.equal(await rail.evaluate((node) => node.classList.contains('dshst-rail--collapsed-native')), false);
  await capture(page, 'sidebar-02-floating-expanded.png');
  const floatingTop = (await rail.boundingBox()).y;
  const grip = rail.locator('.dshst-railGrip');
  await grip.focus();
  await page.keyboard.press('ArrowDown');
  await waitStored('s.floatingOffset > 0');
  const movedOffset = (await stored()).floatingOffset;
  await page.waitForTimeout(100);
  assert.ok((await rail.boundingBox()).y > floatingTop, 'ArrowDown moves the floating rail down');
  await page.keyboard.press('ArrowUp');
  await waitStored('s.floatingOffset === 0');
  assert.ok(movedOffset >= 8);

  // Real pointer drag on the grip: live preview moves before pointerup; up persists and cancel-safe clamp returns to anchor.
  const gripBox = await grip.boundingBox();
  const gripX = gripBox.x + gripBox.width / 2;
  const gripY = gripBox.y + gripBox.height / 2;
  await page.mouse.move(gripX, gripY);
  await page.mouse.down();
  await page.mouse.move(gripX, gripY + 24, { steps: 6 });
  await page.waitForTimeout(80);
  assert.ok((await rail.boundingBox()).y > floatingTop + 8, 'pointer move previews the floating rail offset before pointerup');
  await page.mouse.up();
  await waitStored('s.floatingOffset >= 16 && s.floatingOffset <= 32');
  const pointerOffset = (await stored()).floatingOffset;
  await page.waitForTimeout(80);
  assert.ok((await rail.boundingBox()).y > floatingTop + 8);
  const movedGripBox = await grip.boundingBox();
  await page.mouse.move(movedGripBox.x + movedGripBox.width / 2, movedGripBox.y + movedGripBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(movedGripBox.x + movedGripBox.width / 2, movedGripBox.y + movedGripBox.height / 2 - pointerOffset - 8, { steps: 6 });
  await page.mouse.up();
  await waitStored('s.floatingOffset === 0');
  await page.waitForTimeout(80);
  assert.ok(Math.abs((await rail.boundingBox()).y - floatingTop) < 1, 'dragging above the anchor clamps the persisted offset back to zero');

  // A browser-trusted touch cancel emits pointercancel. The live preview
  // drops without writing the previewed offset; the rail returns to its last
  // committed anchor. Drive the real pointer pipeline through CDP touch input
  // so the tooltip and grip handlers run in their actual event order.
  const touchCdp = await page.context().newCDPSession(page);
  await touchCdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await page.waitForTimeout(100);
  try {
    const cancelBox = await grip.boundingBox();
    const cancelX = cancelBox.x + cancelBox.width / 2;
    const cancelY = cancelBox.y + cancelBox.height / 2;
    const point = (y) => [{ x: cancelX, y, id: 11, radiusX: 2, radiusY: 2, force: 1 }];
    await touchCdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(cancelY) });
    for (let step = 1; step <= 6; step += 1) await touchCdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(cancelY + step * 4) });
    await page.waitForTimeout(100);
    assert.ok((await rail.boundingBox()).y > floatingTop + 8, 'touch drag previews the rail before cancel');
    assert.equal((await stored()).floatingOffset, 0, 'uncommitted preview never writes the stored offset');
    await touchCdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await page.waitForTimeout(160);
    assert.equal((await stored()).floatingOffset, 0, 'trusted pointercancel does not persist the previewed offset');
    assert.ok(Math.abs((await rail.boundingBox()).y - floatingTop) < 1, 'trusted pointercancel returns the floating rail to its committed anchor');
  } finally {
    await touchCdp.send('Emulation.setTouchEmulationEnabled', { enabled: false }).catch(() => {});
    await touchCdp.detach().catch(() => {});
  }

  const floatingExpandedBox = await rail.boundingBox();
  await page.locator('#hostSidebarRoot').evaluate((node) => node.classList.add('abc123_collapsed'));
  await page.waitForFunction(() => Boolean(document.querySelector('.dshst-rail.dshst-rail--floating .dshst-railFold')));
  assert.equal(await page.locator('body').getAttribute('data-dshst-native-collapsed'), null);
  assert.equal(await rail.evaluate((node) => node.classList.contains('dshst-rail--collapsed-native')), false);
  await page.waitForTimeout(120);
  const floatingCollapsedBox = await rail.boundingBox();
  assert.ok(floatingCollapsedBox.x > 0, 'collapsed floating rail keeps a left gap');
  assert.ok(Math.abs(floatingCollapsedBox.x - floatingExpandedBox.x) < 1, 'collapse keeps the expanded left anchor');
  assert.ok(Math.abs(floatingCollapsedBox.y - floatingExpandedBox.y) < 1, 'collapse keeps the expanded top anchor');
  await capture(page, 'sidebar-03-floating-collapsed.png');
  await rail.locator('.dshst-railFold').click();
  await page.waitForSelector('.dshst-railUnfold');
  await waitStored('s.railFolded === true');
  assert.equal(await page.locator('.dshst-rail').count(), 0);
  await capture(page, 'sidebar-04-floating-retracted.png');
  await page.locator('.dshst-railUnfold').click();
  await page.waitForFunction(() => Boolean(document.querySelector('.dshst-rail.dshst-rail--floating')));
  await waitStored('s.railFolded === false');
  assert.equal(await page.locator('.dshst-railUnfold').count(), 0);

  // Native compact collapse uses the host-docked geometry and publishes the centre-column reservation.
  await settings.getByRole('radio', { name: '紧凑原生' }).click();
  await page.waitForFunction(() => document.querySelector('.dshst-rail')?.classList.contains('dshst-rail--collapsed-native'));
  await waitStored("s.railStyle === 'default'");
  await page.waitForFunction(() => document.body.hasAttribute('data-dshst-native-collapsed'));
  assert.equal(await page.locator('.dshst-railGrip').count(), 0);
  assert.equal(await rail.evaluate((node) => getComputedStyle(node).left), '8px');
  await capture(page, 'sidebar-05-native-collapsed.png');
  await page.locator('#hostSidebarRoot').evaluate((node) => node.classList.remove('abc123_collapsed'));
  await page.waitForFunction(() => !document.body.hasAttribute('data-dshst-native-collapsed') && !document.querySelector('.dshst-rail')?.classList.contains('dshst-rail--collapsed-native'));

  // Master switch keeps settings + preferences, unmounts overlays and restores native body gates.
  const master = settings.getByRole('switch', { name: '启用侧栏管理' });
  await master.click();
  await waitStored('s.enabled === false');
  await page.waitForFunction(() => document.body.hasAttribute('data-dshst-off') && !document.querySelector('.dshst-rail'));
  assert.equal(await page.locator('body').getAttribute('data-dshst-timeline-pos'), null);
  assert.equal(await page.locator('.dshst-railUnfold').count(), 0);
  assert.equal(await footToggle.evaluate((node) => getComputedStyle(node).display), 'none');
  assert.equal(await settings.locator('.dshst-set').count(), 1, 'settings stays visible while management is off');
  const whileOff = await stored();
  assert.equal(whileOff.icons.files, repickedKey);
  assert.equal(whileOff.railColors.files, '#12ab34');
  assert.deepEqual(whileOff.order, ['notes', 'files', 'automation']);
  await capture(page, 'sidebar-06-master-off.png');
  await master.click();
  await waitStored('s.enabled === true');
  await page.waitForSelector('.dshst-rail[data-dshst-ready="1"]');
  assert.equal(await page.locator('body').getAttribute('data-dshst-off'), null);
  assert.equal(await page.locator('body').getAttribute('data-dshst-timeline-pos'), 'right');
  assert.equal(await rail.locator('[data-dshst-id="files"]').getAttribute('data-dshst-color'), '');
  assert.deepEqual(await entryIds(), ['notes', 'files', 'automation']);

  // Official slot subscription refreshes entries after mount (useDshstRailEntries).
  await page.evaluate(() => window.__sidebarFixture.addEntry({
    options: { id: 'inbox', label: '收件箱' },
    component: window.__sidebarFixture.nativeEntryIcon('inbox'),
  }));
  await page.waitForSelector('.dshst-rail [data-dshst-id="inbox"]');
  assert.equal(await rail.locator('[data-dshst-id="inbox"] [data-native-entry="inbox"]').count(), 1);

  // Rail action wiring: the native context menu toggles visibility through
  // store writes, and its reset restores only the rail-local custom fields.
  const notesButton = rail.locator('[data-dshst-id="notes"]');
  await notesButton.click({ button: 'right' });
  await page.waitForSelector('.dshst-menu[role="menu"]');
  const notesVisibility = page.locator('.dshst-menu [role="menuitemcheckbox"]').filter({ hasText: '笔记' });
  assert.equal(await notesVisibility.getAttribute('aria-checked'), 'true');
  await notesVisibility.click();
  await waitStored("Array.isArray(s.hidden) && s.hidden.includes('notes')");
  assert.equal(await notesVisibility.getAttribute('aria-checked'), 'false');
  assert.equal(await rail.locator('[data-dshst-id="notes"]').count(), 0);
  await notesVisibility.click();
  await waitStored("Array.isArray(s.hidden) && s.hidden.length === 0");
  await page.waitForSelector('.dshst-rail [data-dshst-id="notes"]');
  await page.keyboard.press('Escape');
  await page.waitForSelector('.dshst-menu', { state: 'detached' });
  await rail.locator('[data-dshst-id="files"]').click({ button: 'right' });
  await page.waitForSelector('.dshst-menu[role="menu"]');
  await page.locator('.dshst-menu [role="menuitem"]').filter({ hasText: '恢复默认' }).click();
  await page.waitForSelector('.dshst-menu', { state: 'detached' });
  await waitStored("s.order.length === 0 && s.hidden.length === 0 && Object.keys(s.icons).length === 0 && Object.keys(s.railColors).length === 0 && s.floatingOffset === 0 && s.railFolded === false");
  assert.equal(await rail.locator('[data-dshst-id="files"] [data-native-entry="files"]').count(), 1);
  assert.equal(await rail.locator('[data-dshst-id="files"]').getAttribute('data-dshst-color'), null);
  const afterRailReset = await stored();
  assert.deepEqual(afterRailReset.workspaceColors, { w1: '#abc123' }, 'rail-only reset keeps workspace custom colours');
  assert.equal(afterRailReset.workspaceIcons.w1, workspaceIconKey, 'rail-only reset keeps workspace custom icons');
  assert.equal(afterRailReset.rainbowFolders, 'icons', 'rail-only reset keeps workspace rainbow level');

  // CSS cascade contract: rules that previously relied on !important must win
  // through ownership/specificity/source order alone, including reduced motion.
  const railCssButton = rail.locator('.dshst-railSettings');
  await railCssButton.hover();
  await page.waitForTimeout(220);
  assert.notEqual(await railCssButton.locator('svg').evaluate((node) => getComputedStyle(node).transform), 'none');
  // The legacy cascade/row assertions below describe the full tactile skin;
  // pin that tier for this probe, then restore the restrained default.
  await page.evaluate(() => document.body.setAttribute('data-dshst-depth', 'tactile'));
  await page.evaluate(() => {
    const region = document.createElement('div');
    region.id = 'cascadeProbe';
    region.setAttribute('data-dshst-part', 'region-area');
    region.style.cssText = 'position:fixed;left:260px;top:700px;z-index:2500;display:flex;flex-direction:column;gap:4px;background:#fff;padding:4px;';
    region.innerHTML = [
      '<div id="cpFade" data-dshst-part="scroll-fade">fade</div>',
      '<button id="cpNew" type="button" data-dshst-part="new-session-button" style="width:32px;height:32px;"><svg id="cpNewIcon" width="12" height="12" viewBox="0 0 12 12"></svg></button>',
      '<div id="cpRunning" class="host_sessionRow" data-row-key="session:probe"><span data-state="ongoing">running</span></div>',
      '<div id="cpActive" class="host_sessionRow" data-row-key="session:probe-active" aria-selected="true"><span>active</span></div>',
      '<div id="cpWorkspace" class="host_wsRow" data-row-key="workspace:probe" data-dshst-rainbow-index="3"><span>folder</span><span>chevron</span><span>name</span></div>',
      '<div id="cpWsIcon" data-dshst-ws-icon="probe"><svg id="cpNativeWsSvg" width="12" height="12"></svg><span id="cpCustomGlyph" class="dshst-wsGlyphNode">x</span></div>',
    ].join('');
    document.body.appendChild(region);
    const center = document.createElement('div');
    center.id = 'cpCenter';
    center.setAttribute('data-dshst-part', 'center-col');
    center.innerHTML = '<p id="cpText">Cascade <span id="cpTerminal" class="xterm">calt</span></p>';
    document.body.appendChild(center);
  });
  const cascadeBase = await page.evaluate(() => {
    const get = (selector, pseudo) => getComputedStyle(document.querySelector(selector), pseudo);
    const runningBefore = get('#cpRunning', '::before');
    const runningAfter = get('#cpRunning', '::after');
    return {
      nativePanelList: get('#nativePanelList').display,
      scrollFade: get('#cpFade').display,
      workspacePadding: get('#hostWorkspaceList').paddingBottom,
      nativeWsSvg: get('#cpNativeWsSvg').display,
      customGlyph: get('#cpCustomGlyph').display,
      rowClip: get('#cpRunning').backgroundClip,
      breatheName: runningBefore.animationName,
      breatheOpacity: runningBefore.opacity,
      breatheTransform: runningBefore.transform,
      sheenName: runningAfter.animationName,
      text: { lineHeight: get('#cpText').lineHeight, letterSpacing: get('#cpText').letterSpacing, weight: get('#cpText').fontWeight, features: get('#cpText').fontFeatureSettings },
      terminal: get('#cpTerminal').fontFeatureSettings,
    };
  });
  assert.equal(cascadeBase.nativePanelList, 'none');
  assert.equal(cascadeBase.scrollFade, 'none');
  assert.equal(cascadeBase.workspacePadding, '0px');
  assert.equal(cascadeBase.nativeWsSvg, 'none');
  assert.equal(cascadeBase.customGlyph, 'inline-flex');
  assert.equal(cascadeBase.rowClip, 'border-box');
  assert.equal(cascadeBase.breatheName, 'dshst-running-breathe');
  assert.equal(cascadeBase.sheenName, 'dshst-running-sheen');
  assert.equal(cascadeBase.terminal, 'normal');
  const cascadeConfigured = await page.evaluate(() => {
    const body = document.body;
    const get = (selector) => getComputedStyle(document.querySelector(selector));
    const out = {};
    body.style.setProperty('--dshst-row-height', '37px');
    body.setAttribute('data-dshst-row-height', '');
    out.rowHeight = get('#cpRunning').height;
    body.style.removeProperty('--dshst-row-height');
    body.removeAttribute('data-dshst-row-height');
    const oldRainbow = body.getAttribute('data-dshst-rainbow');
    body.setAttribute('data-dshst-rainbow', 'surfaces');
    const ws = get('#cpWorkspace');
    const wsSpans = [...document.querySelectorAll('#cpWorkspace > span')].map((node) => getComputedStyle(node).color);
    out.rainbow = { background: ws.backgroundColor, folder: wsSpans[0], label: wsSpans[2] };
    if (oldRainbow === null) body.removeAttribute('data-dshst-rainbow');
    else body.setAttribute('data-dshst-rainbow', oldRainbow);
    body.style.setProperty('--dshst-content-lh', '1.75');
    body.style.setProperty('--dshst-body-letter-spacing', '0.04em');
    body.style.setProperty('--dshst-body-weight', '600');
    body.style.setProperty('--dshst-font-features', '"tnum" 1');
    for (const name of ['data-dshst-body-lh', 'data-dshst-body-track', 'data-dshst-body-weight-on', 'data-dshst-body-feats', 'data-dshst-terminal-ligatures']) body.setAttribute(name, '');
    const text = get('#cpText');
    out.typography = { lineHeight: text.lineHeight, letterSpacing: text.letterSpacing, weight: text.fontWeight, features: text.fontFeatureSettings, terminal: get('#cpTerminal').fontFeatureSettings };
    for (const name of ['--dshst-content-lh', '--dshst-body-letter-spacing', '--dshst-body-weight', '--dshst-font-features']) body.style.removeProperty(name);
    for (const name of ['data-dshst-body-lh', 'data-dshst-body-track', 'data-dshst-body-weight-on', 'data-dshst-body-feats', 'data-dshst-terminal-ligatures']) body.removeAttribute(name);
    body.setAttribute('data-dshst-off', '');
    out.glyphWhenOff = get('#cpCustomGlyph').display;
    body.removeAttribute('data-dshst-off');
    return out;
  });
  assert.equal(cascadeConfigured.rowHeight, '37px');
  assert.notEqual(cascadeConfigured.rainbow.background, 'rgba(0, 0, 0, 0)');
  assert.equal(cascadeConfigured.rainbow.folder, cascadeConfigured.rainbow.label);
  assert.notEqual(cascadeConfigured.typography.lineHeight, cascadeBase.text.lineHeight);
  assert.notEqual(cascadeConfigured.typography.letterSpacing, cascadeBase.text.letterSpacing);
  assert.equal(cascadeConfigured.typography.weight, '600');
  assert.notEqual(cascadeConfigured.typography.features, cascadeBase.text.features);
  assert.match(cascadeConfigured.typography.terminal, /calt/);
  assert.equal(cascadeConfigured.glyphWhenOff, 'none');

  const cpNew = page.locator('#cpNew');
  const cpRunning = page.locator('#cpRunning');
  const cpActive = page.locator('#cpActive');
  await cpNew.hover();
  await page.waitForTimeout(220);
  assert.notEqual(await cpNew.evaluate((node) => getComputedStyle(node).transform), 'none');
  assert.notEqual(await cpNew.locator('svg').evaluate((node) => getComputedStyle(node).transform), 'none');
  await cpRunning.hover();
  await page.waitForTimeout(220);
  assert.notEqual(await cpRunning.evaluate((node) => getComputedStyle(node).translate), 'none');

  // 0.5.11 dark quiet rows: light keeps its tactile elevation, while dark
  // removes the painted rim/elevation from workspace, active and hover states.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(220);
  const cpWorkspace = page.locator('#cpWorkspace');
  const lightRows = await page.evaluate(() => {
    const read = (selector) => {
      const style = getComputedStyle(document.querySelector(selector));
      return { shadow: style.boxShadow, translate: style.translate };
    };
    return { workspace: read('#cpWorkspace'), active: read('#cpActive') };
  });
  assert.notEqual(lightRows.workspace.shadow, 'none', 'light workspace row keeps its paper elevation');
  assert.notEqual(lightRows.workspace.translate, 'none');
  assert.notEqual(lightRows.active.shadow, 'none', 'light selected session keeps its paper elevation');
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''));
  await page.waitForTimeout(240);
  const darkRows = await page.evaluate(() => {
    const read = (selector) => {
      const style = getComputedStyle(document.querySelector(selector));
      return { shadow: style.boxShadow, translate: style.translate };
    };
    return { workspace: read('#cpWorkspace'), active: read('#cpActive'), running: read('#cpRunning') };
  });
  assert.deepEqual(darkRows.workspace, { shadow: 'none', translate: 'none' }, 'dark workspace rows are flat, without inset rim or drop shadow');
  assert.deepEqual(darkRows.active, { shadow: 'none', translate: 'none' }, 'dark selected session uses the host surface without a painted card outline');
  assert.equal(darkRows.running.shadow, 'none', 'dark ordinary session rows have no plugin elevation');
  for (const [name, locator] of [['workspace', cpWorkspace], ['selected session', cpActive], ['ordinary running session', cpRunning]]) {
    await locator.hover();
    await page.waitForTimeout(220);
    const state = await locator.evaluate((node) => {
      const style = getComputedStyle(node);
      return { shadow: style.boxShadow, translate: style.translate };
    });
    assert.equal(state.shadow, 'none', `dark tactile hover on ${name} keeps the flat surface without a card outline`);
    assert.notEqual(state.translate, 'none', `dark tactile hover on ${name} keeps its head-lift motion`);
  }
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.body.removeAttribute('data-ds-dark-theme'));
  await page.waitForTimeout(240);
  assert.notEqual(await cpWorkspace.evaluate((node) => getComputedStyle(node).boxShadow), 'none', 'removing dark theme restores the light row treatment');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(220);
  const reducedCss = await page.evaluate(() => {
    const get = (selector, pseudo) => getComputedStyle(document.querySelector(selector), pseudo);
    const before = get('#cpRunning', '::before');
    const after = get('#cpRunning', '::after');
    return {
      breathe: { name: before.animationName, opacity: before.opacity, transform: before.transform, willChange: before.willChange },
      sheen: { name: after.animationName, display: after.display },
    };
  });
  assert.equal(reducedCss.breathe.name, 'none');
  assert.equal(reducedCss.breathe.opacity, '0.62');
  assert.equal(reducedCss.breathe.transform, 'none');
  assert.equal(reducedCss.breathe.willChange, 'auto');
  assert.equal(reducedCss.sheen.name, 'none');
  assert.equal(reducedCss.sheen.display, 'none');
  for (const locator of [railCssButton, cpNew, cpRunning, cpActive]) {
    await locator.hover();
    await page.waitForTimeout(220);
  }
  await railCssButton.hover();
  await page.waitForTimeout(220);
  const reducedRailSvg = await railCssButton.locator('svg').evaluate((node) => {
    const style = getComputedStyle(node);
    return { transform: style.transform, transition: style.transitionDuration, animation: style.animationName };
  });
  assert.equal(reducedRailSvg.transform, 'none');
  assert.match(reducedRailSvg.transition, /^0s/);
  assert.equal(reducedRailSvg.animation, 'none');
  for (const locator of [cpNew, cpRunning, cpActive]) {
    await locator.hover();
    await page.waitForTimeout(220);
    const state = await locator.evaluate((node) => {
      const style = getComputedStyle(node);
      return { transform: style.transform, translate: style.translate, svg: node.querySelector('svg') ? getComputedStyle(node.querySelector('svg')).transform : null };
    });
    if (locator === cpNew) {
      assert.equal(state.transform, 'none');
      assert.equal(state.svg, 'none');
    } else {
      assert.equal(state.translate, 'none');
    }
  }
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.evaluate(() => {
    document.querySelector('#cascadeProbe')?.remove();
    document.querySelector('#cpCenter')?.remove();
    document.body.setAttribute('data-dshst-depth', 'restrained');
  });

  // 0.5.15 New Year spark: inactive by default under the mocked clock; the
  // seasonal rail-menu entry appears only inside the window and replays the
  // one-shot colored-icon celebration without taking focus.
  assert.equal(await page.locator('.dshst-newyear-toast').count(), 0, 'outside the New Year window no decoration exists');
  await page.evaluate((now) => window.__dshstSetNow(now), Date.parse('2026-12-31T23:30:00+08:00'));
  await page.locator('.dshst-rail [data-dshst-id="files"]').click({ button: 'right' });
  await page.waitForSelector('.dshst-menu[role="menu"]');
  const replayEntry = page.locator('.dshst-menu [role="menuitem"]').filter({ hasText: '重看新年星火' });
  assert.equal(await replayEntry.count(), 1, 'seasonal replay entry is offered during the window');
  await replayEntry.click();
  await page.waitForSelector('.dshst-newyear-toast[role="status"]');
  const sparkInfo = await page.evaluate(() => {
    const rail = document.querySelector('.dshst-rail');
    const toast = document.querySelector('.dshst-newyear-toast');
    const particles = [...document.querySelectorAll('.dshst-newyear-particle')];
    const stars = particles.filter((node) => node.classList.contains('is-star'));
    return {
      railAnimated: rail.classList.contains('is-newyear-spark'),
      buttonAnimation: getComputedStyle(rail.querySelector('.dshst-railBtn')).animationName,
      toastText: toast.textContent,
      toastRole: toast.getAttribute('role'),
      toastPointer: getComputedStyle(toast).pointerEvents,
      particleCount: particles.length,
      starCount: stars.length,
      colors: [...new Set(particles.map((node) => node.style.getPropertyValue('--ny-color')))],
      particlesHidden: document.querySelector('.dshst-newyear-sparks').getAttribute('aria-hidden'),
      sparksPointer: getComputedStyle(document.querySelector('.dshst-newyear-sparks')).pointerEvents,
    };
  });
  assert.equal(sparkInfo.railAnimated, true);
  assert.equal(sparkInfo.buttonAnimation, 'dshst-newyear-twinkle');
  assert.match(sparkInfo.toastText, /新年快乐.*2027/);
  assert.equal(sparkInfo.toastRole, 'status');
  assert.equal(sparkInfo.toastPointer, 'none');
  assert.ok(sparkInfo.particleCount >= 10, 'colored rail buttons emit decorative particles');
  assert.ok(sparkInfo.starCount >= 1, 'mixture of round sparks and little stars');
  assert.ok(sparkInfo.colors.length >= 2, 'particles inherit multiple rail colors and festive gold');
  assert.equal(sparkInfo.particlesHidden, 'true');
  assert.equal(sparkInfo.sparksPointer, 'none');
  await page.waitForSelector('.dshst-newyear-toast', { state: 'detached', timeout: 3500 });
  assert.equal(await page.locator('.dshst-newyear-particle').count(), 0, 'one-shot particles are removed automatically');
  assert.equal(await page.locator('.dshst-rail').evaluate((node) => node.classList.contains('is-newyear-spark')), false);
  assert.deepEqual(pageErrors, [], 'New Year spark caused no page errors');
  assert.deepEqual(consoleErrors, [], 'New Year spark caused no console errors');

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.locator('.dshst-rail [data-dshst-id="files"]').click({ button: 'right' });
  await page.waitForSelector('.dshst-menu[role="menu"]');
  await page.locator('.dshst-menu [role="menuitem"]').filter({ hasText: '重看新年星火' }).click();
  await page.waitForSelector('.dshst-newyear-toast[role="status"]');
  const reducedSpark = await page.evaluate(() => {
    const rail = document.querySelector('.dshst-rail');
    const toast = document.querySelector('.dshst-newyear-toast');
    return {
      particles: document.querySelectorAll('.dshst-newyear-particle').length,
      buttonAnimation: getComputedStyle(rail.querySelector('.dshst-railBtn')).animationName,
      toastAnimation: getComputedStyle(toast).animationName,
      toastOpacity: getComputedStyle(toast).opacity,
      toastText: toast.textContent,
    };
  });
  assert.equal(reducedSpark.particles, 0, 'reduced motion suppresses flying particles');
  assert.equal(reducedSpark.buttonAnimation, 'none');
  assert.equal(reducedSpark.toastAnimation, 'none');
  assert.equal(reducedSpark.toastOpacity, '1');
  assert.match(reducedSpark.toastText, /新年快乐.*2027/);
  await page.waitForSelector('.dshst-newyear-toast', { state: 'detached', timeout: 3500 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // First active-window visit auto-plays once. Reloading the same year stays quiet.
  const newYearContext = await browser.newContext({ viewport: { width: 1500, height: 900 }, locale: 'zh-CN', colorScheme: 'light', timezoneId: 'Asia/Shanghai' });
  await newYearContext.addInitScript(installMockClock, Date.parse('2027-01-01T20:00:00+08:00'));
  const newYearPage = await newYearContext.newPage();
  await newYearPage.goto(baseUrl);
  await newYearPage.waitForFunction(() => window.__sidebarFixtureReady === true);
  await newYearPage.waitForSelector('.dshst-newyear-toast[role="status"]');
  assert.match(await newYearPage.locator('.dshst-newyear-toast').textContent(), /新年快乐.*2027/);
  assert.equal(await newYearPage.evaluate(() => localStorage.getItem('dsh-sidebar-tuner:newyear-seen')), '2027');
  await newYearPage.waitForSelector('.dshst-newyear-toast', { state: 'detached', timeout: 3500 });
  await newYearPage.reload();
  await newYearPage.waitForFunction(() => window.__sidebarFixtureReady === true);
  await newYearPage.waitForTimeout(350);
  assert.equal(await newYearPage.locator('.dshst-newyear-toast').count(), 0, 'auto spark is once per season');
  await newYearContext.close();

  // A-02/A-17: the account-menu host shape is opened by the first menuitem
  // (no localized label matching), then the Settings nav reveals this plugin's
  // section. Track timers to prove the reveal poll is cleaned up after success.
  await page.evaluate(() => {
    window.__openerActiveIntervals = new Set();
    const setIntervalOrig = window.setInterval.bind(window);
    const clearIntervalOrig = window.clearInterval.bind(window);
    window.setInterval = (fn, ms, ...args) => {
      const id = setIntervalOrig(fn, ms, ...args);
      window.__openerActiveIntervals.add(id);
      return id;
    };
    window.clearInterval = (id) => {
      window.__openerActiveIntervals.delete(id);
      return clearIntervalOrig(id);
    };
    window.__openerTimeouts = new Map();
    const setTimeoutOrig = window.setTimeout.bind(window);
    const clearTimeoutOrig = window.clearTimeout.bind(window);
    window.setTimeout = (fn, ms, ...args) => {
      const id = setTimeoutOrig(fn, ms, ...args);
      window.__openerTimeouts.set(id, ms);
      return id;
    };
    window.clearTimeout = (id) => {
      window.__openerTimeouts.delete(id);
      return clearTimeoutOrig(id);
    };
    const NativeMutationObserver = window.MutationObserver;
    window.__openerActiveObservers = new Set();
    window.MutationObserver = class extends NativeMutationObserver {
      constructor(callback) {
        super(callback);
        window.__openerActiveObservers.add(this);
      }
      disconnect() {
        window.__openerActiveObservers.delete(this);
        return super.disconnect();
      }
    };
    const area = document.getElementById('nativeSettingsArea');
    const trigger = document.createElement('button');
    trigger.id = 'fakeAccountTrigger';
    trigger.type = 'button';
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', () => {
      trigger.setAttribute('aria-expanded', 'true');
      const menu = document.createElement('div');
      menu.id = 'fakeAccountMenu';
      menu.setAttribute('role', 'menu');
      const settingsEntry = document.createElement('button');
      settingsEntry.id = 'fakeSettingsEntry';
      settingsEntry.type = 'button';
      settingsEntry.setAttribute('role', 'menuitem');
      settingsEntry.textContent = 'locale-specific-label';
      settingsEntry.addEventListener('click', () => {
        menu.remove();
        const dialog = document.createElement('div');
        dialog.id = 'fakeSettingsDialog';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('data-shortcut-modal', 'settings');
        const other = document.createElement('button');
        other.type = 'button';
        other.textContent = 'General';
        const ours = document.createElement('button');
        ours.id = 'fakePluginNav';
        ours.type = 'button';
        ours.textContent = 'sidebar-tuner';
        ours.addEventListener('click', () => { dialog.setAttribute('data-plugin-clicked', '1'); });
        dialog.append(other, ours);
        document.body.append(dialog);
      });
      const wrong = document.createElement('button');
      wrong.id = 'fakeWrongEntry';
      wrong.type = 'button';
      wrong.setAttribute('role', 'menuitem');
      wrong.textContent = 'Contact';
      wrong.addEventListener('click', () => { window.__openerWrongItem = true; });
      menu.append(settingsEntry, wrong);
      document.body.append(menu);
    });
    area.append(trigger);
  });
  await railCssButton.click();
  await page.waitForFunction(() => document.getElementById('fakeSettingsDialog')?.getAttribute('data-plugin-clicked') === '1');
  const openerResult = await page.evaluate(() => ({
    activeIntervals: window.__openerActiveIntervals.size,
    activeObservers: window.__openerActiveObservers.size,
    openerTimeouts: [...window.__openerTimeouts.values()].filter((ms) => ms === 1000).length,
    wrongItem: window.__openerWrongItem === true,
    menuClosed: document.getElementById('fakeAccountMenu') === null,
    dialogReached: document.getElementById('fakeSettingsDialog')?.getAttribute('data-plugin-clicked') === '1',
  }));
  assert.deepEqual(openerResult, { activeIntervals: 0, activeObservers: 0, openerTimeouts: 0, wrongItem: false, menuClosed: true, dialogReached: true });
  await page.evaluate(() => {
    document.getElementById('fakeSettingsDialog')?.remove();
    document.getElementById('fakeAccountTrigger')?.remove();
    delete window.__openerWrongItem;
  });

  // Host-contract path: the primary settings-dialog trigger opens the dialog,
  // and the registered R-4 section-name fallback (case-insensitive) reveals
  // this plugin's section when no exact id text is present.
  await page.evaluate(() => {
    const sidebar = document.querySelector('[data-slot="sidebar"]');
    const trigger = document.createElement('button');
    trigger.id = 'fakeDialogTrigger';
    trigger.type = 'button';
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.addEventListener('click', () => {
      const dialog = document.createElement('div');
      dialog.id = 'fakeSettingsDialog2';
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('data-shortcut-modal', 'settings');
      const other = document.createElement('button');
      other.type = 'button';
      other.textContent = 'General';
      const ours = document.createElement('button');
      ours.id = 'fakeFallbackNav';
      ours.type = 'button';
      ours.textContent = 'Sidebar-Tuner';
      ours.addEventListener('click', () => { dialog.setAttribute('data-fallback-clicked', '1'); });
      dialog.append(other, ours);
      document.body.append(dialog);
    });
    sidebar.append(trigger);
  });
  await railCssButton.click();
  await page.waitForFunction(() => document.getElementById('fakeSettingsDialog2')?.getAttribute('data-fallback-clicked') === '1');
  const dialogOpenerResult = await page.evaluate(() => ({
    clicked: document.getElementById('fakeSettingsDialog2')?.getAttribute('data-fallback-clicked') === '1',
    activeIntervals: window.__openerActiveIntervals.size,
    activeObservers: window.__openerActiveObservers.size,
  }));
  assert.deepEqual(dialogOpenerResult, { clicked: true, activeIntervals: 0, activeObservers: 0 });
  await page.evaluate(() => {
    document.getElementById('fakeSettingsDialog2')?.remove();
    document.getElementById('fakeDialogTrigger')?.remove();
  });

  // R-2: unmounting while the legacy account-menu opener is still waiting must
  // cancel its 1s timeout and MutationObserver immediately.
  await page.evaluate(() => {
    const area = document.getElementById('nativeSettingsArea');
    const trigger = document.createElement('button');
    trigger.id = 'fakePendingTrigger';
    trigger.type = 'button';
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.addEventListener('click', () => { trigger.setAttribute('aria-expanded', 'true'); });
    area.append(trigger);
  });
  await railCssButton.click();
  await page.waitForFunction(() => window.__openerActiveObservers.size === 1);
  const pendingBeforeUnmount = await page.evaluate(() => ({
    activeObservers: window.__openerActiveObservers.size,
    activeIntervals: window.__openerActiveIntervals.size,
    openerTimeouts: [...window.__openerTimeouts.values()].filter((ms) => ms === 1000).length,
  }));
  assert.deepEqual(pendingBeforeUnmount, { activeObservers: 1, activeIntervals: 0, openerTimeouts: 1 });
  await page.evaluate(() => window.__sidebarFixtureCleanup());
  await page.waitForTimeout(120);
  const pendingAfterUnmount = await page.evaluate(() => ({
    activeObservers: window.__openerActiveObservers.size,
    activeIntervals: window.__openerActiveIntervals.size,
    openerTimeouts: [...window.__openerTimeouts.values()].filter((ms) => ms === 1000).length,
    rail: document.querySelectorAll('.dshst-rail').length,
    style: document.querySelectorAll('style[data-plugin="dsh-sidebar-tuner"]').length,
  }));
  assert.deepEqual(pendingAfterUnmount, { activeObservers: 0, activeIntervals: 0, openerTimeouts: 0, rail: 0, style: 0 }, 'unmount cancels pending opener timeout/observer and removes plugin UI');
  await page.waitForTimeout(1050);
  assert.equal(await page.evaluate(() => window.__openerActiveObservers.size + window.__openerActiveIntervals.size), 0, 'no stale opener work fires after unmount');

  // A-15: a legacy host marker appearing after mount (but within the 1500ms
  // conflict window) triggers the delayed conflict path on a clean page. It
  // must disable 0.5 and show a closeable non-blocking notice, never block
  // the page with alert/confirm.
  const legacyPage = await context.newPage();
  const legacyErrors = [];
  legacyPage.on('pageerror', (error) => legacyErrors.push(String(error)));
  await legacyPage.addInitScript(() => {
    const probe = setInterval(() => {
      if (document.body && document.body.hasAttribute('data-dshst-ui')) {
        clearInterval(probe);
        setTimeout(() => document.documentElement.setAttribute('data-dst-ui', ''), 50);
      }
    }, 20);
  });
  await legacyPage.goto(baseUrl);
  await legacyPage.waitForSelector('#dshst-conflict-notice[role="alert"]', { timeout: 4000 });
  const conflictNotice = await legacyPage.evaluate(() => {
    const notice = document.getElementById('dshst-conflict-notice');
    const close = notice?.querySelector('button');
    const data = {
      text: notice?.textContent || '',
      alertCount: document.querySelectorAll('#dshst-conflict-notice').length,
      alertRole: notice?.getAttribute('role'),
      closeLabel: close?.getAttribute('aria-label') || '',
      styleTagGone: !document.querySelector('style[data-plugin="dsh-sidebar-tuner"]'),
      bodySkinGone: !document.body.hasAttribute('data-dshst-ui'),
      depthGone: !document.body.hasAttribute('data-dshst-depth'),
      cardDepthGone: !document.body.hasAttribute('data-dshst-card-depth'),
    };
    close?.click();
    data.closed = document.getElementById('dshst-conflict-notice') === null;
    return data;
  });
  assert.deepEqual(legacyErrors, [], 'legacy conflict page errors');
  assert.equal(conflictNotice.alertCount, 1);
  assert.equal(conflictNotice.alertRole, 'alert');
  assert.ok(conflictNotice.text.trim().length > 10);
  assert.ok(conflictNotice.closeLabel.length > 0);
  assert.equal(conflictNotice.styleTagGone, true);
  assert.equal(conflictNotice.bodySkinGone, true);
  assert.equal(conflictNotice.depthGone, true);
  assert.equal(conflictNotice.cardDepthGone, true);
  assert.equal(conflictNotice.closed, true);
  await legacyPage.close();

  assert.deepEqual(pageErrors, [], 'browser page errors');
  assert.deepEqual(consoleErrors, [], 'browser console errors');
  assert.equal(infoLogs.filter((line) => line.includes(`] mounted ${PKG_VERSION}`)).length, 2, 'plugin booted on first load and reload');
  assert.equal(infoLogs.filter((line) => line.includes(`] unmounted ${PKG_VERSION}`)).length, 1, 'test teardown unmounted the plugin cleanly');
  console.log('sidebar browser smoke: passed');
  console.log('  native expanded: ready geometry, real slot entries/native icons, layout.selectPanel delegation, footer toggle');
  console.log('  menus: full menu arrows/wrap/Tab, single restore-default footer, icon replacement, keyboard colour grid + focus return, workspace pickers + rainbow');
  console.log('  drag: real mouse reorder persisted; reload restores order/icons/colors/rainbow/folded footer');
  console.log('  floating: floating style, backdrop-filter none, grip keyboard/pointer drag/pointercancel rollback, collapsed retract/unfold; native collapse geometry');
  console.log('  master switch: overlays unmount, footer hides, timeline attrs removed, preferences retained and restored');
  console.log('  actions: context-menu visibility toggle and rail-only reset update store and rendered entries');
  console.log('  interaction depth: flat/restrained/tactile buttons, cards, tactile head-lift, reduced-motion and card shells');
  console.log('  settings logic: icon gap in rail group, text & terminal group, rainbow-follow dependency');
  console.log('  settings opener: account-menu first item (label-independent) reaches plugin section; reveal interval cleaned');
  console.log('  settings dialog path: primary aria-haspopup=dialog trigger + registered R-4 section-name fallback reaches the plugin section; reveal interval cleaned');
  console.log('  unmount: pending legacy settings opener timeout/observer cancelled before plugin teardown completes');
  console.log('  new year spark: auto once per season in local window, colorful one-shot particles, replay entry, reduced-motion static greeting and cleanup');
  console.log('  legacy conflict: non-blocking role=alert notice (closeable), 0.5 cleanup removes style/body depth attrs');
  console.log('  css cascade: owned overrides, rainbow/typography/row-height/off states and reduced-motion win without !important');
  console.log('  dark rows: light elevation preserved; dark texture remains flat with paint shadows removed while tactile head-lift stays');
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
if (failed) process.exitCode = 1;
