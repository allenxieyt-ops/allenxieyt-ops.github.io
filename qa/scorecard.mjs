#!/usr/bin/env node
/**
 * Quiet Garden & Kyoto Pavilion — Zero-Dependency Headless Chrome CDP Scorecard
 * Implements MengTo/Skills workflow-score-to-target + 3d-wood-lighting-scorecard + optimize-threejs-games.
 * Uses Node 24 native WebSocket + local Chrome/Edge (zero npm packages required).
 *
 * Usage:
 *   node qa/scorecard.mjs --out qa/baseline.json --shots
 *   node qa/scorecard.mjs --out qa/latest.json --compare qa/baseline.json --shots
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as Metrics from './metrics.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const argv = process.argv.slice(2);
const args = {};
for (let i = 0; i < argv.length; i++) {
  if (argv[i].startsWith('--')) {
    const k = argv[i].slice(2);
    const next = argv[i + 1];
    if (next && !next.startsWith('--')) {
      args[k] = next;
      i++;
    } else {
      args[k] = true;
    }
  }
}

const OUT_PATH = path.resolve(ROOT, args.out || 'qa/latest.json');
const COMPARE_PATH = args.compare ? path.resolve(ROOT, args.compare) : null;
const SAVE_SHOTS = !!args.shots;
const SHOTS_DIR = path.join(__dirname, 'shots');
if (SAVE_SHOTS) fs.mkdirSync(SHOTS_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let rel = decodeURIComponent(cleanUrl === '/' ? '/index.html' : cleanUrl);
      const filePath = path.resolve(ROOT, '.' + rel);
      if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function findBrowser() {
  const candidates = [
    process.env.CHROME,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No local Chrome/Edge binary found. Set CHROME env var.');
}

async function launchChrome() {
  const bin = findBrowser();
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qg-cdp-'));
  const proc = spawn(bin, [
    '--headless=new',
    '--remote-debugging-port=0',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--window-size=1440,900',
    `--user-data-dir=${profileDir}`,
    'about:blank',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });

  const wsEndpoint = await new Promise((resolve, reject) => {
    let buf = '';
    const timer = setTimeout(() => reject(new Error('Chrome DevTools startup timeout:\n' + buf)), 25000);
    const onData = (chunk) => {
      buf += chunk.toString('utf8');
      const m = buf.match(/DevTools listening on (ws:\/\/[^\s]+)/);
      if (m) {
        clearTimeout(timer);
        resolve(m[1]);
      }
    };
    proc.stderr.on('data', onData);
    proc.stdout.on('data', onData);
    proc.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Chrome exited early (${code}):\n${buf}`));
    });
  });

  const port = new URL(wsEndpoint).port;
  return {
    proc,
    port,
    close() {
      try { proc.kill(); } catch {}
      setTimeout(() => { try { fs.rmSync(profileDir, { recursive: true, force: true }); } catch {} }, 400);
    },
  };
}

class CDPPage {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.seq = 0;
    this.pending = new Map();
    this.events = [];
    this.consoleErrors = [];
    this.pageErrors = [];
  }
  async connect() {
    this.ws = new WebSocket(this.wsUrl);
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', reject, { once: true });
    });
    this.ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else resolve(msg.result);
      } else if (msg.method) {
        if (msg.method === 'Runtime.exceptionThrown') {
          const d = msg.params?.exceptionDetails;
          this.pageErrors.push(d?.exception?.description || d?.text || 'exception');
        } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
          const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
          this.consoleErrors.push(txt);
        }
        this.events.push(msg);
      }
    });
    await this.send('Page.enable');
    await this.send('Runtime.enable');
    await this.send('Network.enable');
  }
  send(method, params = {}) {
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async setViewport(width, height, dpr = 1, mobile = false) {
    await this.send('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: dpr,
      mobile,
    });
  }
  async goto(url) {
    this.consoleErrors = [];
    this.pageErrors = [];
    const loaded = new Promise((resolve) => {
      const check = () => {
        if (this.events.some((e) => e.method === 'Page.loadEventFired')) {
          resolve();
        } else {
          setTimeout(check, 60);
        }
      };
      this.events = [];
      check();
    });
    await this.send('Page.navigate', { url });
    await Promise.race([loaded, sleep(15000)]);
    await sleep(350);
  }
  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error('Eval error: ' + (res.exceptionDetails.exception?.description || res.exceptionDetails.text));
    }
    return res.result?.value;
  }
  async screenshot(outFile) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(outFile, Buffer.from(data, 'base64'));
  }
  close() {
    try { this.ws?.close(); } catch {}
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function newPage(port) {
  const res = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' });
  const target = await res.json();
  const page = new CDPPage(target.webSocketDebuggerUrl);
  await page.connect();
  return {
    page,
    async dispose() {
      page.close();
      try { await fetch(`http://127.0.0.1:${port}/json/close/${target.id}`); } catch {}
    },
  };
}

function shimmerRatio(A, B, w, h, rect) {
  const x0 = Math.max(1, Math.round(rect[0] * w));
  const y0 = Math.max(1, Math.round(rect[1] * h));
  const x1 = Math.min(w - 2, Math.round(rect[2] * w));
  const y1 = Math.min(h - 2, Math.round(rect[3] * h));
  const Y = (d, i) => 0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2];
  let dif = 0, grad = 0, n = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = y * w + x;
      dif += Math.abs(Y(A, i) - Y(B, i));
      grad += Math.abs(Y(A, i + 1) - Y(A, i - 1)) * 0.5;
      n++;
    }
  }
  return n ? (dif / n) / Math.max(0.5 * (grad / n), 0.05) : 1;
}

async function auditPavilion(port, baseUrl) {
  const handle = await newPage(port);
  const { page } = handle;
  try {
    await page.setViewport(1440, 900, 1, false);
    await page.goto(`${baseUrl}/pavilion.html`);

    // Wait for __sceneDebug
    for (let i = 0; i < 60; i++) {
      const ok = await page.eval('Boolean(window.__sceneDebug && window.__sceneDebug.perf)');
      if (ok) break;
      await sleep(150);
    }

    // Set deterministic desktop 1x mode, completed intro, afternoon sunlight (mood 1)
    await page.eval(`(() => {
      const d = window.__sceneDebug;
      d.setResMode('auto');
      d.setIntroTime(99);
      d.setSeason('fall');
      d.setRain(false);
      d.setMood(1);
      d.freeze(true, 4.2);
      d.renderNow(0, 0);
    })()`);
    await sleep(250);

    // Measure GPU/CPU perf across 24 synchronous renders
    const perf = await page.eval(`(() => {
      const d = window.__sceneDebug;
      const c = document.getElementById('pavilion-canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      const px = new Uint8Array(4);
      const times = [];
      for (let i = 0; i < 24; i++) {
        const t0 = performance.now();
        d.renderNow(0, 0);
        if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      const p = d.perf();
      return {
        ...p,
        medianMs: +times[Math.floor(times.length * 0.5)].toFixed(2),
        p90Ms: +times[Math.floor(times.length * 0.9)].toFixed(2),
      };
    })()`);

    if (SAVE_SHOTS) {
      // Establishing Engawa morning shot
      await page.eval(`(() => {
        const d = window.__sceneDebug;
        d.setCamera(null);
        d.setMood(0);
        d.renderNow(0, 0);
      })()`);
      await sleep(120);
      await page.screenshot(path.join(SHOTS_DIR, 'pavilion-ch1-engawa.png'));
    }

    // Move to diagnostic Chabudai wood + lighting camera (afternoon key raking light)
    const regions = await page.eval(`(() => {
      const d = window.__sceneDebug;
      d.setMood(1);
      d.setCamera([0.82, 1.44, 1.24], [-0.02, 0.86, -0.06], 36);
      d.renderNow(0, 0);
      return d.regions();
    })()`);
    await sleep(120);

    if (SAVE_SHOTS) {
      await page.screenshot(path.join(SHOTS_DIR, 'pavilion-ch3-chabudai.png'));
    }

    // Grab raw RGBA frames A (0,0) and B (0.5, 0) in-task without preserveDrawingBuffer
    const grabFrame = async (nx, ny) => page.eval(`(() => {
      window.__sceneDebug.renderNow(${nx}, ${ny});
      const c = document.getElementById('pavilion-canvas');
      const w = c.width, h = c.height;
      const t = document.createElement('canvas');
      t.width = w; t.height = h;
      const ctx = t.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(c, 0, 0);
      const data = ctx.getImageData(0, 0, w, h).data;
      let s = '';
      for (let i = 0; i < data.length; i += 0x8000) {
        s += String.fromCharCode.apply(null, data.subarray(i, i + 0x8000));
      }
      return { w, h, b64: btoa(s) };
    })()`);

    const frameA = await grabFrame(0, 0);
    const frameB = await grabFrame(0.5, 0);
    const bufA = new Uint8ClampedArray(Buffer.from(frameA.b64, 'base64'));
    const bufB = new Uint8ClampedArray(Buffer.from(frameB.b64, 'base64'));
    const shim = regions.grain ? shimmerRatio(bufA, bufB, frameA.w, frameA.h, regions.grain.rect) : null;
    const woodScore = Metrics.measure(bufA, frameA.w, frameA.h, regions, { shimmer: shim });

    if (SAVE_SHOTS) {
      // Night Rain shot
      await page.eval(`(() => {
        const d = window.__sceneDebug;
        d.setCamera(null);
        d.setMood(3);
        d.setRain(true);
        d.renderNow(0, 0);
      })()`);
      await sleep(160);
      await page.screenshot(path.join(SHOTS_DIR, 'pavilion-rain.png'));
    }

    // Check motion-paused 0-rAF sleep
    const sleepCheck = await page.eval(`(() => {
      const d = window.__sceneDebug;
      d.freeze(false);
      document.documentElement.classList.add('motion-paused');
      document.getElementById('pav-motion')?.click();
      return new Promise((resolve) => setTimeout(() => {
        const s = d.perf();
        resolve({ loopActiveWhenPaused: s.loopActive });
      }, 150));
    })()`);

    // Mobile 390x844 overflow & control bar check
    await page.setViewport(390, 844, 2, true);
    await sleep(200);
    const mobileCheck = await page.eval(`(() => {
      window.__sceneDebug.setRain(false);
      window.__sceneDebug.setMood(0);
      window.__sceneDebug.renderNow(0, 0);
      return {
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        barHeight: Math.round(document.querySelector('.pav-bar')?.getBoundingClientRect().height || 0),
      };
    })()`);
    if (SAVE_SHOTS) {
      await page.screenshot(path.join(SHOTS_DIR, 'pavilion-mobile.png'));
    }

    return {
      perf,
      woodScore,
      regions,
      sleepCheck,
      mobileCheck,
      consoleErrors: page.consoleErrors,
      pageErrors: page.pageErrors,
    };
  } finally {
    await handle.dispose();
  }
}

async function auditMainSite(port, baseUrl) {
  const handle = await newPage(port);
  const { page } = handle;
  try {
    await page.setViewport(1440, 900, 1, false);
    await page.goto(`${baseUrl}/index.html`);
    await sleep(600);

    const desktop = await page.eval(`(() => {
      const nav = performance.getEntriesByType('navigation')[0];
      const scripts = [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'));
      const chapters = [...document.querySelectorAll('main section.chapter')];
      const offscreenCount = chapters.filter((s) => s.classList.contains('is-offscreen')).length;
      let blurEls = 0, wcEls = 0;
      for (const el of document.querySelectorAll('*')) {
        const st = getComputedStyle(el);
        if (st.backdropFilter && st.backdropFilter !== 'none') blurEls++;
        if (st.willChange && st.willChange !== 'auto') wcEls++;
      }
      const focusables = document.querySelectorAll('a[href], button:not([disabled]), input, [tabindex="0"]').length;
      return {
        domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
        loadMs: nav ? Math.round(nav.loadEventEnd) : 0,
        initialScriptCount: scripts.length,
        scripts,
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        chapterCount: chapters.length,
        offscreenSleepingAtTop: offscreenCount,
        computedBackdropFilterEls: blurEls,
        computedWillChangeEls: wcEls,
        focusableCount: focusables,
      };
    })()`);

    if (SAVE_SHOTS) {
      await page.screenshot(path.join(SHOTS_DIR, 'index-hero.png'));
      await page.eval('document.getElementById("notes")?.scrollIntoView({ behavior: "instant" })');
      await sleep(450);
      await page.screenshot(path.join(SHOTS_DIR, 'index-notes.png'));
      await page.eval('document.getElementById("tools")?.scrollIntoView({ behavior: "instant" })');
      await sleep(450);
      await page.screenshot(path.join(SHOTS_DIR, 'index-gallery.png'));
      await page.eval('window.scrollTo(0, 0)');
      await sleep(250);
    }

    // Check motion-paused rAF quiescence
    const rafCheck = await page.eval(`(() => {
      document.getElementById('motion-toggle')?.click();
      return new Promise((resolve) => {
        const orig = window.requestAnimationFrame;
        let calls = 0;
        window.requestAnimationFrame = function(cb) { calls++; return orig.call(window, cb); };
        setTimeout(() => {
          window.requestAnimationFrame = orig;
          document.getElementById('motion-toggle')?.click();
          resolve({ rafCallsDuringPaused350ms: calls });
        }, 350);
      });
    })()`);

    // Mobile 390x844 check
    await page.setViewport(390, 844, 2, true);
    await sleep(300);
    const mobile = await page.eval(`(() => {
      const smallTargets = [];
      for (const el of document.querySelectorAll('header a, header button, .hero-actions a, .hero-actions button')) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && r.height > 0 && (r.width < 32 || r.height < 32)) {
          smallTargets.push({ text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 16), w: Math.round(r.width), h: Math.round(r.height) });
        }
      }
      return {
        overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
        smallTouchTargets: smallTargets,
      };
    })()`);

    if (SAVE_SHOTS) {
      await page.screenshot(path.join(SHOTS_DIR, 'index-mobile.png'));
    }

    return {
      desktop,
      rafCheck,
      mobile,
      consoleErrors: page.consoleErrors,
      pageErrors: page.pageErrors,
    };
  } finally {
    await handle.dispose();
  }
}

function printSummary(report, baseline) {
  const pw = report.pavilion.woodScore;
  const pp = report.pavilion.perf;
  const md = report.mainSite.desktop;
  console.log('\n================ QUIET GARDEN SCORECARD ================');
  console.log(`Date: ${report.date}`);
  console.log(`\n[Kyoto Pavilion 3D] Wood & Lighting Total: ${pw.total} / 10 (min: ${pw.min})`);
  for (const it of pw.items) {
    const prev = baseline?.pavilion?.woodScore?.items?.find((x) => x.id === it.id)?.score;
    const delta = prev != null ? ` (baseline ${prev} -> ${it.score >= prev ? '+' : ''}${(it.score - prev).toFixed(2)})` : '';
    const worst = it.parts.slice().sort((a, b) => (a.score ?? 10) - (b.score ?? 10))[0];
    console.log(`  ${String(it.score).padStart(5)}  ${it.name.padEnd(32)}${delta}   [lim: ${worst?.k}=${worst?.v} -> ${worst?.score}]`);
  }
  const prevDc = baseline?.pavilion?.perf?.drawCalls;
  console.log(`\n[Kyoto Pavilion Perf] DrawCalls: ${pp.drawCalls}${prevDc != null ? ` (was ${prevDc})` : ''} | Tris: ${pp.triangles} | Median: ${pp.medianMs}ms | P90: ${pp.p90Ms}ms | HDR: ${pp.hdrPost} (${pp.hdrSamples}x) | Mobile Overflow: ${report.pavilion.mobileCheck.overflowX}px`);
  console.log(`[Kyoto Pavilion Errors] console: ${report.pavilion.consoleErrors.length}, page: ${report.pavilion.pageErrors.length}`);
  console.log(`\n[Main Site index.html] Initial Scripts: ${md.initialScriptCount} | Offscreen Sleeping: ${md.offscreenSleepingAtTop}/${md.chapterCount} | BackdropFilter Els: ${md.computedBackdropFilterEls} | WillChange Els: ${md.computedWillChangeEls}`);
  console.log(`[Main Site Checks] Desktop Overflow: ${md.overflowX}px | Mobile Overflow: ${report.mainSite.mobile.overflowX}px | Paused rAF (350ms): ${report.mainSite.rafCheck.rafCallsDuringPaused350ms} | Errors: ${report.mainSite.consoleErrors.length + report.mainSite.pageErrors.length}`);
  console.log('========================================================\n');
}

const { server, baseUrl } = await startServer();
const chrome = await launchChrome();
try {
  const pavilion = await auditPavilion(chrome.port, baseUrl);
  const mainSite = await auditMainSite(chrome.port, baseUrl);
  const report = {
    date: new Date().toISOString(),
    pavilion,
    mainSite,
  };
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2));
  const baseline = COMPARE_PATH && fs.existsSync(COMPARE_PATH) ? JSON.parse(fs.readFileSync(COMPARE_PATH, 'utf8')) : null;
  printSummary(report, baseline);
} finally {
  chrome.close();
  server.close();
}
