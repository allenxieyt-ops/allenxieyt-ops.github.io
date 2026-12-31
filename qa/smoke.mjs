#!/usr/bin/env node
/**
 * Quiet Garden & Kyoto Pavilion — Zero-Dependency End-to-End Smoke Regression Suite
 * Reuses the same zero-npm stack as qa/scorecard.mjs:
 * Node 24 native WebSocket + local headless Chrome/Edge (CDP).
 *
 * Usage:
 *   node qa/smoke.mjs
 *   node qa/smoke.mjs --out qa/smoke-latest.json
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

const OUT_PATH = args.out ? path.resolve(ROOT, args.out) : null;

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
  '.woff2': 'font/woff2',
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const rel = decodeURIComponent(cleanUrl === '/' ? '/index.html' : cleanUrl);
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
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qg-smoke-cdp-'));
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
  close() {
    try { this.ws?.close(); } catch {}
  }
}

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

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function waitFor(page, expr, { timeout = 8000, interval = 100, label = expr } = {}) {
  const start = Date.now();
  let last = null;
  let lastErr = null;
  while (Date.now() - start < timeout) {
    try {
      last = await page.eval(expr);
      lastErr = null;
      if (last) return last;
    } catch (err) {
      lastErr = err;
    }
    await sleep(interval);
  }
  const reason = lastErr ? `; lastError=${lastErr.message}` : `; last=${JSON.stringify(last)}`;
  throw new Error(`waitFor timeout (${timeout}ms): ${label}${reason}`);
}

const results = [];

async function runTest(group, id, name, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    const ms = Date.now() - t0;
    results.push({ group, id, name, ok: true, detail: detail ?? '', ms });
    console.log(`[PASS] ${id} ${name}${detail ? ` — ${detail}` : ''}`);
  } catch (err) {
    const ms = Date.now() - t0;
    const message = err?.message || String(err);
    results.push({ group, id, name, ok: false, detail: message, ms });
    console.log(`[FAIL] ${id} ${name} — ${message}`);
  }
}

function listJs(dirRel) {
  const dir = path.join(ROOT, dirRel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((f) => f.endsWith('.js'))
    .sort()
    .map((f) => path.join(dirRel, f));
}

async function runGroup1(port) {
  const files = [
    ...listJs('scripts'),
    ...listJs('data'),
    'qa/metrics.js',
    'qa/scorecard.mjs',
    'qa/room-scorecard.mjs',
    'qa/smoke.mjs',
  ];

  await runTest('1', '1.1', 'node --check 全部 JS/MJS 语法', () => {
    const failed = [];
    for (const rel of files) {
      const abs = path.join(ROOT, rel);
      if (!fs.existsSync(abs)) {
        failed.push(`${rel} (missing)`);
        continue;
      }
      try {
        execFileSync(process.execPath, ['--check', abs], { stdio: 'pipe' });
      } catch (err) {
        failed.push(`${rel}: ${String(err.stderr || err.message).trim().split('\n')[0]}`);
      }
    }
    assert(failed.length === 0, `syntax failed: ${failed.join(' | ')}`);
    return `${files.length} files OK`;
  });

  await runTest('1', '1.2', 'scripts/data 无顶层 ES Module import/export', () => {
    const esmFiles = [...listJs('scripts'), ...listJs('data')];
    const bad = [];
    for (const rel of esmFiles) {
      const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      if (/^\s*(import|export)\s/m.test(src)) bad.push(rel);
    }
    assert(bad.length === 0, `top-level ESM found in: ${bad.join(', ')}`);
    return `${esmFiles.length} files classic-script safe`;
  });

  const handle = await newPage(port);
  const { page } = handle;
  try {
    await runTest('1', '1.3', 'file:// index.html 离线零异常 + 首屏节点挂载', async () => {
      await page.setViewport(1440, 900, 1, false);
      const url = pathToFileURL(path.join(ROOT, 'index.html')).href;
      await page.goto(url);
      await waitFor(
        page,
        `(() => {
          const title = document.getElementById('folio-title');
          const split = document.getElementById('atlas-split');
          return Boolean(
            title && title.textContent.trim().length > 0 &&
            split && typeof split.springTo === 'function'
          );
        })()`,
        { timeout: 12000, label: 'file:// index folio-title + #atlas-split.springTo' }
      );
      await sleep(500);
      assert(page.pageErrors.length === 0, `pageErrors=${JSON.stringify(page.pageErrors)}`);
      const info = await page.eval(`(() => {
        const split = document.getElementById('atlas-split');
        return {
          title: document.getElementById('folio-title').textContent.trim().slice(0, 18),
          hasSpringTo: typeof split.springTo === 'function',
        };
      })()`);
      return `title="${info.title}…", springTo=${info.hasSpringTo}, pageErrors=0`;
    });

    await runTest('1', '1.4', 'file:// pavilion.html?skipIntro=1 离线零异常 + __sceneDebug 就绪', async () => {
      await page.setViewport(1440, 900, 1, false);
      const url = pathToFileURL(path.join(ROOT, 'pavilion.html')).href + '?skipIntro=1';
      await page.goto(url);
      await waitFor(
        page,
        `typeof window.__sceneDebug?.perf === 'function'`,
        { timeout: 20000, label: 'file:// pavilion __sceneDebug.perf' }
      );
      await sleep(500);
      assert(page.pageErrors.length === 0, `pageErrors=${JSON.stringify(page.pageErrors)}`);
      const info = await page.eval(`({
        perfFn: typeof window.__sceneDebug?.perf === 'function',
        stateFn: typeof window.__sceneDebug?.state === 'function',
      })`);
      return `perf=${info.perfFn}, state=${info.stateFn}, pageErrors=0`;
    });
  } finally {
    await handle.dispose();
  }
}

async function runGroup2(port, baseUrl) {
  const handle = await newPage(port);
  const { page } = handle;
  try {
    await page.setViewport(1440, 900, 1, false);
    await page.goto(`${baseUrl}/index.html`);
    await waitFor(
      page,
      `Boolean(window.SITE_CONFIG?.notes?.items?.length && document.getElementById('folio-title')?.textContent.trim())`,
      { timeout: 10000, label: 'index.html config + folio mounted' }
    );
    await sleep(400);

    await runTest('2', '2.1', '初始懒加载基线 + 9 篇手稿', async () => {
      const s = await page.eval(`(() => ({
        kyoto: Boolean(window.GardenKyotoRain),
        paper: Boolean(window.GardenPaperCinder),
        ripples: Boolean(window.GardenPhotoRipples),
        optical: Boolean(window.GardenLabOptical),
        topo: Boolean(window.GardenTopography),
        notesCount: window.SITE_CONFIG?.notes?.items?.length || 0,
        scrollY: Math.round(window.scrollY),
      }))()`);
      assert(s.kyoto === false, 'GardenKyotoRain loaded prematurely');
      assert(s.paper === false, 'GardenPaperCinder loaded prematurely');
      assert(s.ripples === false, 'GardenPhotoRipples loaded prematurely');
      assert(s.optical === false, 'GardenLabOptical loaded prematurely');
      assert(s.topo === false, 'GardenTopography loaded prematurely');
      assert(s.notesCount === 9, `expected 9 manuscripts, got ${s.notesCount}`);
      return `5 lazy modules untouched, notes=${s.notesCount}, scrollY=${s.scrollY}`;
    });

    await runTest('2', '2.2', '京都夜雨按需加载与开关', async () => {
      await page.eval(`document.getElementById('rain-toggle').click()`);
      await waitFor(
        page,
        `Boolean(window.GardenKyotoRain) && document.getElementById('rain-toggle').getAttribute('aria-pressed') === 'true'`,
        { timeout: 8000, label: 'GardenKyotoRain load + aria-pressed=true' }
      );
      const on = await page.eval(`({
        loaded: Boolean(window.GardenKyotoRain),
        pressed: document.getElementById('rain-toggle').getAttribute('aria-pressed'),
      })`);
      await page.eval(`document.getElementById('rain-toggle').click()`);
      await waitFor(
        page,
        `document.getElementById('rain-toggle').getAttribute('aria-pressed') === 'false'`,
        { timeout: 4000, label: 'rain aria-pressed=false' }
      );
      const off = await page.eval(`document.getElementById('rain-toggle').getAttribute('aria-pressed')`);
      assert(on.loaded && on.pressed === 'true', `load state invalid: ${JSON.stringify(on)}`);
      assert(off === 'false', `expected off, got aria-pressed=${off}`);
      return 'loaded on first click, aria-pressed true -> false';
    });

    await runTest('2', '2.3', '卷二手稿滚动 + Paper Cinder 弹窗', async () => {
      await page.eval(`document.getElementById('notes').scrollIntoView({ behavior: 'instant' })`);
      await waitFor(page, `Boolean(window.GardenPaperCinder)`, {
        timeout: 8000,
        label: 'GardenPaperCinder lazy-load on #notes',
      });
      const clicked = await page.eval(`(() => {
        const btn = document.querySelector('.folio-readmore-btn') || document.getElementById('folio-expand-btn');
        if (!btn) return false;
        btn.click();
        return true;
      })()`);
      assert(clicked, 'no .folio-readmore-btn or #folio-expand-btn found');
      await waitFor(
        page,
        `(() => {
          const dlg = document.getElementById('note-dialog');
          const body = document.getElementById('dialog-body');
          return Boolean(dlg && dlg.open && body && body.textContent.trim().length > 0);
        })()`,
        { timeout: 6000, label: '#note-dialog.open with non-empty body' }
      );
      const opened = await page.eval(`({
        paper: Boolean(window.GardenPaperCinder),
        open: document.getElementById('note-dialog').open,
        bodyLength: document.getElementById('dialog-body').textContent.trim().length,
      })`);
      assert(opened.paper, 'GardenPaperCinder not loaded');
      assert(opened.open === true, '#note-dialog not open');
      assert(opened.bodyLength > 0, 'dialog body empty');
      await page.eval(`(() => {
        const btn = document.getElementById('dialog-close') || document.getElementById('dialog-close-btn');
        if (btn) btn.click();
      })()`);
      await waitFor(page, `document.getElementById('note-dialog')?.open === false`, {
        timeout: 4000,
        label: '#note-dialog closed',
      });
      return `dialog opened, body=${opened.bodyLength} chars, closed cleanly`;
    });

    await runTest('2', '2.4', '3D 翻书弹窗与 / 09 计数', async () => {
      await page.eval(`document.getElementById('folio-book3d-btn').click()`);
      await waitFor(
        page,
        `(() => {
          const dlg = document.getElementById('book-3d-dialog');
          const counter = document.getElementById('book-3d-counter');
          const status = document.getElementById('book-3d-status');
          const canvas = document.querySelector('#book-3d-stage canvas.book-3d-canvas');
          return Boolean(
            dlg && dlg.open &&
            counter && counter.textContent.includes('/ 09') &&
            canvas && status && !status.textContent.includes('正在展开') && !status.textContent.includes('未能加载')
          );
        })()`,
        { timeout: 12000, label: '#book-3d-dialog.open + ready + counter / 09' }
      );
      const opened = await page.eval(`({
        loaded: Boolean(window.GardenBook3D),
        open: document.getElementById('book-3d-dialog').open,
        counter: document.getElementById('book-3d-counter').textContent.trim(),
      })`);
      assert(opened.loaded, 'GardenBook3D not loaded');
      assert(opened.open === true, '#book-3d-dialog not open');
      assert(opened.counter.includes('/ 09'), `counter="${opened.counter}" missing / 09`);
      await page.eval(`document.getElementById('book-3d-close').click()`);
      await waitFor(page, `document.getElementById('book-3d-dialog')?.open === false`, {
        timeout: 6000,
        label: '#book-3d-dialog closed',
      });
      return `3D book open, counter="${opened.counter}", closed cleanly`;
    });

    await runTest('2', '2.5', '卷三水波 / 3D 器物 / 液态玻璃 / 深度重打光', async () => {
      await page.eval(`document.getElementById('tools').scrollIntoView({ behavior: 'instant' })`);
      await waitFor(
        page,
        `Boolean(window.GardenPhotoRipples && window.GardenCraftObjects)`,
        { timeout: 12000, label: 'GardenPhotoRipples + GardenCraftObjects lazy-load' }
      );

      const clickLab = async (needle) => {
        const ok = await page.eval(`(() => {
          const btn = [...document.querySelectorAll('#lab-modes button')]
            .find((b) => (b.textContent || '').includes(${JSON.stringify(needle)}));
          if (!btn) return false;
          btn.click();
          return true;
        })()`);
        assert(ok, `#lab-modes button containing "${needle}" not found`);
      };

      await clickLab('液态玻璃');
      await waitFor(
        page,
        `(() => {
          if (!window.GardenLabOptical) return false;
          const c = document.getElementById('lab-optical');
          const s = document.getElementById('lab-surface');
          const lens = document.getElementById('lens');
          const canvasVisible = Boolean(c && !c.hidden && c.getBoundingClientRect().width > 0);
          const fallbackVisible = Boolean(s && !s.hidden && lens && !lens.hidden);
          return canvasVisible || fallbackVisible;
        })()`,
        { timeout: 10000, label: 'GardenLabOptical loaded + glass mode visible/fallback' }
      );
      const glass = await page.eval(`(() => {
        const c = document.getElementById('lab-optical');
        const s = document.getElementById('lab-surface');
        const lens = document.getElementById('lens');
        return {
          loaded: Boolean(window.GardenLabOptical),
          canvasVisible: Boolean(c && !c.hidden && c.getBoundingClientRect().width > 0),
          fallbackVisible: Boolean(s && !s.hidden && lens && !lens.hidden),
        };
      })()`);

      await clickLab('重打光');
      await waitFor(
        page,
        `(() => {
          if (!window.GardenLabOptical) return false;
          const c = document.getElementById('lab-optical');
          return Boolean(c && !c.hidden);
        })()`,
        { timeout: 10000, label: 'relight mode #lab-optical visible' }
      );
      const relight = await page.eval(`(() => {
        const c = document.getElementById('lab-optical');
        const pressed = [...document.querySelectorAll('#lab-modes button')]
          .filter((b) => b.getAttribute('aria-pressed') === 'true')
          .map((b) => b.textContent.trim());
        return {
          loaded: Boolean(window.GardenLabOptical),
          canvasVisible: Boolean(c && !c.hidden),
          pressed,
        };
      })()`);
      assert(glass.loaded && relight.loaded, 'GardenLabOptical not loaded');
      assert(relight.canvasVisible, '#lab-optical not visible in relight mode');
      return `ripples+craftObjects+optical OK; glass canvas=${glass.canvasVisible}/fallback=${glass.fallbackVisible}; relight active=[${relight.pressed.join(',')}]`;
    });

    await runTest('2', '2.6', '卷四等高线懒加载 + 三态循环 topo→stars→split→topo', async () => {
      await page.eval(`document.getElementById('atlas').scrollIntoView({ behavior: 'instant' })`);
      await waitFor(page, `Boolean(window.GardenTopography)`, {
        timeout: 10000,
        label: 'GardenTopography lazy-load on #atlas',
      });
      const readMode = () => page.eval(`document.getElementById('atlas').dataset.atlasMode`);
      const seq = [await readMode()];
      for (let i = 0; i < 3; i++) {
        await page.eval(`document.getElementById('sky-toggle').click()`);
        await sleep(40);
        seq.push(await readMode());
      }
      const expected = ['topo', 'stars', 'split', 'topo'];
      assert(seq.length === 4 && seq.every((m, i) => m === expected[i]), `mode cycle=${seq.join(' -> ')}, expected ${expected.join(' -> ')}`);
      return `topo=${Boolean(await page.eval('Boolean(window.GardenTopography)'))}, cycle=${seq.join(' -> ')}`;
    });

    await runTest('2', '2.7', '全站搜索 #find-open 输入「茶阁」', async () => {
      await page.eval(`document.getElementById('find-open').click()`);
      await waitFor(page, `document.getElementById('finder')?.open === true`, {
        timeout: 3000,
        label: '#finder open',
      });
      const info = await page.eval(`(() => {
        const q = document.getElementById('query');
        q.value = '茶阁';
        q.dispatchEvent(new Event('input', { bubbles: true }));
        const hits = document.getElementById('hits');
        return {
          count: hits.children.length,
          text: hits.textContent.trim().slice(0, 80),
        };
      })()`);
      assert(info.count > 0, `no search hits for 茶阁: ${JSON.stringify(info)}`);
      assert(info.text.length > 0, 'search hit text empty');
      await page.eval(`document.getElementById('find-close').click()`);
      await waitFor(page, `document.getElementById('finder')?.open === false`, {
        timeout: 3000,
        label: '#finder closed',
      });
      return `hits=${info.count}, preview="${info.text.replace(/\s+/g, ' ')}"`;
    });

    await runTest('2', '2.8', '主站 HTTP 全程零错误', () => {
      assert(page.consoleErrors.length === 0, `consoleErrors=${JSON.stringify(page.consoleErrors)}`);
      assert(page.pageErrors.length === 0, `pageErrors=${JSON.stringify(page.pageErrors)}`);
      return 'consoleErrors=0, pageErrors=0';
    });
  } finally {
    await handle.dispose();
  }
}

async function runGroup3(port, baseUrl) {
  const handle = await newPage(port);
  const { page } = handle;
  try {
    await page.setViewport(1440, 900, 1, false);
    await page.goto(`${baseUrl}/pavilion.html?skipIntro=1`);
    await waitFor(page, `typeof window.__sceneDebug?.perf === 'function'`, {
      timeout: 20000,
      label: 'pavilion __sceneDebug ready',
    });
    await sleep(400);

    await runTest('3', '3.1', '4 胶囊 GPU 玻璃启用', async () => {
      await waitFor(page, `document.body.classList.contains('has-gpu-glass') === true`, {
        timeout: 4000,
        label: 'body.has-gpu-glass',
      });
      const info = await page.eval(`({
        gpu: document.body.classList.contains('has-gpu-glass'),
        capsules: document.querySelectorAll('.pav-glass-capsule').length,
        hdr: window.__sceneDebug.perf().hdrPost,
      })`);
      assert(info.gpu === true, 'has-gpu-glass missing');
      assert(info.capsules === 4, `expected 4 .pav-glass-capsule, got ${info.capsules}`);
      return `has-gpu-glass=true, capsules=${info.capsules}, hdrPost=${info.hdr}`;
    });

    await runTest('3', '3.2', '1:100 建筑平面导览小图开合与 5 站点', async () => {
      await page.eval(`document.getElementById('pav-map-btn').click()`);
      await waitFor(page, `document.getElementById('pav-minimap')?.hidden === false`, {
        timeout: 3000,
        label: '#pav-minimap visible',
      });
      const info = await page.eval(`({
        hidden: document.getElementById('pav-minimap').hidden,
        stations: document.querySelectorAll('#pav-minimap-stations button').length,
      })`);
      assert(info.hidden === false, '#pav-minimap still hidden');
      assert(info.stations === 5, `expected 5 minimap stations, got ${info.stations}`);
      await page.eval(`document.getElementById('pav-minimap-close').click()`);
      await waitFor(page, `document.getElementById('pav-minimap')?.hidden === true`, {
        timeout: 3000,
        label: '#pav-minimap hidden',
      });
      return `open hidden=false, stations=${info.stations}, close hidden=true`;
    });

    await runTest('3', '3.3', '器物志 + 微距 2× 浅景深焦距放大', async () => {
      await page.eval(`window.__sceneDebug.inspectArtifact('kettle')`);
      await waitFor(
        page,
        `(() => {
          const card = document.getElementById('pav-inspect');
          const title = document.getElementById('pav-inspect-title');
          return Boolean(card && card.hidden === false && title && title.textContent.trim().length > 0);
        })()`,
        { timeout: 4000, label: '#pav-inspect open with title' }
      );
      const readFocal = () => page.eval(`parseFloat(document.getElementById('pav-lens-readout').textContent) || 0`);
      const initial = await readFocal();
      const title = await page.eval(`document.getElementById('pav-inspect-title').textContent.trim()`);
      assert(initial > 0, `invalid initial lens readout: ${initial}`);

      await page.eval(`document.getElementById('pav-macro-btn').click()`);
      await waitFor(
        page,
        `document.getElementById('pav-macro-btn').getAttribute('aria-pressed') === 'true'`,
        { timeout: 2000, label: 'macro aria-pressed=true' }
      );
      let focal = initial;
      const t0 = Date.now();
      while (Date.now() - t0 < 2500) {
        focal = await readFocal();
        if (focal > initial * 1.3) break;
        await sleep(100);
      }
      const pressed = await page.eval(`document.getElementById('pav-macro-btn').getAttribute('aria-pressed')`);
      assert(pressed === 'true', `macro aria-pressed=${pressed}`);
      assert(focal > initial * 1.3, `macro focal did not grow: ${initial} -> ${focal} (need > ${(initial * 1.3).toFixed(1)})`);

      await page.eval(`document.getElementById('pav-macro-btn').click()`);
      await waitFor(
        page,
        `document.getElementById('pav-macro-btn').getAttribute('aria-pressed') === 'false'`,
        { timeout: 2000, label: 'macro reset aria-pressed=false' }
      );
      await page.eval(`document.getElementById('pav-inspect-close').click()`);
      await waitFor(page, `document.getElementById('pav-inspect')?.hidden === true`, {
        timeout: 3000,
        label: '#pav-inspect closed',
      });
      return `title="${title}", focal ${initial}mm -> ${focal}mm (> ×1.3), reset & closed`;
    });

    await runTest('3', '3.4', '四季切换 / 夜雨 / 分辨率 / 静动休眠', async () => {
      // Seasons: spring -> winter -> fall
      for (const season of ['spring', 'winter', 'fall']) {
        await page.eval(`document.querySelector('#pav-seasons button[data-season="${season}"]').click()`);
        await waitFor(
          page,
          `window.__sceneDebug.state().season === ${JSON.stringify(season)}`,
          { timeout: 2000, label: `season=${season}` }
        );
      }

      // Rain on/off
      await page.eval(`document.getElementById('pav-rain').click()`);
      await waitFor(page, `window.__sceneDebug.state().rainActive === true`, {
        timeout: 2000,
        label: 'rain on',
      });
      await page.eval(`document.getElementById('pav-rain').click()`);
      await waitFor(page, `window.__sceneDebug.state().rainActive === false`, {
        timeout: 2000,
        label: 'rain off',
      });

      // Resolution auto <-> fixed200 <-> auto
      const initialMode = await page.eval(`window.__sceneDebug.resolution().mode`);
      assert(initialMode === 'auto', `expected initial res mode auto, got ${initialMode}`);
      await page.eval(`document.getElementById('pav-res').click()`);
      await waitFor(page, `window.__sceneDebug.resolution().mode === 'fixed200'`, {
        timeout: 2000,
        label: 'res fixed200',
      });
      await page.eval(`document.getElementById('pav-res').click()`);
      await waitFor(page, `window.__sceneDebug.resolution().mode === 'auto'`, {
        timeout: 2000,
        label: 'res auto',
      });

      // Motion pause -> rAF loop sleeps (150ms)
      const loopBefore = await page.eval(`window.__sceneDebug.perf().loopActive`);
      await page.eval(`document.getElementById('pav-motion').click()`);
      await sleep(150);
      const loopAfter = await page.eval(`(() => new Promise((resolve) => setTimeout(() => {
        resolve(window.__sceneDebug.perf().loopActive);
      }, 20)))()`);
      assert(loopAfter === false, `loopActive still true 150ms after pause (before=${loopBefore})`);

      return `seasons spring→winter→fall, rain on/off, res auto→fixed200→auto, loopActive ${loopBefore}→${loopAfter}`;
    });

    await runTest('3', '3.5', '茶阁 HTTP 全程零错误', () => {
      assert(page.consoleErrors.length === 0, `consoleErrors=${JSON.stringify(page.consoleErrors)}`);
      assert(page.pageErrors.length === 0, `pageErrors=${JSON.stringify(page.pageErrors)}`);
      return 'consoleErrors=0, pageErrors=0';
    });
  } finally {
    await handle.dispose();
  }
}

async function runGroup4(port, baseUrl) {
  const handle = await newPage(port);
  const { page } = handle;
  const allConsoleErrors = [];
  const allPageErrors = [];
  const harvestErrors = () => {
    if (page.consoleErrors.length) {
      allConsoleErrors.push(...page.consoleErrors);
      page.consoleErrors = [];
    }
    if (page.pageErrors.length) {
      allPageErrors.push(...page.pageErrors);
      page.pageErrors = [];
    }
  };
  const waitIndexReady = () => waitFor(
    page,
    `(() => {
      const toggle = document.getElementById('theme-toggle');
      const split = document.getElementById('atlas-split');
      return Boolean(
        window.GardenTheme &&
        window.SITE_CONFIG &&
        toggle &&
        split &&
        typeof split.springTo === 'function'
      );
    })()`,
    { timeout: 12000, label: 'index GardenTheme + #theme-toggle + #atlas-split ready' }
  );
  try {
    await page.setViewport(1440, 900, 1, false);
    await page.goto(`${baseUrl}/index.html`);
    await page.eval(`localStorage.removeItem('qg-theme')`);
    harvestErrors();
    await page.goto(`${baseUrl}/index.html`);
    await waitIndexReady();
    await sleep(350);

    await runTest('4', '4.1', '双壳懒加载与零泄漏休眠', async () => {
      const initial = await page.eval(`(() => ({
        cyberLoaded: Boolean(window.CyberShell),
        cssLink: Boolean(document.querySelector('link[href*="cyber-shell.css"]')),
        dormant: document.documentElement.classList.contains('garden-dormant'),
        stored: localStorage.getItem('qg-theme'),
      }))()`);
      assert(initial.cyberLoaded === false, 'window.CyberShell loaded prematurely in garden mode');
      assert(initial.cssLink === false, 'cyber-shell.css linked prematurely in garden mode');
      assert(initial.dormant === false, 'garden-dormant class present in default garden mode');

      await page.eval(`document.getElementById('theme-toggle').click()`);
      await waitFor(
        page,
        `document.documentElement.dataset.theme === 'cyberpunk' && localStorage.getItem('qg-theme') === 'cyberpunk'`,
        { timeout: 6000, label: 'cyberpunk theme + localStorage after #theme-toggle' }
      );
      await page.eval(`(async () => {
        await window.GardenTheme.ensureCyberReady();
        return Boolean(window.CyberShell && window.CyberShell.state().mounted);
      })()`);
      await waitFor(
        page,
        `window.CyberShell?.state?.().mounted === true`,
        { timeout: 12000, label: 'CyberShell mounted after ensureCyberReady' }
      );
      const after = await page.eval(`(() => {
        const root = document.documentElement;
        const garden = document.getElementById('garden-shell');
        const cyber = document.getElementById('cyber-shell');
        return {
          theme: root.dataset.theme,
          dormant: root.classList.contains('garden-dormant'),
          gardenDisplay: garden ? getComputedStyle(garden).display : null,
          cyberHidden: cyber ? cyber.hidden : null,
          stored: localStorage.getItem('qg-theme'),
        };
      })()`);
      assert(after.theme === 'cyberpunk', `expected dataset.theme=cyberpunk, got ${JSON.stringify(after.theme)}`);
      assert(after.dormant === true, 'garden-dormant class missing after switching to cyberpunk');
      assert(after.gardenDisplay === 'none', `expected #garden-shell display=none, got ${JSON.stringify(after.gardenDisplay)}`);
      assert(after.cyberHidden === false, '#cyber-shell still hidden after switching to cyberpunk');
      assert(after.stored === 'cyberpunk', `expected localStorage qg-theme=cyberpunk, got ${JSON.stringify(after.stored)}`);
      return `default garden lazy (no CyberShell/css); cyber shell mounted, garden hidden, storage=${after.stored}`;
    });

    await runTest('4', '4.2', '六大工作区联动（含 05 LAB / TOC 高亮 / 专属标本）与零 will-change', async () => {
      await page.eval(`window.CyberShell.openView('profile')`);
      await waitFor(page, `window.CyberShell.state().view === 'profile'`, {
        timeout: 3000,
        label: 'view=profile',
      });
      const specimenSrc = await page.eval(`document.querySelector('#cyber-ascii-plate img')?.getAttribute('src') || ''`);
      assert(specimenSrc.includes('cyber-specimen.webp'), `expected bespoke cyber-specimen.webp, got ${specimenSrc}`);
      await page.eval(`document.getElementById('cyber-ascii-toggle').click()`);
      const ascii = await page.eval(`window.CyberShell.state().asciiRevealed`);
      assert(ascii === true, `expected asciiRevealed=true after #cyber-ascii-toggle click, got ${JSON.stringify(ascii)}`);

      await page.eval(`window.CyberShell.openView('archives')`);
      await waitFor(page, `window.CyberShell.state().view === 'archives'`, {
        timeout: 3000,
        label: 'view=archives',
      });
      await page.eval(`(() => {
        const inp = document.getElementById('cyber-reader-search');
        if (inp) { inp.value = '边界'; inp.dispatchEvent(new Event('input', { bubbles: true })); }
      })()`);
      await sleep(120);
      const archives = await page.eval(`(() => ({
        count: document.querySelectorAll('#cyber-note-list li').length,
        notes: document.querySelectorAll('.cyber-note-item').length,
        readerLength: document.getElementById('cyber-reader-body')?.textContent.trim().length || 0,
        tocLinks: document.querySelectorAll('#cyber-reader-toc a, #cyber-reader-toc button').length,
        matchText: document.getElementById('cyber-reader-match-count')?.textContent?.trim() || '',
        bannerSrc: document.querySelector('.cyber-archive-banner img')?.getAttribute('src') || '',
      }))()`);
      assert(archives.count === 9, `expected 9 archive list items, got ${archives.count}`);
      assert(archives.notes === 9, `expected 9 .cyber-note-item, got ${archives.notes}`);
      assert(archives.readerLength > 0, 'archive reader body is empty');
      assert(archives.tocLinks >= 3, `expected >=3 TOC links, got ${archives.tocLinks}`);
      assert(/\d+\s*\/\s*\d+/.test(archives.matchText) && !archives.matchText.startsWith('0 / 0'), `expected highlight hits for 边界, got "${archives.matchText}"`);
      assert(archives.bannerSrc.includes('vignette-archives-'), `expected archive banner webp, got "${archives.bannerSrc}"`);

      await page.eval(`window.CyberShell.inspectCartridge(1)`);
      await waitFor(page, `window.CyberShell.state().activeCartridge === 1`, {
        timeout: 4000,
        label: 'activeCartridge=1',
      });
      await waitFor(page, `window.CyberShell.state().view === 'hardware'`, {
        timeout: 3000,
        label: 'view=hardware',
      });

      await page.eval(`window.CyberShell.openView('orbital')`);
      await waitFor(page, `window.CyberShell.state().view === 'orbital'`, {
        timeout: 3000,
        label: 'view=orbital',
      });
      const arNodes = await page.eval(`document.querySelectorAll('#cyber-ar-layer .cyber-ar-node').length`);
      assert(arNodes > 0, 'no #cyber-ar-layer .cyber-ar-node rendered');

      // 05 LAB: Radio -> Tactics -> 4-Layer Dissection Workbench
      await page.eval(`window.CyberShell.openLabTab('radio')`);
      await waitFor(page, `window.CyberShell.state().view === 'lab'`, { timeout: 3000, label: 'view=lab' });
      const labTabs = await page.eval(`document.querySelectorAll('[data-view="lab"] [role="tab"]').length`);
      assert(labTabs === 3, `expected 3 LAB tabs, got ${labTabs}`);
      await page.eval(`window.CyberShell.openLabTab('tactics')`);
      await sleep(120);
      const tacticsCanvas = await page.eval(`Boolean(document.querySelector('[data-view="lab"] canvas'))`);
      assert(tacticsCanvas, 'tactics Canvas2D missing');
      await page.eval(`window.CyberShell.openLabTab('dissect')`);
      await sleep(120);
      const dissectReady = await page.eval(`document.querySelectorAll('[data-view="lab"] textarea').length >= 4`);
      assert(dissectReady, '4-layer dissection inputs missing');

      const wc = await page.eval(`(() => {
        let count = 0;
        const samples = [];
        for (const el of document.querySelectorAll('*')) {
          const value = getComputedStyle(el).willChange;
          if (value && value !== 'auto') {
            count += 1;
            if (samples.length < 5) samples.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + ':' + value);
          }
        }
        return { count, samples };
      })()`);
      assert(
        wc.count === 0,
        `expected 0 persistent will-change elements, got ${wc.count}: ${wc.samples.join(', ')}`
      );
      return `profile specimen+ascii OK, archives TOC=${archives.tocLinks} hits=${archives.matchText}, lab=${labTabs} tabs, orbital arNodes=${arNodes}, will-change=0`;
    });

    await runTest('4', '4.3', '赛博命令行执行、刷新持久化与无损切回静谧花园', async () => {
      harvestErrors();
      await page.goto(`${baseUrl}/index.html`);
      await waitIndexReady();
      await waitFor(
        page,
        `window.GardenTheme.get() === 'cyberpunk' && window.CyberShell?.state?.().active === true`,
        { timeout: 15000, label: 'reload auto-enters cyberpunk shell with active=true' }
      );
      const stored = await page.eval(`localStorage.getItem('qg-theme')`);
      assert(stored === 'cyberpunk', `expected persisted qg-theme=cyberpunk after reload, got ${JSON.stringify(stored)}`);

      const openResult = await page.eval(`window.CyberTerminal.execute('open notes')`);
      assert(openResult?.ok === true, `execute('open notes') failed: ${JSON.stringify(openResult)}`);
      await waitFor(page, `window.CyberShell.state().view === 'archives'`, {
        timeout: 3000,
        label: 'CyberTerminal open notes -> view=archives',
      });

      const labCmd = await page.eval(`window.CyberTerminal.execute('tactics')`);
      assert(labCmd?.ok === true, `execute('tactics') failed: ${JSON.stringify(labCmd)}`);
      await waitFor(page, `window.CyberShell.state().view === 'lab'`, {
        timeout: 3000,
        label: 'CyberTerminal tactics -> view=lab',
      });

      const paletteOpened = await page.eval(`(() => {
        window.CyberTerminal.openPalette();
        return window.CyberTerminal.isPaletteOpen();
      })()`);
      assert(paletteOpened === true, 'expected CyberTerminal.isPaletteOpen() === true after openPalette()');
      await page.eval(`window.CyberTerminal.closePalette()`);
      const paletteClosed = await page.eval(`window.CyberTerminal.isPaletteOpen()`);
      assert(paletteClosed === false, 'expected palette closed after closePalette()');

      const switchResult = await page.eval(`window.CyberTerminal.execute('switch garden')`);
      assert(switchResult?.ok === true, `execute('switch garden') failed: ${JSON.stringify(switchResult)}`);
      await waitFor(page, `window.GardenTheme.get() === 'garden'`, {
        timeout: 6000,
        label: 'GardenTheme.get() === garden after switch garden',
      });
      await sleep(120);
      const back = await page.eval(`(() => {
        const root = document.documentElement;
        const garden = document.getElementById('garden-shell');
        const cyber = document.getElementById('cyber-shell');
        return {
          dormant: root.classList.contains('garden-dormant'),
          cyberHidden: cyber ? cyber.hidden : null,
          cyberActive: window.CyberShell?.state?.().active,
          cursorActive: window.CyberCursorFX?.state?.().active ?? false,
          cursorLoop: window.CyberCursorFX?.state?.().loopActive ?? false,
          gardenDisplay: garden ? getComputedStyle(garden).display : null,
        };
      })()`);
      assert(back.dormant === false, 'garden-dormant still present after switching back to garden');
      assert(back.cyberHidden === true, '#cyber-shell not hidden after switching back to garden');
      assert(back.cyberActive === false, `expected CyberShell.state().active=false, got ${JSON.stringify(back.cyberActive)}`);
      assert(back.cursorActive === false && back.cursorLoop === false, `CyberCursorFX did not hibernate: ${JSON.stringify(back)}`);
      assert(
        back.gardenDisplay !== 'none',
        `expected #garden-shell display !== none, got ${JSON.stringify(back.gardenDisplay)}`
      );
      return 'reload auto-entered cyberpunk, terminal open notes -> archives, palette open/close, switch garden restored garden shell';
    });

    await runTest('4', '4.4', '移动端 390×844 赛博壳零溢出与触控区 ≥ 36×36px + 零异常', async () => {
      await page.eval(`(async () => {
        window.GardenTheme.set('cyberpunk', { instant: true });
        await window.GardenTheme.ensureCyberReady();
        return true;
      })()`);
      await waitFor(
        page,
        `window.GardenTheme.get() === 'cyberpunk' && window.CyberShell?.state?.().active === true`,
        { timeout: 10000, label: 're-entered cyberpunk shell before mobile layout' }
      );
      await page.eval(`(() => {
        window.CyberTerminal.execute('clear');
        window.CyberShell.openView('override');
      })()`);
      await waitFor(page, `window.CyberShell.state().view === 'override'`, {
        timeout: 3000,
        label: 'view=override before mobile layout',
      });

      await page.setViewport(390, 844, 2, true);
      await sleep(800);
      const info = await page.eval(`(() => {
        const doc = document.documentElement;
        const all = [...document.querySelectorAll('#cyber-shell button, #cyber-shell a')];
        const visible = all.filter((el) => {
          const cs = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          return cs.display !== 'none' && cs.visibility !== 'hidden' &&
            r.width > 0 && r.height > 0 && el.getClientRects().length > 0;
        });
        const rects = visible.map((el) => {
          const r = el.getBoundingClientRect();
          return {
            label: el.id || (el.textContent || '').trim().slice(0, 12),
            width: Math.round(r.width * 100) / 100,
            height: Math.round(r.height * 100) / 100,
          };
        });
        const tooSmall = rects.filter((r) => r.width < 35.5 || r.height < 35.5);
        return {
          theme: document.documentElement.dataset.theme,
          innerWidth: window.innerWidth,
          scrollWidth: doc.scrollWidth,
          candidateCount: all.length,
          visibleCount: visible.length,
          tooSmall: tooSmall.slice(0, 12),
          minWidth: rects.length ? Math.min(...rects.map((r) => r.width)) : 0,
          minHeight: rects.length ? Math.min(...rects.map((r) => r.height)) : 0,
        };
      })()`);
      assert(info.theme === 'cyberpunk', `expected cyberpunk during mobile check, got ${JSON.stringify(info.theme)}`);
      assert(info.innerWidth === 390, `expected mobile innerWidth=390, got ${info.innerWidth}`);
      assert(
        info.scrollWidth <= info.innerWidth,
        `horizontal overflow: scrollWidth=${info.scrollWidth} > innerWidth=${info.innerWidth}`
      );
      assert(info.visibleCount > 0, `no visible #cyber-shell controls matched, candidates=${info.candidateCount}`);
      assert(info.tooSmall.length === 0, `cyber-shell touch targets < 36x36px: ${JSON.stringify(info.tooSmall)}`);
      await page.eval(`localStorage.removeItem('qg-theme')`);
      await sleep(150);
      harvestErrors();
      assert(allConsoleErrors.length === 0, `Group 4 consoleErrors=${JSON.stringify(allConsoleErrors)}`);
      assert(allPageErrors.length === 0, `Group 4 pageErrors=${JSON.stringify(allPageErrors)}`);
      return `390x844 theme=cyberpunk, scrollWidth=${info.scrollWidth}<=${info.innerWidth}, visible targets=${info.visibleCount} min=${info.minWidth}x${info.minHeight}px, consoleErrors=0, pageErrors=0`;
    });
  } finally {
    await handle.dispose();
  }
}

async function runGroup5(port, baseUrl) {
  const handle = await newPage(port);
  const { page } = handle;
  const allConsoleErrors = [];
  const allPageErrors = [];
  const harvestErrors = () => {
    if (page.consoleErrors.length) {
      allConsoleErrors.push(...page.consoleErrors);
      page.consoleErrors = [];
    }
    if (page.pageErrors.length) {
      allPageErrors.push(...page.pageErrors);
      page.pageErrors = [];
    }
  };
  const waitRoomReady = (label) => waitFor(
    page,
    `typeof window.__cyberRoomDebug?.perf === 'function' && typeof window.__cyberRoomDebug?.state === 'function'`,
    { timeout: 20000, label }
  );
  try {
    await page.setViewport(1440, 900, 1, false);

    await runTest('5', '5.1', 'file:// 离线打开 cyber-room.html 零异常与 __cyberRoomDebug 就绪', async () => {
      const url = pathToFileURL(path.join(ROOT, 'cyber-room.html')).href;
      await page.goto(url);
      await waitRoomReady('file:// cyber-room __cyberRoomDebug ready');
      let perf = null;
      const t0 = Date.now();
      while (Date.now() - t0 < 4000) {
        perf = await page.eval(`(() => {
          try { return window.__cyberRoomDebug.perf(); } catch (err) { return null; }
        })()`);
        if (perf && perf.drawCalls > 0) break;
        await sleep(100);
      }
      await sleep(200);
      assert(page.pageErrors.length === 0, `pageErrors=${JSON.stringify(page.pageErrors)}`);
      assert(perf && perf.drawCalls > 0, `expected perf().drawCalls > 0, got ${JSON.stringify(perf)}`);
      return `file:// ready, drawCalls=${perf.drawCalls}, triangles=${perf.triangles}, pageErrors=0`;
    });

    await runTest('5', '5.2', 'HTTP 1440×900 六机位（含 06 露台）、坐下看屏、HDR/夜雨开关与 DrawCalls < 260', async () => {
      harvestErrors();
      await page.goto(`${baseUrl}/cyber-room.html`);
      await waitRoomReady('HTTP cyber-room __cyberRoomDebug ready');
      await sleep(400);

      let peakCalls = 0;
      for (const station of [1, 2, 3, 5, 0]) {
        await page.eval(`document.querySelector('button[data-station="${station}"]').click()`);
        await waitFor(page, `window.__cyberRoomDebug.state().station === ${station}`, {
          timeout: 3000,
          label: `station=${station}`,
        });
        await sleep(160);
        const dc = await page.eval(`window.__cyberRoomDebug.perf().drawCalls`);
        if (dc > peakCalls) peakCalls = dc;
      }
      assert(peakCalls > 20 && peakCalls < 260, `expected 20 < peakCalls < 260, got ${peakCalls}`);

      await page.eval(`document.getElementById('cr-btn-hdr').click()`);
      await waitFor(page, `window.__cyberRoomDebug.state().hdrEnabled === false`, { timeout: 3000, label: 'hdr off' });
      await page.eval(`document.getElementById('cr-btn-hdr').click()`);
      await waitFor(page, `window.__cyberRoomDebug.state().hdrEnabled === true`, { timeout: 3000, label: 'hdr on' });

      await page.eval(`document.getElementById('cr-btn-sit').click()`);
      await waitFor(page, `window.__cyberRoomDebug.state().sitMode === true`, {
        timeout: 3000,
        label: 'sitMode=true',
      });

      const essayBefore = await page.eval(`window.__cyberRoomDebug.state().activeEssayIdx`);
      await page.eval(`document.getElementById('cr-btn-essay').click()`);
      await waitFor(page, `window.__cyberRoomDebug.state().activeEssayIdx !== ${essayBefore}`, {
        timeout: 3000,
        label: 'activeEssayIdx changed after #cr-btn-essay',
      });
      const essayAfter = await page.eval(`window.__cyberRoomDebug.state().activeEssayIdx`);

      const rainBefore = await page.eval(`window.__cyberRoomDebug.state().rainActive`);
      await page.eval(`document.getElementById('cr-btn-rain').click()`);
      await waitFor(page, `window.__cyberRoomDebug.state().rainActive === ${!rainBefore}`, {
        timeout: 3000,
        label: 'rainActive toggled after #cr-btn-rain',
      });
      const rainAfter = await page.eval(`window.__cyberRoomDebug.state().rainActive`);

      const wc = await page.eval(`(() => {
        let count = 0;
        const samples = [];
        for (const el of document.querySelectorAll('*')) {
          const value = getComputedStyle(el).willChange;
          if (value && value !== 'auto') {
            count += 1;
            if (samples.length < 5) samples.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + ':' + value);
          }
        }
        return { count, samples };
      })()`);
      assert(
        wc.count === 0,
        `expected 0 persistent will-change elements, got ${wc.count}: ${wc.samples.join(', ')}`
      );
      return `stations 1→2→3→5→0 (peakCalls=${peakCalls}<260), hdr toggle OK, sitMode=true, essay ${essayBefore}→${essayAfter}, rain ${rainBefore}→${rainAfter}, will-change=0`;
    });

    await runTest('5', '5.3', '3D 空间检视卡、6 站点北延露台雷达图与古今双境互链', async () => {
      await page.eval(`window.__cyberRoomDebug.selectObject('terminal')`);
      await waitFor(
        page,
        `(() => {
          const card = document.getElementById('cr-inspector');
          const title = document.getElementById('cr-insp-title');
          return Boolean(card && card.hidden === false && title && title.textContent.trim().length > 0);
        })()`,
        { timeout: 4000, label: '#cr-inspector visible with non-empty title' }
      );
      const title = await page.eval(`document.getElementById('cr-insp-title').textContent.trim()`);
      assert(title.length > 0, 'inspector title empty');
      await page.eval(`document.getElementById('cr-insp-close').click()`);
      await waitFor(page, `document.getElementById('cr-inspector')?.hidden === true`, {
        timeout: 3000,
        label: '#cr-inspector closed',
      });

      const info = await page.eval(`(() => ({
        landmarks: document.querySelectorAll('#cr-map-landmarks .cr-map-lm').length,
        ringCircles: document.querySelectorAll('#cr-map-landmarks circle.cr-map-lm-ring').length,
        circles: document.querySelectorAll('#cr-map-landmarks circle').length,
        pavilion: Boolean(document.querySelector('a[href="./pavilion.html"]')),
        home: Boolean(document.querySelector('a[href="./index.html"]')),
      }))()`);
      assert(info.landmarks === 6, `expected 6 radar landmarks (incl. 06 balcony), got ${info.landmarks}`);
      assert(info.ringCircles === 6, `expected 6 #cr-map-landmarks station circles, got ${info.ringCircles} (total circles=${info.circles})`);
      assert(info.pavilion, 'missing link to ./pavilion.html');
      assert(info.home, 'missing link to ./index.html');
      return `inspector title="${title}" closed; radar landmarks=${info.landmarks} circles=${info.circles}; links ./pavilion.html + ./index.html`;
    });

    await runTest('5', '5.4', '移动端 390×844 赛博房间零溢出与全程零异常', async () => {
      await page.setViewport(390, 844, 2, true);
      await sleep(800);
      const info = await page.eval(`(() => ({
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        station: window.__cyberRoomDebug.state().station,
      }))()`);
      assert(info.innerWidth === 390, `expected mobile innerWidth=390, got ${info.innerWidth}`);
      assert(
        info.scrollWidth <= info.innerWidth,
        `horizontal overflow: scrollWidth=${info.scrollWidth} > innerWidth=${info.innerWidth}`
      );
      harvestErrors();
      assert(allConsoleErrors.length === 0, `Group 5 consoleErrors=${JSON.stringify(allConsoleErrors)}`);
      assert(allPageErrors.length === 0, `Group 5 pageErrors=${JSON.stringify(allPageErrors)}`);
      return `390x844 scrollWidth=${info.scrollWidth}<=${info.innerWidth}, consoleErrors=0, pageErrors=0`;
    });
  } finally {
    await handle.dispose();
  }
}

function printSummary(report) {
  const groups = [
    ['1', '静态语法与 file:// 离线健壮性'],
    ['2', '主站 index.html（HTTP 1440×900）'],
    ['3', '京都茶阁 pavilion.html（HTTP 1440×900）'],
    ['4', '同页双壳赛博工程终端（#cyber-shell）与移动端适配'],
    ['5', '独立 3D 赛博房间 cyber-room.html 交互回归与移动端适配'],
  ];
  console.log('\n================ SMOKE REGRESSION SUMMARY ================');
  console.log(`Date: ${report.date}`);
  for (const [gid, title] of groups) {
    const items = report.results.filter((r) => r.group === gid);
    const passed = items.filter((r) => r.ok).length;
    console.log(`\nGroup ${gid} · ${title}  (${passed}/${items.length} PASS)`);
    for (const r of items) {
      console.log(`  [${r.ok ? 'PASS' : 'FAIL'}] ${r.id}  ${r.name}  (${r.ms}ms)`);
      if (!r.ok) console.log(`         ↳ ${r.detail}`);
    }
  }
  console.log(`\nTOTAL: ${report.summary.passed}/${report.summary.total} PASS, ${report.summary.failed} FAIL, ${report.summary.durationMs}ms`);
  console.log(`STATUS: ${report.summary.failed === 0 ? 'ALL PASS' : 'FAILED'}`);
  console.log('==========================================================\n');
}

async function main() {
  const started = Date.now();
  let chrome = null;
  let server = null;
  let fatal = null;
  const { server: srv, baseUrl } = await startServer();
  server = srv;
  try {
    chrome = await launchChrome();
    console.log('— Group 1: 静态语法与 file:// 离线健壮性校验');
    await runGroup1(chrome.port);
    console.log('— Group 2: 主站 index.html（HTTP 1440×900）交互与按需加载');
    await runGroup2(chrome.port, baseUrl);
    console.log('— Group 3: 京都茶阁 pavilion.html（HTTP 1440×900）交互回归');
    await runGroup3(chrome.port, baseUrl);
    console.log('— Group 4: 同页双壳赛博工程终端（#cyber-shell）交互回归');
    await runGroup4(chrome.port, baseUrl);
    console.log('— Group 5: 独立 3D 赛博房间 cyber-room.html 交互回归');
    await runGroup5(chrome.port, baseUrl);
  } catch (err) {
    fatal = err?.stack || String(err);
    results.push({
      group: 'fatal',
      id: 'FATAL',
      name: 'Smoke runner fatal error',
      ok: false,
      detail: fatal,
      ms: 0,
    });
  } finally {
    try { chrome?.close(); } catch {}
    try { server?.closeAllConnections?.(); server?.close(); } catch {}
  }

  const report = {
    date: new Date().toISOString(),
    durationMs: Date.now() - started,
    summary: {
      total: results.length,
      passed: results.filter((r) => r.ok).length,
      failed: results.filter((r) => !r.ok).length,
      durationMs: Date.now() - started,
    },
    results,
    ...(fatal ? { fatal } : {}),
  };

  if (OUT_PATH) {
    fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
    fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2));
    console.log(`JSON report saved to: ${path.relative(ROOT, OUT_PATH) || OUT_PATH}`);
  }

  printSummary(report);
  const exitCode = report.summary.failed === 0 ? 0 : 1;
  process.exitCode = exitCode;
  await sleep(450);
  process.exit(exitCode);
}

main().catch((err) => {
  console.error('[FAIL] Fatal:', err?.stack || err);
  process.exitCode = 1;
});
