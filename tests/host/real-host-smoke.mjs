/**
 * Real-host visual smoke for dsh-sidebar-tuner.
 *
 * Unlike tests/browser/*, this launches the installed DeepSeek Harness
 * Electron application against a dedicated, persistent DSH_HOME + Chromium
 * user-data directory owned by the smoke test. That directory survives runs,
 * so its login/session and first-run setup are done only once instead of
 * requiring a fresh sign-in on every regression. Each run replaces only the
 * packed plugin under test, clears the plugin's own localStorage state, then
 * drives the real renderer over its loopback DevTools endpoint.
 *
 * Nothing here reads or writes the user's desktop profile. The dedicated
 * profile defaults to E:/AI/cache/dsh-sidebar-tuner-host-profile (override
 * with DSH_HOST_PROFILE_DIR); only ephemeral pack/log artifacts live under a
 * temp root removed on success (or retained locally on failure).
 *
 * Usage:
 *   npm run test:host           # build, pack, run real host, verify goldens
 *   npm run test:host:update    # intentionally rewrite goldens for this host
 *
 * Environment:
 *   DSH_HOST_EXE   path to "DeepSeek Harness.exe" (defaults to DSH_NODE_EXECUTABLE
 *                  when that points at the desktop exe, or the local install)
 *   DSH_HOST_PROFILE_DIR  persistent dedicated profile root
 *   DSH_HOST_TMP   parent for ephemeral pack/log artifacts
 *   DSH_HOST_KEEP_TMP=1 keep the temp directory even on success
 *   DSH_HOST_UPDATE=1 same as --update
 */
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync, copyFileSync,
} from 'node:fs';
import { tmpdir, homedir } from 'node:os';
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
const UPDATE = process.argv.includes('--update') || process.env.DSH_HOST_UPDATE === '1';
const KEEP = process.env.DSH_HOST_KEEP_TMP === '1';
const DEBUG = process.env.DSH_HOST_DEBUG === '1';
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
const delay = (ms) => new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
const stamp = () => `${((performance.now() - started) / 1000).toFixed(1)}s`;
const debug = (...args) => { if (DEBUG) console.log('[host +' + stamp() + ']', ...args); };
const started = performance.now();

function findHostExe() {
  const candidates = [
    process.env.DSH_HOST_EXE,
    process.env.DSH_NODE_EXECUTABLE,
    join(process.env.DSH_INSTALL_DIR || '', '..', '..', '..', 'DeepSeek Harness.exe'),
    'D:/Develop/DSH/DeepSeek Harness.exe',
  ].filter(Boolean).map((item) => resolve(item));
  const found = candidates.find((item) => /DeepSeek Harness\.exe$/i.test(basename(item)) && existsSync(item));
  if (!found) throw new Error('Real-host smoke needs the installed DSH desktop exe. Set DSH_HOST_EXE.');
  return found;
}

const HOST_EXE = findHostExe();
const HOST_DIR = dirname(HOST_EXE);
const PNPM_MJS = process.env.DSH_HOST_PNPM || join(HOST_DIR, 'resources', 'runtime', 'primary-runtime', 'dependencies', 'pnpm', 'bin', 'pnpm.mjs');
const APP_PACKAGE = join(HOST_DIR, 'resources', 'app', 'package.json');
const hostVersion = existsSync(APP_PACKAGE) ? JSON.parse(readFileSync(APP_PACKAGE, 'utf8')).version : 'unknown';
const hostBuild = existsSync(APP_PACKAGE) ? JSON.parse(readFileSync(APP_PACKAGE, 'utf8')).dshBuildCommit || 'unknown' : 'unknown';

function tempParent() {
  if (process.env.DSH_HOST_TMP) return process.env.DSH_HOST_TMP;
  const eCache = 'E:/AI/cache/temp';
  if (existsSync(eCache)) return eCache;
  return tmpdir();
}

