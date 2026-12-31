import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const PKG_VERSION = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).version;
const HTML = join(ROOT, 'tests', 'browser', 'timeline-fixture.html');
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

function contentType(file) {
  return extname(file) === '.js' ? 'text/javascript; charset=utf-8' : 'text/html; charset=utf-8';
}

const server = createServer((request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://127.0.0.1');
    if (url.pathname === '/favicon.ico') {
      response.writeHead(204).end();
      return;
    }
    if (url.pathname === '/sidebar-tuner-legacy/config') {
      // The plugin's read-only legacy override migration probe: fixture has no override.json.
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
    response.writeHead(200, { 'content-type': contentType(file), 'cache-control': 'no-store' });
    response.end(readFileSync(file));
  } catch (error) {
    response.writeHead(500).end(String(error));
  }
});
await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
const { port } = server.address();
const baseUrl = `http://127.0.0.1:${port}/`;

const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const screenshotDir = process.env.SMOKE_SCREENSHOT_DIR ? resolve(process.env.SMOKE_SCREENSHOT_DIR) : null;
async function capture(page, name) {
  if (!screenshotDir) return;
  mkdirSync(screenshotDir, { recursive: true });
  await page.screenshot({ path: join(screenshotDir, name) });
}
let failed = false;
try {
  const context = await browser.newContext({ viewport: { width: 1900, height: 900 }, locale: 'zh-CN', colorScheme: 'light' });
  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  const infoLogs = [];
  page.on('pageerror', (error) => pageErrors.push(String(error)));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text() + (message.location().url ? ` @ ${message.location().url}` : ''));
    else if (message.type() === 'info' && message.text().includes('[dsh-sidebar-tuner]')) infoLogs.push(message.text());
  });
  await page.goto(baseUrl);
  await page.waitForFunction(() => window.__fixtureReady === true || window.__fixtureError);
  const bootError = await page.evaluate(() => window.__fixtureError || null);
  assert.equal(bootError, null, `fixture boot failed: ${bootError}`);

  const timeline = page.locator('#settingsRoot .dshst-setGroup--timeline');
  const timelineButtons = timeline.getByRole('radio');
  assert.deepEqual(await timelineButtons.allTextContents(), ['原生', '清透星轨（实验性）', '右侧', '左侧']);
  assert.equal(await timeline.getByRole('radio', { name: '原生' }).getAttribute('aria-checked'), 'true');
  assert.equal(await timeline.getByRole('radio', { name: '清透星轨（实验性）' }).getAttribute('aria-checked'), 'false');
  assert.equal(await timeline.getByRole('radio', { name: '右侧' }).getAttribute('aria-checked'), 'true');
  const desc = await timeline.innerText();
  assert.match(desc, /实验皮肤/);
  assert.match(desc, /默认使用原生刻度/);
  assert.match(desc, /左侧或右侧/);

  // Default (experimental skin off): native ticks, but the position preference still applies on the right.
  let state = await page.evaluate(() => ({
    style: document.body.getAttribute('data-dshst-timeline'),
    pos: document.body.getAttribute('data-dshst-timeline-pos'),
    stored: JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state')),
  }));
  assert.equal(state.style, null);
  assert.equal(state.pos, 'right');
  assert.equal(state.stored, null, 'a fresh fixture must not need a stored record to apply defaults');
  let geometry = await page.evaluate(() => {
    const slot = document.querySelector('.host_slot');
    const nav = document.querySelector('.host_nav');
    const mark = document.querySelector('.host_row[style*="60px"] .x_mark');
    const preview = document.querySelector('.host_preview');
    const slotStyle = getComputedStyle(slot);
    const navStyle = getComputedStyle(nav);
    const markBefore = getComputedStyle(mark, '::before');
    const previewStyle = getComputedStyle(preview);
    return {
      slotRight: slot.getBoundingClientRect().right,
      scrollerRight: document.querySelector('.host_scroller').getBoundingClientRect().right,
      slotAlignSelf: slotStyle.alignSelf,
      navRight: navStyle.right,
      navLeft: navStyle.left,
      markRight: markBefore.right,
      markLeft: markBefore.left,
      markWidth: markBefore.width,
      markHeight: markBefore.height,
      markTransformOrigin: markBefore.transformOrigin,
      previewRight: previewStyle.right,
      previewLeft: previewStyle.left,
      previewBg: previewStyle.backgroundColor,
      previewAnimation: previewStyle.animationName,
    };
  });
  assert.ok(Math.abs(geometry.slotRight - geometry.scrollerRight) < 1, 'native + right slot should hug the right edge');
  assert.match(geometry.slotAlignSelf, /^(?:flex-end|flow-end)$/, 'slot aligns to the end of the cross axis');
  assert.equal(geometry.navRight, '12px');
  assert.equal(geometry.markRight, '0px');
  assert.equal(geometry.markLeft, '8px', 'native tick grows left from its right anchor (28px target − 20px tick)');
  assert.equal(geometry.markWidth, '20px', 'native right keeps DSH native tick width');
  assert.equal(geometry.markHeight, '2px', 'native right keeps DSH native tick height');
  assert.equal(geometry.markTransformOrigin, '20px 1px', 'native right mirrors scaleX growth from the right edge of its 20×2 tick');
  assert.equal(geometry.previewRight, '38px');
  assert.equal(geometry.previewAnimation, 'dshst-timeline-preview-in-right');
  assert.notEqual(geometry.previewBg, 'rgb(240, 244, 255)', 'native preview is not repainted as the experimental card');
  await capture(page, '01-native-right.png');

  // Opt in to the experimental skin: actual settings button updates body attributes + localStorage.
  await timeline.getByRole('radio', { name: '清透星轨（实验性）' }).click();
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-timeline') === 'studio');
  await page.waitForTimeout(400);
  await page.waitForFunction(() => {
    const current = document.querySelector('[aria-current="true"].x_mark');
    return current !== null && getComputedStyle(current, '::before').boxShadow.includes('5px');
  }, { timeout: 2000 });
  state = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state')));
  assert.equal(state.timelineStyle, 'studio');
  assert.equal(state.timelinePosition, 'right');
  const rightDot = await page.evaluate(() => {
    const mark = document.querySelector('.host_row[style*="60px"] .x_mark');
    const current = document.querySelector('[aria-current="true"].x_mark');
    const preview = document.querySelector('.host_preview');
    const markBefore = getComputedStyle(mark, '::before');
    const currentBefore = getComputedStyle(current, '::before');
    const previewStyle = getComputedStyle(preview);
    return {
      left: markBefore.left,
      right: markBefore.right,
      width: markBefore.width,
      height: markBefore.height,
      opacity: markBefore.opacity,
      boxShadow: markBefore.boxShadow,
      currentWidth: currentBefore.width,
      currentHeight: currentBefore.height,
      currentShadow: currentBefore.boxShadow,
      previewRight: previewStyle.right,
      previewRadius: previewStyle.borderRadius,
      previewAnimation: previewStyle.animationName,
    };
  });
  assert.equal(rightDot.left, '15px', '5px studio dot sits 8px in from a 28px target');
  assert.equal(rightDot.right, '8px');
  assert.equal(rightDot.width, '5px');
  assert.equal(rightDot.height, '5px');
  assert.equal(rightDot.opacity, '0.62');
  assert.match(rightDot.boxShadow, /none/);
  assert.equal(rightDot.currentWidth, '12px');
  assert.equal(rightDot.currentHeight, '4px');
  assert.match(rightDot.currentShadow, /5px/);
  assert.equal(rightDot.previewRight, '32px', 'studio right preview sits 4px from the rail');
  assert.equal(rightDot.previewRadius, '14px');
  assert.equal(rightDot.previewAnimation, 'dshst-timeline-preview-in-right');
  await capture(page, '02-studio-right.png');

  // Hover uses transform scale on a fixed-size dot; no width/height layout transition.
  await page.locator('.host_row[style*="60px"] .x_mark').hover();
  await page.waitForTimeout(260);
  const hovered = await page.evaluate(() => {
    const mark = document.querySelector('.host_row[style*="60px"] .x_mark');
    const before = getComputedStyle(mark, '::before');
    return {
      width: before.width,
      height: before.height,
      transform: before.transform,
      transitionProperty: before.transitionProperty,
      opacity: before.opacity,
      boxShadow: before.boxShadow,
    };
  });
  assert.equal(hovered.width, '5px', 'hover must not animate layout width');
  assert.equal(hovered.height, '5px');
  assert.match(hovered.transform, /^matrix\(1\.3,\s*0,\s*0,\s*1\.3,/);
  assert.match(hovered.transitionProperty, /transform/);
  assert.doesNotMatch(hovered.transitionProperty, /width|height/);
  assert.equal(hovered.opacity, '1');
  assert.match(hovered.boxShadow, /2\.5px/);
  await capture(page, '03-studio-right-hover.png');

  // Switch position while the experimental skin is active.
  await timeline.getByRole('radio', { name: '左侧' }).click();
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-timeline-pos') === 'left');
  const leftStudio = await page.evaluate(() => {
    const slot = document.querySelector('.host_slot');
    const slotStyle = getComputedStyle(slot);
    const mark = document.querySelector('.host_row[style*="60px"] .x_mark');
    const markBefore = getComputedStyle(mark, '::before');
    const preview = getComputedStyle(document.querySelector('.host_preview'));
    return {
      slotLeft: slot.getBoundingClientRect().left,
      scrollerLeft: document.querySelector('.host_scroller').getBoundingClientRect().left,
      slotAlignSelf: slotStyle.alignSelf,
      markLeft: markBefore.left,
      markRight: markBefore.right,
      previewLeft: preview.left,
      previewRight: preview.right,
      pos: document.body.getAttribute('data-dshst-timeline-pos'),
    };
  });
  assert.ok(Math.abs(leftStudio.slotLeft - leftStudio.scrollerLeft) < 1, 'studio + left returns to the host left gutter');
  assert.notEqual(leftStudio.slotAlignSelf, 'flex-end');
  assert.equal(leftStudio.markLeft, '8px');
  assert.equal(leftStudio.markRight, '15px', 'left studio dot mirrors the 8px right inset');
  assert.equal(leftStudio.previewLeft, '38px', 'studio left keeps the native rightward expand direction and 10px gap');

  // Reload: saved preference survives and must be re-published by the mounted plugin.
  await page.reload();
  await page.waitForFunction(() => window.__fixtureReady === true || window.__fixtureError);
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-timeline-pos') === 'left');
  assert.equal(await page.evaluate(() => document.body.getAttribute('data-dshst-timeline')), 'studio');
  assert.equal(await timeline.getByRole('radio', { name: '清透星轨（实验性）' }).getAttribute('aria-checked'), 'true');
  assert.equal(await timeline.getByRole('radio', { name: '左侧' }).getAttribute('aria-checked'), 'true');

  // Switch back to native while still on the left: no skin override remains.
  await timeline.getByRole('radio', { name: '原生' }).click();
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-timeline') === null);
  assert.equal(await page.evaluate(() => document.body.getAttribute('data-dshst-timeline-pos')), 'left');
  const nativeLeft = await page.evaluate(() => {
    const mark = getComputedStyle(document.querySelector('.host_row[style*="60px"] .x_mark'), '::before');
    return { width: mark.width, opacity: mark.opacity, transform: mark.transform };
  });
  assert.equal(nativeLeft.width, '20px');
  assert.equal(nativeLeft.opacity, '0.62');

  // Native on the right still mirrors the shipped ticks, with studio attribute absent.
  await timeline.getByRole('radio', { name: '右侧' }).click();
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-timeline-pos') === 'right');
  const nativeRight = await page.evaluate(() => {
    const slot = document.querySelector('.host_slot');
    const mark = getComputedStyle(document.querySelector('.host_row[style*="60px"] .x_mark'), '::before');
    return {
      right: slot.getBoundingClientRect().right,
      scrollerRight: document.querySelector('.host_scroller').getBoundingClientRect().right,
      markRight: mark.right,
      markOrigin: mark.transformOrigin,
      style: document.body.getAttribute('data-dshst-timeline'),
    };
  });
  assert.ok(Math.abs(nativeRight.right - nativeRight.scrollerRight) < 1);
  assert.equal(nativeRight.style, null);
  assert.equal(nativeRight.markRight, '0px');

  // Reduced motion drops the hover/preview animation without changing static styles.
  await page.locator('.host_row[style*="60px"] .x_mark').hover();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(80);
  const reduced = await page.evaluate(() => {
    const mark = getComputedStyle(document.querySelector('.host_row[style*="60px"] .x_mark'), '::before');
    const preview = getComputedStyle(document.querySelector('.host_preview'));
    return { transitionDuration: mark.transitionDuration, animationName: preview.animationName };
  });
  assert.match(reduced.transitionDuration, /^0s/);
  assert.equal(reduced.animationName, 'none');
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // Quiet Paper merged into the independent conversation stylesheet. These
  // assertions exercise the real production bundle's inlined CSS on stable
  // host attributes; no sidebar/timeline behaviour is replaced here.
  assert.equal(await page.locator('#settingsRoot .dshst-setThread').count(), 0, 'cancelled thread settings must not exist');
  assert.doesNotMatch(await page.locator('#settingsRoot').innerText(), /会话串线/);
  const paper = await page.evaluate(() => {
    const card = document.querySelector('#paperProbe');
    const bubble = card.querySelector('[data-message-bubble]');
    const code = card.querySelector('.md-code-block');
    const inline = card.querySelector('#paperInline');
    const header = card.querySelector('header[data-window-drag]');
    const activeTab = card.querySelector('[role="tab"][aria-selected="true"]');
    const composer = card.querySelector('[data-composer-card]');
    const cardStyle = getComputedStyle(card);
    const cardAfter = getComputedStyle(card, '::after');
    const bubbleStyle = getComputedStyle(bubble);
    const codeStyle = getComputedStyle(code);
    const headerStyle = getComputedStyle(header);
    const activeStyle = getComputedStyle(activeTab);
    const activeBar = getComputedStyle(activeTab, '::after');
    const composerStyle = getComputedStyle(composer);
    const sendStyle = getComputedStyle(card.querySelector('#paperSend'));
    return {
      tagged: card.getAttribute('data-dshst-part'),
      position: cardStyle.position,
      inner: { content: cardAfter.content, shadow: cardAfter.boxShadow, pointer: cardAfter.pointerEvents },
      bubble: { background: bubbleStyle.backgroundColor, image: bubbleStyle.backgroundImage, shadow: bubbleStyle.boxShadow },
      code: { radius: codeStyle.borderTopLeftRadius, borderWidth: codeStyle.borderTopWidth, shadow: codeStyle.boxShadow, token: codeStyle.getPropertyValue('--dsl-code-block-background').trim() },
      inline: { background: getComputedStyle(inline).backgroundColor },
      header: { borderColor: headerStyle.borderBottomColor, image: headerStyle.backgroundImage },
      activeTab: { background: activeStyle.backgroundColor, image: activeBar.backgroundImage },
      composer: { shadow: composerStyle.boxShadow },
      primary: { transition: sendStyle.transition, transform: sendStyle.transform },
      edgeLight: cardStyle.getPropertyValue('--dshst-paper-edge-light').trim(),
    };
  });
  assert.match(paper.tagged || '', /center-col/);
  assert.equal(paper.position, 'relative');
  assert.equal(paper.inner.content, '""');
  assert.equal(paper.inner.pointer, 'none');
  assert.match(paper.inner.shadow, /inset/);
  assert.equal(paper.bubble.background, 'rgb(238, 243, 255)');
  assert.match(paper.bubble.image, /linear-gradient/);
  assert.match(paper.bubble.shadow, /inset/);
  assert.equal(paper.code.radius, '12px');
  assert.equal(paper.code.borderWidth, '1px');
  assert.notEqual(paper.code.shadow, 'none');
  assert.notEqual(paper.code.token, '');
  assert.notEqual(paper.inline.background, 'rgb(243, 244, 246)');
  assert.equal(paper.header.borderColor, 'rgba(0, 0, 0, 0)');
  assert.match(paper.header.image, /linear-gradient/);
  assert.notEqual(paper.activeTab.background, 'rgba(0, 0, 0, 0)');
  assert.match(paper.activeTab.image, /linear-gradient/);
  assert.match(paper.composer.shadow, /inset/);
  assert.match(paper.primary.transition, /transform 0\.15s/);
  assert.equal(paper.primary.transform, 'none');

  // Inactive tab hover and the two command actions use their small, bounded states.
  const inactiveTab = page.locator('#paperProbe [role="tab"][aria-selected="false"]');
  await inactiveTab.hover();
  await page.waitForTimeout(180);
  assert.notEqual(await inactiveTab.evaluate((el) => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)');
  const add = page.locator('#paperAdd');
  const addBefore = await add.evaluate((el) => getComputedStyle(el).backgroundColor);
  await add.hover();
  await page.waitForTimeout(180);
  assert.notEqual(await add.evaluate((el) => getComputedStyle(el).backgroundColor), addBefore);

  // Composer focus changes only its static ring; under the restrained depth
  // default the primary button keeps its width/height and does not scale.
  const send = page.locator('#paperSend');
  const sendBoxBefore = await send.boundingBox();
  await send.focus();
  const focusedShadow = await page.evaluate(() => getComputedStyle(document.querySelector('#paperProbe [data-composer-card]')).boxShadow);
  assert.notEqual(focusedShadow, paper.composer.shadow);
  assert.match(focusedShadow, /3px/);
  await send.hover();
  await page.waitForTimeout(180);
  const hoveredSend = await send.evaluate((el) => {
    const style = getComputedStyle(el);
    return { transform: style.transform, width: style.width, height: style.height, rect: el.getBoundingClientRect().toJSON() };
  });
  assert.equal(hoveredSend.transform, 'none');
  assert.equal(hoveredSend.width, '32px');
  assert.equal(hoveredSend.height, '32px');
  assert.ok(Math.abs(hoveredSend.rect.width - sendBoxBefore.width) < 0.001);
  assert.ok(Math.abs(hoveredSend.rect.height - sendBoxBefore.height) < 0.001);
  await page.mouse.down();
  await page.waitForTimeout(160);
  assert.equal(await send.evaluate((el) => getComputedStyle(el).transform), 'none');
  await page.mouse.up();

  // Dark theme uses low-alpha cool light instead of white lines; the sweep and
  // body master switch both restore the native/unpainted state.
  await page.evaluate(() => document.body.setAttribute('data-ds-dark-theme', ''));
  const darkPaper = await page.evaluate(() => ({
    edge: getComputedStyle(document.querySelector('#paperProbe')).getPropertyValue('--dshst-paper-edge-light').trim(),
    bubble: getComputedStyle(document.querySelector('#paperProbe [data-message-bubble]')).backgroundColor,
  }));
  assert.match(darkPaper.edge, /0\.075/);
  assert.notEqual(darkPaper.bubble, paper.bubble.background);
  const offPaper = await page.evaluate(() => {
    const body = document.body;
    body.setAttribute('data-dshst-off', '');
    const card = document.querySelector('#paperProbe');
    const result = {
      inner: getComputedStyle(card, '::after').content,
      bubble: getComputedStyle(card.querySelector('[data-message-bubble]')).backgroundImage,
      tab: getComputedStyle(card.querySelector('[role="tab"][aria-selected="true"]')).backgroundColor,
    };
    body.removeAttribute('data-dshst-off');
    body.removeAttribute('data-ds-dark-theme');
    return result;
  });
  assert.equal(offPaper.inner, 'none');
  assert.equal(offPaper.bubble, 'none');
  assert.equal(offPaper.tab, 'rgba(0, 0, 0, 0)');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await send.hover();
  await page.waitForTimeout(180);
  const reducedPaper = await send.evaluate((el) => {
    const style = getComputedStyle(el);
    return { transform: style.transform, transition: style.transitionDuration };
  });
  assert.equal(reducedPaper.transform, 'none');
  assert.match(reducedPaper.transition, /^0s/);
  await page.emulateMedia({ reducedMotion: 'no-preference' });

  // Reset all from the real settings page returns to native/right and closes experimental skin.
  await timeline.getByRole('radio', { name: '清透星轨（实验性）' }).click();
  await timeline.getByRole('radio', { name: '左侧' }).click();
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-timeline') === 'studio' && document.body.getAttribute('data-dshst-timeline-pos') === 'left');
  await page.locator('#settingsRoot .dshst-setBtn').filter({ hasText: '恢复默认' }).click();
  await page.waitForFunction(() => document.body.getAttribute('data-dshst-timeline') === null && document.body.getAttribute('data-dshst-timeline-pos') === 'right');
  state = await page.evaluate(() => JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state')));
  assert.equal(state.timelineStyle, 'native');
  assert.equal(state.timelinePosition, 'right');

  assert.deepEqual(pageErrors, [], 'browser page errors or plugin error-level logs');
  assert.deepEqual(consoleErrors, [], 'browser console errors');
    assert.equal(infoLogs.filter((line) => line.includes(`mounted ${PKG_VERSION}`)).length, 2, 'plugin booted on first load and reload');
  console.log('timeline browser smoke: passed');
  console.log('  settings: native/right default (experimental skin off), real buttons update store and body');
  console.log('  geometry: native+right mirrored; studio+right/left; preview direction; right/left gutters');
  console.log('  interaction: hover transform scale(1.3) with fixed 5px layout box; reduced-motion disables motion');
  console.log('  persistence: reload keeps studio+left; reset all returns native+right');
  console.log('  conversation: Quiet Paper inner light/bubble/code/header/composer from real bundle; dark, master-off, reduced-motion; thread entry absent');
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  await browser.close();
  await new Promise((resolveClose) => server.close(resolveClose));
}
if (failed) process.exitCode = 1;
