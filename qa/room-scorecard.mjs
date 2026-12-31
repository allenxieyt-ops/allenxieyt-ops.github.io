#!/usr/bin/env node
/**
 * Neo-Kyoto Cyber Room 07 — Automated Quality & Performance Scorecard Gate (Zero npm deps)
 * Verifies:
 *   1. All 6 camera stations (including 06 Sky Balcony) render cleanly with 0 HTTP & 0 file:// errors
 *   2. HalfFloat HDR MSAA + Lens Raindrop pipeline supported & active
 *   3. Full-frame DrawCalls < 260 across all 6 stations
 *   4. 390x844 mobile viewport: 0px horizontal overflow, auto-collapsed minimap, min touch target >= 36px
 *   5. Zero will-change declarations across the entire DOM
 *
 * Usage: node qa/room-scorecard.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(((req.url || '/').split('?')[0]) === '/' ? '/index.html' : (req.url || '/').split('?')[0]);
      const fp = path.resolve(ROOT, '.' + rel);
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404); res.end(); return;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(fp).toLowerCase()] || 'application/octet-stream' });
      fs.createReadStream(fp).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, baseUrl: `http://127.0.0.1:${server.address().port}` }));
  });
}

function findBrowser() {
  for (const p of [
    process.env.CHROME,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean)) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No headless Chromium/Chrome/Edge found');
}

async function launchChrome() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'qg-room-sc-'));
  const proc = spawn(findBrowser(), [
    '--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
    '--ignore-gpu-blocklist', '--enable-webgl', '--window-size=1440,900', `--user-data-dir=${dir}`, 'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  const ws = await new Promise((resolve, reject) => {
    let b = '';
    const t = setTimeout(() => reject(new Error('Chrome launch timeout')), 25000);
    const fn = (c) => {
      b += c.toString('utf8');
      const m = b.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) { clearTimeout(t); resolve(m[1]); }
    };
    proc.stderr.on('data', fn);
    proc.stdout.on('data', fn);
  });
  return {
    proc,
    port: new URL(ws).port,
    close() {
      try { proc.kill(); } catch {}
      setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch {} }, 400);
    },
  };
}

class CDP {
  constructor(u) { this.u = u; this.seq = 0; this.p = new Map(); this.ev = []; this.errs = []; }
  async connect() {
    this.ws = new WebSocket(this.u);
    await new Promise((r, j) => {
      this.ws.addEventListener('open', r, { once: true });
      this.ws.addEventListener('error', j, { once: true });
    });
    this.ws.addEventListener('message', (e) => {
      const m = JSON.parse(String(e.data));
      if (m.id && this.p.has(m.id)) {
        const { resolve, reject } = this.p.get(m.id); this.p.delete(m.id);
        if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
      } else if (m.method) {
        if (m.method === 'Runtime.exceptionThrown') {
          this.errs.push(m.params?.exceptionDetails?.exception?.description || m.params?.exceptionDetails?.text);
        }
        if (m.method === 'Runtime.consoleAPICalled' && m.params?.type === 'error') {
          this.errs.push((m.params.args || []).map((a) => a.value ?? a.description ?? '').join(' '));
        }
        this.ev.push(m);
      }
    });
    await this.send('Page.enable');
    await this.send('Runtime.enable');
  }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.p.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async goto(url) {
    this.ev = [];
    await this.send('Page.navigate', { url });
    for (let i = 0; i < 150; i++) {
      if (this.ev.some((e) => e.method === 'Page.loadEventFired')) break;
      await sleep(80);
    }
    await sleep(700);
  }
  async eval(expr) {
    const r = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  }
}

const checks = [];
function record(name, pass, detail) {
  checks.push({ name, pass: !!pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name} — ${detail}`);
}

const { server, baseUrl } = await startServer();
const chrome = await launchChrome();
let exitCode = 0;
try {
  const t = await (await fetch(`http://127.0.0.1:${chrome.port}/json/new?about:blank`, { method: 'PUT' })).json();
  const page = new CDP(t.webSocketDebuggerUrl);
  await page.connect();
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  await page.goto(`${baseUrl}/cyber-room.html`);
  for (let i = 0; i < 60; i++) {
    if (await page.eval(`typeof window.__cyberRoomDebug?.perf === 'function'`)) break;
    await sleep(120);
  }
  await sleep(900);

  let maxCalls = 0;
  let balconyPost = null;
  const stationIds = [];
  for (let i = 0; i < 6; i++) {
    await page.eval(`window.__cyberRoomDebug.focusStation(${i})`);
    await sleep(550);
    const snap = await page.eval(`({ perf: window.__cyberRoomDebug.perf(), state: window.__cyberRoomDebug.state() })`);
    if (snap.perf.drawCalls > maxCalls) maxCalls = snap.perf.drawCalls;
    stationIds.push(snap.state.stationId);
    if (i === 5) balconyPost = snap.perf.post;
  }

  const domStats = await page.eval(`({
    willChange: [...document.querySelectorAll('*')].filter((e) => getComputedStyle(e).willChange !== 'auto').length,
    stationBtns: document.querySelectorAll('button[data-station]').length,
    landmarks: document.querySelectorAll('#cr-map-landmarks g.cr-map-lm').length,
    hdrBtn: !!document.getElementById('cr-btn-hdr'),
  })`);

  // Test HDR toggle off/on
  await page.eval(`window.__cyberRoomDebug.setHdr(false)`);
  const hdrOff = await page.eval(`window.__cyberRoomDebug.perf().post.hdrEnabled`);
  await page.eval(`window.__cyberRoomDebug.setHdr(true)`);
  const hdrOn = await page.eval(`window.__cyberRoomDebug.perf().post.hdrEnabled`);

  // Mobile 390x844 checks
  await page.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await sleep(450);
  const mobile = await page.eval(`({
    overflowX: document.documentElement.scrollWidth - window.innerWidth,
    mapCollapsed: document.getElementById('cr-minimap-body')?.hidden === true,
    minTouch: Math.min(...[...document.querySelectorAll('button, a')].filter((e) => {
      const r = e.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    }).map((e) => Math.min(e.getBoundingClientRect().width, e.getBoundingClientRect().height))),
  })`);

  // file:// offline verification
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  const preFileErrs = page.errs.length;
  await page.goto(pathToFileURL(path.join(ROOT, 'cyber-room.html')).href);
  for (let i = 0; i < 60; i++) {
    if (await page.eval(`typeof window.__cyberRoomDebug?.perf === 'function'`)) break;
    await sleep(120);
  }
  await sleep(750);
  await page.eval(`window.__cyberRoomDebug.focusStation(5)`);
  await sleep(450);
  const filePerf = await page.eval(`window.__cyberRoomDebug.perf()`);

  const httpErrs = page.errs.slice(0, preFileErrs);
  const fileErrs = page.errs.slice(preFileErrs);

  record('HTTP 0 errors', httpErrs.length === 0, `${httpErrs.length} errors`);
  record('file:// 0 errors', fileErrs.length === 0, `${fileErrs.length} errors (balcony calls=${filePerf.drawCalls})`);
  record('6 Stations & 06 Balcony active', domStats.stationBtns === 6 && domStats.landmarks === 6 && stationIds[5] === 'balcony', stationIds.join(','));
  record('Peak DrawCalls < 260', maxCalls > 20 && maxCalls < 260, `peak=${maxCalls} (<260)`);
  record('HalfFloat HDR MSAA & Raindrops', !!(balconyPost && balconyPost.supported && balconyPost.hdrEnabled && balconyPost.raindropActive), JSON.stringify(balconyPost));
  record('HDR live toggle off/on', hdrOff === false && hdrOn === true && domStats.hdrBtn, `off=${hdrOff}, on=${hdrOn}`);
  record('Zero will-change', domStats.willChange === 0, `count=${domStats.willChange}`);
  record('Mobile 390px layout & auto-collapsed map', mobile.overflowX <= 0 && mobile.mapCollapsed && mobile.minTouch >= 36, `overflowX=${mobile.overflowX}, collapsed=${mobile.mapCollapsed}, minBtn=${mobile.minTouch}px`);

  const failed = checks.filter((c) => !c.pass).length;
  console.log(`\nROOM SCORECARD: ${checks.length - failed}/${checks.length} PASS (peak DrawCalls=${maxCalls})`);
  if (failed > 0) exitCode = 1;
} finally {
  chrome.close();
  server.closeAllConnections?.();
  server.close();
  setTimeout(() => process.exit(exitCode), 450);
}