function profileRoot() {
  if (process.env.DSH_HOST_PROFILE_DIR) return resolve(process.env.DSH_HOST_PROFILE_DIR);
  if (existsSync('E:/AI/cache')) return 'E:/AI/cache/dsh-sidebar-tuner-host-profile';
  return join(homedir(), '.cache', 'dsh-sidebar-tuner-host-profile');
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

function launchHost({ home, userData, port, phase }) {
  const env = { ...process.env, DSH_HOME: home };
  delete env.ELECTRON_RUN_AS_NODE;
  const child = spawn(HOST_EXE, [
    `--user-data-dir=${userData}`,
    `--remote-debugging-port=${port}`,
    '--remote-allow-origins=*',
  ], { env, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: false });
  const session = { child, port, phase, stdout: '', stderr: '', exited: false };
  child.stdout.on('data', (chunk) => { if (session.stdout.length < 250000) session.stdout += chunk.toString('utf8'); });
  child.stderr.on('data', (chunk) => { if (session.stderr.length < 250000) session.stderr += chunk.toString('utf8'); });
  child.once('exit', () => { session.exited = true; });
  debug('launched', phase, 'pid=' + child.pid, 'port=' + port);
  return session;
}

function cleanLogs(session) {
  return (session.stdout + '\n' + session.stderr).replace(/token=[A-Za-z0-9_.-]+/gi, 'token=REDACTED').slice(-4000);
}

async function stopHost(session) {
  if (!session) return;
  if (!session.exited) {
    spawnSync('taskkill.exe', ['/PID', String(session.child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
    await Promise.race([once(session.child, 'exit'), delay(6000)]);
  }
  debug('stopped', session.phase, 'exit=' + session.child.exitCode);
}

async function waitForHostEndpoint(port, timeout = 50000) {
  return waitUntil(async () => {
    const response = await fetch(`http://127.0.0.1:${port}/json/list`);
    if (!response.ok) return false;
    const targets = await response.json();
    return targets.some((target) => target.type === 'page' && String(target.url).startsWith('dsh-app://'));
  }, { timeout, label: 'real DSH renderer CDP endpoint' });
}

async function connectHost(port, timeout = 50000) {
  await waitForHostEndpoint(port, timeout);
  return waitUntil(async () => {
    try {
      const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`, { timeout: 5000 });
      const page = browser.contexts().flatMap((context) => context.pages()).find((candidate) => candidate.url().startsWith('dsh-app://app'));
      if (!page) { await browser.close().catch(() => {}); return false; }
      return { browser, page };
    } catch { return false; }
  }, { timeout, interval: 400, label: 'Playwright connect to real DSH' });
}

function packPlugin(root) {
  if (process.env.DSH_HOST_TGZ) return resolve(process.env.DSH_HOST_TGZ);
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
    const detail = result.error ? result.error.message : cleanLogs({ stdout: result.stdout || '', stderr: result.stderr || '' });
    throw new Error(`npm pack failed: ${detail}`);
  }
  // npm 11 and earlier return an array for one package; npm 12 returns an
  // object keyed by package name. Accept both shapes (and tolerate leading
  // log lines by falling back to the first JSON array/object in stdout).
  let parsed;
  try {
    parsed = JSON.parse(result.stdout.trim());
  } catch {
    const objectStart = result.stdout.indexOf('{');
    const arrayStart = result.stdout.indexOf('[');
    const start = arrayStart >= 0 && (objectStart < 0 || arrayStart < objectStart) ? arrayStart : objectStart;
    parsed = JSON.parse(result.stdout.slice(start));
  }
  const packed = Array.isArray(parsed) ? parsed[0] : (parsed[pkg.name] || Object.values(parsed)[0]);
  if (!packed || typeof packed.filename !== 'string') throw new Error('npm pack did not return a package filename');
  const file = join(packDir, packed.filename);
  if (!existsSync(file)) throw new Error(`npm pack did not produce ${packed.filename}`);
  debug('packed', packed.filename, packed.size, 'bytes', packed.files.length, 'files');
  return file;
}

function installPlugin(profile, tgz, persistentRoot) {
  if (!existsSync(PNPM_MJS)) throw new Error(`pnpm entry not found: ${PNPM_MJS}; set DSH_HOST_PNPM`);
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const pnpmArgs = [`--dir=${profile}`, '--config.minimum-release-age=0', `--store-dir=${join(persistentRoot, 'pnpm-store')}`, '--reporter=append-only'];
  const profilePkgPath = join(profile, 'package.json');
  const before = JSON.parse(readFileSync(profilePkgPath, 'utf8'));
  // Same-version plugin builds change client.js without changing version text.
  // Remove the previous package first so pnpm cannot reuse a stale local tgz.
  if (before.dependencies?.['dsh-sidebar-tuner']) {
    const removed = spawnSync(process.execPath, [PNPM_MJS, ...pnpmArgs, 'remove', 'dsh-sidebar-tuner'], { cwd: persistentRoot, encoding: 'utf8', env });
    if (removed.status !== 0) throw new Error(`isolated profile package cleanup failed: ${cleanLogs({ stdout: removed.stdout || '', stderr: removed.stderr || '' })}`);
  }
  const result = spawnSync(process.execPath, [PNPM_MJS, ...pnpmArgs, 'add', tgz, '--save-exact'], { cwd: persistentRoot, encoding: 'utf8', env });
  if (result.status !== 0) throw new Error(`isolated profile install failed: ${cleanLogs({ stdout: result.stdout || '', stderr: result.stderr || '' })}`);
  const profilePkg = JSON.parse(readFileSync(profilePkgPath, 'utf8'));
  if (!profilePkg.dsh?.profile?.bundles) throw new Error('isolated desktop profile manifest missing dsh.profile.bundles');
  if (!profilePkg.dsh.profile.bundles.includes('dsh-sidebar-tuner')) profilePkg.dsh.profile.bundles.push('dsh-sidebar-tuner');
  writeFileSync(profilePkgPath, JSON.stringify(profilePkg, null, 2) + '\n', 'utf8');
  const installed = JSON.parse(readFileSync(join(profile, 'node_modules', 'dsh-sidebar-tuner', 'package.json'), 'utf8'));
  assert.equal(installed.version, pkg.version, 'isolated profile installed the packed version under test');
  const installedClient = createHash('sha256').update(readFileSync(join(profile, 'node_modules', 'dsh-sidebar-tuner', 'client.js'))).digest('hex');
  const builtClient = createHash('sha256').update(readFileSync(join(ROOT, 'client.js'))).digest('hex');
  assert.equal(installedClient, builtClient, 'isolated profile runs the exact client.js build under test');
  debug('installed packed plugin', installed.version);
}

/**
 * Keep only the plugin-owned visual region of a real guest render. Cropping
 * excludes the native account/footer strip (which can contain local identity
 * and login-dependent chrome) while preserving actual host pixels around the
 * rail or the plugin settings page. Coordinates are CSS pixels.
 */
function cropGuestRender(png, region, deviceScaleFactor) {
  const img = decodePng(png);
  const left = Math.max(0, Math.round(region.x * deviceScaleFactor));
  const top = Math.max(0, Math.round(region.y * deviceScaleFactor));
  const right = Math.min(img.width, Math.round((region.x + region.width) * deviceScaleFactor));
  const bottom = Math.min(img.height, Math.round((region.y + region.height) * deviceScaleFactor));
  if (right - left < 1 || bottom - top < 1) throw new Error('empty real-host screenshot region');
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

async function readHostFacts(page) {
  return page.evaluate(() => {
    const rail = document.querySelector('.dshst-rail');
    if (!rail) return { rail: null, viewport: [innerWidth, innerHeight, devicePixelRatio], language: navigator.language, platform: navigator.platform };
    const buttons = [...rail.querySelectorAll('.dshst-railBtn')];
    const rect = rail.getBoundingClientRect();
    const style = getComputedStyle(rail);
    let state = null;
    try { state = JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state') || 'null'); } catch { /* not persisted yet */ }
    return {
      viewport: [innerWidth, innerHeight, devicePixelRatio],
      language: navigator.language,
      platform: navigator.platform,
      bodyAttrs: [...document.body.attributes].map((attr) => attr.name),
      bodyTextStart: document.body.innerText.slice(0, 280),
      rail: {
        ready: rail.getAttribute('data-dshst-ready'),
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        backgroundColor: style.backgroundColor,
        backdropFilter: style.backdropFilter,
        borderRadius: style.borderRadius,
        boxShadow: style.boxShadow,
      },
      buttons: buttons.map((button) => ({ id: button.getAttribute('data-dshst-id'), cls: button.className, label: button.getAttribute('aria-label') })),
      state,
      settingsVisible: !!document.querySelector('.dshst-set'),
      settingsTitle: document.querySelector('.dshst-setTitle')?.textContent || null,
      settingsSubtitle: document.querySelector('.dshst-setSub')?.textContent || null,
    };
  });
}

const reports = [];
const failures = [];
const actualShots = new Map();
let activeBrowser = null;
let activeHost = null;
let shotCdp = null;
let tempRoot = null;
let baselineDir = null;
let manifestPath = null;
let manifest = null;

async function takeShot(page, name, region, deviceScaleFactor) {
  // Park the pointer on neutral content so no rail button hover/tooltip leaks
  // into the guest render. Capture the real compositor through CDP directly:
  // Playwright's screenshot wrapper can stall while waiting for fonts/stable
  // animations when the native settings host is visible, while the same
  // frame from Page.captureScreenshot returns immediately.
  await page.mouse.move(980, 330);
  await page.waitForTimeout(180);
  if (!shotCdp) shotCdp = await page.context().newCDPSession(page);
  const { data } = await shotCdp.send('Page.captureScreenshot', { format: 'png', fromSurface: true, captureBeyondViewport: false });
  const raw = Buffer.from(data, 'base64');
  const clean = cropGuestRender(raw, region, deviceScaleFactor);
  actualShots.set(name, clean);
  debug('captured', name, `${clean.width}x${clean.height}`, clean.png.length, 'bytes');
  if (UPDATE) {
    writeFileSync(join(baselineDir, name), clean.png);
    const entry = {
      name,
      sha256RGBA: createHash('sha256').update(decodePng(clean.png).data).digest('hex'),
      width: clean.width,
      height: clean.height,
      region: clean.region,
    };
    manifest.images = [...(manifest.images || []).filter((item) => item.name !== name), entry].sort((a, b) => a.name.localeCompare(b.name));
    debug('updated golden', name);
  }
}

function verifyShot(name) {
  const actual = actualShots.get(name);
  const path = join(baselineDir, name);
  if (!existsSync(path)) throw new Error(`missing golden ${name}; create baselines explicitly with npm run test:host:update`);
  const report = comparePngs(readFileSync(path), actual.png);
  if (!report.identical) {
    const artifactBase = join(tempRoot, 'host-artifacts', name.replace(/\.png$/, ''));
    mkdirSync(dirname(artifactBase), { recursive: true });
    writeFileSync(artifactBase + '-actual.png', actual.png);
    if (report.dimensions) writeFileSync(artifactBase + '-diff.png', diffPng(readFileSync(path), actual.png));
    failures.push({ name, report, artifactBase });
  }
  reports.push({ name, ...report });
}

async function main() {
  assert.ok(existsSync(PNPM_MJS), `bundled pnpm entry missing: ${PNPM_MJS}`);
  const parent = tempParent();
  mkdirSync(parent, { recursive: true });
  tempRoot = mkdtempSync(join(parent, 'dshst-realhost-'));
  const persistentRoot = profileRoot();
  const home = join(persistentRoot, 'harness-home');
  const userData = join(persistentRoot, 'electron-userdata');
  const warmedMarker = join(persistentRoot, 'smoke-first-run-complete.json');
  mkdirSync(home, { recursive: true });
  mkdirSync(userData, { recursive: true });
  debug('owned temp root', tempRoot);
  debug('persistent dedicated profile', persistentRoot);
  debug('host exe', HOST_EXE, 'version', hostVersion);
  let pageErrors = [];
  let consoleErrors = [];

  try {
    // 1) Only the very first run initializes the dedicated persistent profile.
    let port = await freeLoopbackPort();
    const profile = join(home, 'profiles', 'desktop');
    if (!existsSync(join(profile, 'package.json'))) {
      activeHost = launchHost({ home, userData, port, phase: 'init' });
      await waitUntil(() => existsSync(join(profile, 'package.json')), { timeout: 50000, label: 'fresh dedicated desktop profile' });
      await waitForHostEndpoint(port);
      await stopHost(activeHost); activeHost = null;
    }

    // 2) Replace only the plugin package in the owned profile with this build.
    // Login/session data and Electron user-data stay untouched across runs.
    const stagedTgz = join(persistentRoot, 'plugin-under-test.tgz');
    copyFileSync(packPlugin(tempRoot), stagedTgz);
    installPlugin(profile, stagedTgz, persistentRoot);

    // 3) Warm once for first-run welcome/onboarding. Later runs reuse the
    // persistent profile and skip init + warm entirely (one launch per run).
    if (!existsSync(warmedMarker)) {
      port = await freeLoopbackPort();
      activeHost = launchHost({ home, userData, port, phase: 'warm' });
      let connected = await connectHost(port);
      activeBrowser = connected.browser;
      await connected.page.waitForSelector('.dshst-rail[data-dshst-ready="1"]', { timeout: 80000 });
      debug('first-run warm real host mounted plugin');
      await waitUntil(async () => {
        if (activeHost.exited) throw new Error('warm host exited: ' + cleanLogs(activeHost));
        return connected.page.evaluate(() => {
          const text = document.body.innerText;
          return !text.includes('欢迎使用 DeepSeek Harness') && !text.includes('开始设置');
        });
      }, { timeout: 110000, interval: 500, label: 'first-run welcome animation to finish' });
      debug('first-run onboarding finished; reusing this dedicated profile from now on');
      await connected.page.waitForTimeout(2500);
      await activeBrowser.close().catch(() => {}); activeBrowser = null;
      await stopHost(activeHost); activeHost = null;
      writeFileSync(warmedMarker, JSON.stringify({ schema: 1, note: 'Dedicated smoke profile initialized. Reused across runs; contains no repository secrets.' }, null, 2) + '\n', 'utf8');
    }

    // 4) Clean measured start from the now-initialized isolated profile.
    port = await freeLoopbackPort();
    activeHost = launchHost({ home, userData, port, phase: 'measure' });
    let connected = await connectHost(port);
    activeBrowser = connected.browser;
    const page = connected.page;
    page.setDefaultTimeout(45000);
    page.on('pageerror', (error) => pageErrors.push(String(error.message || error).replace(/token=[A-Za-z0-9_.-]+/gi, 'token=REDACTED').slice(0, 500)));
    page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text().replace(/token=[A-Za-z0-9_.-]+/gi, 'token=REDACTED').slice(0, 500)); });
    await page.waitForSelector('.dshst-rail[data-dshst-ready="1"]', { timeout: 80000 });
    await page.waitForFunction(() => document.querySelectorAll('.dshst-railBtn').length >= 3, null, { timeout: 30000 });
    // Clear only the plugin's preferences so every run starts from native
    // defaults even if the previous run switched to Floating. Renderer reload
    // keeps the dedicated profile's authenticated host session intact.
    await page.evaluate(() => localStorage.removeItem('dsh-sidebar-tuner:state'));
    // Seasonal Easter egg is real-clock only; suppress its once-per-season
    // marker in deterministic pixel runs at any date. Manual testing still
    // sees it normally in a fresh profile.
    await page.evaluate(() => {
      const now = new Date();
      const year = now.getMonth() === 0 && now.getDate() <= 3 ? now.getFullYear() : now.getFullYear() + 1;
      localStorage.setItem('dsh-sidebar-tuner:newyear-seen', String(year));
    });
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForSelector('.dshst-rail[data-dshst-ready="1"]', { timeout: 45000 });
    await page.waitForFunction(() => document.querySelectorAll('.dshst-railBtn').length >= 3, null, { timeout: 30000 });
    await page.evaluate(() => document.fonts.ready);
    debug('plugin state reset; ready for measured light run');

    // The first-run tour can still be finishing on a cold start. Escape closes
    // any transient native settings dialog; onboarding itself must be absent.
    const warmCompleted = await waitUntil(() => page.evaluate(() => !document.body.innerText.includes('欢迎使用 DeepSeek Harness') && !document.body.innerText.includes('开始设置')), { timeout: 45000, interval: 500, label: 'measured start without welcome overlay' });
    assert.equal(warmCompleted, true);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (!(await page.locator('.dshst-set').count())) break;
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    }
    // Close the native right-hand helper drawer if first-run left it open.
    const collapseRight = page.locator('button[aria-label="收起右侧边栏"]:visible');
    if (await collapseRight.count()) {
      await collapseRight.first().click({ timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
    await page.waitForTimeout(500);
    await page.mouse.move(980, 330);

    const facts = await readHostFacts(page);
    debug('measure facts', JSON.stringify({ viewport: facts.viewport, language: facts.language, rail: facts.rail, state: facts.state && { railStyle: facts.state.railStyle, enabled: facts.state.enabled, listScale: facts.state.listScale } }));
    assert.ok(facts.rail, 'real host mounted the self-drawn rail');
    assert.equal(facts.rail.ready, '1');
    assert.ok(facts.bodyAttrs.includes('data-dshst-ui'), 'body carries DSHST_SKIN');
    assert.ok(facts.bodyAttrs.includes('data-dshst-timeline-pos'), 'timeline position is published on body');
    assert.ok(facts.buttons.some((button) => button.cls.includes('dshst-railSettings')), 'settings gear comes from the real client plugin');
    assert.ok(facts.buttons.some((button) => button.id === 'home') && facts.buttons.some((button) => button.id === 'plugins'), 'real host slot entries replaced the rail icons');
    assert.ok(facts.rail.rect.width >= 36 && facts.rail.rect.width <= 48, 'comfortable rail width from the live layout');
    assert.ok(facts.rail.rect.x >= 0 && facts.rail.rect.y >= 0 && facts.rail.rect.y + facts.rail.rect.height <= facts.viewport[1], 'rail is inside the real viewport');
    assert.equal(facts.state?.enabled ?? true, true);
    assert.equal(facts.state?.railStyle ?? 'native', 'native', 'fresh profile starts with native rail style');
    assert.equal(facts.settingsVisible, false);
    assert.equal(await page.title(), 'DeepSeek Harness');

    const deviceScaleFactor = facts.viewport[2];
    const key = `${process.platform}-${process.arch}-dsh-${hostVersion}-dsf-${deviceScaleFactor}`;
    baselineDir = join(BASELINE_ROOT, key);
    manifestPath = join(baselineDir, 'manifest.json');
    if (UPDATE) {
      mkdirSync(baselineDir, { recursive: true });
      manifest = {
        schema: 1, key, hostVersion, hostBuild, pluginVersion: pkg.version,
        platform: process.platform, arch: process.arch, deviceScaleFactor,
        viewportCSS: [facts.viewport[0], facts.viewport[1]], language: facts.language,
        privacy: 'goldens are plugin-owned rail/settings regions only; native account/footer identity is excluded',
        images: [],
      };
    } else {
      if (!existsSync(manifestPath)) throw new Error(`No real-host baseline for ${key}. On this machine run: npm run test:host:update`);
      manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      assert.equal(manifest.key, key, 'baseline host key');
      assert.equal(manifest.pluginVersion, pkg.version, 'update real-host baselines when the displayed plugin version changes');
      assert.equal(manifest.hostVersion, hostVersion);
      assert.deepEqual(manifest.viewportCSS, [facts.viewport[0], facts.viewport[1]], 'real-host viewport must match baseline');
    }

    // The same real-host rail window in light/dark. The region includes the
    // actual native sidebar pixels around our rail, but stops above the
    // account footer so login identity never enters a stored golden.
    const sidebarRegion = { x: 0, y: 60, width: 320, height: Math.min(662, facts.viewport[1] - 160) };

    // A. Default native rail over the real light workspace/session tree.
    await takeShot(page, '01-native-light.png', sidebarRegion, deviceScaleFactor);

    // B. Settings entry is DSH's real native settings host, hosting our page.
    await page.locator('.dshst-railSettings').click();
    await page.waitForSelector('.dshst-set', { state: 'visible', timeout: 15000 });
    // Let the native settings dialog finish its opacity/scale entrance before
    // asking Chromium for a compositor frame (capturing mid-transition while
    // Electron is under software GPU scheduling can stall the readback).
    await page.waitForTimeout(1200);
    const settings = await readHostFacts(page);
    assert.equal(settings.settingsVisible, true);
    assert.equal(settings.settingsTitle, 'sidebar-tuner');
    assert.match(settings.settingsSubtitle, new RegExp(pkg.version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    const settingsRegion = await pluginSettingsRegion(page);
    debug('settings region', JSON.stringify(settingsRegion));
    await takeShot(page, '02-settings-light.png', settingsRegion, deviceScaleFactor);

    // C. Drive the real radio, wait for persisted state, then close native settings.
    const floatingRadio = page.getByRole('radio', { name: '悬浮条', exact: true });
    await floatingRadio.click();
    await page.waitForFunction(() => {
      try { return JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state') || '{}').railStyle === 'floating'; } catch { return false; }
    }, null, { timeout: 10000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.dshst-set', { state: 'detached', timeout: 15000 });
    await page.waitForTimeout(900);
    const floatingFacts = await readHostFacts(page);
    assert.equal(floatingFacts.state.railStyle, 'floating');
    assert.equal(floatingFacts.rail.backdropFilter, 'none', 'Floating glass uses gradients/shadows without backdrop blur');
    assert.notEqual(floatingFacts.rail.boxShadow, 'none', 'floating rail has its real elevation shadow');
    assert.equal(floatingFacts.rail.rect.width, facts.rail.rect.width, 'skin change keeps the comfortable width');
    assert.equal(floatingFacts.settingsVisible, false);
    await takeShot(page, '03-floating-light.png', sidebarRegion, deviceScaleFactor);

    // D. Real host dark theme tokens (host flips data-ds-dark-theme/media).
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'no-preference' });
    await page.waitForFunction(() => document.body.hasAttribute('data-ds-dark-theme'), null, { timeout: 10000 });
    await page.waitForTimeout(700);
    const darkFacts = await readHostFacts(page);
    assert.ok(darkFacts.bodyAttrs.includes('data-ds-dark-theme'), 'dark emulation reaches the real host token layer');
    assert.notEqual(darkFacts.rail.backgroundColor, floatingFacts.rail.backgroundColor, 'rail glass follows the host dark token');
    await takeShot(page, '04-floating-dark.png', sidebarRegion, deviceScaleFactor);

    // D2. DSH 0.4-rc.1 regression: collapsing the native sidebar must not let
    // its transient zero-width scroll rect overwrite the Floating anchor. The
    // collapsed pill keeps the expanded left/upper anchors, and dragging far
    // upward clamps back to that anchor instead of escaping to the window top.
    const expandedAnchor = (await readHostFacts(page)).rail.rect;
    const nativeCollapse = page.locator('button[aria-label="收起侧边栏"]:visible');
    assert.equal(await nativeCollapse.count(), 1, 'native RC1 sidebar exposes its collapse button');
    await nativeCollapse.click();
    await page.waitForSelector('.dshst-rail.dshst-rail--floating .dshst-railFold', { timeout: 12000 });
    await page.waitForTimeout(800);
    const collapsedFloating = await readHostFacts(page);
    assert.ok(collapsedFloating.rail.rect.x > 0, 'collapsed floating rail keeps a left gap');
    assert.ok(Math.abs(collapsedFloating.rail.rect.x - expandedAnchor.x) <= 1, 'collapsed floating rail keeps its expanded left anchor');
    assert.ok(Math.abs(collapsedFloating.rail.rect.y - expandedAnchor.y) <= 1, 'collapsed floating rail keeps its expanded top anchor');
    assert.equal(collapsedFloating.state.floatingOffset, 0);

    const collapsedGrip = page.locator('.dshst-railGrip');
    const gripDownBox = await collapsedGrip.boundingBox();
    const gripX = gripDownBox.x + gripDownBox.width / 2;
    const gripY = gripDownBox.y + gripDownBox.height / 2;
    await page.mouse.move(gripX, gripY);
    await page.mouse.down();
    await page.mouse.move(gripX, gripY + 72, { steps: 8 });
    await page.waitForTimeout(180);
    const previewDown = await readHostFacts(page);
    if (DEBUG) {
      const hit = await page.evaluate(({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        const rail = document.querySelector('.dshst-rail');
        const grip = document.querySelector('.dshst-railGrip');
        return {
          hit: el ? { tag: el.tagName, id: el.id, cls: String(el.className).slice(0, 120), text: (el.innerText || '').slice(0, 40) } : null,
          rail: rail ? { rect: rail.getBoundingClientRect().toJSON(), z: getComputedStyle(rail).zIndex, position: getComputedStyle(rail).position, pointerEvents: getComputedStyle(rail).pointerEvents } : null,
          grip: grip ? { rect: grip.getBoundingClientRect().toJSON(), z: getComputedStyle(grip).zIndex, pointerEvents: getComputedStyle(grip).pointerEvents } : null,
          active: document.activeElement ? { tag: document.activeElement.tagName, cls: String(document.activeElement.className).slice(0, 80) } : null,
        };
      }, { x: gripX, y: gripY + 36 });
      debug('drag probe', JSON.stringify({ expandedAnchor, gripDownBox, previewRect: previewDown.rail && previewDown.rail.rect, previewState: previewDown.state, hit }));
    }
    assert.ok(previewDown.rail.rect.y > expandedAnchor.y + 40, 'collapsed Floating rail still drags downward in RC1');
    await page.mouse.up();
    await waitUntil(() => page.evaluate(() => {
      try { const value = JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state') || '{}').floatingOffset; return typeof value === 'number' && value >= 48; } catch { return false; }
    }), { timeout: 8000, label: 'collapsed Floating drag offset to persist' });
    await page.waitForTimeout(180);
    const afterDown = await readHostFacts(page);
    assert.ok(afterDown.rail.rect.y > expandedAnchor.y + 40, 'persisted collapsed drag moves the pill');

    const gripUpBox = await collapsedGrip.boundingBox();
    const upX = gripUpBox.x + gripUpBox.width / 2;
    const upY = gripUpBox.y + gripUpBox.height / 2;
    await page.mouse.move(upX, upY);
    await page.mouse.down();
    await page.mouse.move(upX, 1, { steps: 12 });
    await page.waitForTimeout(180);
    const previewUp = await readHostFacts(page);
    assert.ok(Math.abs(previewUp.rail.rect.y - expandedAnchor.y) <= 1, 'collapsed drag clamps at the expanded upper anchor, not the window top');
    assert.equal(previewUp.state.floatingOffset, afterDown.state.floatingOffset, 'preview clamp does not commit the pointer preview early');
    await page.mouse.up();
    await waitUntil(() => page.evaluate(() => {
      try { return JSON.parse(localStorage.getItem('dsh-sidebar-tuner:state') || '{}').floatingOffset === 0; } catch { return false; }
    }), { timeout: 8000, label: 'collapsed Floating upward drag to commit at anchor' });
    await page.waitForTimeout(220);
    const afterUp = await readHostFacts(page);
    assert.ok(Math.abs(afterUp.rail.rect.x - expandedAnchor.x) <= 1 && Math.abs(afterUp.rail.rect.y - expandedAnchor.y) <= 1, 'collapsed Floating rail returns to its expanded anchor');

    const nativeExpand = page.locator('button[aria-label="打开侧边栏"]:visible');
    assert.equal(await nativeExpand.count(), 1, 'native RC1 sidebar exposes its expand button');
    await nativeExpand.click();
    await page.waitForFunction(() => !document.querySelector('.dshst-rail.dshst-rail--floating .dshst-railFold'), null, { timeout: 12000 });
    await page.waitForTimeout(700);
    const expandedAgain = (await readHostFacts(page)).rail.rect;
    assert.ok(Math.abs(expandedAgain.x - expandedAnchor.x) <= 1 && Math.abs(expandedAgain.y - expandedAnchor.y) <= 1, 'expanding restores the original floating anchor');

    // E. Reduced motion in the actual Electron renderer, not a fixture.
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
    await page.waitForTimeout(400);
    const gear = page.locator('.dshst-railSettings');
    await gear.hover();
    await page.waitForTimeout(230);
    const normalGlyph = await gear.locator('svg').evaluate((node) => ({ transform: getComputedStyle(node).transform, duration: getComputedStyle(node).transitionDuration }));
    assert.notEqual(normalGlyph.transform, 'none', 'fine-pointer hover animates the real rail glyph');
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await page.waitForTimeout(260);
    const reducedGlyph = await gear.locator('svg').evaluate((node) => ({ transform: getComputedStyle(node).transform, duration: getComputedStyle(node).transitionDuration, animation: getComputedStyle(node).animationName }));
    assert.equal(reducedGlyph.transform, 'none', 'reduced-motion clears the transform in real host');
    assert.match(reducedGlyph.duration, /^0s/, 'reduced-motion removes the glyph transition in real host');
    assert.equal(reducedGlyph.animation, 'none');
    await page.mouse.move(980, 330);
    // Leave the reusable dedicated profile on plugin defaults for a human
    // opening it later. The next regression also clears this key up front.
    await page.evaluate(() => localStorage.removeItem('dsh-sidebar-tuner:state'));

    const pluginErrors = pageErrors.filter((line) => /dshst|sidebar-tuner/i.test(line));
    const pluginConsoleErrors = consoleErrors.filter((line) => /dshst|sidebar-tuner/i.test(line));
    assert.deepEqual(pluginErrors, [], 'no real-host page error from the plugin');
    assert.deepEqual(pluginConsoleErrors, [], 'no real-host console error from the plugin');

    if (!UPDATE) for (const name of manifest.images.map((item) => item.name)) verifyShot(name);
    if (UPDATE) {
      manifest.images.sort((a, b) => a.name.localeCompare(b.name));
      manifest.env = { colorSchemes: ['light', 'dark'], reducedMotionChecked: true };
      writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
    }

    const outcome = UPDATE ? 'baselines updated' : failures.length ? 'FAILED' : 'passed';
    console.log(`Real DSH host smoke: ${outcome} — ${facts.viewport[0]}x${facts.viewport[1]} CSS @${deviceScaleFactor}x, host ${hostVersion}, plugin ${pkg.version}`);
    console.log(`  profile: reused dedicated ${persistentRoot} (login/user-data preserved; only plugin-preferences reset)`);
    console.log('  mount: real Electron renderer + desktop-host + web server; self-drawn rail with slot entries, settings gear and timeline position');
    console.log('  settings: native DSH settings host opens sidebar-tuner page; radio persists floating in localStorage');
    console.log('  themes: real host data-ds-dark-theme/token flip captured; Floating keeps no backdrop-filter and gains elevation shadow');
    console.log('  collapsed floating: native RC1 collapse preserves left/top anchor; real pointer drags clamp at the upper anchor and return cleanly');
    console.log('  motion: fine-pointer hover animates glyph; prefers-reduced-motion: reduce clears transform/transition in actual renderer');
    if (UPDATE) for (const item of manifest.images) console.log(`  golden ${item.name}: ${item.width}x${item.height} sha256(RGBA) ${item.sha256RGBA.slice(0, 16)}…`);
    else for (const report of reports) console.log(`  pixel ${report.name}: ${report.identical ? 'identical' : `DIFF ${report.diffPixels}px`} (${report.baseline.width}x${report.baseline.height})`);
    if (consoleErrors.length) console.log(`  host console errors observed (non-plugin, informational): ${consoleErrors.length}`);
  } finally {
    if (activeBrowser) await activeBrowser.close().catch(() => {});
    await stopHost(activeHost);
    if (failures.length) {
      console.log('Real DSH host pixel mismatches:');
      for (const failure of failures) console.log(`  ${failure.name}: ${JSON.stringify(failure.report)}; actual/diff artifacts under ${failure.artifactBase}`);
    }
    const keep = KEEP || failures.length > 0;
    if (keep) console.log(`Owned real-host temp retained: ${tempRoot}`);
    else {
      try { rmSync(tempRoot, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 }); } catch (error) { console.warn(`Could not remove owned temp ${tempRoot}: ${error.message}`); }
    }
    if (failures.length) process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error('Real DSH host smoke failed:', error.message);
  if (DEBUG && tempRoot) console.error(`Owned temp for diagnosis: ${tempRoot} (set DSH_HOST_KEEP_TMP=1 to retain on setup errors)`);
  process.exitCode = 1;
});
