/**
 * Real DSH 0.4.0-rc.1 web-host acceptance + plugin-region pixel goldens.
 *
 * The official @deepseek-ai/dsh runtime is installed outside the repository
 * (see DSH_040_CLI). This script installs the packed plugin into a dedicated
 * persistent web-profile DSH_HOME, starts the actual `dsh web` server, opens
 * its authenticated loopback URL in real Chrome through playwright-core, and
 * drives the real renderer. It never touches the user's desktop profile or
 * reuses a personal browser profile.
 *
 *   npm run test:host:web          verify against this host's goldens
 *   npm run test:host:web:update   intentionally rewrite those goldens
 *
 * Environment overrides:
 *   DSH_040_CLI      path to the official package's lib/bin.js (defaults to RC1;
 *                    also override DSH_040_EXPECT/HOME to replay older baselines)
 *   DSH_040_HOME     dedicated web-profile DSH_HOME
 *   DSH_040_CHROME   Chrome/Chromium executable
 *   DSH_040_TMP      ephemeral pack/artifact parent (E:/AI/cache/temp when present)
 *   DSH_040_UPDATE=1 same as --update; DSH_040_KEEP_TMP=1 retains temp
 */
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, copyFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:net';
import { once } from 'node:events';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { decodePng, encodePng, comparePngs, diffPng } from './png.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const BASELINE_ROOT = join(ROOT, 'tests', 'host', 'baselines');
const UPDATE = process.argv.includes('--update') || process.env.DSH_040_UPDATE === '1';
const KEEP = process.env.DSH_040_KEEP_TMP === '1';
const DEBUG = process.env.DSH_040_DEBUG === '1';
const EXPECTED_DSH = process.env.DSH_040_EXPECT || '0.4.0-rc.1';
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const DSH_BIN = resolve(process.env.DSH_040_CLI || 'E:/AI/cache/dsh-runtimes/dsh-0.4.0-rc.1/node_modules/@deepseek-ai/dsh/lib/bin.js');
const WEB_HOME = resolve(process.env.DSH_040_HOME || 'E:/AI/cache/dsh-sidebar-tuner-web-host-profile-0.4.0-rc.1');
const CHROME_PATH = [process.env.DSH_040_CHROME, process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((candidate) => existsSync(candidate));
const started = performance.now();
const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
const elapsed = () => `${((performance.now() - started) / 1000).toFixed(1)}s`;
const debug = (...args) => { if (DEBUG) console.log(`[dsh040 +${elapsed()}]`, ...args); };
const redact = (text) => String(text).replace(/token=[^&\s"']+/gi, 'token=REDACTED');

function tempParent() {
  if (process.env.DSH_040_TMP) return resolve(process.env.DSH_040_TMP);
  if (existsSync('E:/AI/cache/temp')) return 'E:/AI/cache/temp';
  return tmpdir();
}

function childEnv(extra = {}) {
  const env = { ...process.env, DSH_HOME: WEB_HOME, ...extra };
  delete env.ELECTRON_RUN_AS_NODE;
  delete env.DSH_WEB_URL;
  delete env.DSH_PROFILE;
  delete env.DSH_SESSION_ID;
  return env;
}

async function freeLoopbackPort() {
  const server = createServer();
  server.unref();
  await new Promise((resolveListen, rejectListen) => { server.once('error', rejectListen); server.listen(0, '127.0.0.1', resolveListen); });
  const { port } = server.address();
  await new Promise((resolveClose) => server.close(resolveClose));
  return port;
}

async function waitUntil(check, { timeout = 60000, interval = 250, label = 'condition' } = {}) {
  const end = Date.now() + timeout;
  let last;
  while (Date.now() < end) {
    try { last = await check(); if (last) return last; } catch (error) { last = error; }
    await delay(interval);
  }
  throw new Error(`Timed out waiting for ${label}${last instanceof Error ? `: ${last.message}` : ''}`);
}

function packPlugin(root) {
  if (process.env.DSH_040_TGZ) return resolve(process.env.DSH_040_TGZ);
  const packDir = join(root, 'pack');
  mkdirSync(packDir, { recursive: true });
  const bundledNpmCli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  const npmCli = process.env.npm_execpath || (existsSync(bundledNpmCli) ? bundledNpmCli : undefined);
  const args = ['pack', '--json', '--pack-destination', packDir];
  const options = { cwd: ROOT, encoding: 'utf8', env: { ...process.env, ELECTRON_RUN_AS_NODE: '' } };
  const result = npmCli
    ? spawnSync(process.execPath, [npmCli, ...args], options)
    : spawnSync('npm', args, { ...options, shell: process.platform === 'win32' });
  if (result.error || result.status !== 0) {
    const detail = result.error ? result.error.message : redact((result.stdout || '') + (result.stderr || ''));
    throw new Error(`npm pack failed: ${detail.slice(-1500)}`);
  }
  const start = result.stdout.lastIndexOf('\n[') >= 0 ? result.stdout.lastIndexOf('\n[') + 1 : result.stdout.indexOf('[');
  const packed = JSON.parse(result.stdout.slice(start))[0];
  const file = join(packDir, packed.filename);
  if (!existsSync(file)) throw new Error(`npm pack did not produce ${packed.filename}`);
  debug('packed', packed.filename, packed.size, 'bytes', packed.files.length, 'files');
  return file;
}

function runCli(args) {
  const result = spawnSync(process.execPath, [DSH_BIN, ...args], { cwd: ROOT, encoding: 'utf8', env: childEnv(), timeout: 120000 });
  if (result.error) throw result.error;
  return result;
}

function installPlugin(tgz) {
  mkdirSync(WEB_HOME, { recursive: true });
  const staged = join(WEB_HOME, 'sidebar-tuner-under-test.tgz');
  copyFileSync(tgz, staged);
  const profile = join(WEB_HOME, 'profiles', 'web');
  const profilePkgPath = join(profile, 'package.json');
  if (existsSync(profilePkgPath)) {
    const before = JSON.parse(readFileSync(profilePkgPath, 'utf8'));
    if (before.dependencies?.['dsh-sidebar-tuner']) {
      const removed = runCli(['plugin', '--profile', 'web', 'remove', 'dsh-sidebar-tuner']);
      if (removed.status !== 0) throw new Error(`DSH 0.4 isolated profile cleanup failed: ${redact((removed.stdout || '') + (removed.stderr || '')).slice(-1500)}`);
    }
  }
  const added = runCli(['plugin', '--profile', 'web', 'add', staged, '--save-exact']);
  if (added.status !== 0) throw new Error(`DSH 0.4 plugin install failed: ${redact((added.stdout || '') + (added.stderr || '')).slice(-1800)}`);
  const profilePkg = JSON.parse(readFileSync(profilePkgPath, 'utf8'));
  assert.ok(profilePkg.dsh?.profile?.bundles?.includes('dsh-sidebar-tuner'), '0.4 profile manifest includes the plugin bundle');
  const installedDir = join(profile, 'node_modules', 'dsh-sidebar-tuner');
  const installedPkg = JSON.parse(readFileSync(join(installedDir, 'package.json'), 'utf8'));
  assert.equal(installedPkg.version, pkg.version, 'DSH 0.4 profile installed the packed version under test');
  assert.equal(installedPkg.exports?.['./client'], './client.js', '0.4 client module entry is exported');
  const installedClient = createHash('sha256').update(readFileSync(join(installedDir, 'client.js'))).digest('hex');
  const builtClient = createHash('sha256').update(readFileSync(join(ROOT, 'client.js'))).digest('hex');
  assert.equal(installedClient, builtClient, 'DSH 0.4 profile runs the exact client.js build under test');
  debug('installed packed plugin into dedicated 0.4 web profile', installedPkg.version);
}

function launchWebHost(port) {
  const child = spawn(process.execPath, [DSH_BIN, 'web', '--no-open', '--host', '127.0.0.1', '--port', String(port)], {
    cwd: ROOT, env: childEnv(), stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true,
  });
  const host = { child, port, stdout: '', stderr: '', exited: false };
  child.stdout.on('data', (chunk) => { if (host.stdout.length < 250000) host.stdout += chunk.toString('utf8'); });
  child.stderr.on('data', (chunk) => { if (host.stderr.length < 250000) host.stderr += chunk.toString('utf8'); });
  child.once('exit', () => { host.exited = true; });
  debug('launched official DSH web host pid=' + child.pid, 'port=' + port);
  return host;
}

function logs(host) {
  return redact((host?.stdout || '') + '\n' + (host?.stderr || '')).slice(-4000);
}

async function stopHost(host) {
  if (!host || host.exited) return;
  spawnSync('taskkill.exe', ['/PID', String(host.child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  await Promise.race([once(host.child, 'exit'), delay(6000)]);
  debug('stopped web host exit=' + host.child.exitCode);
}

function cropGuestRender(png, region, deviceScaleFactor) {
  const img = decodePng(png);
  const left = Math.max(0, Math.round(region.x * deviceScaleFactor));
  const top = Math.max(0, Math.round(region.y * deviceScaleFactor));
  const right = Math.min(img.width, Math.round((region.x + region.width) * deviceScaleFactor));
  const bottom = Math.min(img.height, Math.round((region.y + region.height) * deviceScaleFactor));
  if (right - left < 1 || bottom - top < 1) throw new Error('empty DSH 0.4 screenshot region');
  const width = right - left;
  const height = bottom - top;
  const out = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row += 1) {
    const from = ((top + row) * img.width + left) * 4;
    out.set(img.data.subarray(from, from + width * 4), row * width * 4);
  }
  return { png: encodePng(width, height, out), width, height, region: { ...region } };
}

async function pluginSettingsRegion(page) {
  const rect = await page.locator('.dshst-set').evaluate((node) => {
    const box = node.getBoundingClientRect();
    return { x: box.x, y: box.y, width: box.width, height: box.height, viewportWidth: innerWidth, viewportHeight: innerHeight };
  });
  const x = Math.max(0, Math.floor(rect.x) - 8);
  const y = Math.max(0, Math.floor(rect.y) - 8);
  const right = Math.min(rect.viewportWidth - 8, Math.ceil(rect.x + rect.width) + 8);
  const bottom = Math.min(rect.viewportHeight - 8, Math.ceil(Math.min(rect.y + rect.height, rect.viewportHeight)) + 8);
  return { x, y, width: right - x, height: bottom - y };
}

async function readFacts(page) {
  return page.evaluate(() => {
    const rail = document.querySelector('.dshst-rail');
    if (!rail) return { rail: null };
    const rect = rail.getBoundingClientRect();
    const style = getComputedStyle(rail);
    let state = null;
    try { state = JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state') || 'null'); } catch { /* unset */ }
    return {
      viewport: [innerWidth, innerHeight, devicePixelRatio],
      language: navigator.language,
      bodyAttrs: [...document.body.attributes].map((attr) => attr.name),
      parts: [...new Set([...document.querySelectorAll('[data-dshst-part]')].flatMap((node) => node.getAttribute('data-dshst-part').split(' ')))].sort(),
      rail: {
        ready: rail.getAttribute('data-dshst-ready'), rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        backgroundColor: style.backgroundColor, backdropFilter: style.backdropFilter, boxShadow: style.boxShadow,
      },
      buttons: [...rail.querySelectorAll('.dshst-railBtn')].map((button) => ({ id: button.getAttribute('data-dshst-id'), cls: button.className, label: button.getAttribute('aria-label') })),
      state,
      settingsVisible: !!document.querySelector('.dshst-set'),
      settingsTitle: document.querySelector('.dshst-setTitle')?.textContent || null,
      settingsSubtitle: document.querySelector('.dshst-setSub')?.textContent || null,
      hasPrompt: document.body.innerText.includes('预览版说明') || document.body.innerText.includes('开始使用'),
    };
  });
}

const reports = [];
const failures = [];
const actualShots = new Map();
let browser = null;
let host = null;
let tempRoot = null;
let shotCdp = null;
let baselineDir = null;
let manifest = null;

async function takeShot(page, name, region, dsf) {
  await page.mouse.move(900, 300);
  await page.waitForTimeout(180);
  if (!shotCdp) shotCdp = await page.context().newCDPSession(page);
  const { data } = await shotCdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  const clean = cropGuestRender(Buffer.from(data, 'base64'), region, dsf);
  actualShots.set(name, clean);
  debug('captured', name, `${clean.width}x${clean.height}`, clean.png.length, 'bytes');
  if (UPDATE) {
    writeFileSync(join(baselineDir, name), clean.png);
    const entry = { name, sha256RGBA: createHash('sha256').update(decodePng(clean.png).data).digest('hex'), width: clean.width, height: clean.height, region: clean.region };
    manifest.images = [...(manifest.images || []).filter((item) => item.name !== name), entry].sort((a, b) => a.name.localeCompare(b.name));
    debug('updated golden', name);
  }
}

function verifyShot(name) {
  const actual = actualShots.get(name);
  const golden = join(baselineDir, name);
  if (!existsSync(golden)) throw new Error(`missing DSH 0.4 golden ${name}; run npm run test:host:web:update on this host`);
  const report = comparePngs(readFileSync(golden), actual.png);
  if (!report.identical) {
    const artifactBase = join(tempRoot, 'host-artifacts', name.replace(/\.png$/, ''));
    mkdirSync(dirname(artifactBase), { recursive: true });
    writeFileSync(artifactBase + '-actual.png', actual.png);
    if (report.dimensions) writeFileSync(artifactBase + '-diff.png', diffPng(readFileSync(golden), actual.png));
    failures.push({ name, report, artifactBase });
  }
  reports.push({ name, ...report });
}

async function main() {
  assert.ok(existsSync(DSH_BIN), `Official DSH 0.4 runtime not found at ${DSH_BIN}; set DSH_040_CLI`);
  assert.ok(CHROME_PATH, 'No Chrome/Chromium found; set DSH_040_CHROME or CHROME_PATH');
  const versionResult = runCli(['--version']);
  const runtimeVersion = String(versionResult.stdout || '').trim();
  assert.equal(versionResult.status, 0, `dsh --version failed: ${redact(versionResult.stderr || '')}`);
  assert.equal(runtimeVersion, EXPECTED_DSH, 'real runtime version under test');
  debug('official runtime', DSH_BIN, 'version', runtimeVersion, 'dedicated web home', WEB_HOME);
  const parent = tempParent();
  mkdirSync(parent, { recursive: true });
  tempRoot = mkdtempSync(join(parent, 'dshst-040-web-'));

  try {
    const packed = packPlugin(tempRoot);
    installPlugin(packed);
    const port = await freeLoopbackPort();
    host = launchWebHost(port);
    const authenticatedUrl = await waitUntil(() => {
      if (host.exited) throw new Error('DSH 0.4 host exited early: ' + logs(host));
      const match = host.stdout.match(/dsh web:\s+(http:\/\/\S+)/);
      return match ? match[1] : false;
    }, { timeout: 70000, interval: 250, label: 'official DSH 0.4 authenticated loopback URL' });
    debug('real web host ready at loopback port', port);

    browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true });
    const chromeVersion = browser.version();
    const context = await browser.newContext({ viewport: { width: 1280, height: 822 }, deviceScaleFactor: 1, colorScheme: 'light', reducedMotion: 'no-preference', locale: 'zh-CN' });
    await context.addInitScript(() => {
      const now = new Date();
      const year = now.getMonth() === 0 && now.getDate() <= 3 ? now.getFullYear() : now.getFullYear() + 1;
      localStorage.setItem('dsh-sidebar-tuner:newyear-seen', String(year));
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    const infoLogs = [];
    const pageErrors = [];
    const consoleErrors = [];
    page.on('pageerror', (error) => pageErrors.push(redact(error.message || error).slice(0, 500)));
    page.on('console', (message) => {
      const text = redact(message.text()).slice(0, 500);
      if (message.type() === 'info' && /sidebar-tuner|dshst/.test(text)) infoLogs.push(text);
      if (message.type() === 'error') consoleErrors.push(text);
    });
    await page.goto(authenticatedUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForSelector('.dshst-rail[data-dshst-ready="1"]', { timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    // The web profile paints its native first-run notice just after the rail
    // mounts; wait for that frame before dismissing, otherwise an early count
    // of zero can race the notice and leave the app root inert.
    await page.waitForTimeout(2400);

    // Guest web runtime shows a preview notice and a sign-in prompt. They are
    // native DSH onboarding, not plugin UI; dismiss them without credentials.
    for (let round = 0; round < 3; round += 1) {
      const more = page.getByRole('button', { name: '继续', exact: true });
      if (await more.count()) { await more.click(); await page.waitForTimeout(700); continue; }
      const close = page.locator('button[aria-label="关闭"]:visible');
      if (await close.count()) { await close.first().click(); await page.waitForTimeout(600); continue; }
      break;
    }
    await waitUntil(async () => {
      const state = await readFacts(page);
      return !state.hasPrompt && !(await page.evaluate(() => !!document.querySelector('[inert]')));
    }, { timeout: 15000, label: 'native onboarding prompts to close and app root to become interactive' });
    await page.waitForTimeout(1200);
    const facts = await readFacts(page);
    debug('facts', JSON.stringify({ viewport: facts.viewport, language: facts.language, rail: facts.rail, parts: facts.parts }));
    assert.ok(facts.rail, 'real DSH 0.4 renderer mounted the self-drawn rail');
    assert.equal(facts.rail.ready, '1');
    assert.ok(facts.bodyAttrs.includes('data-dshst-ui'));
    assert.ok(facts.bodyAttrs.includes('data-dshst-timeline-pos'));
    for (const part of ['sidebar-root', 'panel-list', 'region-area', 'workspace-list', 'scroll-fade', 'foot-area', 'footer-actions', 'settings-area']) {
      assert.ok(facts.parts.includes(part), `0.4 host bridge tagged ${part}`);
    }
    assert.ok(facts.buttons.some((button) => button.id === 'home') && facts.buttons.some((button) => button.id === 'plugins') && facts.buttons.some((button) => button.cls.includes('dshst-railSettings')));
    assert.equal(facts.rail.rect.width, 40);
    assert.ok(facts.rail.rect.x >= 0 && facts.rail.rect.y >= 0 && facts.rail.rect.y + facts.rail.rect.height <= facts.viewport[1]);
    assert.equal(facts.state?.railStyle ?? 'native', 'native');
    assert.ok(infoLogs.some((line) => line.includes(`mounted ${pkg.version} slots=true`)), 'plugin client bundle mounted in real 0.4 renderer');

    // Quiet Instrument (0.5.10): computed styles on the actual DSH composer,
    // not only the sidebar-fixture mocks used by the fast browser smoke.
    const composer = await page.evaluate(() => {
      const card = document.querySelector('[data-composer-card]');
      if (!card) return null;
      const style = (selector) => getComputedStyle(card.querySelector(selector));
      const permission = style('[data-slot="conversation.input.permission"] button:first-of-type');
      const plus = style('button[aria-haspopup="listbox"]');
      const modelSelector = '[data-slot="conversation.input.model"] button[aria-haspopup="menu"]';
      const model = style(modelSelector);
      const modelLabelNode = card.querySelector(`${modelSelector} > span:first-of-type + span`);
      const modelLabel = getComputedStyle(modelLabelNode);
      const modelIcon = getComputedStyle(card.querySelector(`${modelSelector} > span:first-of-type > svg`));
      const send = style('button[aria-busy]:not([aria-haspopup]):not([data-slot^="conversation.input."] *)');
      const read = (computed) => ({
        height: computed.height, width: computed.width, radius: computed.borderRadius, border: computed.borderTopWidth,
        color: computed.color, background: computed.backgroundImage, shadow: computed.boxShadow,
        weight: computed.fontWeight, lineHeight: computed.lineHeight, gap: computed.columnGap, flex: computed.flex,
      });
      const permissionInk = style('[data-slot="conversation.input.permission"] button:first-of-type > span:first-child').color;
      return {
        permission: read(permission), permissionInk, plus: read(plus), model: read(model), send: read(send),
        modelLabel: { ...read(modelLabel), paddingLeft: modelLabel.paddingLeft, dot: getComputedStyle(modelLabelNode, '::before').content },
        modelIcon: { color: modelIcon.color, transition: modelIcon.transition },
      };
    });
    assert.ok(composer, 'real DSH 0.4 composer card is present');
    assert.equal(composer.permission.height, '30px');
    assert.equal(composer.permission.radius, '999px');
    assert.match(composer.permission.background, /linear-gradient/);
    assert.notEqual(composer.permission.shadow, 'none');
    assert.equal(composer.permissionInk, composer.plus.color, 'permission icon and plus share the same soft accent ink');
    assert.equal(composer.permission.background, composer.plus.background, 'permission and plus share the paper-tool sheen');
    assert.equal(composer.plus.width, '30px');
    assert.equal(composer.plus.height, '30px');
    assert.equal(composer.model.radius, '999px');
    assert.notEqual(composer.model.width, '32px');
    assert.match(composer.model.background, /linear-gradient/);
    assert.equal(composer.modelLabel.weight, '500');
    assert.equal(composer.modelLabel.lineHeight, '20px');
    assert.equal(composer.modelLabel.color, composer.model.color, 'real 0.4 model label keeps primary ink');
    assert.equal(composer.modelLabel.paddingLeft, '0px', 'real 0.4 model label is not styled as effort caption');
    assert.equal(composer.modelLabel.dot, 'none', 'real 0.4 model label has no effort separator');
    assert.equal(composer.model.gap, '4px');
    assert.equal(composer.model.flex, '0 0 auto');
    assert.notEqual(composer.modelIcon.color, composer.model.color, 'real 0.4 nested model icon takes accent ink');
    assert.match(composer.modelIcon.transition, /transform/);
    assert.equal(composer.send.width, '32px');
    assert.equal(composer.send.height, '32px');
    assert.equal(composer.send.radius, '50%');
    assert.match(composer.send.background, /linear-gradient/);
    assert.notEqual(composer.send.shadow, 'none');
    const modelControl = page.locator('[data-composer-card] [data-slot="conversation.input.model"] button[aria-haspopup="menu"]');
    await modelControl.click();
    await page.waitForSelector('[data-model-menu]', { state: 'visible', timeout: 8000 });
    const modelMenu = await page.locator('[data-model-menu]').evaluate((node) => {
      const computed = getComputedStyle(node);
      return { width: node.getBoundingClientRect().width, radius: computed.borderRadius, background: computed.backgroundColor, backgroundImage: computed.backgroundImage, paddingTop: computed.paddingTop };
    });
    assert.equal(modelMenu.width, 300, 'real 0.4 model menu uses the widened paper panel');
    assert.equal(modelMenu.radius, '16px');
    assert.equal(modelMenu.backgroundImage, 'none');
    assert.notEqual(modelMenu.background, 'rgba(0, 0, 0, 0)');
    assert.equal(modelMenu.paddingTop, '6px');
    await page.keyboard.press('Escape');
    await page.waitForSelector('[data-model-menu]', { state: 'detached', timeout: 8000 });

    const dsf = facts.viewport[2];
    const chromeMajor = chromeVersion.split('.')[0];
    const key = `${process.platform}-${process.arch}-dsh-${runtimeVersion}-web-chrome${chromeMajor}-dsf-${dsf}`;
    baselineDir = join(BASELINE_ROOT, key);
    if (UPDATE) {
      mkdirSync(baselineDir, { recursive: true });
      manifest = {
        schema: 1, key, hostVersion: runtimeVersion, hostSurface: 'official @deepseek-ai/dsh web profile in real Chrome', chromeVersion,
        pluginVersion: pkg.version, platform: process.platform, arch: process.arch, deviceScaleFactor: dsf,
        viewportCSS: [facts.viewport[0], facts.viewport[1]], language: facts.language,
        privacy: 'goldens are plugin-owned rail/settings regions only; native account/footer identity is excluded',
        images: [],
      };
    } else {
      assert.ok(existsSync(join(baselineDir, 'manifest.json')), `No DSH 0.4 baseline for ${key}; run npm run test:host:web:update on this host`);
      manifest = JSON.parse(readFileSync(join(baselineDir, 'manifest.json'), 'utf8'));
      assert.equal(manifest.key, key);
      assert.equal(manifest.pluginVersion, pkg.version, 'update DSH 0.4 baselines when the displayed plugin version changes');
      assert.equal(manifest.chromeVersion, chromeVersion, 'Chrome rendering version must match baseline');
      assert.deepEqual(manifest.viewportCSS, [facts.viewport[0], facts.viewport[1]]);
    }
    const sidebarRegion = { x: 0, y: 8, width: 320, height: Math.min(680, facts.viewport[1] - 130) };
    await takeShot(page, '01-native-light.png', sidebarRegion, dsf);

    // Optional layout service was not ready at first mount log; using the real
    // rail must still drive the native panel selection once the host is live.
    await page.locator('.dshst-rail [aria-label="插件"]').click();
    await page.waitForFunction(() => document.querySelector('.dshst-railBtn[data-dshst-id="plugins"]')?.classList.contains('is-active'), null, { timeout: 8000 });
    const pluginFacts = await readFacts(page);
    assert.equal(pluginFacts.buttons.find((button) => button.id === 'plugins').cls.includes('is-active'), true);
    assert.equal(pluginFacts.buttons.find((button) => button.id === 'home').cls.includes('is-active'), false);
    await page.locator('.dshst-rail [aria-label="对话"]').click();
    await page.waitForFunction(() => document.querySelector('.dshst-railBtn[data-dshst-id="home"]')?.classList.contains('is-active'), null, { timeout: 8000 });

    // New-host native context-menu contributions through ctx.contextMenus.
    await page.locator('[data-row-key^="workspace:"]').first().click({ button: 'right' });
    await page.waitForTimeout(900);
    const workspaceMenuText = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
    assert.ok(workspaceMenuText.includes('更改文件夹图标') && workspaceMenuText.includes('更改文件夹颜色'), '0.4 native workspace menu exposes both plugin contributions');
    await page.getByText('更改文件夹图标', { exact: false }).last().click();
    await page.waitForSelector('.dshst-picker[role="dialog"]', { state: 'visible', timeout: 8000 });
    assert.ok((await page.locator('.dshst-picker .dshst-pickerCell').count()) >= 300, 'real shared icon picker opens from 0.4 workspace menu');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.dshst-picker', { state: 'detached', timeout: 8000 });

    // Rail context menu and keyboard entry still work on the new host.
    await page.locator('.dshst-rail [aria-label="插件"]').click({ button: 'right' });
    await page.waitForSelector('.dshst-menu[role="menu"]', { state: 'visible', timeout: 8000 });
    const railMenuText = (await page.locator('.dshst-menu').innerText()).replace(/\s+/g, ' ');
    assert.ok(railMenuText.includes('更改图标') && railMenuText.includes('恢复默认'));
    await page.keyboard.press('ArrowDown');
    assert.match(await page.evaluate(() => document.activeElement?.textContent || ''), /更改图标颜色/);
    await page.keyboard.press('Escape');
    await page.waitForSelector('.dshst-menu', { state: 'detached', timeout: 8000 });

    // Native settings host hosts our page; switching Floating persists for real.
    await page.locator('.dshst-railSettings').click();
    await page.waitForSelector('.dshst-set', { state: 'visible', timeout: 12000 });
    await page.waitForTimeout(1100);
    const settingsFacts = await readFacts(page);
    assert.equal(settingsFacts.settingsVisible, true);
    assert.equal(settingsFacts.settingsTitle, 'sidebar-tuner');
    assert.match(settingsFacts.settingsSubtitle, new RegExp(pkg.version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const settingsRegion = await pluginSettingsRegion(page);
    debug('settings region', JSON.stringify(settingsRegion));
    await takeShot(page, '02-settings-light.png', settingsRegion, dsf);
    await page.getByRole('radio', { name: '悬浮条', exact: true }).click();
    await page.waitForFunction(() => {
      try { return JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state') || '{}').railStyle === 'floating'; } catch { return false; }
    }, null, { timeout: 10000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.dshst-set', { state: 'detached', timeout: 12000 });
    await page.waitForTimeout(900);
    const floatingFacts = await readFacts(page);
    assert.equal(floatingFacts.state.railStyle, 'floating');
    assert.equal(floatingFacts.rail.backdropFilter, 'none');
    assert.notEqual(floatingFacts.rail.boxShadow, 'none');
    assert.equal(floatingFacts.rail.rect.width, facts.rail.rect.width);
    await takeShot(page, '03-floating-light.png', sidebarRegion, dsf);

    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
    await page.waitForFunction(() => document.body.hasAttribute('data-ds-dark-theme'), null, { timeout: 10000 });
    await page.waitForTimeout(700);
    const darkFacts = await readFacts(page);
    assert.ok(darkFacts.bodyAttrs.includes('data-ds-dark-theme'));
    assert.notEqual(darkFacts.rail.backgroundColor, floatingFacts.rail.backgroundColor);
    await takeShot(page, '04-floating-dark.png', sidebarRegion, dsf);

    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
    await page.waitForTimeout(400);
    const gear = page.locator('.dshst-railSettings');
    await gear.hover();
    await page.waitForTimeout(230);
    const normalGlyph = await gear.locator('svg').evaluate((node) => ({ transform: getComputedStyle(node).transform }));
    assert.notEqual(normalGlyph.transform, 'none', '0.4 real renderer animates hovered rail glyph');
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.waitForTimeout(260);
    const reducedGlyph = await gear.locator('svg').evaluate((node) => ({ transform: getComputedStyle(node).transform, duration: getComputedStyle(node).transitionDuration, animation: getComputedStyle(node).animationName }));
    assert.equal(reducedGlyph.transform, 'none');
    assert.match(reducedGlyph.duration, /^0s/);
    assert.equal(reducedGlyph.animation, 'none');
    await page.mouse.move(900, 300);

    assert.deepEqual(pageErrors.filter((line) => /dshst|sidebar-tuner/i.test(line)), [], 'no plugin pageerror in real 0.4 renderer');
    assert.deepEqual(consoleErrors.filter((line) => /dshst|sidebar-tuner/i.test(line)), [], 'no plugin console.error in real 0.4 renderer');
    assert.ok(infoLogs.some((line) => line.includes(`mounted ${pkg.version}`)), 'plugin logged its mount once');
    if (!UPDATE) for (const item of manifest.images) verifyShot(item.name);
    if (UPDATE) {
      manifest.images.sort((a, b) => a.name.localeCompare(b.name));
      manifest.env = { colorSchemes: ['light', 'dark'], reducedMotionChecked: true, layoutServiceUsed: true, workspaceMenuContributionsChecked: true };
      writeFileSync(join(baselineDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    }

    const outcome = UPDATE ? 'baselines updated' : failures.length ? 'FAILED' : 'passed';
    console.log(`Real DSH ${runtimeVersion} web-host smoke: ${outcome} — ${facts.viewport[0]}x${facts.viewport[1]} CSS @${dsf}x, Chrome ${chromeVersion}, plugin ${pkg.version}`);
    console.log(`  runtime: official @deepseek-ai/dsh ${runtimeVersion} CLI + dedicated guest web profile; real Chrome over authenticated loopback`);
    console.log(`  bridge: 0.4 sidebar DOM tagged (${['sidebar-root', 'panel-list', 'region-area', 'workspace-list'].join(', ')}…)`);
    console.log('  composer: Quiet Instrument computed styles on the real 0.4 permission/plus/model/send controls and 300px model menu verified');
    console.log('  layout: clicking self-drawn rail switches the real 0.4 native panel; home restores');
    console.log('  menus: 0.4 native workspace context menu exposes both plugin entries and opens the shared picker; rail menu keyboard works');
    console.log('  settings/themes/motion: native settings host, Floating persistence, light/dark tokens, hover/reduced-motion verified');
    if (UPDATE) for (const item of manifest.images) console.log(`  golden ${item.name}: ${item.width}x${item.height} sha256(RGBA) ${item.sha256RGBA.slice(0, 16)}…`);
    else for (const report of reports) console.log(`  pixel ${report.name}: ${report.identical ? 'identical' : `DIFF ${report.diffPixels}px`} (${report.baseline.width}x${report.baseline.height})`);
    if (consoleErrors.length) console.log(`  host console errors observed (non-plugin, informational): ${consoleErrors.length}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    await stopHost(host);
    if (failures.length) {
      console.log('Real DSH 0.4 host pixel mismatches:');
      for (const failure of failures) console.log(`  ${failure.name}: ${JSON.stringify(failure.report)}; actual/diff under ${failure.artifactBase}`);
    }
    const keep = KEEP || failures.length > 0;
    if (keep) console.log(`Owned DSH 0.4 temp retained: ${tempRoot}`);
    else {
      try { rmSync(tempRoot, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch (error) { console.warn(`Could not remove owned temp ${tempRoot}: ${error.message}`); }
    }
    if (failures.length) process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('Real DSH 0.4 web-host smoke failed:', error.message);
  if (DEBUG && tempRoot) console.error(`Owned temp: ${tempRoot} (DSH_040_KEEP_TMP=1 retains on setup errors)`);
  process.exitCode = 1;
});
