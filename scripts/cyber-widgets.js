/**
 * Neo-Kyoto Cyber Widgets — Batch M2
 *  - createLabDeck(hostEl, ctx): 05 LAB / 实验 三合一工作台
 *      Tab 1 radio   : 深夜电台 / OST 虚拟黑胶与实时频谱（Web Audio + SVG + Canvas 2D）
 *      Tab 2 tactics : 曼城赛博战术板（Canvas 2D 推演）
 *      Tab 3 dissect : 个人思维「四层解剖交互工作台」（sessionStorage）
 *  - createArchiveTools(): 02 ARCHIVES 阅读器增强引擎（TOC / Scrollspy / 实时高亮 / 遥测）
 *
 * Zero-build classic IIFE (100% file:// compatible). No top-level import/export.
 * No WebGL contexts anywhere. Every dynamic text value enters the DOM via textContent.
 */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var TAU = Math.PI * 2;
  var uidSeq = 0;
  var styleInjected = false;

  var PALETTE = {
    ink: '#06090f',
    panel: '#0b1018',
    cyan: '#3cf2e6',
    cyanSoft: '#b8efec',
    amber: '#ffaa2c',
    amberSoft: '#ffd79a',
    crimson: '#d4624c',
    text: '#eef7f6',
    muted: '#9ab7bd',
    dim: '#6d8a94'
  };

  var CW_MONO = '"JetBrains Mono", "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  var CW_SANS = '"Noto Sans SC", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif';

  /* ------------------------------------------------------------------------
     Generic helpers
     ------------------------------------------------------------------------ */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (value === null || value === undefined || value === false) return;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value == null ? '' : String(value);
        else if (key === 'dataset') {
          Object.keys(value).forEach(function (name) {
            if (value[name] !== null && value[name] !== undefined) node.dataset[name] = String(value[name]);
          });
        } else if (key === 'style') node.setAttribute('style', String(value));
        else if (key === 'hidden') {
          if (value) node.setAttribute('hidden', '');
        } else if (value === true) node.setAttribute(key, '');
        else node.setAttribute(key, String(value));
      });
    }
    if (children !== null && children !== undefined) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (child) {
        if (child === null || child === undefined || child === false) return;
        node.appendChild(child.nodeType ? child : document.createTextNode(String(child)));
      });
    }
    return node;
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (attrs[key] !== null && attrs[key] !== undefined) node.setAttribute(key, String(attrs[key]));
      });
    }
    return node;
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function pad2(n) {
    return String(Math.max(0, n | 0)).padStart(2, '0');
  }

  function fmtNum(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smooth(t) {
    var c = clamp01(t);
    return c * c * (3 - 2 * c);
  }

  function seg(t, a, b) {
    if (b === a) return t >= b ? 1 : 0;
    return clamp01((t - a) / (b - a));
  }

  function prefersReducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (err) {
      return false;
    }
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /* ------------------------------------------------------------------------
     Scoped runtime stylesheet (single <style> injected via textContent)
     ------------------------------------------------------------------------ */
  var WIDGET_CSS = [
    '.cw-root{--cw-ink:#06090f;--cw-panel:#0b1018;--cw-cyan:#3cf2e6;--cw-amber:#ffaa2c;--cw-crimson:#d4624c;--cw-text:#eef7f6;--cw-muted:#a8c4ca;--cw-dim:#8eb0ba;--cw-line:rgba(60,242,230,.18);position:relative;box-sizing:border-box;width:100%;min-width:0;color:var(--cw-text);font-family:var(--cs-sans,"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif);font-size:14px;line-height:1.65;}',
    '.cw-root *,.cw-root *::before,.cw-root *::after{box-sizing:border-box;}',
    '.cw-root [hidden]{display:none !important;}',
    '.cw-root button{font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);cursor:pointer;}',
    '.cw-root button:disabled{opacity:.38;cursor:not-allowed;}',
    '.cw-root .cw-mono{font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-variant-numeric:tabular-nums;}',
    '.cw-root .cw-kicker{display:block;margin:0 0 6px;color:var(--cw-cyan);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:10px;font-weight:600;line-height:1.4;letter-spacing:.14em;text-transform:uppercase;}',
    '.cw-root .cw-lab-head{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:8px 18px;margin:0 0 14px;}',
    '.cw-root .cw-lab-sub{margin:0;max-width:72ch;color:var(--cw-muted);font-size:12.5px;line-height:1.7;}',
    '.cw-root .cw-lab-badge{flex:0 0 auto;padding:5px 9px;border:1px solid rgba(60,242,230,.22);background:rgba(11,16,24,.7);color:var(--cw-cyan);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9.5px;letter-spacing:.08em;white-space:nowrap;}',
    /* Tabs */
    '.cw-root .cw-tabs{display:flex;align-items:stretch;gap:4px;min-width:0;margin:0 0 16px;padding:0;border-bottom:1px solid var(--cw-line);overflow-x:auto;scrollbar-width:none;}',
    '.cw-root .cw-tabs::-webkit-scrollbar{display:none;}',
    '.cw-root .cw-tab-btn{position:relative;display:inline-flex;align-items:center;justify-content:center;gap:7px;flex:0 0 auto;min-width:44px;min-height:44px;margin-bottom:-1px;padding:0 15px;border:0;border-bottom:2px solid transparent;border-radius:0;background:transparent;color:var(--cw-muted);font-size:10.5px;font-weight:500;line-height:1.2;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;transition:color .18s ease,background-color .18s ease,border-color .18s ease;}',
    '.cw-root .cw-tab-btn:hover{background:rgba(60,242,230,.05);color:#e8ffff;}',
    '.cw-root .cw-tab-btn[aria-selected="true"]{border-bottom-color:var(--cw-cyan);background:linear-gradient(180deg,rgba(60,242,230,.02),rgba(60,242,230,.1));color:#e8ffff;box-shadow:inset 0 -8px 12px -10px rgba(60,242,230,.45);}',
    '.cw-root .cw-tab-index{color:var(--cw-amber);font-size:9.5px;letter-spacing:.04em;}',
    '.cw-root .cw-tab-btn[aria-selected="true"] .cw-tab-index{color:var(--cw-amber);}',
    '.cw-root .cw-tab-label{font-family:var(--cs-sans,"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif);font-size:13px;font-weight:600;letter-spacing:.01em;text-transform:none;}',
    '.cw-root .cw-tab-en{font-size:9px;color:var(--cw-dim);letter-spacing:.08em;}',
    '.cw-root .cw-tab-btn[aria-selected="true"] .cw-tab-en{color:var(--cw-cyan);}',
    '.cw-root .cw-panel{min-width:0;outline:none;}',
    /* Shared buttons / chips */
    '.cw-root .cw-act-btn,.cw-root .cw-chip,.cw-root .cw-play-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:38px;min-height:38px;padding:0 13px;border:1px solid rgba(60,242,230,.3);border-radius:2px;background:rgba(11,16,24,.78);color:#d5ebed;font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:11px;font-weight:500;line-height:1.25;letter-spacing:.03em;text-decoration:none;transition:border-color .18s ease,background-color .18s ease,color .18s ease;}',
    '.cw-root .cw-act-btn:hover,.cw-root .cw-chip:hover,.cw-root .cw-play-btn:hover{border-color:rgba(60,242,230,.68);background:rgba(60,242,230,.09);color:#e8ffff;}',
    '.cw-root .cw-act-btn:active,.cw-root .cw-chip:active,.cw-root .cw-play-btn:active{background:rgba(60,242,230,.14);}',
    '.cw-root .cw-act-btn.is-amber,.cw-root .cw-play-btn{border-color:rgba(255,170,44,.46);color:#ffd79a;}',
    '.cw-root .cw-act-btn.is-amber:hover,.cw-root .cw-play-btn:hover{border-color:rgba(255,170,44,.82);background:rgba(255,170,44,.1);color:#fff1d6;}',
    '.cw-root .cw-chip{border-style:dashed;border-color:rgba(60,242,230,.32);color:var(--cw-cyan-soft,#b8efec);font-size:10.5px;}',
    '.cw-root .cw-chips{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;}',
    /* Radio */
    '.cw-root .cw-channel-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:0 0 14px;}',
    '.cw-root .cw-ch-btn{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:3px;min-width:0;min-height:66px;padding:10px 12px;border:1px solid rgba(60,242,230,.14);border-radius:2px;background:rgba(11,16,24,.58);color:var(--cw-muted);text-align:left;transition:border-color .18s ease,background-color .18s ease;}',
    '.cw-root .cw-ch-btn:hover{border-color:rgba(60,242,230,.4);background:rgba(60,242,230,.045);}',
    '.cw-root .cw-ch-btn[aria-pressed="true"]{border-color:rgba(255,170,44,.55);background:linear-gradient(135deg,rgba(255,170,44,.1),rgba(60,242,230,.04));box-shadow:inset 2px 0 0 #ffaa2c;}',
    '.cw-root .cw-ch-code{color:var(--cw-cyan);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9.5px;letter-spacing:.1em;}',
    '.cw-root .cw-ch-btn[aria-pressed="true"] .cw-ch-code{color:var(--cw-amber);}',
    '.cw-root .cw-ch-title{color:var(--cw-text);font-family:var(--cs-sans,"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif);font-size:13px;font-weight:600;line-height:1.4;}',
    '.cw-root .cw-ch-meta{color:var(--cw-dim);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9.5px;line-height:1.5;letter-spacing:.02em;}',
    '.cw-root .cw-radio-stage{display:grid;grid-template-columns:minmax(170px,.66fr) minmax(0,1.34fr);gap:16px;align-items:center;padding:14px;border:1px solid rgba(60,242,230,.14);border-radius:2px;background:linear-gradient(160deg,rgba(11,16,24,.82),rgba(6,9,15,.9));}',
    '.cw-root .cw-vinyl-wrap{min-width:0;max-width:264px;width:100%;margin:0 auto;text-align:center;}',
    '.cw-root .cw-vinyl{display:block;width:100%;height:auto;overflow:visible;}',
    '.cw-root .cw-tonearm{transform-box:view-box;transform-origin:202px 18px;transform:rotate(-26deg);transition:transform .55s cubic-bezier(.22,.8,.24,1);}',
    '.cw-root .cw-vinyl.is-playing .cw-tonearm{transform:rotate(0deg);}',
    '.cw-root .cw-vinyl-cap{display:block;margin-top:4px;color:var(--cw-dim);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9px;letter-spacing:.1em;text-transform:uppercase;}',
    '.cw-root .cw-spectrum-wrap{min-width:0;display:flex;flex-direction:column;gap:9px;}',
    '.cw-root .cw-radio-now{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;min-width:0;}',
    '.cw-root .cw-radio-code{color:var(--cw-amber);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:11px;letter-spacing:.08em;}',
    '.cw-root .cw-radio-title{color:var(--cw-text);font-size:14px;font-weight:600;line-height:1.45;}',
    '.cw-root .cw-radio-meta{flex:1 1 100%;color:var(--cw-muted);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:10px;line-height:1.5;letter-spacing:.02em;}',
    '.cw-root .cw-spectrum{display:block;width:100%;height:174px;border:1px solid rgba(60,242,230,.16);border-radius:2px;background:#06090f;}',
    '.cw-root .cw-radio-statusline{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 12px;min-height:20px;}',
    '.cw-root .cw-radio-status{color:var(--cw-cyan);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9.5px;letter-spacing:.07em;line-height:1.5;}',
    '.cw-root .cw-radio-clock{color:var(--cw-dim);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9.5px;letter-spacing:.08em;}',
    '.cw-root .cw-radio-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin-top:12px;}',
    '.cw-root .cw-radio-transport{display:flex;flex-wrap:wrap;align-items:center;gap:8px;min-width:0;}',
    '.cw-root .cw-radio-hint{color:var(--cw-dim);font-size:11px;line-height:1.55;}',
    /* Tactics */
    '.cw-root .cw-tactic-scenarios{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0 0 12px;}',
    '.cw-root .cw-tac-scenario{display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:3px;min-width:0;min-height:56px;padding:9px 11px;border:1px solid rgba(60,242,230,.14);border-radius:2px;background:rgba(11,16,24,.58);color:var(--cw-muted);text-align:left;transition:border-color .18s ease,background-color .18s ease;}',
    '.cw-root .cw-tac-scenario:hover{border-color:rgba(60,242,230,.4);background:rgba(60,242,230,.05);}',
    '.cw-root .cw-tac-scenario[aria-pressed="true"]{border-color:rgba(255,170,44,.56);background:linear-gradient(135deg,rgba(255,170,44,.1),rgba(60,242,230,.04));box-shadow:inset 2px 0 0 #ffaa2c;}',
    '.cw-root .cw-tac-code{color:var(--cw-cyan);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9.5px;letter-spacing:.1em;}',
    '.cw-root .cw-tac-scenario[aria-pressed="true"] .cw-tac-code{color:var(--cw-amber);}',
    '.cw-root .cw-tac-name{color:var(--cw-text);font-family:var(--cs-sans,"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif);font-size:12px;font-weight:600;line-height:1.45;overflow-wrap:anywhere;}',
    '.cw-root .cw-tactic-stage{border:1px solid rgba(60,242,230,.16);border-radius:2px;background:#06090f;overflow:hidden;}',
    '.cw-root .cw-tactic-canvas{display:block;width:100%;aspect-ratio:105 / 68;height:auto;background:#06090f;}',
    '.cw-root .cw-tactic-caption{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 14px;padding:10px 12px 9px;border-top:1px solid rgba(60,242,230,.13);background:rgba(11,16,24,.72);}',
    '.cw-root .cw-tactic-phase{color:#e8ffff;font-size:12.5px;font-weight:600;line-height:1.5;}',
    '.cw-root .cw-tactic-time{color:var(--cw-amber);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:10px;letter-spacing:.05em;white-space:nowrap;}',
    '.cw-root .cw-tactic-detail{margin:0;padding:0 12px 10px;background:rgba(11,16,24,.72);color:var(--cw-muted);font-size:11.5px;line-height:1.65;}',
    '.cw-root .cw-tactic-steps{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 0;padding:0;list-style:none;}',
    '.cw-root .cw-tactic-step{display:inline-flex;align-items:center;gap:5px;min-height:26px;padding:3px 8px;border:1px solid rgba(60,242,230,.14);border-radius:2px;color:var(--cw-dim);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9px;line-height:1.4;letter-spacing:.04em;}',
    '.cw-root .cw-tactic-step.is-active{border-color:rgba(255,170,44,.55);color:#ffd79a;background:rgba(255,170,44,.08);}',
    '.cw-root .cw-tactic-step.is-active::before{content:"";width:5px;height:5px;border-radius:50%;background:#ffaa2c;}',
    '.cw-root .cw-tactic-controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;margin:12px 0 0;}',
    '.cw-root .cw-tactic-range{flex:1 1 150px;min-width:120px;height:36px;accent-color:#3cf2e6;cursor:pointer;}',
    '.cw-root .cw-tactic-status{flex:1 1 100%;color:var(--cw-dim);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9.5px;line-height:1.5;letter-spacing:.05em;}',
    '.cw-root .cw-tactic-legend{display:flex;flex-wrap:wrap;gap:4px 14px;margin:10px 0 0;color:var(--cw-muted);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9.5px;letter-spacing:.03em;}',
    '.cw-root .cw-legend-item{display:inline-flex;align-items:center;gap:5px;}',
    '.cw-root .cw-legend-dot{width:8px;height:8px;border-radius:50%;border:1.5px solid currentColor;flex:0 0 auto;}',
    '.cw-root .cw-legend-dot.is-amber{color:#ffaa2c;}',
    '.cw-root .cw-legend-dot.is-crimson{color:#d4624c;}',
    '.cw-root .cw-legend-dot.is-cyan{color:#3cf2e6;}',
    '.cw-root .cw-player-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:12px 0 0;}',
    '.cw-root .cw-player-card{display:flex;flex-direction:column;gap:4px;min-width:0;padding:11px 12px;border:1px solid rgba(60,242,230,.14);border-radius:2px;background:rgba(11,16,24,.55);}',
    '.cw-root .cw-player-head{display:flex;align-items:baseline;gap:7px;min-width:0;}',
    '.cw-root .cw-player-num{color:var(--cw-amber);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:10px;letter-spacing:.04em;}',
    '.cw-root .cw-player-name{color:var(--cw-text);font-size:13px;font-weight:600;line-height:1.4;}',
    '.cw-root .cw-player-role{color:var(--cw-cyan);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9.5px;line-height:1.5;letter-spacing:.03em;}',
    '.cw-root .cw-player-desc{margin:0;color:var(--cw-muted);font-size:11.5px;line-height:1.65;}',
    '.cw-root .cw-tactic-links{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:12px 0 0;}',
    /* Dissect */
    '.cw-root .cw-dissect-intro{margin:0 0 12px;color:var(--cw-muted);font-size:12.5px;line-height:1.7;}',
    '.cw-root .cw-precheck{display:flex;align-items:flex-start;gap:10px;min-height:46px;padding:11px 13px;border:1px solid rgba(60,242,230,.2);border-radius:2px;background:rgba(11,16,24,.62);color:#d7e9ea;font-size:12.5px;line-height:1.65;cursor:pointer;}',
    '.cw-root .cw-precheck:hover{border-color:rgba(60,242,230,.42);}',
    '.cw-root .cw-precheck input[type="checkbox"]{flex:0 0 auto;width:18px;height:18px;margin:2px 0 0;accent-color:#3cf2e6;cursor:pointer;}',
    '.cw-root .cw-dissect-hint{margin:10px 0 0;padding:10px 12px;border-left:2px solid #ffaa2c;background:rgba(255,170,44,.06);color:#ecd9bd;font-size:12px;line-height:1.7;}',
    '.cw-root .cw-case-row{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 0;}',
    '.cw-root .cw-case-btn{display:inline-flex;align-items:center;justify-content:center;min-width:38px;min-height:40px;padding:6px 12px;border:1px solid rgba(60,242,230,.22);border-radius:2px;background:rgba(11,16,24,.66);color:#cfe4e6;font-family:var(--cs-sans,"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif);font-size:11.5px;font-weight:500;line-height:1.45;text-align:left;transition:border-color .18s ease,background-color .18s ease,color .18s ease;}',
    '.cw-root .cw-case-btn:hover{border-color:rgba(60,242,230,.55);background:rgba(60,242,230,.07);color:#e8ffff;}',
    '.cw-root .cw-case-btn[aria-pressed="true"]{border-color:rgba(255,170,44,.62);background:rgba(255,170,44,.1);color:#ffe0b3;box-shadow:inset 2px 0 0 #ffaa2c;}',
    '.cw-root .cw-dissect-workspace{margin-top:14px;}',
    '.cw-root .cw-dissect-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start;}',
    '.cw-root .cw-layer{display:flex;flex-direction:column;gap:4px;min-width:0;padding:13px;border:1px solid rgba(60,242,230,.15);border-radius:2px;background:linear-gradient(165deg,rgba(11,16,24,.8),rgba(6,9,15,.84));}',
    '.cw-root .cw-layer-head{display:flex;align-items:center;gap:8px;min-width:0;}',
    '.cw-root .cw-layer-tag{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;min-width:30px;min-height:22px;padding:0 6px;border:1px solid rgba(255,170,44,.42);border-radius:2px;background:rgba(255,170,44,.08);color:#ffd79a;font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:9.5px;letter-spacing:.06em;}',
    '.cw-root .cw-layer-title{margin:0;color:var(--cw-text);font-size:14px;font-weight:600;line-height:1.4;}',
    '.cw-root .cw-layer-desc{margin:0 0 6px;color:var(--cw-muted);font-size:11.5px;line-height:1.65;}',
    '.cw-root .cw-diag-list{display:flex;flex-direction:column;gap:2px;margin:2px 0 8px;}',
    '.cw-root .cw-diag{display:flex;align-items:flex-start;gap:8px;min-height:34px;padding:5px 4px;border-radius:2px;color:#c3d9dc;font-size:12px;line-height:1.55;cursor:pointer;}',
    '.cw-root .cw-diag:hover{background:rgba(60,242,230,.04);}',
    '.cw-root .cw-diag input[type="checkbox"]{flex:0 0 auto;width:16px;height:16px;margin:2px 0 0;accent-color:#3cf2e6;cursor:pointer;}',
    '.cw-root .cw-diag input[type="checkbox"]:checked + span{color:#e8ffff;}',
    '.cw-root .cw-layer textarea{display:block;width:100%;min-height:112px;padding:9px 10px;border:1px solid rgba(60,242,230,.2);border-radius:2px;background:#06090f;color:var(--cw-text);font-family:var(--cs-sans,"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif);font-size:12.5px;line-height:1.7;resize:vertical;outline:none;transition:border-color .18s ease,box-shadow .18s ease;}',
    '.cw-root .cw-layer textarea::placeholder{color:#5c747c;}',
    '.cw-root .cw-layer textarea:focus{border-color:rgba(60,242,230,.62);box-shadow:0 0 0 1px rgba(60,242,230,.24);}',
    '.cw-root .cw-dissect-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:12px 0 0;}',
    '.cw-root .cw-dissect-status{margin:8px 0 0;min-height:20px;color:var(--cw-cyan);font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:10px;line-height:1.5;letter-spacing:.04em;}',
    '.cw-root .cw-dissect-links{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:10px 0 0;}',
    /* Archive tools: TOC */
    '.cw-toc{min-width:0;}',
    '.cw-toc-summary{display:flex;align-items:center;gap:7px;min-height:40px;padding:0 8px;color:#3cf2e6;font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:10px;letter-spacing:.08em;cursor:pointer;list-style:none;}',
    '.cw-toc-summary::-webkit-details-marker{display:none;}',
    '.cw-toc-summary::before{content:"+";display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border:1px solid rgba(60,242,230,.36);border-radius:2px;font-size:11px;line-height:1;}',
    'details[open] > .cw-toc-summary::before{content:"−";}',
    '.cw-toc-list{display:flex;flex-direction:column;gap:1px;margin:0;padding:0;list-style:none;}',
    '.cw-toc-item{margin:0;padding:0;min-width:0;}',
    '.cw-toc-link{display:grid;grid-template-columns:3px 8px minmax(0,1fr);align-items:center;gap:8px;width:100%;min-width:36px;min-height:38px;padding:6px 8px 6px 0;border:0;border-radius:0;background:transparent;color:#8faeb5;font-family:var(--cs-sans,"Noto Sans SC","PingFang SC","Microsoft YaHei",system-ui,sans-serif);font-size:12.5px;font-weight:500;line-height:1.45;letter-spacing:.005em;text-align:left;cursor:pointer;transition:color .18s ease,background-color .18s ease;}',
    '.cw-toc-link:hover{color:#e8ffff;background:rgba(60,242,230,.045);}',
    '.cw-toc-link[data-level="3"]{padding-left:15px;font-size:11.5px;color:#7c9aa2;}',
    '.cw-toc-bar{display:block;width:3px;height:18px;border-radius:2px;background:#3cf2e6;opacity:0;transform:scaleY(.38);transform-origin:center;transition:opacity .18s ease,transform .18s ease;}',
    '.cw-toc-dot{display:block;width:7px;height:7px;border:1px solid rgba(60,242,230,.42);border-radius:50%;background:transparent;transition:background-color .18s ease,border-color .18s ease,transform .18s ease;}',
    '.cw-toc-link[data-level="3"] .cw-toc-dot{width:5px;height:5px;margin-left:1px;border-color:rgba(154,183,189,.5);}',
    '.cw-toc-text{display:block;min-width:0;overflow-wrap:anywhere;}',
    '.cw-toc-link.is-active,.cw-toc-link[aria-current="true"]{color:#e8ffff;font-weight:700;background:linear-gradient(90deg,rgba(60,242,230,.09),rgba(60,242,230,0));}',
    '.cw-toc-link.is-active .cw-toc-bar,.cw-toc-link[aria-current="true"] .cw-toc-bar{opacity:1;transform:scaleY(1);}',
    '.cw-toc-link.is-active .cw-toc-dot,.cw-toc-link[aria-current="true"] .cw-toc-dot{background:#3cf2e6;border-color:#3cf2e6;transform:scale(1.28);}',
    '.cw-toc-link.is-active .cw-toc-text::after,.cw-toc-link[aria-current="true"] .cw-toc-text::after{content:" · CURRENT";margin-left:4px;color:#3cf2e6;font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:8px;font-weight:500;letter-spacing:.08em;white-space:nowrap;}',
    '.cw-toc-link[data-level="3"].is-active .cw-toc-dot,.cw-toc-link[data-level="3"][aria-current="true"] .cw-toc-dot{background:#ffaa2c;border-color:#ffaa2c;}',
    '.cw-toc-empty{margin:0;padding:8px;color:#6d8a94;font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);font-size:10px;line-height:1.6;}',
    '.cw-mobile-toc{border:1px solid rgba(60,242,230,.16);border-radius:2px;background:rgba(11,16,24,.5);}',
    /* Archive tools: telemetry */
    '.cw-telemetry{display:flex;flex-wrap:wrap;align-items:center;gap:4px 14px;min-height:32px;min-width:0;}',
    '.cw-tel-item{display:inline-flex;align-items:baseline;gap:5px;min-width:0;font-family:var(--cs-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);line-height:1.5;}',
    '.cw-tel-k{color:#6d8a94;font-size:9px;font-weight:500;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;}',
    '.cw-tel-v{color:#e8ffff;font-size:10.5px;font-weight:500;letter-spacing:.02em;white-space:nowrap;}',
    '.cw-tel-status .cw-tel-v{color:#3cf2e6;}',
    /* Archive tools: search marks + CSS Custom Highlight API */
    '::highlight(cyber-search){background-color:rgba(60,242,230,.24);color:#e8ffff;}',
    '::highlight(cyber-search-active){background-color:#ffaa2c;color:#06090f;}',
    'mark.cyber-search-mark{background:rgba(60,242,230,.24);color:#e8ffff;border-radius:2px;padding:0 1px;}',
    'mark.cyber-search-mark.is-current{background:#ffaa2c;color:#06090f;box-shadow:0 0 0 1px rgba(255,170,44,.6);}',
    '#cyber-shell .cyber-reader-body h2:focus,#cyber-shell .cyber-reader-body h3:focus,.cyber-reader-body h2:focus,.cyber-reader-body h3:focus{outline:1px dashed rgba(60,242,230,.6);outline-offset:4px;}',
    /* Motion-paused & reduced motion */
    'html.motion-paused .cw-root *,html.motion-paused .cw-root *::before,html.motion-paused .cw-root *::after{transition-duration:0s !important;animation-play-state:paused !important;}',
    /* Responsive */
    '@media (max-width: 960px){',
    '  .cw-root .cw-radio-stage{grid-template-columns:minmax(0,1fr);}',
    '  .cw-root .cw-vinyl-wrap{max-width:218px;}',
    '  .cw-root .cw-dissect-grid{grid-template-columns:minmax(0,1fr);}',
    '}',
    '@media (max-width: 720px){',
    '  .cw-root .cw-lab-badge{display:none;}',
    '  .cw-root .cw-channel-list{grid-template-columns:minmax(0,1fr);}',
    '  .cw-root .cw-tactic-scenarios{grid-template-columns:minmax(0,1fr);}',
    '  .cw-root .cw-player-cards{grid-template-columns:minmax(0,1fr);}',
    '  .cw-root .cw-tab-btn{min-height:46px;padding:0 11px;gap:5px;}',
    '  .cw-root .cw-tab-en{display:none;}',
    '  .cw-root .cw-act-btn,.cw-root .cw-chip,.cw-root .cw-play-btn,.cw-root .cw-case-btn{min-height:40px;}',
    '  .cw-root .cw-spectrum{height:150px;}',
    '  .cw-root .cw-radio-stage{padding:11px;}',
    '  .cw-root .cw-layer{padding:11px;}',
    '  .cw-toc-link{min-height:42px;}',
    '}',
    '@media (prefers-reduced-motion: reduce){',
    '  .cw-root .cw-tonearm,.cw-root .cw-tab-btn,.cw-root .cw-act-btn,.cw-root .cw-chip,.cw-root .cw-play-btn,.cw-root .cw-ch-btn,.cw-root .cw-tac-scenario,.cw-root .cw-case-btn,.cw-toc-link,.cw-toc-bar,.cw-toc-dot{transition:none !important;}',
    '}'
  ].join('\n');

  function ensureStyles() {
    if (styleInjected) return;
    if (document.getElementById('cw-widgets-style')) {
      styleInjected = true;
      return;
    }
    var style = document.createElement('style');
    style.id = 'cw-widgets-style';
    style.textContent = WIDGET_CSS;
    var parent = document.head || document.documentElement;
    if (parent) parent.appendChild(style);
    styleInjected = true;
  }

  /* ------------------------------------------------------------------------
     Shared note helpers
     ------------------------------------------------------------------------ */
  function createNoteResolver(notes) {
    var list = Array.isArray(notes) ? notes : [];
    return function resolve(noteId, fallbackCode, fallbackLabel) {
      var index = -1;
      for (var i = 0; i < list.length; i += 1) {
        if (list[i] && list[i].id === noteId) {
          index = i;
          break;
        }
      }
      if (index >= 0) {
        var note = list[index];
        return {
          id: noteId,
          code: index < 99 ? 'LOG-' + pad2(index + 1) : (note.code || fallbackCode),
          label: note.shortTitle || note.title || fallbackLabel
        };
      }
      return { id: noteId, code: fallbackCode, label: fallbackLabel };
    };
  }

  function createNoteChip(resolver, noteId, fallbackCode, fallbackLabel, onOpen) {
    var info = resolver(noteId, fallbackCode, fallbackLabel);
    var btn = el('button', {
      type: 'button',
      class: 'cw-chip',
      dataset: { note: noteId },
      title: '打开 ' + info.code + ' · ' + info.label,
      'aria-label': '打开关联手稿 ' + info.code + ' ' + info.label
    }, info.code + ' · ' + info.label);
    btn.addEventListener('click', function () {
      if (typeof onOpen === 'function') onOpen(noteId);
    });
    return btn;
  }

  /* ------------------------------------------------------------------------
     Tactics board — Canvas 2D drawing (no WebGL)
     ------------------------------------------------------------------------ */
  var TACTIC_SCENARIOS = [
    {
      id: 'control',
      code: 'S1',
      hud: '3-2-4-1 POSITIONAL PLAY',
      title: '3-2-4-1 瓜式控场与边后卫内收',
      shortTitle: '3-2-4-1 瓜式控场与边后卫内收',
      duration: 11,
      phases: [
        { until: 0.34, title: '后场组织 · 边后卫内收', detail: '3 名中卫拉开宽度，两名边后卫从边路收进中路，与后腰组成双支点；对手前场压迫被拉出空当。' },
        { until: 0.68, title: '双后腰拉扯 · 横向转移', detail: '双后腰牵制对方中场线，球在肋部与边路之间快速转移，反复撕扯防线重心，制造半步空当。' },
        { until: 1.01, title: '丢球瞬间 · 3 秒扇形反抢', detail: '丢失球权后最近的几名球员立即合拢成扇面，封死向前出球线路，3 秒内把球权抢回来。' }
      ]
    },
    {
      id: 'kdb',
      code: 'S2',
      hud: 'KDB HALF-SPACE THROUGH BALL',
      title: '德布劳内肋部直塞 → 哈兰德反跑终结',
      shortTitle: '德布劳内肋部直塞 → 哈兰德反跑终结',
      duration: 9.6,
      phases: [
        { until: 0.30, title: '01 回撤诱饵 · 哈兰德回撤', detail: '哈兰德先从禁区回撤半步，把两名中卫的重心往中场拉出来。' },
        { until: 0.50, title: '02 肋部观察 · 德布劳内接球', detail: '德布劳内在右侧肋部接球，抬头观察防线身后的空当，等待反跑的那半秒。' },
        { until: 0.74, title: '03 贴地弧线直塞 · 穿透双中卫', detail: '不等球停稳，脚腕一拨送出一脚贴地弧线，绕过中卫脚尖钻进防线身后。' },
        { until: 1.01, title: '04 斜插反跑 · 一击终结', detail: '哈兰德先回撤再突然斜插反跑，卡住身位，面对门将简洁发力完成终结。' }
      ]
    },
    {
      id: 'doku',
      code: 'S3',
      hud: 'DOKU 1v1 vs LOW BLOCK',
      title: '多库边路 1v1 强突破低位防线',
      shortTitle: '多库边路 1v1 强突破低位防线',
      duration: 9.6,
      phases: [
        { until: 0.24, title: '01 左路接球 · 低重心 1v1', detail: '多库在左路拿球，低重心、快步频，正面找对方边后卫单挑。' },
        { until: 0.58, title: '02 急停加速 · 强行撕开边路', detail: '先向内假动作再突然急停加速，靠爆发力从边线外侧强行抹过去。' },
        { until: 0.78, title: '03 底线牵制 · 吸引双人协防', detail: '突破到底线附近，边后卫与中卫被同时吸引过来，中路原本严密的防线露出空当。' },
        { until: 1.01, title: '04 倒三角回传 · 解放中路', detail: '不做勉强的传中，倒三角回敲到点球点附近，让中路包抄的队友在空当里从容终结。' }
      ]
    }
  ];

  function sampleKeys(keys, t, ease) {
    if (!keys || !keys.length) return { x: 0.5, y: 0.5 };
    if (t <= keys[0].t) return { x: keys[0].x, y: keys[0].y };
    for (var i = 0; i < keys.length - 1; i += 1) {
      var a = keys[i];
      var b = keys[i + 1];
      if (t <= b.t) {
        var span = b.t - a.t;
        var u = span > 0 ? (t - a.t) / span : 1;
        if (ease) u = ease(u);
        return { x: lerp(a.x, b.x, u), y: lerp(a.y, b.y, u) };
      }
    }
    var last = keys[keys.length - 1];
    return { x: last.x, y: last.y };
  }

  function quadPoint(p0, c, p1, u) {
    var v = 1 - u;
    var a = v * v;
    var b = 2 * v * u;
    var d = u * u;
    return { x: a * p0.x + b * c.x + d * p1.x, y: a * p0.y + b * c.y + d * p1.y };
  }

  function quadTangent(p0, c, p1, u) {
    var x = 2 * (1 - u) * (c.x - p0.x) + 2 * u * (p1.x - c.x);
    var y = 2 * (1 - u) * (c.y - p0.y) + 2 * u * (p1.y - c.y);
    return { x: x, y: y };
  }

  function drawPitchBase(g, W, H, hudLeft, hudRight) {
    g.save();
    g.fillStyle = PALETTE.ink;
    g.fillRect(0, 0, W, H);

    var padX = Math.max(18, Math.min(34, W * 0.045));
    var padY = Math.max(24, Math.min(34, H * 0.075));
    var fx = padX;
    var fy = padY;
    var fw = W - padX * 2;
    var fh = H - padY * 2;
    var v = { w: W, h: H, fx: fx, fy: fy, fw: fw, fh: fh };

    var glow = g.createRadialGradient(W * 0.5, H * 0.5, Math.max(4, W * 0.04), W * 0.5, H * 0.5, Math.max(W, H) * 0.62);
    glow.addColorStop(0, 'rgba(18, 54, 56, 0.44)');
    glow.addColorStop(0.6, 'rgba(8, 18, 23, 0.24)');
    glow.addColorStop(1, 'rgba(6, 9, 15, 0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);

    g.fillStyle = 'rgba(7, 15, 19, 0.78)';
    g.fillRect(fx, fy, fw, fh);

    /* Electric-cyan grid turf */
    g.save();
    g.beginPath();
    g.rect(fx, fy, fw, fh);
    g.clip();
    var i;
    for (i = 1; i < 20; i += 1) {
      var gx = fx + (fw * i) / 20;
      g.strokeStyle = i % 5 === 0 ? 'rgba(60,242,230,0.11)' : i % 2 === 0 ? 'rgba(60,242,230,0.055)' : 'rgba(60,242,230,0.03)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(Math.round(gx) + 0.5, fy);
      g.lineTo(Math.round(gx) + 0.5, fy + fh);
      g.stroke();
    }
    for (i = 1; i < 12; i += 1) {
      var gy = fy + (fh * i) / 12;
      g.strokeStyle = i % 3 === 0 ? 'rgba(60,242,230,0.09)' : 'rgba(60,242,230,0.035)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(fx, Math.round(gy) + 0.5);
      g.lineTo(fx + fw, Math.round(gy) + 0.5);
      g.stroke();
    }
    g.restore();

    /* Pitch markings */
    g.save();
    var cy = fy + fh / 2;
    var cx = fx + fw / 2;
    var cr = fh * 0.134;

    g.strokeStyle = 'rgba(60,242,230,0.45)';
    g.lineWidth = 1.15;
    g.strokeRect(fx + 0.5, fy + 0.5, fw - 1, fh - 1);

    g.beginPath();
    g.moveTo(cx, fy);
    g.lineTo(cx, fy + fh);
    g.stroke();

    g.beginPath();
    g.ellipse(cx, cy, cr, cr, 0, 0, TAU);
    g.stroke();

    g.beginPath();
    g.arc(cx, cy, 1.7, 0, TAU);
    g.fillStyle = 'rgba(60,242,230,0.65)';
    g.fill();

    var boxW = fw * 0.157;
    var boxH = fh * 0.593;
    var boxY = cy - boxH / 2;
    g.strokeRect(fx, boxY, boxW, boxH);
    g.strokeRect(fx + fw - boxW, boxY, boxW, boxH);

    var sixW = fw * 0.0524;
    var sixH = fh * 0.2694;
    var sixY = cy - sixH / 2;
    g.strokeRect(fx, sixY, sixW, sixH);
    g.strokeRect(fx + fw - sixW, sixY, sixW, sixH);

    g.fillStyle = 'rgba(60,242,230,0.55)';
    g.beginPath();
    g.arc(fx + fw * 0.1048, cy, 1.5, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(fx + fw * 0.8952, cy, 1.5, 0, TAU);
    g.fill();

    var goalH = fh * 0.1076;
    var goalD = Math.max(4, padX * 0.34);
    g.strokeStyle = 'rgba(60,242,230,0.3)';
    g.strokeRect(fx - goalD, cy - goalH / 2, goalD, goalH);
    g.strokeRect(fx + fw, cy - goalH / 2, goalD, goalH);

    g.strokeStyle = 'rgba(60,242,230,0.36)';
    var arcR = Math.max(3, fh * 0.018);
    g.beginPath();
    g.arc(fx, fy, arcR, 0, Math.PI / 2);
    g.stroke();
    g.beginPath();
    g.arc(fx + fw, fy, arcR, Math.PI / 2, Math.PI);
    g.stroke();
    g.beginPath();
    g.arc(fx, fy + fh, arcR, -Math.PI / 2, 0);
    g.stroke();
    g.beginPath();
    g.arc(fx + fw, fy + fh, arcR, Math.PI, Math.PI * 1.5);
    g.stroke();
    g.restore();

    /* HUD captions in the top margin */
    var hudSize = Math.max(8, Math.min(10, W * 0.012));
    g.save();
    g.font = '600 ' + hudSize + 'px ' + CW_MONO;
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(60,242,230,0.78)';
    g.textAlign = 'left';
    g.fillText(hudLeft, 12, 12);
    if (hudRight) {
      g.fillStyle = 'rgba(255,170,44,0.82)';
      g.textAlign = 'right';
      g.fillText(hudRight, W - 12, 12);
    }
    g.restore();
    g.restore();
    return v;
  }

  function px(v, nx) {
    return v.fx + v.fw * nx;
  }

  function py(v, ny) {
    return v.fy + v.fh * ny;
  }

  function drawToken(g, x, y, r, opts) {
    var o = opts || {};
    var color = o.color || PALETTE.amber;
    g.save();
    g.globalAlpha = o.dim ? 0.5 : 1;
    if (o.ring) {
      var ringR = r + Math.max(4, r * 0.45);
      g.beginPath();
      g.arc(x, y, ringR, 0, TAU);
      g.strokeStyle = o.ringColor || color;
      g.lineWidth = 1.5;
      g.setLineDash(o.ringDash || [3, 3]);
      g.globalAlpha = o.dim ? 0.3 : (o.ringAlpha == null ? 0.72 : o.ringAlpha);
      g.stroke();
      g.setLineDash([]);
      g.globalAlpha = o.dim ? 0.5 : 1;
    }
    if (o.glow) {
      g.shadowColor = color;
      g.shadowBlur = 10;
    }
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = o.fill || '#0a1119';
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = o.key ? 2.1 : 1.45;
    g.strokeStyle = color;
    g.stroke();
    if (o.num !== null && o.num !== undefined) {
      g.fillStyle = color;
      g.font = '700 ' + Math.max(8, Math.round(r * 0.95)) + 'px ' + CW_MONO;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(o.num), x, y + 0.5);
    }
    if (o.label) {
      g.fillStyle = o.labelColor || PALETTE.text;
      g.font = '600 ' + Math.max(9, Math.round(r * 0.95)) + 'px ' + CW_SANS;
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText(o.label, x, y + r + 4);
    }
    g.restore();
  }

  function drawBall(g, x, y, prev, radius) {
    var r = radius || 5;
    g.save();
    if (prev) {
      var d = Math.sqrt((x - prev.x) * (x - prev.x) + (y - prev.y) * (y - prev.y));
      if (d > 1.5) {
        g.strokeStyle = 'rgba(255,224,160,0.55)';
        g.lineWidth = Math.max(1.5, r * 0.55);
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(prev.x, prev.y);
        g.lineTo(x, y);
        g.stroke();
      }
    }
    var glow = g.createRadialGradient(x, y, 0, x, y, r * 3.2);
    glow.addColorStop(0, 'rgba(255,170,44,0.42)');
    glow.addColorStop(1, 'rgba(255,170,44,0)');
    g.fillStyle = glow;
    g.beginPath();
    g.arc(x, y, r * 3.2, 0, TAU);
    g.fill();
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = PALETTE.amber;
    g.fill();
    g.lineWidth = 1.2;
    g.strokeStyle = '#fff0d0';
    g.stroke();
    g.beginPath();
    g.arc(x - r * 0.28, y - r * 0.28, r * 0.28, 0, TAU);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fill();
    g.restore();
  }

  function drawArrow(g, x1, y1, x2, y2, color, width, dash, alpha, head) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.sqrt(dx * dx + dy * dy);
    if (len < 1) return;
    var ang = Math.atan2(dy, dx);
    var hSize = head || Math.max(5, width * 3);
    g.save();
    g.globalAlpha = alpha == null ? 1 : alpha;
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = width || 1.6;
    g.setLineDash(dash || []);
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2 - Math.cos(ang) * hSize * 0.5, y2 - Math.sin(ang) * hSize * 0.5);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.moveTo(x2, y2);
    g.lineTo(x2 - hSize * Math.cos(ang - 0.42), y2 - hSize * Math.sin(ang - 0.42));
    g.lineTo(x2 - hSize * Math.cos(ang + 0.42), y2 - hSize * Math.sin(ang + 0.42));
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawBezierPartial(g, p0, c, p1, u, color, width, dash, alpha, head) {
    var uu = clamp01(u);
    if (uu <= 0.001) return;
    var steps = 26;
    var pts = [];
    for (var i = 0; i <= steps; i += 1) {
      var k = (i / steps) * uu;
      pts.push(quadPoint(p0, c, p1, k));
    }
    var last = pts[pts.length - 1];
    var prev = pts[pts.length - 2] || p0;
    var ang = Math.atan2(last.y - prev.y, last.x - prev.x);
    g.save();
    g.globalAlpha = alpha == null ? 1 : alpha;
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = width || 1.8;
    g.lineCap = 'round';
    g.setLineDash(dash || []);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (var j = 1; j < pts.length; j += 1) g.lineTo(pts[j].x, pts[j].y);
    g.stroke();
    g.setLineDash([]);
    if (head) {
      var hSize = head === true ? Math.max(6, (width || 1.8) * 3.2) : head;
      g.beginPath();
      g.moveTo(last.x, last.y);
      g.lineTo(last.x - hSize * Math.cos(ang - 0.42), last.y - hSize * Math.sin(ang - 0.42));
      g.lineTo(last.x - hSize * Math.cos(ang + 0.42), last.y - hSize * Math.sin(ang + 0.42));
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  function drawKeyPath(g, v, keys, upToT, color, width, dash, alpha, head) {
    if (!keys || keys.length < 2) return;
    var pts = [];
    var limit = upToT == null ? Infinity : upToT;
    for (var i = 0; i < keys.length; i += 1) {
      var k = keys[i];
      if (k.t <= limit) {
        pts.push({ x: px(v, k.x), y: py(v, k.y) });
      } else {
        if (i > 0) {
          var prevK = keys[i - 1];
          var span = k.t - prevK.t;
          var u = span > 0 ? clamp01((limit - prevK.t) / span) : 0;
          if (u > 0.001) pts.push({ x: px(v, lerp(prevK.x, k.x, u)), y: py(v, lerp(prevK.y, k.y, u)) });
        }
        break;
      }
    }
    if (pts.length < 2) return;
    var last = pts[pts.length - 1];
    var prev = pts[pts.length - 2];
    var ang = Math.atan2(last.y - prev.y, last.x - prev.x);
    g.save();
    g.globalAlpha = alpha == null ? 1 : alpha;
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = width || 1.8;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.setLineDash(dash || []);
    g.beginPath();
    g.moveTo(pts[0].x, pts[0].y);
    for (var j = 1; j < pts.length; j += 1) g.lineTo(pts[j].x, pts[j].y);
    g.stroke();
    g.setLineDash([]);
    if (head) {
      var hs = head === true ? Math.max(5, (width || 1.8) * 3.2) : head;
      g.beginPath();
      g.moveTo(last.x, last.y);
      g.lineTo(last.x - hs * Math.cos(ang - 0.42), last.y - hs * Math.sin(ang - 0.42));
      g.lineTo(last.x - hs * Math.cos(ang + 0.42), last.y - hs * Math.sin(ang + 0.42));
      g.closePath();
      g.fill();
    }
    g.restore();
  }

  function drawZone(g, v, nx, ny, nw, nh, color, alpha, dash, label, labelColor) {
    if (alpha <= 0.001) return;
    var x = px(v, nx);
    var y = py(v, ny);
    var w = v.fw * nw;
    var h = v.fh * nh;
    g.save();
    g.fillStyle = color;
    g.globalAlpha = alpha;
    g.fillRect(x, y, w, h);
    g.globalAlpha = Math.min(1, alpha * 2.4);
    g.strokeStyle = color;
    g.lineWidth = 1.1;
    g.setLineDash(dash || [4, 4]);
    g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    g.setLineDash([]);
    if (label) {
      g.globalAlpha = Math.max(0.74, Math.min(1, alpha * 4.5));
      g.fillStyle = labelColor || color;
      g.font = '600 ' + Math.max(9, Math.round(Math.min(11, v.w * 0.013))) + 'px ' + CW_MONO;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, x + w / 2, y + h / 2);
    }
    g.restore();
  }

  function drawPulseRing(g, cx, cy, radius, color, alpha) {
    if (alpha <= 0.001) return;
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(cx, cy, radius, 0, TAU);
    g.stroke();
    g.restore();
  }

  /* ---------------------------- Scenario 1 ---------------------------- */
  function drawScenarioControl(g, v, t) {
    var R = v.w < 460 ? 5.6 : Math.max(6.5, Math.min(11, v.w * 0.0138));
    var ballR = Math.max(4, R * 0.46);
    var turnover = { x: 0.575, y: 0.46 };
    var ballKeys = [
      { t: 0.00, x: 0.205, y: 0.30 },
      { t: 0.08, x: 0.205, y: 0.30 },
      { t: 0.19, x: 0.365, y: 0.42 },
      { t: 0.29, x: 0.365, y: 0.42 },
      { t: 0.38, x: 0.575, y: 0.34 },
      { t: 0.46, x: 0.615, y: 0.865 },
      { t: 0.55, x: 0.565, y: 0.645 },
      { t: 0.63, x: 0.585, y: 0.38 },
      { t: 0.685, x: 0.575, y: 0.43 },
      { t: 0.705, x: turnover.x, y: turnover.y },
      { t: 1.00, x: turnover.x + 0.008, y: turnover.y + 0.006 }
    ];
    var ball = sampleKeys(ballKeys, t);
    var ballPrev = sampleKeys(ballKeys, Math.max(0, t - 0.022));

    var tuck = smooth(seg(t, 0.03, 0.32));
    var press = smooth(seg(t, 0.69, 0.97));
    var switchWave = Math.sin(seg(t, 0.30, 0.68) * Math.PI);
    var frontPress = smooth(seg(t, 0.04, 0.26)) * (1 - smooth(seg(t, 0.32, 0.44)));
    var pressAmt = seg(t, 0.69, 1);
    var build = 1 - press;

    /* Zones */
    var zonePulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 16);
    drawZone(g, v, 0.455, 0.155, 0.205, 0.265, PALETTE.cyan, (0.045 + 0.03 * zonePulse) * build, [4, 4], 'HALF-SPACE · 肋部');
    var openU = smooth(seg(t, 0.32, 0.42)) * (1 - smooth(seg(t, 0.54, 0.65)));
    drawZone(g, v, 0.455, 0.585, 0.205, 0.265, PALETTE.amber, 0.03 + 0.12 * openU, [4, 4], null);

    /* Pass arcs */
    var pass1 = seg(t, 0.07, 0.19);
    if (pass1 > 0 && pass1 < 1.25) {
      drawArrow(g, px(v, 0.205), py(v, 0.30), px(v, 0.365), py(v, 0.42), PALETTE.cyan, 1.9, [5, 4], 0.85 * (1 - seg(t, 0.22, 0.30)), 7);
    }
    if (t > 0.24) {
      var u2 = seg(t, 0.29, 0.38);
      drawBezierPartial(g, { x: px(v, 0.365), y: py(v, 0.42) }, { x: px(v, 0.50), y: py(v, 0.40) }, { x: px(v, 0.575), y: py(v, 0.34) }, u2, PALETTE.cyan, 1.9, [5, 4], 0.8, 7);
    }
    if (t > 0.38) {
      var u3 = seg(t, 0.38, 0.46);
      var u3fade = 1 - 0.6 * smooth(seg(t, 0.50, 0.62));
      drawBezierPartial(g, { x: px(v, 0.575), y: py(v, 0.34) }, { x: px(v, 0.72), y: py(v, 0.58) }, { x: px(v, 0.615), y: py(v, 0.865) }, u3, PALETTE.cyan, 1.9, [5, 4], 0.8 * u3fade, 7);
    }
    if (t > 0.46) {
      var u4 = seg(t, 0.46, 0.55);
      drawBezierPartial(g, { x: px(v, 0.615), y: py(v, 0.865) }, { x: px(v, 0.60), y: py(v, 0.78) }, { x: px(v, 0.565), y: py(v, 0.645) }, u4, PALETTE.cyan, 1.9, [5, 4], 0.8 * (1 - 0.5 * smooth(seg(t, 0.60, 0.70))), 7);
    }
    if (t > 0.55) {
      var u5 = seg(t, 0.55, 0.63);
      drawBezierPartial(g, { x: px(v, 0.565), y: py(v, 0.645) }, { x: px(v, 0.52), y: py(v, 0.48) }, { x: px(v, 0.585), y: py(v, 0.38) }, u5, PALETTE.cyan, 1.9, [5, 4], 0.75 * (1 - 0.5 * smooth(seg(t, 0.66, 0.74))), 7);
    }

    /* Inverted full-back motion trails */
    var tuckAlpha = (1 - press) * (1 - 0.45 * smooth(seg(t, 0.42, 0.66)));
    if (tuckAlpha > 0.02 && tuck < 0.99) {
      drawBezierPartial(g, { x: px(v, 0.335), y: py(v, 0.155) }, { x: px(v, 0.25), y: py(v, 0.27) }, { x: px(v, 0.365), y: py(v, 0.415) }, tuck, PALETTE.amber, 1.8, [4, 4], 0.65 * tuckAlpha, true);
      drawBezierPartial(g, { x: px(v, 0.335), y: py(v, 0.845) }, { x: px(v, 0.25), y: py(v, 0.73) }, { x: px(v, 0.365), y: py(v, 0.585) }, tuck, PALETTE.amber, 1.8, [4, 4], 0.65 * tuckAlpha, true);
    }

    /* Opponent block */
    var shiftY = clamp((ball.y - 0.5) * 0.22 * build, -0.055, 0.055);
    var shiftX = 0.022 * switchWave;
    var carrierMove = smooth(seg(t, 0.60, 0.70));
    var carrierX = lerp(0.54 + shiftX, turnover.x, carrierMove) + 0.01 * press;
    var carrierY = lerp(0.40 + shiftY, turnover.y, carrierMove);

    var opps = [
      { x: 0.43 + 0.06 * frontPress, y: 0.415 + (0.35 - 0.415) * frontPress - shiftY * 0.25, num: 9 },
      { x: 0.435 + 0.05 * frontPress, y: 0.585 + (0.565 - 0.585) * frontPress - shiftY * 0.25, num: 10 },
      { x: 0.545 + shiftX + 0.02 * press, y: 0.205 + shiftY * 1.15 - 0.015 * press, num: 7 },
      { x: carrierX, y: carrierY, num: 8, carrier: true },
      { x: 0.54 + shiftX * 0.9 - 0.02 * press, y: 0.60 + shiftY * 1.15 + 0.015 * press, num: 6 },
      { x: 0.555 + shiftX * 0.8, y: 0.80 + shiftY * 1.1 + 0.02 * press, num: 11 },
      { x: 0.72 + shiftX * 0.55, y: 0.245 + shiftY * 0.7, num: 2 },
      { x: 0.705 + shiftX * 0.55, y: 0.415 + shiftY * 0.7, num: 4 },
      { x: 0.705 + shiftX * 0.55, y: 0.585 + shiftY * 0.7, num: 5 },
      { x: 0.72 + shiftX * 0.55, y: 0.755 + shiftY * 0.7, num: 3 },
      { x: 0.925, y: 0.5, num: 1, gk: true }
    ];

    /* Attacker positions */
    var rbp = { x: lerp(0.335, 0.365, tuck), y: lerp(0.155, 0.415, tuck) };
    var lbp = { x: lerp(0.335, 0.365, tuck), y: lerp(0.845, 0.585, tuck) };
    var amR = { x: 0.585 + 0.012 * switchWave, y: 0.345 };
    var amL = { x: 0.585 + 0.012 * switchWave, y: 0.655 };
    var stp = { x: 0.755, y: 0.50 };

    function towardBall(pos, radius) {
      var dx = turnover.x - pos.x;
      var dy = turnover.y - pos.y;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      return { x: turnover.x - (dx / len) * radius, y: turnover.y - (dy / len) * radius };
    }
    function converge(pos, amt) {
      var target = towardBall(pos, 0.058);
      return { x: lerp(pos.x, target.x, amt), y: lerp(pos.y, target.y, amt) };
    }

    /* Press arrows + fan */
    var pressers = [];
    if (press > 0.02) {
      pressers = [
        { from: rbp, to: converge(rbp, press * 0.95), color: PALETTE.amber },
        { from: lbp, to: converge(lbp, press * 0.88), color: PALETTE.amber },
        { from: amR, to: converge(amR, press * 0.95), color: PALETTE.amber },
        { from: amL, to: converge(amL, press * 0.82), color: PALETTE.amber },
        { from: stp, to: converge(stp, press * 0.9), color: PALETTE.amber }
      ];
      pressers.forEach(function (p) {
        drawArrow(g, px(v, p.from.x), py(v, p.from.y), px(v, p.to.x), py(v, p.to.y), p.color, 1.6, [4, 3], 0.55 * press, 6);
      });
      var cx = px(v, turnover.x);
      var cy = py(v, turnover.y);
      var rad = v.fh * 0.25;
      var fanAlpha = 0.09 + 0.05 * Math.sin(t * 34);
      g.save();
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, rad, -0.72, 0.72);
      g.closePath();
      g.fillStyle = 'rgba(255,170,44,' + fanAlpha.toFixed(3) + ')';
      g.fill();
      g.strokeStyle = 'rgba(255,170,44,0.55)';
      g.lineWidth = 1.2;
      g.setLineDash([4, 4]);
      g.stroke();
      g.restore();
    }

    /* Opponent tokens */
    opps.forEach(function (o) {
      var isCarrier = o.carrier && t >= 0.60;
      drawToken(g, px(v, o.x), py(v, o.y), R, {
        color: PALETTE.crimson,
        num: o.num,
        key: false,
        ring: isCarrier,
        ringColor: PALETTE.crimson,
        ringAlpha: isCarrier ? 0.5 + 0.3 * Math.sin(t * 22) : 0.5,
        dim: false
      });
    });

    /* Attackers */
    var gk = { x: 0.055, y: 0.5 };
    drawToken(g, px(v, gk.x), py(v, gk.y), R, { color: PALETTE.cyan, num: 1, key: false, label: t < 0.1 ? null : null });
    drawToken(g, px(v, 0.205), py(v, 0.30), R, { color: PALETTE.amber, num: 5 });
    drawToken(g, px(v, 0.175), py(v, 0.50), R, { color: PALETTE.amber, num: 3 });
    drawToken(g, px(v, 0.205), py(v, 0.70), R, { color: PALETTE.amber, num: 24 });

    var rbPos = converge(rbp, press * 0.95);
    var lbPos = converge(lbp, press * 0.88);
    var amRPos = converge(amR, press * 0.95);
    var amLPos = converge(amL, press * 0.82);
    var stPos = converge(stp, press * 0.9);

    drawToken(g, px(v, rbPos.x), py(v, rbPos.y), R, {
      color: PALETTE.amber, num: 2, key: tuck > 0.35 && press < 0.2,
      label: (tuck > 0.55 && press < 0.12) ? '内收' : null
    });
    drawToken(g, px(v, lbPos.x), py(v, lbPos.y), R, {
      color: PALETTE.amber, num: 25, key: tuck > 0.35 && press < 0.2
    });

    var rw = { x: 0.615 + 0.02 * switchWave, y: 0.135 };
    var lw = { x: 0.615 + 0.02 * switchWave, y: 0.865 };
    drawToken(g, px(v, rw.x), py(v, rw.y), R, { color: PALETTE.amber, num: 47 });
    drawToken(g, px(v, lw.x), py(v, lw.y), R, {
      color: PALETTE.amber, num: 20,
      ring: t > 0.42 && t < 0.55,
      ringColor: PALETTE.cyan
    });
    drawToken(g, px(v, amRPos.x), py(v, amRPos.y), R, { color: PALETTE.amber, num: 8 });
    drawToken(g, px(v, amLPos.x), py(v, amLPos.y), R, { color: PALETTE.amber, num: 10 });
    drawToken(g, px(v, stPos.x), py(v, stPos.y), R, { color: PALETTE.amber, num: 9 });

    if (tuck > 0.6 && press < 0.3) {
      g.save();
      g.globalAlpha = (1 - press) * 0.75;
      g.fillStyle = PALETTE.cyan;
      g.font = '600 ' + Math.max(8, Math.round(R * 0.86)) + 'px ' + CW_MONO;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('双后腰 · INVERTED FBs', px(v, 0.455), py(v, 0.5));
      g.restore();
    }

    /* Ball */
    drawBall(g, px(v, ball.x), py(v, ball.y), { x: px(v, ballPrev.x), y: py(v, ballPrev.y) }, ballR);

    /* Press countdown ring */
    if (pressAmt > 0 && t >= 0.69) {
      var rem = Math.max(1, Math.ceil((1 - pressAmt) * 3 - 0.001));
      var bx = px(v, ball.x);
      var by = py(v, ball.y);
      g.save();
      g.strokeStyle = PALETTE.amber;
      g.globalAlpha = 0.75;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(bx, by, R + 9, -Math.PI / 2, -Math.PI / 2 + TAU * clamp01(1 - pressAmt));
      g.stroke();
      g.globalAlpha = 1;
      g.fillStyle = PALETTE.amber;
      g.font = '700 ' + Math.max(10, Math.round(R * 1.25)) + 'px ' + CW_MONO;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(rem + 's', bx, by - R - 14);
      g.restore();
    }
  }

  /* ---------------------------- Scenario 2 ---------------------------- */
  function drawScenarioKdb(g, v, t) {
    var R = v.w < 460 ? 5.6 : Math.max(6.5, Math.min(11, v.w * 0.0138));
    var ballR = Math.max(4, R * 0.46);

    var hStart = { x: 0.735, y: 0.50 };
    var hDrop = { x: 0.615, y: 0.485 };
    var hRun = { x: 0.855, y: 0.345 };
    var dropU = smooth(seg(t, 0.03, 0.28));
    var runU = smooth(seg(t, 0.40, 0.68));
    var haal;
    if (t < 0.40) {
      haal = { x: lerp(hStart.x, hDrop.x, dropU), y: lerp(hStart.y, hDrop.y, dropU) };
    } else if (t < 0.74) {
      haal = { x: lerp(hDrop.x, hRun.x, runU), y: lerp(hDrop.y, hRun.y, runU) };
    } else {
      var postU = smooth(seg(t, 0.74, 0.95));
      haal = { x: lerp(hRun.x, 0.895, postU), y: lerp(hRun.y, 0.405, postU) };
    }
    var kdbEase = smooth(seg(t, 0.02, 0.46));
    var kdb = { x: lerp(0.505, 0.545, kdbEase), y: lerp(0.275, 0.265, kdbEase) };

    var cbStep = smooth(seg(t, 0.04, 0.29)) * (1 - smooth(seg(t, 0.40, 0.58)));
    var cbTurn = smooth(seg(t, 0.40, 0.70));
    var cb1 = {
      x: 0.79 + (0.715 - 0.79) * cbStep + (0.805 - 0.79) * cbTurn,
      y: 0.405 + (0.415 - 0.405) * cbStep + (0.398 - 0.405) * cbTurn
    };
    var cb2 = {
      x: 0.795 + (0.72 - 0.795) * cbStep + (0.80 - 0.795) * cbTurn,
      y: 0.585 + (0.59 - 0.585) * cbStep + (0.575 - 0.585) * cbTurn
    };
    var gkShift = smooth(seg(t, 0.70, 0.86));
    var gk = { x: lerp(0.955, 0.948, gkShift), y: lerp(0.5, 0.432, gkShift) };

    function ballAt(time) {
      var p0 = { x: 0.40, y: 0.31 };
      var recv = { x: 0.51, y: 0.275 };
      if (time <= 0.16) return p0;
      if (time <= 0.24) {
        var u = seg(time, 0.16, 0.24);
        return { x: lerp(p0.x, recv.x, u), y: lerp(p0.y, recv.y, u) };
      }
      if (time <= 0.50) {
        var u2 = smooth(seg(time, 0.24, 0.40));
        return { x: lerp(recv.x, 0.545, u2), y: lerp(recv.y, 0.265, u2) };
      }
      if (time <= 0.735) {
        var u3 = seg(time, 0.50, 0.735);
        return quadPoint({ x: 0.545, y: 0.265 }, { x: 0.69, y: 0.345 }, { x: 0.805, y: 0.35 }, u3);
      }
      if (time <= 0.79) {
        var u4 = seg(time, 0.735, 0.79);
        return { x: lerp(0.805, 0.878, u4), y: lerp(0.35, 0.36, u4) };
      }
      if (time <= 0.885) {
        var u5 = seg(time, 0.79, 0.885);
        return { x: lerp(0.878, 0.992, u5), y: lerp(0.36, 0.50, u5) };
      }
      return { x: 0.992, y: 0.50 };
    }
    var ball = ballAt(t);
    var ballPrev = ballAt(Math.max(0, t - 0.02));

    /* Context players */
    var dimAtk = [
      { x: 0.44, y: 0.60, num: 8 },
      { x: 0.47, y: 0.74, num: 20 },
      { x: 0.55, y: 0.12, num: 47 },
      { x: 0.36, y: 0.44, num: 3 }
    ];
    var dimOpp = [
      { x: 0.63, y: 0.58, num: 6 },
      { x: 0.63, y: 0.22, num: 8 },
      { x: 0.835, y: 0.73, num: 4 },
      { x: 0.80, y: 0.17, num: 2 }
    ];
    dimOpp.forEach(function (o) {
      drawToken(g, px(v, o.x), py(v, o.y), R * 0.86, { color: PALETTE.crimson, num: o.num, dim: true });
    });
    dimAtk.forEach(function (o) {
      drawToken(g, px(v, o.x), py(v, o.y), R * 0.86, { color: PALETTE.amber, num: o.num, dim: true });
    });

    /* CB step-up arrows */
    var stepAlpha = (1 - cbTurn) * cbStep * 0.55;
    if (stepAlpha > 0.02) {
      drawArrow(g, px(v, 0.79), py(v, 0.405), px(v, 0.715), py(v, 0.415), PALETTE.crimson, 1.6, [4, 3], stepAlpha, 6);
      drawArrow(g, px(v, 0.795), py(v, 0.585), px(v, 0.72), py(v, 0.59), PALETTE.crimson, 1.6, [4, 3], stepAlpha, 6);
    }

    /* Haaland decoy drop + diagonal run path */
    var dropAlpha = smooth(seg(t, 0.02, 0.10)) * (1 - smooth(seg(t, 0.36, 0.48)));
    if (dropAlpha > 0.02) {
      drawArrow(g, px(v, hStart.x), py(v, hStart.y), px(v, hDrop.x), py(v, hDrop.y), PALETTE.amber, 1.7, [4, 4], 0.7 * dropAlpha, 7);
      g.save();
      g.globalAlpha = 0.85 * dropAlpha;
      g.fillStyle = PALETTE.amber;
      g.font = '600 ' + Math.max(8, Math.round(R * 0.92)) + 'px ' + CW_SANS;
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      g.fillText('回撤诱饵', px(v, 0.645), py(v, 0.555));
      g.restore();
    }
    if (t > 0.30) {
      var runPathAlpha = 0.28 * smooth(seg(t, 0.30, 0.40));
      drawBezierPartial(g, { x: px(v, hDrop.x), y: py(v, hDrop.y) }, { x: px(v, 0.705), y: py(v, 0.465) }, { x: px(v, hRun.x), y: py(v, hRun.y) }, 1, PALETTE.amber, 1.6, [4, 4], runPathAlpha, 0);
      var runProgress = seg(t, 0.40, 0.68);
      if (runProgress > 0.01 && runProgress < 0.999) {
        drawBezierPartial(g, { x: px(v, hDrop.x), y: py(v, hDrop.y) }, { x: px(v, 0.705), y: py(v, 0.465) }, { x: px(v, hRun.x), y: py(v, hRun.y) }, runProgress, PALETTE.amber, 2.4, [], 0.85, 8);
      } else if (runProgress >= 0.999) {
        drawBezierPartial(g, { x: px(v, hDrop.x), y: py(v, hDrop.y) }, { x: px(v, 0.705), y: py(v, 0.465) }, { x: px(v, hRun.x), y: py(v, hRun.y) }, 1, PALETTE.amber, 2.2, [], 0.55, 8);
      }
    }

    /* KDB through-ball arc */
    var passP0 = { x: px(v, 0.545), y: py(v, 0.265) };
    var passC = { x: px(v, 0.69), y: py(v, 0.345) };
    var passP1 = { x: px(v, 0.805), y: py(v, 0.35) };
    if (t > 0.44) {
      var passReveal = seg(t, 0.50, 0.735);
      drawBezierPartial(g, passP0, passC, passP1, 1, PALETTE.cyan, 1.4, [4, 5], 0.24 * smooth(seg(t, 0.44, 0.50)), 0);
      if (passReveal > 0.005) {
        drawBezierPartial(g, passP0, passC, passP1, passReveal, PALETTE.cyan, 2.3, [], 0.9, passReveal < 0.995 ? 7 : 0);
      }
      if (passReveal >= 0.995) {
        drawBezierPartial(g, passP0, passC, passP1, 1, PALETTE.cyan, 2, [], Math.max(0.28, 0.7 - 0.45 * smooth(seg(t, 0.86, 0.96))), 0);
      }
    }

    /* Shot trail */
    if (t > 0.79) {
      var shotU = seg(t, 0.79, 0.885);
      drawArrow(g, px(v, 0.878), py(v, 0.36), px(v, lerp(0.878, 0.992, shotU)), py(v, lerp(0.36, 0.50, shotU)), PALETTE.amber, 2.2, [], 0.75 * (1 - 0.5 * smooth(seg(t, 0.90, 0.98))), 8);
    }

    /* Goalkeeper + CBs */
    drawToken(g, px(v, gk.x), py(v, gk.y), R, { color: PALETTE.crimson, num: 1, gk: true });
    drawToken(g, px(v, cb1.x), py(v, cb1.y), R, { color: PALETTE.crimson, num: 4, key: t > 0.48 && t < 0.72 });
    drawToken(g, px(v, cb2.x), py(v, cb2.y), R, { color: PALETTE.crimson, num: 5, key: false });

    /* KDB & Haaland tokens */
    drawToken(g, px(v, kdb.x), py(v, kdb.y), R * 1.06, {
      color: PALETTE.amber, num: 17, key: true, label: 'KDB', glow: true
    });
    drawToken(g, px(v, haal.x), py(v, haal.y), R * 1.06, {
      color: PALETTE.amber, num: 9, key: true, label: '哈兰德', glow: t > 0.40
    });

    /* KDB release pulse */
    var releaseU = seg(t, 0.50, 0.62);
    if (releaseU > 0 && releaseU < 1) {
      drawPulseRing(g, px(v, kdb.x), py(v, kdb.y), R + 3 + releaseU * R * 2.2, PALETTE.cyan, (1 - releaseU) * 0.65);
    }

    /* Ball */
    drawBall(g, px(v, ball.x), py(v, ball.y), { x: px(v, ballPrev.x), y: py(v, ballPrev.y) }, ballR);

    /* Goal flash */
    if (t > 0.885) {
      var goalU = seg(t, 0.885, 0.99);
      var gx = px(v, 0.99);
      var gy = py(v, 0.50);
      var gr = g.createRadialGradient(gx, gy, 0, gx, gy, v.fh * 0.28);
      gr.addColorStop(0, 'rgba(255,170,44,' + (0.42 * (1 - goalU * 0.5)).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,170,44,0)');
      g.save();
      g.fillStyle = gr;
      g.fillRect(px(v, 0.62), py(v, 0.16), v.fw * 0.38, v.fh * 0.68);
      drawPulseRing(g, gx, gy, 8 + goalU * 26, PALETTE.amber, (1 - goalU) * 0.7);
      g.globalAlpha = 0.95;
      g.fillStyle = PALETTE.amber;
      g.font = '700 ' + Math.max(11, Math.round(R * 1.2)) + 'px ' + CW_MONO;
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      g.fillText('GOAL // 一击终结', px(v, 0.975), py(v, 0.73));
      g.restore();
    }
  }

  /* ---------------------------- Scenario 3 ---------------------------- */
  function drawScenarioDoku(g, v, t) {
    var R = v.w < 460 ? 5.6 : Math.max(6.5, Math.min(11, v.w * 0.0138));
    var ballR = Math.max(4, R * 0.46);

    var DOKU_KEYS = [
      { t: 0.00, x: 0.47, y: 0.16 },
      { t: 0.10, x: 0.505, y: 0.195 },
      { t: 0.20, x: 0.535, y: 0.155 },
      { t: 0.34, x: 0.665, y: 0.135 },
      { t: 0.48, x: 0.785, y: 0.125 },
      { t: 0.58, x: 0.855, y: 0.145 },
      { t: 0.76, x: 0.86, y: 0.155 },
      { t: 1.00, x: 0.855, y: 0.16 }
    ];
    var RB_KEYS = [
      { t: 0.00, x: 0.64, y: 0.205 },
      { t: 0.10, x: 0.625, y: 0.19 },
      { t: 0.20, x: 0.63, y: 0.195 },
      { t: 0.34, x: 0.665, y: 0.19 },
      { t: 0.48, x: 0.735, y: 0.175 },
      { t: 0.60, x: 0.79, y: 0.185 },
      { t: 0.78, x: 0.825, y: 0.195 },
      { t: 1.00, x: 0.82, y: 0.19 }
    ];
    var CB1_KEYS = [
      { t: 0.00, x: 0.75, y: 0.40 },
      { t: 0.34, x: 0.755, y: 0.385 },
      { t: 0.52, x: 0.79, y: 0.30 },
      { t: 0.64, x: 0.82, y: 0.25 },
      { t: 0.78, x: 0.81, y: 0.27 },
      { t: 0.90, x: 0.78, y: 0.38 },
      { t: 1.00, x: 0.785, y: 0.40 }
    ];
    var CB2_KEYS = [
      { t: 0.00, x: 0.77, y: 0.59 },
      { t: 0.32, x: 0.765, y: 0.585 },
      { t: 0.52, x: 0.745, y: 0.54 },
      { t: 0.74, x: 0.735, y: 0.525 },
      { t: 0.88, x: 0.76, y: 0.50 },
      { t: 1.00, x: 0.765, y: 0.51 }
    ];
    var RUN_KEYS = [
      { t: 0.00, x: 0.60, y: 0.56 },
      { t: 0.28, x: 0.605, y: 0.555 },
      { t: 0.52, x: 0.67, y: 0.52 },
      { t: 0.72, x: 0.742, y: 0.475 },
      { t: 0.875, x: 0.745, y: 0.475 },
      { t: 1.00, x: 0.76, y: 0.47 }
    ];

    var doku = sampleKeys(DOKU_KEYS, t);
    var dokuPrev = sampleKeys(DOKU_KEYS, Math.max(0, t - 0.03));
    var rb = sampleKeys(RB_KEYS, t, smooth);
    var cb1 = sampleKeys(CB1_KEYS, t, smooth);
    var cb2 = sampleKeys(CB2_KEYS, t, smooth);
    var runner = sampleKeys(RUN_KEYS, t, smooth);

    function ballAt(time) {
      if (time <= 0.08) {
        var u = seg(time, 0.02, 0.08);
        return { x: lerp(0.37, 0.482, u), y: lerp(0.22, 0.172, u) };
      }
      if (time <= 0.76) {
        var d = sampleKeys(DOKU_KEYS, time);
        return { x: d.x + 0.012, y: d.y + 0.012 };
      }
      if (time <= 0.875) {
        var u2 = smooth(seg(time, 0.76, 0.875));
        return quadPoint({ x: 0.872, y: 0.162 }, { x: 0.815, y: 0.31 }, { x: 0.745, y: 0.475 }, u2);
      }
      if (time <= 0.955) {
        var u3 = seg(time, 0.875, 0.955);
        return { x: lerp(0.745, 0.992, u3), y: lerp(0.475, 0.52, u3) };
      }
      return { x: 0.992, y: 0.52 };
    }
    var ball = ballAt(t);
    var ballPrev = ballAt(Math.max(0, t - 0.02));

    /* Central opening zone */
    var openU = smooth(seg(t, 0.52, 0.64)) * (1 - smooth(seg(t, 0.88, 0.97)));
    var zonePulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 20);
    drawZone(g, v, 0.675, 0.34, 0.145, 0.145, PALETTE.amber, openU * (0.1 + 0.06 * zonePulse), [4, 4], '中路空当');

    /* Other context players */
    var dimOpp = [
      { x: 0.77, y: 0.79, num: 3 },
      { x: 0.955, y: 0.5, num: 1, gk: true }
    ];
    var dmShift = smooth(seg(t, 0.76, 0.92));
    var dm1 = { x: lerp(0.63, 0.70, dmShift), y: lerp(0.40, 0.45, dmShift), num: 6 };
    var dm2 = { x: lerp(0.63, 0.68, dmShift), y: lerp(0.63, 0.555, dmShift), num: 8 };

    var dimAtk = [
      { x: 0.475, y: 0.42, num: 8 },
      { x: 0.53, y: 0.73, num: 20 }
    ];
    dimAtk.forEach(function (o) {
      drawToken(g, px(v, o.x), py(v, o.y), R * 0.86, { color: PALETTE.amber, num: o.num, dim: true });
    });
    dimOpp.forEach(function (o) {
      drawToken(g, px(v, o.x), py(v, o.y), R * 0.86, { color: o.gk ? PALETTE.crimson : PALETTE.crimson, num: o.num, dim: true });
    });
    drawToken(g, px(v, dm1.x), py(v, dm1.y), R * 0.9, { color: PALETTE.crimson, num: dm1.num, dim: true });
    drawToken(g, px(v, dm2.x), py(v, dm2.y), R * 0.9, { color: PALETTE.crimson, num: dm2.num, dim: true });

    /* Doku run trail (faint full path + bright traveled part) */
    var dokuRoute = DOKU_KEYS.filter(function (k) { return k.t <= 0.76; });
    drawKeyPath(g, v, dokuRoute, 0.76, PALETTE.amber, 1.5, [4, 4], 0.26, 0);
    if (t > 0.02) {
      drawKeyPath(g, v, dokuRoute, Math.min(t, 0.76), PALETTE.amber, 2.2, [], 0.75, t < 0.76 ? 7 : 0);
    }

    /* Feint marker */
    var feintAlpha = smooth(seg(t, 0.06, 0.12)) * (1 - smooth(seg(t, 0.21, 0.30)));
    if (feintAlpha > 0.02) {
      drawPulseRing(g, px(v, 0.505), py(v, 0.195), R + 3 + 4 * (1 - feintAlpha), PALETTE.cyan, 0.6 * feintAlpha);
      g.save();
      g.globalAlpha = 0.9 * feintAlpha;
      g.fillStyle = PALETTE.cyan;
      g.font = '600 ' + Math.max(8, Math.round(R * 0.9)) + 'px ' + CW_SANS;
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText('急停变向', px(v, 0.54), py(v, 0.095));
      g.restore();
    }

    /* Burst speed lines */
    var burst = smooth(seg(t, 0.22, 0.28)) * (1 - smooth(seg(t, 0.48, 0.58)));
    if (burst > 0.02) {
      var ddx = doku.x - dokuPrev.x;
      var ddy = doku.y - dokuPrev.y;
      var dl = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
      var ux = ddx / dl;
      var uy = ddy / dl;
      var nx = -uy;
      var ny = ux;
      g.save();
      g.strokeStyle = PALETTE.cyan;
      g.globalAlpha = 0.55 * burst;
      g.lineWidth = 1.4;
      g.lineCap = 'round';
      for (var s = -1; s <= 1; s += 1) {
        var baseX = px(v, doku.x) - ux * (R + 8) + nx * s * (R * 0.55);
        var baseY = py(v, doku.y) - uy * (R + 8) + ny * s * (R * 0.55);
        var len = (R * (1.25 + (s === 0 ? 0.45 : 0.1)));
        g.beginPath();
        g.moveTo(baseX, baseY);
        g.lineTo(baseX - ux * len, baseY - uy * len);
        g.stroke();
      }
      g.restore();
    }

    /* CB1 double-team arrow */
    var cbPullAlpha = smooth(seg(t, 0.40, 0.54)) * (1 - smooth(seg(t, 0.72, 0.82)));
    if (cbPullAlpha > 0.02) {
      drawBezierPartial(g, { x: px(v, 0.75), y: py(v, 0.40) }, { x: px(v, 0.74), y: py(v, 0.31) }, { x: px(v, cb1.x), y: py(v, cb1.y) }, 1, PALETTE.crimson, 1.6, [4, 3], 0.62 * cbPullAlpha, 6);
      g.save();
      g.globalAlpha = 0.9 * cbPullAlpha;
      g.fillStyle = PALETTE.crimson;
      g.font = '600 ' + Math.max(8, Math.round(R * 0.88)) + 'px ' + CW_SANS;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('吸引双人协防', px(v, 0.735), py(v, 0.31));
      g.restore();
    }

    /* Cutback pass arc */
    var cutP0 = { x: px(v, 0.872), y: py(v, 0.162) };
    var cutC = { x: px(v, 0.815), y: py(v, 0.31) };
    var cutP1 = { x: px(v, 0.745), y: py(v, 0.475) };
    if (t > 0.70) {
      var cutFaint = smooth(seg(t, 0.70, 0.76));
      drawBezierPartial(g, cutP0, cutC, cutP1, 1, PALETTE.cyan, 1.4, [4, 5], 0.25 * cutFaint, 0);
      var cutU = seg(t, 0.76, 0.875);
      if (cutU > 0.005) {
        drawBezierPartial(g, cutP0, cutC, cutP1, cutU, PALETTE.cyan, 2.4, [], 0.92, cutU < 0.995 ? 7 : 0);
      }
      if (cutU >= 0.995) {
        drawBezierPartial(g, cutP0, cutC, cutP1, 1, PALETTE.cyan, 2, [], Math.max(0.28, 0.7 - 0.45 * smooth(seg(t, 0.93, 1))), 0);
      }
    }

    /* Shot trail */
    if (t > 0.875) {
      var shotU = seg(t, 0.875, 0.955);
      drawArrow(g, px(v, 0.745), py(v, 0.475), px(v, lerp(0.745, 0.992, shotU)), py(v, lerp(0.475, 0.52, shotU)), PALETTE.amber, 2.2, [], 0.78 * (1 - 0.5 * smooth(seg(t, 0.97, 1))), 8);
    }

    /* Defenders (RB + CBs) */
    drawToken(g, px(v, rb.x), py(v, rb.y), R, { color: PALETTE.crimson, num: 2, key: t > 0.24 && t < 0.64 });
    drawToken(g, px(v, cb1.x), py(v, cb1.y), R, { color: PALETTE.crimson, num: 4, key: t > 0.46 && t < 0.80 });
    drawToken(g, px(v, cb2.x), py(v, cb2.y), R, { color: PALETTE.crimson, num: 5 });

    /* Central runner + Doku */
    drawToken(g, px(v, runner.x), py(v, runner.y), R * 1.04, {
      color: PALETTE.amber, num: 19, key: t > 0.62, label: (t > 0.58 && t < 0.92) ? '中路包抄' : null, glow: t > 0.76
    });
    drawToken(g, px(v, doku.x), py(v, doku.y), R * 1.08, {
      color: PALETTE.amber, num: 11, key: true, label: '多库', glow: true,
      ring: t > 0.22 && t < 0.60, ringColor: PALETTE.cyan, ringAlpha: 0.55
    });

    /* Ball */
    drawBall(g, px(v, ball.x), py(v, ball.y), { x: px(v, ballPrev.x), y: py(v, ballPrev.y) }, ballR);

    /* Goal flash */
    if (t > 0.955) {
      var goalU = seg(t, 0.955, 1);
      var gx = px(v, 0.99);
      var gy = py(v, 0.52);
      var gr = g.createRadialGradient(gx, gy, 0, gx, gy, v.fh * 0.26);
      gr.addColorStop(0, 'rgba(255,170,44,' + (0.4 * (1 - goalU * 0.4)).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,170,44,0)');
      g.save();
      g.fillStyle = gr;
      g.fillRect(px(v, 0.64), py(v, 0.2), v.fw * 0.36, v.fh * 0.64);
      drawPulseRing(g, gx, gy, 8 + goalU * 24, PALETTE.amber, (1 - goalU) * 0.7);
      g.restore();
    }
  }

  function drawTacticFrame(g, W, H, scenarioIndex, t) {
    if (!g || W < 20 || H < 20) return;
    var sc = TACTIC_SCENARIOS[clamp(scenarioIndex | 0, 0, TACTIC_SCENARIOS.length - 1)];
    var timeLabel = 'T+' + (t * sc.duration).toFixed(1) + 's';
    var v = drawPitchBase(g, W, H, sc.code + ' // ' + sc.hud, timeLabel);
    g.save();
    if (sc.id === 'control') drawScenarioControl(g, v, t);
    else if (sc.id === 'kdb') drawScenarioKdb(g, v, t);
    else drawScenarioDoku(g, v, t);
    g.restore();
  }

  /* ------------------------------------------------------------------------
     Dissect workbench data (faithful to the manuscript)
     ------------------------------------------------------------------------ */
  var DISSECT_KEY = 'qg-cyber-dissect-v1';

  var DISSECT_LAYERS = [
    {
      id: 'l1',
      tag: 'L1',
      title: '事实层',
      desc: '把「发生了什么」和「我猜这意味着什么」硬分开。',
      placeholder: '只写原话、时间、具体动作；把「他肯定/他就是」单独标成待验证的推测……',
      diagnostics: [
        '只写原话、时间与具体动作',
        '把「他肯定 / 他就是」标成待验证推测',
        '既不放大恶意，也不替越界或失信找补'
      ]
    },
    {
      id: 'l2',
      tag: 'L2',
      title: '逻辑层',
      desc: '冷着脸检查：前提成立吗？结论是不是从前提推出来的？有没有前后两套标准？',
      placeholder: '标出对话里的断点：偷换了什么议题、哪句用动机盖过了结果、哪里在双标……',
      diagnostics: [
        '偷换议题：绕开具体问题，改审我的态度或翻旧账',
        '以动机覆盖结果：「出发点好」不能抵消实际麻烦',
        '情绪强度替代论证 / 双重标准：谁更委屈谁有理、两套标准切换'
      ]
    },
    {
      id: 'l3',
      tag: 'L3',
      title: '情绪需求层',
      desc: '绕过字面，看清对方在护什么，也照见自己哪根弦被拨动。',
      placeholder: '对方想护住什么面子、推掉什么愧疚？我这边被戳中的是怕被敷衍、怕被拿捏，还是怕显得被动？',
      diagnostics: [
        '看见对方：护面子 / 推卸愧疚 / 试探我会不会让步',
        '照见自己：哪根弦被拨动（怕被敷衍、怕被拿捏、怕被动）',
        '理解动机 ≠ 替行为埋单，也不等于无底线迁就'
      ]
    },
    {
      id: 'l4',
      tag: 'L4',
      title: '边界与动作层',
      desc: '划清各自责任，挑一个最低成本、符合关系深浅的下一步动作。',
      placeholder: '哪部分归我负责、哪部分不归我？下一步具体做什么：一句话、一次冷处理，还是公事公办留记录？',
      diagnostics: [
        '已划清：哪部分归我负责，哪部分不归我',
        '动作成本最低，且匹配关系深浅',
        '不靠当场辩赢，先把主动权拿回来'
      ]
    }
  ];

  var DISSECT_CASES = {
    A: {
      id: 'A',
      label: '案例 A · 临时爽约还倒打一耙',
      short: '案例 A · 临时爽约还倒打一耙',
      layers: {
        l1: {
          diag: [true, true, true],
          text: '事实：原本明确约好周六一起办事；对方周五深夜才发来一句临时有事去不了，并补了一句「你也一直没再确认，我以为你不急」。\n推测：他根本不在乎这次约定、故意把责任推给我——先标成待验证，不急着当结论。'
        },
        l2: {
          diag: [true, false, false],
          text: '「没再二次确认」推不出「可以默认取消」，这是用我的习惯替他的失信分担责任。原约定是事实，临时爽约是他的选择，不能反过来变成我的义务。'
        },
        l3: {
          diag: [true, true, true],
          text: '对方大概率知道自己理亏，想找个借口把愧疚感往外推一点，让自己好受些。\n我被拨动的弦：讨厌被临时放鸽子，也怕自己显得太好说话。理解他想护面子，不等于我要替他的失信埋单。'
        },
        l4: {
          diag: [true, true, true],
          text: '爽约是他的责任，我不必为「没提前追问」自责，也不用费力争谁记错了。\n下一步：平平淡淡回一句「行，那这次先算了，以后有变动尽量提前说一声」，同时在心里把他的靠谱程度往下调一档。'
        }
      }
    },
    B: {
      id: 'B',
      label: '案例 B · 隔六小时只回一个「行」',
      short: '案例 B · 隔六小时只回一个「行」',
      layers: {
        l1: {
          diag: [true, true, true],
          text: '事实只有两件：回复间隔了六小时，回复内容是一两个字「行」。\n推测：他在敷衍我、对刚才那件事不满、故意冷处理、根本不在乎我的想法——这些全是脑子在零点几秒内补完的剧情，不是原话。'
        },
        l2: {
          diag: [false, false, false],
          text: '这两个字本身没有可拆的逻辑论证，先别把自己的推测当成前提。也可能只是对方在忙、累了、嘴瓢或没过脑子随口一答；先确认有没有真正的逻辑断点，再决定要不要往下拆。'
        },
        l3: {
          diag: [false, true, true],
          text: '六小时和「行」本身不说明恶意，却刚好蹭到我在意的地方：讨厌被敷衍，也怕自己在一段关系里显得太主动。\n先分清：这是我的警报器响得早，还是对方长期如此。理解自己的情绪，不等于立刻按最坏剧本反击。'
        },
        l4: {
          diag: [true, true, true],
          text: '先不顺着脑补的剧情去质问。最低成本动作：如果事情不急，等平静后只问具体问题（例如「周六的事还按原计划吗」）；如果只是日常闲聊，就把期待放回正常水位，不为两个字耗掉一晚。'
        }
      }
    },
    C: {
      id: 'C',
      label: '案例 C · 双标犬儒者的道德绑架',
      short: '案例 C · 双标犬儒者的道德绑架',
      layers: {
        l1: {
          diag: [true, true, true],
          text: '事实：他平时把「人都是利己的、谁也不欠谁」挂在嘴边；轮到他需要我配合、替他收拾烂摊子时，又搬出「你怎么这么计较」「大家都是朋友干嘛分这么清」「做人不要太冷漠」。两套原话都真实存在，时间顺序清楚。'
        },
        l2: {
          diag: [true, true, true],
          text: '偷换议题：从具体请求偏到「你太计较 / 太冷漠」。\n以动机覆盖结果：用「朋友情分」掩盖单方面占便宜。\n双重标准：对自己用丛林法则，对别人用道德账本——轮到自己图方便叫灵活，轮到我拒绝就叫没有规矩。'
        },
        l3: {
          diag: [true, true, true],
          text: '对方护的是面子和即时利益，习惯用道德词把愧疚与责任推出去。\n我被拨动的弦：怕被说计较、怕撕破脸，也怕自己真变成他口中冷漠的人。理解他的匮乏，不代表要按他的规则埋单。'
        },
        l4: {
          diag: [true, true, true],
          text: '他的课题归他，我不必教育或辩赢一个装睡的人。\n下一步：把关系略微放僵——回复慢一点、客套多一点、私人话题不接；必须协作就公事公办、留记录；绝不把他介绍进自己的其他朋友圈。'
        }
      }
    }
  };

  /* ------------------------------------------------------------------------
     05 LAB / 实验 三合一工作台
     ------------------------------------------------------------------------ */
  function createLabDeck(hostEl, ctx) {
    var noopApi = {
      setTab: function () { return false; },
      activate: function () { return { active: false, mounted: false }; },
      pause: function () { return { active: false, mounted: false }; },
      hibernate: function () { return { active: false, mounted: false }; },
      destroy: function () {},
      state: function () { return { active: false, mounted: false, destroyed: true }; }
    };
    if (!hostEl || typeof hostEl.appendChild !== 'function') return noopApi;

    ensureStyles();
    uidSeq += 1;
    var uid = 'cw' + uidSeq;
    var options = ctx || {};
    var resolver = createNoteResolver(options.notes);
    var notes = Array.isArray(options.notes) ? options.notes : [];
    var motionFn = typeof options.isMotionPaused === 'function'
      ? options.isMotionPaused
      : function () { return document.documentElement.classList.contains('motion-paused'); };

    function motionPaused() {
      try {
        return !!motionFn();
      } catch (err) {
        return document.documentElement.classList.contains('motion-paused');
      }
    }

    function openLinkedNote(noteId) {
      if (typeof options.openNote === 'function') {
        try {
          if (options.openNote(noteId) !== false) return;
        } catch (err) { /* fall through */ }
      }
      if (typeof options.openView === 'function') {
        try { options.openView('archives'); } catch (err) { /* ignore */ }
      }
    }

    function notifyAudio(on) {
      if (typeof options.onAudioChange === 'function') {
        try { options.onAudioChange(!!on); } catch (err) { /* ignore */ }
      }
    }

    var active = true;
    var destroyed = false;
    var currentTab = 'radio';
    var tabOrder = ['radio', 'tactics', 'dissect'];

    var root = el('div', { class: 'cw-root cw-lab' });
    var head = el('div', { class: 'cw-lab-head' }, [
      el('div', {}, [
        el('span', { class: 'cw-kicker', text: '05 LAB // 实验工作台' }),
        el('p', { class: 'cw-lab-sub', text: '三合一交互台：深夜电台虚拟黑胶与实时频谱、曼城战术推演、个人思维四层解剖。全部 Canvas 2D / SVG + DOM，零 WebGL。' })
      ]),
      el('span', { class: 'cw-lab-badge', text: 'CANVAS 2D · SVG · ZERO-WEBGL' })
    ]);

    var tablist = el('div', {
      class: 'cw-tabs',
      role: 'tablist',
      'aria-label': '05 LAB 实验工作台标签页'
    });
    var tabButtons = {};
    var panels = {};
    var tabDefs = [
      { id: 'radio', index: '01', label: '深夜电台', en: 'RADIO' },
      { id: 'tactics', index: '02', label: '战术板', en: 'TACTICS' },
      { id: 'dissect', index: '03', label: '四层解剖', en: 'DISSECT' }
    ];
    tabDefs.forEach(function (def) {
      var tabId = uid + '-tab-' + def.id;
      var panelId = uid + '-panel-' + def.id;
      var btn = el('button', {
        type: 'button',
        role: 'tab',
        id: tabId,
        class: 'cw-tab-btn',
        'aria-controls': panelId,
        'aria-selected': def.id === 'radio' ? 'true' : 'false',
        tabindex: def.id === 'radio' ? '0' : '-1'
      }, [
        el('span', { class: 'cw-tab-index', text: def.index }),
        el('span', { class: 'cw-tab-label', text: def.label }),
        el('span', { class: 'cw-tab-en', text: def.en })
      ]);
      btn.addEventListener('click', function () { setTab(def.id, false); });
      tabButtons[def.id] = btn;
      tablist.appendChild(btn);

      var panel = el('section', {
        role: 'tabpanel',
        id: panelId,
        class: 'cw-panel',
        'aria-labelledby': tabId,
        tabindex: '0',
        dataset: { panel: def.id },
        hidden: def.id !== 'radio'
      });
      panels[def.id] = panel;
    });

    tablist.addEventListener('keydown', function (e) {
      var idx = tabOrder.indexOf(currentTab);
      var next = null;
      if (e.key === 'ArrowRight') next = tabOrder[(idx + 1) % tabOrder.length];
      else if (e.key === 'ArrowLeft') next = tabOrder[(idx - 1 + tabOrder.length) % tabOrder.length];
      else if (e.key === 'Home') next = tabOrder[0];
      else if (e.key === 'End') next = tabOrder[tabOrder.length - 1];
      if (!next) return;
      e.preventDefault();
      setTab(next, true);
    });

    root.appendChild(head);
    root.appendChild(tablist);
    root.appendChild(panels.radio);
    root.appendChild(panels.tactics);
    root.appendChild(panels.dissect);

    /* Environment gating */
    function envOk() {
      if (destroyed || !active) return false;
      if (document.hidden) return false;
      return !motionPaused();
    }

    /* ====================================================================
       TAB 1 · RADIO — virtual vinyl + Web Audio synth + 32-band spectrum
       ==================================================================== */
    var RADIO_CHANNELS = [
      {
        id: 'ch-01', code: 'CH-01', title: 'P3 宿舍夜色 · 清冷留白',
        meta: '84 BPM · A3 min9 · 结城理克制感', bpmLabel: '84 BPM · A3 min9',
        accent: PALETTE.cyan, labelSub: 'SIDE A · P3 NIGHT'
      },
      {
        id: 'ch-02', code: 'CH-02', title: 'P5 卢布朗雨夜 · 酸爵士电钢',
        meta: '92 BPM · Dm9 · 贝斯低音 + 电钢和弦', bpmLabel: '92 BPM · Dm9',
        accent: PALETTE.amber, labelSub: 'SIDE A · CAFE RAIN'
      },
      {
        id: 'ch-03', code: 'CH-03', title: '云杉原声木吉他 · 11PM 指弹',
        meta: '76 BPM · Am7 → Fmaj7 · 泛音分解', bpmLabel: '76 BPM · Am7 → Fmaj7',
        accent: PALETTE.amber, labelSub: 'SIDE B · 11PM FINGERSTYLE'
      },
      {
        id: 'ch-04', code: 'CH-04', title: '新京都鸭川夜雨 · 檐下白噪',
        meta: 'AMBIENT · 细雨频段 + 微风铃', bpmLabel: 'AMBIENT · 细雨频段 + 微风铃',
        accent: PALETTE.cyan, labelSub: 'SIDE B · KAMO RAIN'
      }
    ];

    var radioPanel = panels.radio;
    var radioDesired = false;
    var activeChannel = 0;
    var radioError = '';
    var radioRaf = 0;
    var radioLastTs = 0;
    var radioElapsed = 0;
    var vinylAngle = 0;
    var vinylSpinPerSec = 146;

    var channelBtns = [];
    var channelList = el('div', {
      class: 'cw-channel-list',
      role: 'group',
      'aria-label': '深夜电台四档氛围频道'
    });
    RADIO_CHANNELS.forEach(function (ch, i) {
      var btn = el('button', {
        type: 'button',
        class: 'cw-ch-btn',
        dataset: { channel: ch.id },
        'aria-pressed': i === 0 ? 'true' : 'false'
      }, [
        el('span', { class: 'cw-ch-code', text: ch.code }),
        el('span', { class: 'cw-ch-title', text: ch.title }),
        el('span', { class: 'cw-ch-meta', text: ch.meta })
      ]);
      btn.addEventListener('click', function () { selectChannel(i); });
      channelBtns.push(btn);
      channelList.appendChild(btn);
    });

    var vinylWrap = el('div', { class: 'cw-vinyl-wrap' });
    var vinylSvg = svgEl('svg', {
      class: 'cw-vinyl',
      viewBox: '0 0 220 220',
      role: 'img',
      'aria-label': '虚拟 12 寸黑胶唱盘与拉丝金属唱臂'
    });
    var defs = svgEl('defs');
    var vinylGradId = uid + '-vinyl-grad';
    var metalGradId = uid + '-metal-grad';
    var labelGradId = uid + '-label-grad';

    var vg = svgEl('radialGradient', { id: vinylGradId, cx: '42%', cy: '38%', r: '72%' });
    vg.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#1a2430' }));
    vg.appendChild(svgEl('stop', { offset: '48%', 'stop-color': '#101821' }));
    vg.appendChild(svgEl('stop', { offset: '86%', 'stop-color': '#090e15' }));
    vg.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#05070b' }));
    defs.appendChild(vg);

    var mg = svgEl('linearGradient', { id: metalGradId, x1: '0%', y1: '0%', x2: '100%', y2: '100%' });
    mg.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#33424c' }));
    mg.appendChild(svgEl('stop', { offset: '32%', 'stop-color': '#c4d5d6' }));
    mg.appendChild(svgEl('stop', { offset: '58%', 'stop-color': '#64757d' }));
    mg.appendChild(svgEl('stop', { offset: '82%', 'stop-color': '#dbe9e8' }));
    mg.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#3f4d56' }));
    defs.appendChild(mg);

    var lg = svgEl('radialGradient', { id: labelGradId, cx: '38%', cy: '32%', r: '80%' });
    lg.appendChild(svgEl('stop', { offset: '0%', 'stop-color': '#ffffff', 'stop-opacity': '0.38' }));
    lg.appendChild(svgEl('stop', { offset: '42%', 'stop-color': '#ffffff', 'stop-opacity': '0.06' }));
    lg.appendChild(svgEl('stop', { offset: '100%', 'stop-color': '#000000', 'stop-opacity': '0.22' }));
    defs.appendChild(lg);
    vinylSvg.appendChild(defs);

    vinylSvg.appendChild(svgEl('circle', { cx: '100', cy: '100', r: '93', fill: 'rgba(6,9,15,0.85)', stroke: 'rgba(60,242,230,0.18)', 'stroke-width': '0.8' }));
    vinylSvg.appendChild(svgEl('circle', { cx: '100', cy: '100', r: '90', fill: 'none', stroke: 'rgba(60,242,230,0.22)', 'stroke-width': '0.7' }));

    var platter = svgEl('g', { class: 'cw-platter' });
    platter.appendChild(svgEl('circle', { cx: '100', cy: '100', r: '88', fill: 'url(#' + vinylGradId + ')', stroke: 'rgba(60,242,230,0.3)', 'stroke-width': '0.9' }));
    [84, 79, 74, 69, 64, 59, 54, 49, 44, 39].forEach(function (r, idx) {
      platter.appendChild(svgEl('circle', {
        cx: '100', cy: '100', r: String(r), fill: 'none',
        stroke: idx % 2 === 0 ? 'rgba(232,255,255,0.075)' : 'rgba(232,255,255,0.045)',
        'stroke-width': idx % 3 === 0 ? '0.65' : '0.45'
      }));
    });
    platter.appendChild(svgEl('path', {
      d: 'M 58 37 A 82 82 0 0 1 127 22',
      fill: 'none', stroke: 'rgba(232,255,255,0.13)', 'stroke-width': '5', 'stroke-linecap': 'round'
    }));
    platter.appendChild(svgEl('path', {
      d: 'M 149 178 A 82 82 0 0 1 74 190',
      fill: 'none', stroke: 'rgba(232,255,255,0.06)', 'stroke-width': '4', 'stroke-linecap': 'round'
    }));
    platter.appendChild(svgEl('circle', { cx: '100', cy: '100', r: '34', fill: 'rgba(6,9,15,0.9)' }));
    var labelCircle = svgEl('circle', {
      cx: '100', cy: '100', r: '32',
      fill: '#3cf2e6', 'fill-opacity': '0.88',
      stroke: 'rgba(6,9,15,0.75)', 'stroke-width': '1.6'
    });
    platter.appendChild(labelCircle);
    platter.appendChild(svgEl('circle', { cx: '100', cy: '100', r: '32', fill: 'url(#' + labelGradId + ')' }));
    platter.appendChild(svgEl('circle', { cx: '100', cy: '100', r: '27', fill: 'none', stroke: 'rgba(6,9,15,0.32)', 'stroke-width': '0.8', 'stroke-dasharray': '1.4 2.2' }));
    platter.appendChild(svgEl('circle', { cx: '100', cy: '100', r: '20.5', fill: 'none', stroke: 'rgba(6,9,15,0.22)', 'stroke-width': '0.6' }));

    var labelCode = svgEl('text', {
      x: '100', y: '95', 'text-anchor': 'middle',
      fill: '#06090f', 'font-size': '11.2', 'font-weight': '700',
      'font-family': 'JetBrains Mono, ui-monospace, monospace', 'letter-spacing': '0.5'
    });
    labelCode.textContent = 'CH-01';
    var labelSub = svgEl('text', {
      x: '100', y: '106.5', 'text-anchor': 'middle',
      fill: '#06090f', 'font-size': '4.6', 'font-weight': '600',
      'font-family': 'JetBrains Mono, ui-monospace, monospace', 'letter-spacing': '0.5'
    });
    labelSub.textContent = 'SIDE A · P3 NIGHT';
    platter.appendChild(labelCode);
    platter.appendChild(labelSub);
    platter.appendChild(svgEl('circle', { cx: '100', cy: '100', r: '4.1', fill: '#06090f', stroke: 'rgba(232,255,255,0.8)', 'stroke-width': '0.9' }));
    platter.appendChild(svgEl('circle', { cx: '100', cy: '100', r: '1.4', fill: '#3cf2e6' }));
    vinylSvg.appendChild(platter);

    /* fixed brushed-metal tonearm (rests at -26deg, engages groove at 0deg) */
    var tonearm = svgEl('g', { class: 'cw-tonearm' });
    tonearm.appendChild(svgEl('circle', { cx: '202', cy: '18', r: '14.5', fill: 'rgba(11,16,24,0.92)', stroke: 'rgba(60,242,230,0.28)', 'stroke-width': '0.8' }));
    tonearm.appendChild(svgEl('circle', { cx: '202', cy: '18', r: '9.6', fill: 'url(#' + metalGradId + ')', stroke: 'rgba(6,9,15,0.5)', 'stroke-width': '0.8' }));
    tonearm.appendChild(svgEl('circle', { cx: '202', cy: '18', r: '3.2', fill: '#0b1018', stroke: 'rgba(232,255,255,0.5)', 'stroke-width': '0.6' }));
    tonearm.appendChild(svgEl('rect', {
      x: '205', y: '4', width: '9', height: '15', rx: '2.4',
      fill: '#4a5a63', stroke: 'rgba(232,255,255,0.24)', 'stroke-width': '0.6',
      transform: 'rotate(16 209 11)'
    }));
    tonearm.appendChild(svgEl('path', {
      d: 'M 202 18 L 170 61 L 161 77',
      fill: 'none', stroke: 'url(#' + metalGradId + ')',
      'stroke-width': '4.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
    }));
    tonearm.appendChild(svgEl('path', {
      d: 'M 202 18 L 170 61 L 161 77',
      fill: 'none', stroke: 'rgba(232,255,255,0.28)',
      'stroke-width': '1', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: 'translate(-0.8 -0.8)'
    }));
    tonearm.appendChild(svgEl('rect', {
      x: '154.5', y: '70.5', width: '15', height: '9', rx: '2.2',
      fill: '#18222b', stroke: 'rgba(60,242,230,0.5)', 'stroke-width': '0.8',
      transform: 'rotate(115 162 75)'
    }));
    tonearm.appendChild(svgEl('line', {
      x1: '161.5', y1: '80', x2: '161.5', y2: '88',
      stroke: '#ffaa2c', 'stroke-width': '1.5', 'stroke-linecap': 'round'
    }));
    tonearm.appendChild(svgEl('circle', { cx: '161.5', cy: '88.4', r: '1.6', fill: '#ffaa2c' }));
    vinylSvg.appendChild(tonearm);
    vinylSvg.appendChild(svgEl('circle', { cx: '161.5', cy: '88.4', r: '2.6', fill: 'none', stroke: 'rgba(255,170,44,0.35)', 'stroke-width': '0.6' }));
    vinylSvg.appendChild(svgEl('rect', { x: '190', y: '148', width: '12', height: '30', rx: '5', fill: 'rgba(11,16,24,0.9)', stroke: 'rgba(60,242,230,0.22)', 'stroke-width': '0.8' }));
    vinylWrap.appendChild(vinylSvg);
    vinylWrap.appendChild(el('span', { class: 'cw-vinyl-cap', text: '12" VIRTUAL VINYL · 33⅓ RPM' }));

    var spectrumCanvas = el('canvas', {
      class: 'cw-spectrum',
      role: 'img',
      'aria-label': '实时 32 柱音频频谱（待机时为静态低幅基线）'
    });
    var radioCodeEl = el('strong', { class: 'cw-radio-code', text: RADIO_CHANNELS[0].code });
    var radioTitleEl = el('span', { class: 'cw-radio-title', text: RADIO_CHANNELS[0].title });
    var radioMetaEl = el('span', { class: 'cw-radio-meta', text: RADIO_CHANNELS[0].meta });
    var radioClockEl = el('span', { class: 'cw-radio-clock', text: '00:00' });
    var radioStatusEl = el('span', {
      class: 'cw-radio-status',
      role: 'status',
      'aria-live': 'polite',
      text: 'STANDBY // 静音待机'
    });
    var spectrumWrap = el('div', { class: 'cw-spectrum-wrap' }, [
      el('div', { class: 'cw-radio-now' }, [radioCodeEl, radioTitleEl, radioMetaEl]),
      spectrumCanvas,
      el('div', { class: 'cw-radio-statusline' }, [radioStatusEl, radioClockEl])
    ]);
    var radioStage = el('div', { class: 'cw-radio-stage' }, [vinylWrap, spectrumWrap]);

    var playBtn = el('button', {
      type: 'button',
      class: 'cw-play-btn',
      'aria-pressed': 'false',
      'aria-label': '播放深夜电台合成'
    }, '▶ 播放');
    var radioTransport = el('div', { class: 'cw-radio-transport' }, [
      playBtn,
      el('span', { class: 'cw-radio-hint', text: '默认静音，不自动创建 AudioContext；点击播放后才开启 Web Audio 合成。' })
    ]);
    playBtn.addEventListener('click', function () { toggleRadio(); });

    var radioFoot = el('div', { class: 'cw-radio-foot' }, [
      radioTransport,
      el('div', { class: 'cw-chips' }, [
        createNoteChip(resolver, 'guitar-and-late-listening', 'LOG-05', '木吉他与 P 系列 OST', openLinkedNote),
        createNoteChip(resolver, 'persona-masks-and-plot', 'LOG-04', 'Persona 与叙事', openLinkedNote)
      ])
    ]);

    radioPanel.appendChild(channelList);
    radioPanel.appendChild(radioStage);
    radioPanel.appendChild(radioFoot);

    /* ---------------- Radio spectrum canvas ---------------- */
    var spectrumCtx = spectrumCanvas.getContext('2d');
    var spectrumW = 300;
    var spectrumH = 174;
    var spectrumDpr = 1;
    var BAND_COUNT = 32;
    var bandLevels = new Float32Array(BAND_COUNT);
    var bandPeaks = new Float32Array(BAND_COUNT);
    var freqData = null;

    function resizeSpectrum(redrawIdle) {
      if (!spectrumCtx) return false;
      var rect = spectrumCanvas.getBoundingClientRect();
      var w = Math.round(rect.width || 0);
      var h = Math.round(rect.height || 0);
      if (w < 20 || h < 20) return false;
      var dpr = Math.min(2.5, window.devicePixelRatio || 1);
      var bw = Math.round(w * dpr);
      var bh = Math.round(h * dpr);
      if (spectrumCanvas.width !== bw || spectrumCanvas.height !== bh) {
        spectrumCanvas.width = bw;
        spectrumCanvas.height = bh;
      }
      spectrumW = w;
      spectrumH = h;
      spectrumDpr = dpr;
      if (redrawIdle && !radioRaf) drawSpectrum(0, false);
      return true;
    }

    function drawSpectrum(dt, activeNow) {
      if (!spectrumCtx) return;
      if (spectrumW < 20 || spectrumH < 20) return;
      var g = spectrumCtx;
      g.setTransform(spectrumDpr, 0, 0, spectrumDpr, 0, 0);
      g.clearRect(0, 0, spectrumW, spectrumH);

      var bg = g.createLinearGradient(0, 0, 0, spectrumH);
      bg.addColorStop(0, '#080d14');
      bg.addColorStop(1, '#06090f');
      g.fillStyle = bg;
      g.fillRect(0, 0, spectrumW, spectrumH);

      /* faint horizontal grids */
      g.strokeStyle = 'rgba(60,242,230,0.075)';
      g.lineWidth = 1;
      for (var line = 1; line < 4; line += 1) {
        var ly = Math.round((spectrumH * line) / 4) + 0.5;
        g.beginPath();
        g.moveTo(0, ly);
        g.lineTo(spectrumW, ly);
        g.stroke();
      }

      var padX = 14;
      var baseY = spectrumH - 22;
      var topY = 24;
      var maxH = baseY - topY;
      var gap = 3;
      var bw = Math.max(2, (spectrumW - padX * 2 - gap * (BAND_COUNT - 1)) / BAND_COUNT);
      var grad = g.createLinearGradient(0, baseY, 0, topY);
      grad.addColorStop(0, '#3cf2e6');
      grad.addColorStop(0.56, '#9be7cf');
      grad.addColorStop(0.62, '#ffaa2c');
      grad.addColorStop(1, '#ffaa2c');

      if (activeNow && synth.analyser && freqData) {
        try {
          synth.analyser.getByteFrequencyData(freqData);
        } catch (err) { /* keep previous frame */ }
        var usable = Math.max(8, Math.min(freqData.length, 56));
        for (var i = 0; i < BAND_COUNT; i += 1) {
          var bin = Math.floor((i / BAND_COUNT) * usable);
          var bin2 = Math.min(freqData.length - 1, bin + 1);
          var raw = (freqData[bin] * 0.72 + freqData[bin2] * 0.28) / 255;
          /* gentle tilt so high bands remain visible */
          var tilt = 0.78 + (i / BAND_COUNT) * 0.55;
          var shaped = Math.pow(clamp01(raw * tilt), 1.28);
          var target = 2 + shaped * maxH;
          var ease = dt > 0 ? Math.min(1, dt * 15) : 1;
          bandLevels[i] += (target - bandLevels[i]) * ease;
          bandPeaks[i] = Math.max(bandLevels[i], bandPeaks[i] * 0.935 - 0.25);
        }
      } else {
        for (var j = 0; j < BAND_COUNT; j += 1) {
          bandLevels[j] = 3 + 2.4 * Math.abs(Math.sin(j * 0.62));
          bandPeaks[j] = 0;
        }
      }

      var baseLineY = baseY + 0.5;
      g.strokeStyle = 'rgba(60,242,230,0.22)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(padX, baseLineY);
      g.lineTo(spectrumW - padX, baseLineY);
      g.stroke();

      for (var k = 0; k < BAND_COUNT; k += 1) {
        var x = padX + k * (bw + gap);
        g.fillStyle = 'rgba(60,242,230,0.055)';
        g.fillRect(x, baseY - maxH, bw, maxH);
        var hgt = Math.max(2, Math.min(maxH, bandLevels[k]));
        g.fillStyle = grad;
        g.globalAlpha = activeNow ? 0.96 : 0.55;
        g.fillRect(x, baseY - hgt, bw, hgt);
        g.globalAlpha = 1;
        if (activeNow) {
          var peakH = Math.min(maxH, Math.max(hgt, bandPeaks[k]));
          g.fillStyle = PALETTE.amber;
          g.fillRect(x, baseY - peakH - 1.5, bw, 2);
        }
        g.fillStyle = activeNow ? 'rgba(60,242,230,0.42)' : 'rgba(60,242,230,0.2)';
        g.fillRect(x, baseY + 4, bw, 2);
      }

      /* corner caption */
      g.save();
      g.font = '600 ' + Math.max(8, Math.round(Math.min(9.5, spectrumW * 0.025))) + 'px ' + CW_MONO;
      g.textBaseline = 'middle';
      g.fillStyle = activeNow ? 'rgba(60,242,230,0.88)' : 'rgba(109,138,148,0.85)';
      g.textAlign = 'left';
      g.fillText(activeNow ? 'LIVE // 32-BAND FFT' : 'STANDBY // 32-BAND BASELINE', padX, 13);
      g.fillStyle = activeNow ? 'rgba(255,170,44,0.9)' : 'rgba(109,138,148,0.7)';
      g.textAlign = 'right';
      g.fillText(activeNow ? 'GAIN ≤ 0.14' : 'NO SIGNAL', spectrumW - padX, 13);
      g.restore();
    }

    function drawSpectrumIdle() {
      if (!spectrumCtx) return;
      if (spectrumW < 20) resizeSpectrum(false);
      drawSpectrum(0, false);
    }

    /* ---------------- Radio Web Audio synth ---------------- */
    var synth = {
      ctx: null,
      master: null,
      analyser: null,
      noiseBuf: null,
      noiseCtx: null,
      voices: new Set(),
      timers: new Set(),
      running: false,
      step: 0
    };
    var audioClaimed = false;
    var GAIN_CAP = 0.14;

    function peakGain(v) {
      return Math.min(GAIN_CAP, Math.max(0.0001, v));
    }

    function ensureNoiseBuffer(c) {
      if (synth.noiseBuf && synth.noiseCtx === c) return synth.noiseBuf;
      try {
        var len = Math.floor(c.sampleRate * 2.2);
        var buf = c.createBuffer(1, len, c.sampleRate);
        var data = buf.getChannelData(0);
        var b0 = 0;
        var b1 = 0;
        var b2 = 0;
        for (var i = 0; i < len; i += 1) {
          var w = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + w * 0.029;
          b1 = 0.985 * b1 + w * 0.032;
          b2 = 0.95 * b2 + w * 0.048;
          data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.14) * 1.4));
        }
        synth.noiseBuf = buf;
        synth.noiseCtx = c;
      } catch (err) {
        synth.noiseBuf = null;
      }
      return synth.noiseBuf;
    }

    function pruneVoices(now) {
      synth.voices.forEach(function (v) {
        if (!v.continuous && v.stopAt && v.stopAt < now - 0.2) synth.voices.delete(v);
      });
    }

    function addVoice(gainNode, sources, stopAt, continuous) {
      var voice = {
        gain: gainNode,
        sources: sources || [],
        stopAt: stopAt || 0,
        continuous: !!continuous
      };
      synth.voices.add(voice);
      return voice;
    }

    function fadeVoices(fast) {
      if (!synth.ctx) {
        synth.voices.clear();
        return;
      }
      var now = synth.ctx.currentTime;
      var tau = fast ? 0.028 : 0.055;
      var stopAt = now + (fast ? 0.16 : 0.3);
      synth.voices.forEach(function (v) {
        try {
          v.gain.gain.cancelScheduledValues(now);
          v.gain.gain.setTargetAtTime(0.0001, now, tau);
        } catch (err) { /* ignore */ }
        v.sources.forEach(function (src) {
          try {
            if (src && typeof src.stop === 'function') src.stop(stopAt);
          } catch (err) { /* already stopped */ }
        });
      });
      synth.voices.clear();
    }

    function clearSynthTimers() {
      synth.timers.forEach(function (id) { window.clearTimeout(id); });
      synth.timers.clear();
    }

    function scheduleTimer(fn, ms) {
      var id = window.setTimeout(function () {
        synth.timers.delete(id);
        if (!synth.running || !synth.ctx) return;
        fn();
      }, Math.max(30, ms));
      synth.timers.add(id);
      return id;
    }

    function playPad(freq, t, peak, attack, hold, release) {
      var c = synth.ctx;
      if (!c || !synth.running) return;
      pruneVoices(c.currentTime);
      if (synth.voices.size > 44) return;
      try {
        var g = c.createGain();
        var lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(Math.min(4200, freq * 10 + 700), t);
        lp.Q.setValueAtTime(0.6, t);
        var osc1 = c.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, t);
        var osc2 = c.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2.004, t);
        var sub = c.createGain();
        sub.gain.setValueAtTime(0.1, t);
        osc1.connect(lp);
        osc2.connect(sub);
        sub.connect(lp);
        lp.connect(g);
        g.connect(synth.master);

        var p = peakGain(peak);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(p, t + Math.max(0.02, attack));
        g.gain.setValueAtTime(p, t + Math.max(0.02, attack) + Math.max(0.02, hold));
        g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + release + 0.18);

        var end = t + attack + hold + release + 0.24;
        osc1.start(t);
        osc2.start(t);
        osc1.stop(end);
        osc2.stop(end);
        addVoice(g, [osc1, osc2], end, false);
      } catch (err) { /* ignore one failed voice */ }
    }

    function playPickNoise(t, level) {
      var c = synth.ctx;
      if (!c || !synth.noiseBuf || !synth.running) return;
      try {
        var src = c.createBufferSource();
        src.buffer = synth.noiseBuf;
        var bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(2500, t);
        bp.Q.setValueAtTime(0.9, t);
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peakGain(level), t + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
        src.connect(bp);
        bp.connect(g);
        g.connect(synth.master);
        src.start(t, Math.random() * 1.4, 0.07);
        addVoice(g, [src], t + 0.1, false);
      } catch (err) { /* ignore */ }
    }

    function playPluck(freq, t, peak, decay, thumb) {
      var c = synth.ctx;
      if (!c || !synth.running) return;
      pruneVoices(c.currentTime);
      if (synth.voices.size > 44) return;
      try {
        var g = c.createGain();
        var lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(thumb ? 2100 : 3100, t);
        lp.Q.setValueAtTime(0.8, t);
        var osc1 = c.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, t);
        var osc2 = c.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2.003, t);
        var sub = c.createGain();
        sub.gain.setValueAtTime(0.1, t);
        osc1.connect(lp);
        osc2.connect(sub);
        sub.connect(lp);
        lp.connect(g);
        g.connect(synth.master);

        var p = peakGain(peak);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(p, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        var end = t + decay + 0.04;
        osc1.start(t);
        osc2.start(t);
        osc1.stop(end);
        osc2.stop(end);
        addVoice(g, [osc1, osc2], end, false);
        playPickNoise(t, thumb ? 0.012 : 0.009);
      } catch (err) { /* ignore */ }
    }

    function playBass(freq, t, peak, dur) {
      var c = synth.ctx;
      if (!c || !synth.running) return;
      pruneVoices(c.currentTime);
      if (synth.voices.size > 44) return;
      try {
        var g = c.createGain();
        var lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(280, t);
        lp.Q.setValueAtTime(0.9, t);
        var osc1 = c.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, t);
        var osc2 = c.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq, t);
        var sub = c.createGain();
        sub.gain.setValueAtTime(0.1, t);
        osc1.connect(lp);
        osc2.connect(sub);
        sub.connect(lp);
        lp.connect(g);
        g.connect(synth.master);

        var p = peakGain(peak);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(p, t + 0.014);
        g.gain.setValueAtTime(p, t + Math.max(0.03, dur * 0.55));
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        var end = t + dur + 0.03;
        osc1.start(t);
        osc2.start(t);
        osc1.stop(end);
        osc2.stop(end);
        addVoice(g, [osc1, osc2], end, false);
      } catch (err) { /* ignore */ }
    }

    function playEP(freq, t, peak, decay) {
      var c = synth.ctx;
      if (!c || !synth.running) return;
      pruneVoices(c.currentTime);
      if (synth.voices.size > 44) return;
      try {
        var g = c.createGain();
        var lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1900, t);
        lp.Q.setValueAtTime(0.7, t);
        var osc1 = c.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, t);
        var osc2 = c.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(freq * 1.003, t);
        var mix = c.createGain();
        mix.gain.setValueAtTime(0.09, t);
        osc1.connect(lp);
        osc2.connect(mix);
        mix.connect(lp);
        lp.connect(g);
        g.connect(synth.master);

        var p = peakGain(peak);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(p, t + 0.018);
        g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        var end = t + decay + 0.05;
        osc1.start(t);
        osc2.start(t);
        osc1.stop(end);
        osc2.stop(end);
        addVoice(g, [osc1, osc2], end, false);
      } catch (err) { /* ignore */ }
    }

    function playBell(freq, t, peak, decay) {
      var c = synth.ctx;
      if (!c || !synth.running) return;
      pruneVoices(c.currentTime);
      if (synth.voices.size > 44) return;
      try {
        var g = c.createGain();
        var osc1 = c.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, t);
        var osc2 = c.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2.01, t);
        var g2 = c.createGain();
        g2.gain.setValueAtTime(0.12, t);
        var osc3 = c.createOscillator();
        osc3.type = 'sine';
        osc3.frequency.setValueAtTime(freq * 3.02, t);
        var g3 = c.createGain();
        g3.gain.setValueAtTime(0.06, t);
        osc1.connect(g);
        osc2.connect(g2);
        g2.connect(g);
        osc3.connect(g3);
        g3.connect(g);
        g.connect(synth.master);

        var p = peakGain(peak);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(p, t + 0.016);
        g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
        var end = t + decay + 0.08;
        osc1.start(t);
        osc2.start(t);
        osc3.start(t);
        osc1.stop(end);
        osc2.stop(end);
        osc3.stop(end);
        addVoice(g, [osc1, osc2, osc3], end, false);
      } catch (err) { /* ignore */ }
    }

    function playBrush(t, level) {
      var c = synth.ctx;
      if (!c || !synth.noiseBuf || !synth.running) return;
      try {
        var src = c.createBufferSource();
        src.buffer = synth.noiseBuf;
        var bp = c.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(5200, t);
        bp.Q.setValueAtTime(0.8, t);
        var g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peakGain(level), t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
        src.connect(bp);
        bp.connect(g);
        g.connect(synth.master);
        src.start(t, Math.random() * 1.5, 0.13);
        addVoice(g, [src], t + 0.15, false);
      } catch (err) { /* ignore */ }
    }

    function startRainBed(t) {
      var c = synth.ctx;
      if (!c || !synth.noiseBuf || !synth.running) return;
      try {
        var src = c.createBufferSource();
        src.buffer = synth.noiseBuf;
        src.loop = true;

        var low = c.createBiquadFilter();
        low.type = 'bandpass';
        low.frequency.setValueAtTime(420, t);
        low.Q.setValueAtTime(0.75, t);
        var gLow = c.createGain();
        gLow.gain.setValueAtTime(0.0001, t);
        gLow.gain.linearRampToValueAtTime(0.056, t + 0.6);

        var high = c.createBiquadFilter();
        high.type = 'bandpass';
        high.frequency.setValueAtTime(2450, t);
        high.Q.setValueAtTime(0.55, t);
        var gHigh = c.createGain();
        gHigh.gain.setValueAtTime(0.0001, t);
        gHigh.gain.linearRampToValueAtTime(0.04, t + 0.9);

        var lfo = c.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.setValueAtTime(0.085, t);
        var lfoGain = c.createGain();
        lfoGain.gain.setValueAtTime(0.016, t);
        lfo.connect(lfoGain);
        lfoGain.connect(gLow.gain);

        src.connect(low);
        low.connect(gLow);
        gLow.connect(synth.master);
        src.connect(high);
        high.connect(gHigh);
        gHigh.connect(synth.master);

        src.start(t, 0.2);
        lfo.start(t);
        addVoice(gLow, [src, lfo], 0, true);
        addVoice(gHigh, [], 0, true);
      } catch (err) { /* ignore */ }
    }

    /* Channel programs */
    var CH1_BARS = [
      { bass: 110.00, chord: [220.00, 261.63, 329.63, 392.00, 493.88] },
      { bass: 87.31, chord: [174.61, 220.00, 261.63, 329.63, 392.00] },
      { bass: 130.81, chord: [261.63, 329.63, 392.00, 493.88, 587.33] },
      { bass: 82.41, chord: [164.81, 196.00, 246.94, 293.66, 440.00] }
    ];
    var CH1_SPARKS = [880.00, 1046.50, 987.77, 783.99];

    function tickCh1(c, t) {
      var bar = CH1_BARS[synth.step % CH1_BARS.length];
      var idx = synth.step % CH1_BARS.length;
      playBass(bar.bass, t, 0.085, 2.45);
      bar.chord.forEach(function (f, i) {
        playPad(f, t + i * 0.17, 0.034, 0.72, 1.15, 1.55);
      });
      if (idx % 2 === 0) {
        playBell(CH1_SPARKS[idx % CH1_SPARKS.length], t + 1.48, 0.036, 2.1);
      } else {
        playPad(bar.chord[bar.chord.length - 1] * 1.5, t + 1.7, 0.024, 0.5, 0.8, 1.4);
      }
      synth.step += 1;
      return (60 / 84) * 4 * 1000;
    }

    var CH2_BASS = [
      73.42, 73.42, 87.31, 110.00, 130.81, 110.00, 87.31, 73.42,
      73.42, 87.31, 98.00, 110.00, 130.81, 110.00, 87.31, 82.41
    ];
    var CH2_CHORDS = [
      [146.83, 174.61, 220.00, 261.63, 329.63],
      [130.81, 164.81, 196.00, 246.94, 293.66],
      [146.83, 174.61, 220.00, 261.63, 329.63],
      [123.47, 146.83, 185.00, 220.00, 261.63]
    ];

    function tickCh2(c, t) {
      var beat = 60 / 92;
      var step = synth.step % 16;
      playBass(CH2_BASS[step], t, 0.09, beat * 0.86);
      if (step % 4 === 0) {
        var chord = CH2_CHORDS[(step / 4) % CH2_CHORDS.length];
        chord.forEach(function (f, i) {
          playEP(f, t + i * 0.014, 0.026, 1.9);
        });
      } else if (step % 8 === 3) {
        playEP(261.63, t + 0.01, 0.018, 0.6);
        playEP(329.63, t + 0.04, 0.018, 0.6);
      }
      playBrush(t + beat * 0.58, step % 2 === 0 ? 0.02 : 0.014);
      if (step === 2 || step === 10) playBrush(t + beat * 0.28, 0.012);
      synth.step += 1;
      return beat * 1000;
    }

    var CH3_PATTERN = [
      { f: 110.00, kind: 'thumb' }, { f: 220.00 }, { f: 329.63 }, { f: 261.63 },
      { f: 164.81, kind: 'thumb' }, { f: 329.63 }, { f: 392.00 }, { f: 261.63 },
      { f: 87.31, kind: 'thumb' }, { f: 174.61 }, { f: 261.63 }, { f: 220.00 },
      { f: 130.81, kind: 'thumb' }, { f: 329.63 }, { f: 440.00 }, { f: 261.63 }
    ];

    function tickCh3(c, t) {
      var eighth = 60 / 76 / 2;
      var step = synth.step % 16;
      var note = CH3_PATTERN[step];
      var thumb = note.kind === 'thumb';
      playPluck(note.f, t, thumb ? 0.105 : 0.062, thumb ? 1.55 : 1.1, thumb);
      if (step === 6) playBell(659.25, t + 0.02, 0.03, 1.9);
      if (step === 14) playBell(880.00, t + 0.03, 0.028, 1.9);
      if (step === 0 || step === 8) playBass(note.f, t, 0.045, eighth * 2.2);
      synth.step += 1;
      return eighth * 1000;
    }

    var CH4_BELLS = [880.00, 1046.50, 1174.66, 1318.51, 1567.98];

    function tickCh4(c, t) {
      var step = synth.step % 4;
      if (step === 0) {
        playBell(CH4_BELLS[0], t, 0.05, 3.0);
        playBell(CH4_BELLS[3], t + 0.65, 0.036, 2.6);
      } else if (step === 1) {
        playBell(CH4_BELLS[1], t + 0.2, 0.04, 2.8);
      } else if (step === 2) {
        playBell(CH4_BELLS[2], t + 0.1, 0.042, 3.1);
        playBell(CH4_BELLS[4], t + 0.9, 0.028, 2.4);
      }
      synth.step += 1;
      return 2600;
    }

    function scheduleNextTick(delayMs) {
      scheduleTimer(function () {
        if (!synth.running || !synth.ctx) return;
        var c = synth.ctx;
        var t = c.currentTime + 0.035;
        var ch = RADIO_CHANNELS[activeChannel];
        var nextMs = 1000;
        try {
          if (ch.id === 'ch-01') nextMs = tickCh1(c, t);
          else if (ch.id === 'ch-02') nextMs = tickCh2(c, t);
          else if (ch.id === 'ch-03') nextMs = tickCh3(c, t);
          else nextMs = tickCh4(c, t);
        } catch (err) {
          nextMs = 1200;
        }
        if (synth.running) scheduleNextTick(nextMs);
      }, delayMs == null ? 40 : delayMs);
    }

    function startRadioSynth(userGesture) {
      if (synth.running) return true;
      var ga = window.GardenAudio;
      var bus = null;
      if (userGesture) {
        if (!ga) {
          radioError = 'AUDIO ENGINE OFFLINE // 音频引擎未就绪';
          return false;
        }
        try {
          if (typeof ga.toggle === 'function') ga.toggle(true);
        } catch (err) { /* ignore */ }
        try {
          bus = typeof ga.getBus === 'function' ? ga.getBus(true) : null;
        } catch (err) { bus = null; }
      } else {
        var st = null;
        try {
          st = ga && typeof ga.state === 'function' ? ga.state() : null;
        } catch (err) { st = null; }
        if (st && st.enabled === false) {
          radioDesired = false;
          return false;
        }
        try {
          bus = ga && typeof ga.getBus === 'function' ? ga.getBus(false) : null;
        } catch (err) { bus = null; }
      }
      if (!bus || !bus.ctx || !bus.master) {
        if (userGesture && window.GardenAudio && typeof window.GardenAudio.toggle === 'function') {
          try { window.GardenAudio.toggle(false); } catch (err) { /* ignore */ }
        }
        radioError = userGesture ? 'AUDIO UNAVAILABLE // 无法创建音频总线' : '';
        return false;
      }
      if (userGesture) audioClaimed = true;
      synth.ctx = bus.ctx;
      synth.master = bus.master;
      synth.analyser = bus.analyser || null;
      if (synth.analyser) {
        var bins = synth.analyser.frequencyBinCount || 64;
        if (!freqData || freqData.length !== bins) freqData = new Uint8Array(bins);
      }
      try {
        if (synth.ctx.state === 'suspended') {
          var p = synth.ctx.resume();
          if (p && typeof p.catch === 'function') p.catch(function () {});
        }
      } catch (err) { /* ignore */ }
      ensureNoiseBuffer(synth.ctx);
      synth.running = true;
      synth.step = 0;
      synth.voices.clear();
      clearSynthTimers();
      radioError = '';
      var ch = RADIO_CHANNELS[activeChannel];
      if (ch.id === 'ch-04') startRainBed(synth.ctx.currentTime + 0.035);
      scheduleNextTick(45);
      notifyAudio(true);
      return true;
    }

    function stopRadioSynth(disableAudio) {
      var wasRunning = synth.running;
      synth.running = false;
      clearSynthTimers();
      fadeVoices(true);
      if (disableAudio) {
        if (window.GardenAudio && typeof window.GardenAudio.toggle === 'function') {
          var enabled = true;
          try {
            var st = typeof window.GardenAudio.state === 'function' ? window.GardenAudio.state() : null;
            if (st && st.enabled === false) enabled = false;
          } catch (err) { enabled = true; }
          if (enabled) {
            try { window.GardenAudio.toggle(false); } catch (err) { /* ignore */ }
          }
        }
        if (wasRunning || radioDesired) notifyAudio(false);
        audioClaimed = false;
      }
    }

    function stopRadioFully() {
      var hadSound = radioDesired || synth.running || audioClaimed;
      radioDesired = false;
      stopRadioRaf();
      synth.running = false;
      clearSynthTimers();
      fadeVoices(true);
      if (audioClaimed && window.GardenAudio && typeof window.GardenAudio.toggle === 'function') {
        var enabled = true;
        try {
          var st = typeof window.GardenAudio.state === 'function' ? window.GardenAudio.state() : null;
          if (st && st.enabled === false) enabled = false;
        } catch (err) { enabled = true; }
        if (enabled) {
          try { window.GardenAudio.toggle(false); } catch (err) { /* ignore */ }
        }
      }
      audioClaimed = false;
      if (hadSound) notifyAudio(false);
      drawSpectrumIdle();
      syncRadioUI();
    }

    function radioCanRun() {
      return envOk() && currentTab === 'radio';
    }

    function radioFrame(ts) {
      radioRaf = 0;
      if (!radioCanRun() || !synth.running) {
        drawSpectrumIdle();
        return;
      }
      var gaState = null;
      try {
        if (window.GardenAudio && typeof window.GardenAudio.state === 'function') {
          gaState = window.GardenAudio.state();
        }
      } catch (err) { gaState = null; }
      if (gaState && gaState.enabled === false) {
        radioDesired = false;
        stopRadioSynth(false);
        radioError = '';
        drawSpectrumIdle();
        syncRadioUI();
        notifyAudio(false);
        return;
      }
      if (!radioLastTs) radioLastTs = ts;
      var dt = Math.min(0.05, Math.max(0, (ts - radioLastTs) / 1000));
      radioLastTs = ts;

      vinylAngle = (vinylAngle + dt * vinylSpinPerSec) % 360;
      platter.setAttribute('transform', 'rotate(' + vinylAngle.toFixed(2) + ' 100 100)');

      radioElapsed += dt;
      var secs = Math.floor(radioElapsed);
      radioClockEl.textContent = pad2(Math.floor(secs / 60)) + ':' + pad2(secs % 60);

      drawSpectrum(dt, !!(synth.analyser && freqData));
      radioRaf = window.requestAnimationFrame(radioFrame);
    }

    function startRadioRaf() {
      if (radioRaf) return;
      if (!radioCanRun() || !synth.running) return;
      radioRaf = window.requestAnimationFrame(radioFrame);
    }

    function stopRadioRaf() {
      if (radioRaf) {
        window.cancelAnimationFrame(radioRaf);
        radioRaf = 0;
      }
      radioLastTs = 0;
    }

    function syncRadioUI() {
      var ch = RADIO_CHANNELS[activeChannel];
      radioCodeEl.textContent = ch.code;
      radioTitleEl.textContent = ch.title;
      radioMetaEl.textContent = ch.meta;
      channelBtns.forEach(function (btn, i) {
        var on = i === activeChannel;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.classList.toggle('is-active', on);
      });
      labelCode.textContent = ch.code;
      labelSub.textContent = ch.labelSub;
      labelCircle.setAttribute('fill', ch.accent);
      var armEngaged = synth.running && radioCanRun();
      vinylWrap.classList.toggle('is-playing', armEngaged);
      vinylSvg.classList.toggle('is-playing', armEngaged);
      var live = radioDesired && synth.running && radioCanRun();
      playBtn.textContent = radioDesired ? 'Ⅱ 暂停' : '▶ 播放';
      playBtn.setAttribute('aria-pressed', radioDesired ? 'true' : 'false');
      playBtn.setAttribute('aria-label', radioDesired ? '暂停深夜电台合成' : '播放深夜电台合成');
      radioClockEl.textContent = pad2(Math.floor(radioElapsed / 60)) + ':' + pad2(Math.floor(radioElapsed % 60));
      spectrumCanvas.setAttribute('aria-label', live
        ? '实时 32 柱音频频谱，正在播放 ' + ch.code + ' ' + ch.title
        : '待机 32 柱频谱基线，' + ch.code + ' ' + ch.title);
      var statusText;
      if (radioError) statusText = 'STANDBY // ' + radioError;
      else if (live) statusText = 'ON AIR // ' + ch.code + ' · ' + ch.bpmLabel;
      else if (radioDesired) statusText = 'PAUSED // 环境暂歇 · 恢复动效/可见后继续';
      else statusText = 'STANDBY // 静音待机 · 不自动开声';
      radioStatusEl.textContent = statusText;
      root.dataset.radio = radioDesired ? 'on' : 'off';
    }

    function syncRadio() {
      if (destroyed) return;
      if (currentTab === 'radio' && !document.hidden) resizeSpectrum(false);
      var shouldRun = radioDesired && radioCanRun();
      if (shouldRun) {
        if (!synth.running) startRadioSynth(false);
        if (synth.running) startRadioRaf();
        else {
          stopRadioRaf();
          drawSpectrumIdle();
        }
      } else {
        stopRadioRaf();
        if (synth.running) stopRadioSynth(false);
        if (currentTab === 'radio' && !document.hidden) drawSpectrumIdle();
      }
      syncRadioUI();
    }

    function selectChannel(index) {
      var next = clamp(index | 0, 0, RADIO_CHANNELS.length - 1);
      if (next === activeChannel) return;
      activeChannel = next;
      radioError = '';
      radioElapsed = 0;
      radioClockEl.textContent = '00:00';
      if (synth.running && radioCanRun()) {
        clearSynthTimers();
        fadeVoices(false);
        synth.step = 0;
        var ch = RADIO_CHANNELS[activeChannel];
        if (ch.id === 'ch-04' && synth.ctx) startRainBed(synth.ctx.currentTime + 0.08);
        scheduleNextTick(190);
      }
      syncRadioUI();
    }

    function toggleRadio() {
      if (destroyed) return;
      if (radioDesired) {
        stopRadioFully();
        return;
      }
      radioError = '';
      if (motionPaused() || document.hidden || !active) {
        radioError = motionPaused() ? '动效已暂停 · 恢复动效后再播放' : '页面不可见 · 暂不开启音频';
        syncRadioUI();
        return;
      }
      if (currentTab !== 'radio') setTab('radio', false);
      radioDesired = true;
      var ok = startRadioSynth(true);
      if (!ok) {
        radioDesired = false;
        stopRadioRaf();
        drawSpectrumIdle();
        syncRadioUI();
        return;
      }
      radioLastTs = 0;
      startRadioRaf();
      syncRadioUI();
    }

    /* ====================================================================
       TAB 2 · TACTICS — Canvas 2D tactical board
       ==================================================================== */
    var tacticsPanel = panels.tactics;
    var tacticScenario = 0;
    var tacticsPlaying = false;
    var tacticsT = 0.56;
    var tacticsRaf = 0;
    var tacticsLastTs = 0;
    var tacticSize = null;
    var tacticLastPhaseKey = '';
    var tacticScenarioBtns = [];
    var tacticPhaseEls = [];

    var tacticScenariosWrap = el('div', {
      class: 'cw-tactic-scenarios',
      role: 'group',
      'aria-label': '战术推演剧本'
    });
    TACTIC_SCENARIOS.forEach(function (sc, i) {
      var btn = el('button', {
        type: 'button',
        class: 'cw-tac-scenario',
        'aria-pressed': i === 0 ? 'true' : 'false',
        dataset: { scenario: sc.id }
      }, [
        el('span', { class: 'cw-tac-code', text: sc.code }),
        el('span', { class: 'cw-tac-name', text: sc.title })
      ]);
      btn.addEventListener('click', function () { selectScenario(i); });
      tacticScenarioBtns.push(btn);
      tacticScenariosWrap.appendChild(btn);
    });

    var tacticCanvas = el('canvas', {
      class: 'cw-tactic-canvas',
      role: 'img',
      'aria-label': '曼城赛博战术板：' + TACTIC_SCENARIOS[0].title
    });
    var tacticCtx = tacticCanvas.getContext('2d');
    var tacticPhaseEl = el('span', { class: 'cw-tactic-phase', text: TACTIC_SCENARIOS[0].phases[0].title });
    var tacticTimeEl = el('span', { class: 'cw-tactic-time', text: 'T+00.0s / ' + TACTIC_SCENARIOS[0].duration.toFixed(1) + 's' });
    var tacticDetailEl = el('p', { class: 'cw-tactic-detail', text: TACTIC_SCENARIOS[0].phases[0].detail });
    var tacticStage = el('div', { class: 'cw-tactic-stage' }, [
      tacticCanvas,
      el('div', { class: 'cw-tactic-caption' }, [tacticPhaseEl, tacticTimeEl]),
      tacticDetailEl
    ]);

    var tacticStepsEl = el('ol', { class: 'cw-tactic-steps', 'aria-label': '推演阶段' });
    var tacticToggleBtn = el('button', {
      type: 'button',
      class: 'cw-play-btn',
      'aria-pressed': 'false',
      'aria-label': '播放战术推演'
    }, '▶ 播放推演');
    var tacticResetBtn = el('button', {
      type: 'button',
      class: 'cw-act-btn',
      'aria-label': '重置战术推演回放'
    }, '重置回放');
    var tacticRange = el('input', {
      class: 'cw-tactic-range',
      type: 'range',
      min: '0',
      max: '1000',
      step: '1',
      value: '0',
      'aria-label': '战术推演进度'
    });
    var tacticStatusEl = el('span', {
      class: 'cw-tactic-status',
      role: 'status',
      'aria-live': 'polite',
      text: 'STANDBY // 等待播放'
    });
    var tacticControls = el('div', { class: 'cw-tactic-controls' }, [
      tacticToggleBtn, tacticResetBtn, tacticRange, tacticStatusEl
    ]);

    tacticToggleBtn.addEventListener('click', function () { toggleTactics(); });
    tacticResetBtn.addEventListener('click', function () { resetTactics(); });
    tacticRange.addEventListener('input', function () {
      var v = parseInt(tacticRange.value, 10);
      tacticsT = clamp((isNaN(v) ? 0 : v) / 1000, 0, 1);
      tacticsLastTs = 0;
      updateTacticsUI();
      if (currentTab === 'tactics') drawTactics();
    });

    var tacticLegend = el('div', { class: 'cw-tactic-legend' }, [
      el('span', { class: 'cw-legend-item' }, [el('span', { class: 'cw-legend-dot is-amber' }), '进攻 / 持球']),
      el('span', { class: 'cw-legend-item' }, [el('span', { class: 'cw-legend-dot is-crimson' }), '对手 / 防线']),
      el('span', { class: 'cw-legend-item' }, [el('span', { class: 'cw-legend-dot is-cyan' }), '空间 / 传球线路'])
    ]);

    var tacticCards = [
      {
        num: '#17', name: '德布劳内', role: '中场 · 肋部手术刀',
        desc: '不迷恋盘带，站在防线与中场之间的肋部接球；不停球或只拨半步，就用一脚贴地弧线直塞把复杂局面简化。'
      },
      {
        num: '#9', name: '哈兰德', role: '中锋 · 反跑终结者',
        desc: '先回撤半步骗走中卫重心，再突然斜插身后；卡住身位，面对门将动作简洁、发力干脆，一击兑现机会。'
      },
      {
        num: '#11', name: '多库', role: '边锋 · 低位单挑手',
        desc: '左路低重心、快步频，急停再加速强吃边后卫；突破吸引第二人协防后，倒三角回传解放中路空当。'
      }
    ];
    var playerCards = el('div', { class: 'cw-player-cards' });
    tacticCards.forEach(function (card) {
      playerCards.appendChild(el('article', { class: 'cw-player-card' }, [
        el('div', { class: 'cw-player-head' }, [
          el('span', { class: 'cw-player-num', text: card.num }),
          el('span', { class: 'cw-player-name', text: card.name })
        ]),
        el('span', { class: 'cw-player-role', text: card.role }),
        el('p', { class: 'cw-player-desc', text: card.desc })
      ]));
    });

    var tacticLinks = el('div', { class: 'cw-tactic-links' }, [
      createNoteChip(resolver, 'mancity-control-and-spark', 'LOG-06', '德布劳内、哈兰德与多库：喜欢曼城的三种理由', openLinkedNote),
      el('span', { class: 'cw-radio-hint', text: '仅当战术板激活且播放时运行 rAF；暂停或切换标签立即归零。' })
    ]);

    tacticsPanel.appendChild(tacticScenariosWrap);
    tacticsPanel.appendChild(tacticStage);
    tacticsPanel.appendChild(tacticStepsEl);
    tacticsPanel.appendChild(tacticControls);
    tacticsPanel.appendChild(tacticLegend);
    tacticsPanel.appendChild(playerCards);
    tacticsPanel.appendChild(tacticLinks);

    function tacticsCanRun() {
      return envOk() && currentTab === 'tactics';
    }

    function currentPhaseIndex(scenarioIndex, t) {
      var phases = TACTIC_SCENARIOS[scenarioIndex].phases;
      for (var i = 0; i < phases.length; i += 1) {
        if (t < phases[i].until) return i;
      }
      return phases.length - 1;
    }

    function rebuildTacticSteps() {
      var sc = TACTIC_SCENARIOS[tacticScenario];
      clearNode(tacticStepsEl);
      tacticPhaseEls = [];
      sc.phases.forEach(function (phase, i) {
        var li = el('li', { class: 'cw-tactic-step', dataset: { phase: String(i) } }, pad2(i + 1) + ' ' + phase.title);
        tacticPhaseEls.push(li);
        tacticStepsEl.appendChild(li);
      });
      tacticLastPhaseKey = '';
    }

    function updateTacticsUI() {
      var sc = TACTIC_SCENARIOS[tacticScenario];
      var pi = currentPhaseIndex(tacticScenario, tacticsT);
      var phase = sc.phases[pi] || sc.phases[sc.phases.length - 1];
      var phaseKey = sc.id + ':' + pi;
      if (phaseKey !== tacticLastPhaseKey) {
        tacticLastPhaseKey = phaseKey;
        tacticPhaseEl.textContent = phase.title;
        tacticDetailEl.textContent = phase.detail;
        tacticPhaseEls.forEach(function (li, i) {
          li.classList.toggle('is-active', i === pi);
          if (i === pi) li.setAttribute('aria-current', 'step');
          else li.removeAttribute('aria-current');
        });
        tacticCanvas.setAttribute('aria-label', '曼城赛博战术板，' + sc.title + '，当前阶段：' + phase.title);
      }
      tacticTimeEl.textContent = 'T+' + (tacticsT * sc.duration).toFixed(1) + 's / ' + sc.duration.toFixed(1) + 's';
      var rangeVal = String(Math.round(tacticsT * 1000));
      if (tacticRange.value !== rangeVal) tacticRange.value = rangeVal;
      tacticRange.setAttribute('aria-valuetext', Math.round(tacticsT * 100) + '% · ' + phase.title);
      tacticToggleBtn.textContent = tacticsPlaying ? 'Ⅱ 暂停推演' : '▶ 播放推演';
      tacticToggleBtn.setAttribute('aria-pressed', tacticsPlaying ? 'true' : 'false');
      tacticToggleBtn.setAttribute('aria-label', tacticsPlaying ? '暂停战术推演' : '播放战术推演');
      tacticScenarioBtns.forEach(function (btn, i) {
        var on = i === tacticScenario;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.classList.toggle('is-active', on);
      });
      var statusText;
      if (tacticsPlaying && tacticsCanRun()) statusText = 'RUNNING // 实时推演 · rAF ACTIVE';
      else if (tacticsPlaying) statusText = 'PAUSED // 环境暂歇 · 恢复动效/可见后继续';
      else if (motionPaused()) statusText = 'MOTION PAUSED // 动效已暂停 · 恢复后可推演';
      else statusText = 'STANDBY // 等待播放';
      tacticStatusEl.textContent = statusText;
    }

    function resizeTactics() {
      if (!tacticCtx) return false;
      var rect = tacticCanvas.getBoundingClientRect();
      var w = Math.round(rect.width || 0);
      var h = Math.round(rect.height || 0);
      if (w < 20 || h < 20) return false;
      var dpr = Math.min(2.5, window.devicePixelRatio || 1);
      var bw = Math.round(w * dpr);
      var bh = Math.round(h * dpr);
      if (tacticCanvas.width !== bw || tacticCanvas.height !== bh) {
        tacticCanvas.width = bw;
        tacticCanvas.height = bh;
      }
      tacticSize = { w: w, h: h, dpr: dpr };
      return true;
    }

    function drawTactics() {
      if (!tacticCtx || currentTab !== 'tactics') return;
      if (!tacticSize || !resizeTactics()) return;
      if (tacticSize.w < 20 || tacticSize.h < 20) return;
      tacticCtx.setTransform(tacticSize.dpr, 0, 0, tacticSize.dpr, 0, 0);
      drawTacticFrame(tacticCtx, tacticSize.w, tacticSize.h, tacticScenario, tacticsT);
    }

    function tacticsFrame(ts) {
      tacticsRaf = 0;
      if (!tacticsPlaying || !tacticsCanRun()) {
        updateTacticsUI();
        return;
      }
      if (!tacticsLastTs) tacticsLastTs = ts;
      var dt = Math.min(0.06, Math.max(0, (ts - tacticsLastTs) / 1000));
      tacticsLastTs = ts;
      tacticsT += dt / TACTIC_SCENARIOS[tacticScenario].duration;
      if (tacticsT >= 1) tacticsT = 0;
      updateTacticsUI();
      drawTactics();
      tacticsRaf = window.requestAnimationFrame(tacticsFrame);
    }

    function startTacticsRaf() {
      if (tacticsRaf) return;
      if (!tacticsPlaying || !tacticsCanRun()) return;
      tacticsRaf = window.requestAnimationFrame(tacticsFrame);
    }

    function stopTacticsRaf() {
      if (tacticsRaf) {
        window.cancelAnimationFrame(tacticsRaf);
        tacticsRaf = 0;
      }
      tacticsLastTs = 0;
    }

    function syncTactics() {
      if (destroyed) return;
      if (tacticsPlaying && tacticsCanRun()) startTacticsRaf();
      else stopTacticsRaf();
      if (currentTab === 'tactics') {
        resizeTactics();
        updateTacticsUI();
        drawTactics();
      }
    }

    function selectScenario(index) {
      var next = clamp(index | 0, 0, TACTIC_SCENARIOS.length - 1);
      tacticScenario = next;
      tacticsT = 0;
      tacticsLastTs = 0;
      rebuildTacticSteps();
      updateTacticsUI();
      if (currentTab === 'tactics') drawTactics();
    }

    function toggleTactics() {
      if (destroyed) return;
      if (tacticsPlaying) {
        tacticsPlaying = false;
        stopTacticsRaf();
        updateTacticsUI();
        return;
      }
      if (motionPaused() || document.hidden) {
        updateTacticsUI();
        return;
      }
      if (currentTab !== 'tactics') setTab('tactics', false);
      tacticsPlaying = true;
      tacticsLastTs = 0;
      startTacticsRaf();
      updateTacticsUI();
      drawTactics();
    }

    function resetTactics() {
      tacticsPlaying = false;
      stopTacticsRaf();
      tacticsT = 0;
      tacticsLastTs = 0;
      updateTacticsUI();
      if (currentTab === 'tactics') drawTactics();
    }

    /* ====================================================================
       TAB 3 · DISSECT — four-layer interactive workbench
       ==================================================================== */
    var dissectPanel = panels.dissect;
    var dissectState = null;
    var dissectCaseBtns = [];
    var dissectDiagInputs = [];
    var dissectTextareas = [];
    var dissectCopyTimer = 0;

    var precheckInput = el('input', { type: 'checkbox', id: uid + '-precheck' });
    var precheckLabel = el('label', { class: 'cw-precheck', 'for': uid + '-precheck' }, [
      precheckInput,
      el('span', { text: '这件事三天后连原话都还记得清吗？（若记不清，无需上解剖台）' })
    ]);
    var dissectHint = el('p', {
      class: 'cw-dissect-hint',
      text: '可以先放一放：如果三天后连原话都记不清，它大概不值得占用今晚的睡眠。想认真拆的时候，再勾选上面的前置检查，或直接载入一个真实案例。'
    });
    var caseRow = el('div', { class: 'cw-case-row', role: 'group', 'aria-label': '载入真实案例' });
    ['A', 'B', 'C'].forEach(function (caseId) {
      var data = DISSECT_CASES[caseId];
      var btn = el('button', {
        type: 'button',
        class: 'cw-case-btn',
        dataset: { case: caseId },
        'aria-pressed': 'false',
        text: data.label
      });
      btn.addEventListener('click', function () { loadDissectCase(caseId); });
      dissectCaseBtns.push(btn);
      caseRow.appendChild(btn);
    });

    var workspace = el('div', { class: 'cw-dissect-workspace', hidden: true });
    var dissectGrid = el('div', { class: 'cw-dissect-grid' });
    DISSECT_LAYERS.forEach(function (layer) {
      var card = el('section', { class: 'cw-layer', dataset: { layer: layer.id }, 'aria-labelledby': uid + '-' + layer.id + '-title' });
      var headRow = el('div', { class: 'cw-layer-head' }, [
        el('span', { class: 'cw-layer-tag', text: layer.tag }),
        el('h4', { class: 'cw-layer-title', id: uid + '-' + layer.id + '-title', text: layer.title })
      ]);
      card.appendChild(headRow);
      card.appendChild(el('p', { class: 'cw-layer-desc', text: layer.desc }));

      var diagList = el('div', { class: 'cw-diag-list', role: 'group', 'aria-label': layer.tag + ' ' + layer.title + ' 诊断标签' });
      layer.diagnostics.forEach(function (diagText, di) {
        var inputId = uid + '-' + layer.id + '-d' + di;
        var input = el('input', {
          type: 'checkbox',
          id: inputId,
          dataset: { layer: layer.id, diag: String(di) }
        });
        var label = el('label', { class: 'cw-diag', 'for': inputId }, [
          input,
          el('span', { text: diagText })
        ]);
        input.addEventListener('change', handleDissectChange);
        dissectDiagInputs.push(input);
        diagList.appendChild(label);
      });
      card.appendChild(diagList);

      var taId = uid + '-' + layer.id + '-text';
      var ta = el('textarea', {
        id: taId,
        rows: '4',
        maxlength: '1600',
        placeholder: layer.placeholder,
        'aria-label': layer.tag + ' ' + layer.title + ' 笔记'
      });
      ta.addEventListener('input', handleDissectChange);
      dissectTextareas.push(ta);
      card.appendChild(ta);
      dissectGrid.appendChild(card);
    });
    workspace.appendChild(dissectGrid);

    var copyBtn = el('button', { type: 'button', class: 'cw-act-btn is-amber' }, '复制四层复盘摘要');
    var clearBtn = el('button', { type: 'button', class: 'cw-act-btn' }, '清空重写');
    var dissectActions = el('div', { class: 'cw-dissect-actions' }, [copyBtn, clearBtn]);
    var dissectStatus = el('p', { class: 'cw-dissect-status', role: 'status', 'aria-live': 'polite', text: '' });
    var dissectLinks = el('div', { class: 'cw-dissect-links' }, [
      createNoteChip(resolver, 'interpersonal-dissection', 'LOG-01', '人际复盘', openLinkedNote),
      createNoteChip(resolver, 'cynicism-and-boundaries', 'LOG-02', '犬儒与边界', openLinkedNote),
      createNoteChip(resolver, 'subjectivity-and-openness', 'LOG-03', '主体性与开放', openLinkedNote)
    ]);
    workspace.appendChild(dissectActions);
    workspace.appendChild(dissectStatus);
    workspace.appendChild(dissectLinks);

    dissectPanel.appendChild(el('p', {
      class: 'cw-dissect-intro',
      text: '把让人别扭的对话按四层慢慢拆开：事实 → 逻辑 → 情绪需求 → 边界与动作。先做前置检查，再决定值不值得上解剖台。'
    }));
    dissectPanel.appendChild(precheckLabel);
    dissectPanel.appendChild(dissectHint);
    dissectPanel.appendChild(caseRow);
    dissectPanel.appendChild(workspace);

    copyBtn.addEventListener('click', copyDissectSummary);
    clearBtn.addEventListener('click', clearDissect);
    precheckInput.addEventListener('change', function () {
      ensureDissectState();
      dissectState.checked = !!precheckInput.checked;
      if (!dissectState.checked) dissectState.activeCase = null;
      syncDissectUI();
      saveDissectState();
    });

    function makeEmptyDissectState() {
      var layers = {};
      DISSECT_LAYERS.forEach(function (layer) {
        layers[layer.id] = { diag: [false, false, false], text: '' };
      });
      return { v: 1, checked: false, activeCase: null, layers: layers };
    }

    function ensureDissectState() {
      if (!dissectState) dissectState = makeEmptyDissectState();
      return dissectState;
    }

    function loadDissectState() {
      var base = makeEmptyDissectState();
      try {
        var raw = window.sessionStorage ? window.sessionStorage.getItem(DISSECT_KEY) : null;
        if (!raw) return base;
        var parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object') return base;
        base.checked = !!parsed.checked;
        base.activeCase = (parsed.activeCase === 'A' || parsed.activeCase === 'B' || parsed.activeCase === 'C') ? parsed.activeCase : null;
        DISSECT_LAYERS.forEach(function (layer) {
          var src = parsed.layers && parsed.layers[layer.id];
          if (!src) return;
          if (Array.isArray(src.diag)) {
            base.layers[layer.id].diag = layer.diagnostics.map(function (_, i) { return !!src.diag[i]; });
          }
          if (typeof src.text === 'string') base.layers[layer.id].text = src.text.slice(0, 1600);
        });
        return base;
      } catch (err) {
        return base;
      }
    }

    function saveDissectState() {
      if (!dissectState) return;
      try {
        if (window.sessionStorage) window.sessionStorage.setItem(DISSECT_KEY, JSON.stringify(dissectState));
      } catch (err) { /* storage may be unavailable on file:// */ }
    }

    function renderDissectInputs() {
      ensureDissectState();
      precheckInput.checked = !!dissectState.checked;
      DISSECT_LAYERS.forEach(function (layer, li) {
        var entry = dissectState.layers[layer.id] || { diag: [false, false, false], text: '' };
        var inputs = dissectDiagInputs.filter(function (input) { return input.dataset.layer === layer.id; });
        inputs.forEach(function (input, di) {
          input.checked = !!entry.diag[di];
        });
        if (dissectTextareas[li]) dissectTextareas[li].value = entry.text || '';
      });
      dissectCaseBtns.forEach(function (btn) {
        var on = btn.dataset.case === dissectState.activeCase;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.classList.toggle('is-active', on);
      });
    }

    function syncDissectUI() {
      ensureDissectState();
      var show = !!dissectState.checked;
      workspace.hidden = !show;
      dissectHint.hidden = show;
      dissectPanel.dataset.dissect = show ? 'open' : 'closed';
    }

    function handleDissectChange() {
      ensureDissectState();
      DISSECT_LAYERS.forEach(function (layer, li) {
        var entry = dissectState.layers[layer.id];
        var inputs = dissectDiagInputs.filter(function (input) { return input.dataset.layer === layer.id; });
        entry.diag = inputs.map(function (input) { return !!input.checked; });
        if (dissectTextareas[li]) entry.text = dissectTextareas[li].value;
      });
      saveDissectState();
    }

    function loadDissectCase(caseId) {
      var data = DISSECT_CASES[caseId];
      if (!data) return;
      ensureDissectState();
      dissectState.checked = true;
      dissectState.activeCase = caseId;
      DISSECT_LAYERS.forEach(function (layer) {
        var src = data.layers[layer.id] || {};
        dissectState.layers[layer.id] = {
          diag: layer.diagnostics.map(function (_, i) { return !!(src.diag && src.diag[i]); }),
          text: src.text || ''
        };
      });
      renderDissectInputs();
      syncDissectUI();
      saveDissectState();
      dissectStatus.textContent = 'LOADED // ' + data.label + ' · 可继续修改任一诊断标签或文本，改动会自动存入本机 sessionStorage。';
    }

    function clearDissect() {
      dissectState = makeEmptyDissectState();
      try {
        if (window.sessionStorage) window.sessionStorage.removeItem(DISSECT_KEY);
      } catch (err) { /* ignore */ }
      renderDissectInputs();
      syncDissectUI();
      dissectStatus.textContent = 'CLEARED // 已清空四层内容，可从前置检查重新开始。';
      if (dissectCopyTimer) {
        window.clearTimeout(dissectCopyTimer);
        dissectCopyTimer = 0;
      }
    }

    function buildDissectSummary() {
      ensureDissectState();
      var lines = [];
      var title = dissectState.activeCase && DISSECT_CASES[dissectState.activeCase]
        ? DISSECT_CASES[dissectState.activeCase].label
        : '自定义复盘';
      lines.push('【四层复盘摘要 · ' + title + '】');
      lines.push('前置检查：' + (dissectState.checked ? '已确认——三天后仍记得清原话' : '未勾选——可先放一放'));
      lines.push('');
      DISSECT_LAYERS.forEach(function (layer, li) {
        var entry = dissectState.layers[layer.id] || { diag: [], text: '' };
        lines.push(layer.tag + ' · ' + layer.title);
        layer.diagnostics.forEach(function (diagText, di) {
          lines.push((entry.diag[di] ? '[x] ' : '[ ] ') + diagText);
        });
        var text = (dissectTextareas[li] && dissectTextareas[li].value != null ? dissectTextareas[li].value : entry.text) || '';
        lines.push('笔记：' + (text.trim() ? text.trim() : '（未填写）'));
        lines.push('');
      });
      lines.push('—— 生成自 05 LAB · 四层解剖工作台（仅本机保存，不联网）');
      return lines.join('\n');
    }

    function copyTextFallback(text) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', 'readonly');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.left = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        var ok = false;
        try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
        document.body.removeChild(ta);
        return ok;
      } catch (err) {
        return false;
      }
    }

    function copyDissectSummary() {
      ensureDissectState();
      var summary = buildDissectSummary();
      var done = function (ok) {
        dissectStatus.textContent = ok
          ? 'COPIED // 四层复盘摘要已复制到剪贴板。'
          : 'COPY FAILED // 当前环境不允许自动复制，请手动选中摘要文本。';
        if (dissectCopyTimer) window.clearTimeout(dissectCopyTimer);
        dissectCopyTimer = window.setTimeout(function () {
          dissectCopyTimer = 0;
        }, 2800);
      };
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          navigator.clipboard.writeText(summary).then(function () { done(true); }, function () { done(copyTextFallback(summary)); });
        } else {
          done(copyTextFallback(summary));
        }
      } catch (err) {
        done(copyTextFallback(summary));
      }
    }

    /* ====================================================================
       Tab switching, environment listeners & lifecycle
       ==================================================================== */
    function setTab(tabId, focusTab) {
      if (destroyed) return false;
      var next = typeof tabId === 'number' ? tabOrder[tabId] : String(tabId || '').toLowerCase();
      if (tabOrder.indexOf(next) === -1) return false;
      currentTab = next;
      tabOrder.forEach(function (id) {
        var btn = tabButtons[id];
        var panel = panels[id];
        var on = id === currentTab;
        if (btn) {
          btn.setAttribute('aria-selected', on ? 'true' : 'false');
          btn.setAttribute('tabindex', on ? '0' : '-1');
          btn.classList.toggle('is-active', on);
        }
        if (panel) panel.hidden = !on;
      });
      if (focusTab && tabButtons[currentTab]) {
        try { tabButtons[currentTab].focus(); } catch (err) { /* ignore */ }
      }
      syncAll();
      return true;
    }

    function syncAll() {
      if (destroyed) return;
      syncRadio();
      syncTactics();
    }

    function handleEnvironmentChange() {
      if (destroyed) return;
      if (radioError && !motionPaused() && !document.hidden && radioError.indexOf('动效已暂停') === 0) {
        radioError = '';
      }
      syncAll();
    }

    function handleVisibilityChange() {
      if (destroyed) return;
      syncAll();
    }

    function handleMotionEvent() {
      handleEnvironmentChange();
    }

    var motionObserver = null;
    if (typeof MutationObserver !== 'undefined') {
      motionObserver = new MutationObserver(function () {
        handleEnvironmentChange();
      });
      try {
        motionObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
      } catch (err) { motionObserver = null; }
    }
    window.addEventListener('garden:motionchange', handleMotionEvent);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    var labResizeObserver = null;
    if (typeof ResizeObserver !== 'undefined') {
      labResizeObserver = new ResizeObserver(function () {
        if (destroyed) return;
        if (currentTab === 'radio') {
          resizeSpectrum(true);
          if (!radioRaf) drawSpectrumIdle();
        } else if (currentTab === 'tactics') {
          resizeTactics();
          drawTactics();
        }
      });
      try {
        labResizeObserver.observe(spectrumCanvas);
        labResizeObserver.observe(tacticCanvas);
      } catch (err) { labResizeObserver = null; }
    }
    function handleWindowResize() {
      if (destroyed) return;
      if (currentTab === 'radio' && !radioRaf) {
        resizeSpectrum(true);
        if (!synth.running) drawSpectrumIdle();
      } else if (currentTab === 'tactics') {
        resizeTactics();
        drawTactics();
      }
    }
    window.addEventListener('resize', handleWindowResize);

    /* Initial render */
    rebuildTacticSteps();
    dissectState = loadDissectState();
    renderDissectInputs();
    syncDissectUI();
    hostEl.appendChild(root);
    currentTab = 'radio';
    tabOrder.forEach(function (id) {
      var on = id === 'radio';
      tabButtons[id].setAttribute('aria-selected', on ? 'true' : 'false');
      tabButtons[id].setAttribute('tabindex', on ? '0' : '-1');
      panels[id].hidden = !on;
    });
    syncRadioUI();
    updateTacticsUI();
    resizeSpectrum(false);
    drawSpectrumIdle();
    root.dataset.tab = currentTab;

    function activate() {
      if (destroyed) return state();
      active = true;
      syncAll();
      return state();
    }

    function pause() {
      if (destroyed) return state();
      active = false;
      stopRadioRaf();
      if (synth.running) stopRadioSynth(false);
      stopTacticsRaf();
      if (currentTab === 'radio') drawSpectrumIdle();
      syncRadioUI();
      updateTacticsUI();
      return state();
    }

    function releaseClaimedAudio() {
      var claimed = audioClaimed || radioDesired || synth.running;
      if (audioClaimed && window.GardenAudio && typeof window.GardenAudio.toggle === 'function') {
        var enabled = true;
        try {
          var st = typeof window.GardenAudio.state === 'function' ? window.GardenAudio.state() : null;
          if (st && st.enabled === false) enabled = false;
        } catch (err) { enabled = true; }
        if (enabled) {
          try { window.GardenAudio.toggle(false); } catch (err) { /* ignore */ }
        }
      }
      audioClaimed = false;
      if (claimed) notifyAudio(false);
    }

    function hibernate() {
      if (destroyed) return state();
      active = false;
      stopRadioRaf();
      radioDesired = false;
      synth.running = false;
      clearSynthTimers();
      fadeVoices(true);
      releaseClaimedAudio();
      stopTacticsRaf();
      tacticsPlaying = false;
      drawSpectrumIdle();
      syncRadioUI();
      updateTacticsUI();
      return state();
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      active = false;
      stopRadioRaf();
      stopTacticsRaf();
      synth.running = false;
      radioDesired = false;
      clearSynthTimers();
      fadeVoices(true);
      releaseClaimedAudio();
      if (dissectCopyTimer) {
        window.clearTimeout(dissectCopyTimer);
        dissectCopyTimer = 0;
      }
      if (motionObserver) {
        try { motionObserver.disconnect(); } catch (err) { /* ignore */ }
        motionObserver = null;
      }
      if (labResizeObserver) {
        try { labResizeObserver.disconnect(); } catch (err) { /* ignore */ }
        labResizeObserver = null;
      }
      window.removeEventListener('garden:motionchange', handleMotionEvent);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleWindowResize);
      if (root.parentNode) root.parentNode.removeChild(root);
    }

    function state() {
      var ch = RADIO_CHANNELS[activeChannel];
      var sc = TACTIC_SCENARIOS[tacticScenario];
      return {
        mounted: !destroyed,
        active: active && !destroyed,
        destroyed: destroyed,
        tab: currentTab,
        activeTab: currentTab,
        tabs: tabOrder.slice(),
        radio: {
          channel: ch.id,
          channelCode: ch.code,
          playing: !!(radioDesired && synth.running && radioCanRun()),
          desired: radioDesired,
          running: synth.running,
          rAF: radioRaf,
          audioEnabled: !!synth.ctx,
          motionPaused: motionPaused()
        },
        radioPlaying: !!(radioDesired && synth.running && radioCanRun()),
        radioChannel: ch.id,
        tactics: {
          scenario: sc.id,
          scenarioIndex: tacticScenario,
          playing: tacticsPlaying,
          rAF: tacticsRaf,
          progress: tacticsT,
          phase: currentPhaseIndex(tacticScenario, tacticsT)
        },
        tacticsPlaying: tacticsPlaying,
        tacticsScenario: sc.id,
        dissect: {
          open: !!(dissectState && dissectState.checked),
          activeCase: dissectState ? dissectState.activeCase : null,
          savedKey: DISSECT_KEY
        },
        motionPaused: motionPaused()
      };
    }

    /* Keep dataset.tab in sync for styling hooks */
    var setTabBase = setTab;
    setTab = function (tabId, focusTab) {
      var ok = setTabBase(tabId, focusTab);
      if (ok) root.dataset.tab = currentTab;
      return ok;
    };

    return {
      setTab: function (tabId) { return setTab(tabId, false); },
      activate: activate,
      pause: pause,
      hibernate: hibernate,
      destroy: destroy,
      state: state
    };
  }

  /* ------------------------------------------------------------------------
     02 ARCHIVES — reader enhancement engine
     ------------------------------------------------------------------------ */
  function createArchiveTools() {
    ensureStyles();
    var active = null;

    function clear() {
      if (active && typeof active.cleanup === 'function') {
        try { active.cleanup(); } catch (err) { /* ignore */ }
      }
      active = null;
    }

    function mountReader(opts) {
      clear();
      var o = opts || {};
      var bodyEl = o.bodyEl;
      if (!bodyEl) return null;

      var tocEl = o.tocEl || null;
      var mobileTocEl = o.mobileTocEl || null;
      var searchInput = o.searchInput || null;
      var matchCountEl = o.matchCountEl || null;
      var prevMatchBtn = o.prevMatchBtn || null;
      var nextMatchBtn = o.nextMatchBtn || null;
      var telemetryEl = o.telemetryEl || null;

      var listeners = [];
      var observer = null;
      var resizeObs = null;
      var cleaned = false;

      function on(target, type, fn, options) {
        if (!target || typeof target.addEventListener !== 'function') return;
        target.addEventListener(type, fn, options);
        listeners.push({ target: target, type: type, fn: fn, options: options });
      }
      function offAll() {
        listeners.forEach(function (l) {
          try { l.target.removeEventListener(l.type, l.fn, l.options); } catch (err) { /* ignore */ }
        });
        listeners.length = 0;
      }

      function supportsHighlights() {
        try {
          return !!(window.CSS && window.CSS.highlights && typeof window.Highlight === 'function' &&
            typeof window.CSS.highlights.set === 'function' && typeof window.CSS.highlights.delete === 'function');
        } catch (err) {
          return false;
        }
      }
      var useCssHighlights = supportsHighlights();

      function isMotionPausedSafe() {
        return document.documentElement.classList.contains('motion-paused');
      }

      /* ---------------- Headings / TOC / Scrollspy ---------------- */
      var headings = Array.prototype.slice.call(bodyEl.querySelectorAll('h2, h3'));
      var h2Counter = 0;
      var sections = headings.map(function (h, i) {
        var id = 'cyber-sec-' + i;
        h.id = id;
        h.setAttribute('tabindex', '-1');
        var level = String(h.tagName).toLowerCase() === 'h3' ? 3 : 2;
        var num = '';
        if (level === 2) {
          h2Counter += 1;
          num = pad2(h2Counter);
        }
        var text = (h.textContent || '').replace(/\s+/g, ' ').trim();
        if (!text) text = '第 ' + (i + 1) + ' 节';
        return { id: id, el: h, level: level, text: text, num: num, index: i };
      });
      var tocLinks = new Map();
      var activeSectionId = sections.length ? sections[0].id : null;

      function isBodyScrollable() {
        if (!bodyEl) return false;
        if (bodyEl.scrollHeight <= bodyEl.clientHeight + 2) return false;
        try {
          var cs = window.getComputedStyle(bodyEl);
          if (cs && (cs.overflowY === 'visible' || cs.overflowY === 'hidden' || cs.overflowY === 'clip')) return false;
        } catch (err) { /* ignore */ }
        return true;
      }

      function scrollBehavior(smooth) {
        if (!smooth) return 'auto';
        if (prefersReducedMotion() || isMotionPausedSafe()) return 'auto';
        return 'smooth';
      }

      function scrollToY(top, smooth) {
        var behavior = scrollBehavior(smooth);
        try {
          if (isBodyScrollable()) {
            bodyEl.scrollTo({ top: Math.max(0, top), behavior: behavior });
          } else {
            window.scrollTo({ top: Math.max(0, top), behavior: behavior });
          }
        } catch (err) {
          if (isBodyScrollable()) bodyEl.scrollTop = Math.max(0, top);
          else window.scrollTo(0, Math.max(0, top));
        }
      }

      function scrollToHeading(sec, smooth) {
        if (!sec || !sec.el) return;
        var target = sec.el;
        var bodyRect = bodyEl.getBoundingClientRect();
        var targetRect = target.getBoundingClientRect();
        if (isBodyScrollable()) {
          var max = Math.max(0, bodyEl.scrollHeight - bodyEl.clientHeight);
          var top = clamp(bodyEl.scrollTop + (targetRect.top - bodyRect.top) - 12, 0, max);
          scrollToY(top, smooth);
        } else {
          var y = (window.pageYOffset || document.documentElement.scrollTop || 0) + targetRect.top - 78;
          scrollToY(y, smooth);
        }
        try { target.focus({ preventScroll: true }); } catch (err) {
          try { target.focus(); } catch (err2) { /* ignore */ }
        }
      }

      function setActiveSection(id) {
        if (!id || id === activeSectionId) {
          if (!id) return;
          /* still refresh classes on first call */
        }
        activeSectionId = id;
        tocLinks.forEach(function (buttons, key) {
          var isOn = key === id;
          buttons.forEach(function (btn) {
            btn.classList.toggle('is-active', isOn);
            if (isOn) btn.setAttribute('aria-current', 'true');
            else btn.removeAttribute('aria-current');
          });
        });
      }

      function syncActiveFromGeometry() {
        if (!sections.length) return;
        var scrollable = isBodyScrollable();
        var threshold;
        if (scrollable) {
          var br = bodyEl.getBoundingClientRect();
          threshold = br.top + bodyEl.clientHeight * 0.28;
        } else {
          threshold = Math.min(window.innerHeight * 0.34, (window.innerHeight || 600) - 46);
        }
        var currentId = sections[0].id;
        for (var i = 0; i < sections.length; i += 1) {
          var rect = sections[i].el.getBoundingClientRect();
          if (rect.top <= threshold) currentId = sections[i].id;
          else break;
        }
        if (scrollable) {
          var max = bodyEl.scrollHeight - bodyEl.clientHeight;
          if (max > 0 && bodyEl.scrollTop >= max - 2) currentId = sections[sections.length - 1].id;
        } else {
          var docEl = document.documentElement;
          var pageMax = Math.max(0, (docEl.scrollHeight || 0) - (window.innerHeight || 0));
          if (pageMax > 0 && (window.pageYOffset || 0) >= pageMax - 3) currentId = sections[sections.length - 1].id;
        }
        setActiveSection(currentId);
      }

      function renderToc(container, isMobile) {
        if (!container) return;
        container.classList.add('cw-toc');
        clearNode(container);
        var mountPoint = container;
        var tag = String(container.tagName || '').toLowerCase();
        if (tag === 'details') {
          var sum = document.createElement('summary');
          sum.className = 'cw-toc-summary';
          sum.textContent = '章节大纲 · TOC (' + pad2(sections.length) + ')';
          container.appendChild(sum);
        } else if (isMobile) {
          container.classList.add('cw-mobile-toc');
          var details = document.createElement('details');
          details.className = 'cw-mobile-toc';
          var summary = document.createElement('summary');
          summary.className = 'cw-toc-summary';
          summary.textContent = '章节大纲 · TOC (' + pad2(sections.length) + ')';
          details.appendChild(summary);
          container.appendChild(details);
          mountPoint = details;
        }
        if (!sections.length) {
          var empty = document.createElement('p');
          empty.className = 'cw-toc-empty';
          empty.textContent = '本篇没有分节标题';
          mountPoint.appendChild(empty);
          return;
        }
        var list = document.createElement('ol');
        list.className = 'cw-toc-list';
        sections.forEach(function (sec) {
          var li = document.createElement('li');
          li.className = 'cw-toc-item';
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'cw-toc-link';
          btn.dataset.target = sec.id;
          btn.dataset.level = String(sec.level);
          btn.title = sec.text;
          var bar = document.createElement('span');
          bar.className = 'cw-toc-bar';
          bar.setAttribute('aria-hidden', 'true');
          var dot = document.createElement('span');
          dot.className = 'cw-toc-dot';
          dot.setAttribute('aria-hidden', 'true');
          var text = document.createElement('span');
          text.className = 'cw-toc-text';
          text.textContent = (sec.level === 2 && sec.num ? sec.num + '  ' : '') + sec.text;
          btn.appendChild(bar);
          btn.appendChild(dot);
          btn.appendChild(text);
          btn.addEventListener('click', function () {
            scrollToHeading(sec, true);
            setActiveSection(sec.id);
          });
          li.appendChild(btn);
          list.appendChild(li);
          if (!tocLinks.has(sec.id)) tocLinks.set(sec.id, []);
          tocLinks.get(sec.id).push(btn);
        });
        mountPoint.appendChild(list);
      }

      renderToc(tocEl, false);
      renderToc(mobileTocEl, true);
      if (activeSectionId) setActiveSection(activeSectionId);

      if (typeof IntersectionObserver === 'function' && sections.length) {
        try {
          observer = new IntersectionObserver(function () {
            syncActiveFromGeometry();
          }, {
            root: bodyEl,
            rootMargin: '0px 0px -70% 0px',
            threshold: [0, 0.01, 0.25, 0.6, 1]
          });
          sections.forEach(function (sec) { observer.observe(sec.el); });
        } catch (err) {
          observer = null;
        }
      }

      /* ---------------- Telemetry ---------------- */
      var HAN_RE = /[\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF]/g;
      var CHUNK_COUNT = 8;
      var READ_PER_MIN = 420;

      function countBodyChinese() {
        var total = 0;
        try {
          var walker = document.createTreeWalker(bodyEl, NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
              if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
              var parent = node.parentElement;
              if (!parent) return NodeFilter.FILTER_REJECT;
              var tag = parent.tagName;
              if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA') return NodeFilter.FILTER_REJECT;
              if (tag === 'H1' || tag === 'H2' || tag === 'H3' || tag === 'H4' || tag === 'H5' || tag === 'H6') return NodeFilter.FILTER_REJECT;
              return NodeFilter.FILTER_ACCEPT;
            }
          });
          var node;
          while ((node = walker.nextNode())) {
            var found = (node.nodeValue || '').match(HAN_RE);
            if (found) total += found.length;
          }
        } catch (err) { /* ignore */ }
        return total;
      }

      var chineseCount = countBodyChinese();
      var totalMinutes = chineseCount > 0 ? Math.max(1, Math.ceil(chineseCount / READ_PER_MIN)) : 0;
      var telemetryRefs = null;
      var telemetryState = {
        chars: chineseCount,
        totalMinutes: totalMinutes,
        remainingMinutes: totalMinutes,
        progress: 0,
        chunk: 1
      };

      function buildTelemetry() {
        if (!telemetryEl) return;
        clearNode(telemetryEl);
        telemetryEl.classList.add('cw-telemetry');
        telemetryEl.setAttribute('role', 'group');
        telemetryEl.setAttribute('aria-label', '阅读遥测：正文中文字数、阅读时间与滚动进度');
        function makeItem(label, key, extraClass) {
          var val = document.createElement('strong');
          val.className = 'cw-tel-v';
          val.dataset.tel = key;
          val.textContent = '—';
          var wrap = document.createElement('span');
          wrap.className = 'cw-tel-item' + (extraClass ? ' ' + extraClass : '');
          var k = document.createElement('span');
          k.className = 'cw-tel-k';
          k.textContent = label;
          wrap.appendChild(k);
          wrap.appendChild(val);
          telemetryEl.appendChild(wrap);
          return val;
        }
        telemetryRefs = {
          chars: makeItem('正文', 'chars'),
          read: makeItem('预计', 'read'),
          remain: makeItem('剩余', 'remain'),
          progress: makeItem('进度', 'progress'),
          status: makeItem('状态', 'status', 'cw-tel-status')
        };
      }
      buildTelemetry();

      function updateScroll(ratio) {
        var r = Number(ratio);
        if (!isFinite(r)) r = 0;
        r = clamp01(r);
        telemetryState.progress = r;
        telemetryState.chars = chineseCount;
        telemetryState.totalMinutes = totalMinutes;
        var remain = 0;
        if (totalMinutes > 0 && r < 1) {
          remain = Math.max(1, Math.ceil(totalMinutes * (1 - r)));
          if (remain > totalMinutes) remain = totalMinutes;
        }
        telemetryState.remainingMinutes = remain;
        var chunk = Math.min(CHUNK_COUNT, Math.floor(r * CHUNK_COUNT) + 1);
        telemetryState.chunk = chunk;
        if (telemetryRefs) {
          telemetryRefs.chars.textContent = fmtNum(chineseCount) + ' 字';
          telemetryRefs.read.textContent = totalMinutes + ' 分钟';
          telemetryRefs.remain.textContent = remain + ' 分钟';
          telemetryRefs.progress.textContent = Math.round(r * 100) + '%';
          telemetryRefs.status.textContent = 'DECODE_OK // CHUNK-' + pad2(chunk) + ' · UTF-8';
        }
        return r;
      }

      function computeBodyRatio() {
        var max = bodyEl.scrollHeight - bodyEl.clientHeight;
        if (max > 0 && isBodyScrollable()) {
          return clamp01(bodyEl.scrollTop / max);
        }
        if (bodyEl.clientHeight > 0 && bodyEl.scrollHeight <= bodyEl.clientHeight + 2) {
          var rect = bodyEl.getBoundingClientRect();
          var vh = window.innerHeight || document.documentElement.clientHeight || 0;
          if (vh > 0 && rect.height > vh * 1.15) {
            var total = Math.max(1, rect.height - vh * 0.6);
            var passed = vh * 0.3 - rect.top;
            return clamp01(passed / total);
          }
          return 1;
        }
        return 0;
      }

      /* ---------------- Search highlighting ---------------- */
      var searchMode = 'none';
      var matchRanges = [];
      var matchMarks = [];
      var fallbackMarks = [];
      var matchTotal = 0;
      var matchIndex = -1;
      var MAX_MATCHES = 320;

      function clearFallbackMarks() {
        try {
          var marks = bodyEl.querySelectorAll('mark.cyber-search-mark');
          if (marks && marks.length) {
            Array.prototype.forEach.call(marks, function (m) {
              if (m.parentNode) {
                m.parentNode.replaceChild(document.createTextNode(m.textContent || ''), m);
              }
            });
            try { bodyEl.normalize(); } catch (err) { /* ignore */ }
          }
        } catch (err) { /* ignore */ }
        fallbackMarks = [];
        matchMarks = [];
      }

      function clearHighlightState() {
        if (useCssHighlights) {
          try {
            if (window.CSS && CSS.highlights) {
              CSS.highlights.delete('cyber-search');
              CSS.highlights.delete('cyber-search-active');
            }
          } catch (err) { /* ignore */ }
        }
        clearFallbackMarks();
        matchRanges = [];
        matchMarks = [];
        matchTotal = 0;
        matchIndex = -1;
        searchMode = 'none';
      }

      function updateMatchUI() {
        if (matchCountEl) {
          matchCountEl.textContent = matchTotal > 0
            ? pad2(matchIndex + 1) + ' / ' + pad2(matchTotal)
            : '00 / 00';
        }
        var disabled = matchTotal === 0;
        if (prevMatchBtn) {
          prevMatchBtn.disabled = disabled;
          prevMatchBtn.setAttribute('aria-disabled', disabled ? 'true' : 'false');
        }
        if (nextMatchBtn) {
          nextMatchBtn.disabled = disabled;
          nextMatchBtn.setAttribute('aria-disabled', disabled ? 'true' : 'false');
        }
      }

      function applyCssActiveHighlight() {
        if (!useCssHighlights) return;
        try {
          if (matchIndex < 0 || !matchRanges[matchIndex]) {
            CSS.highlights.delete('cyber-search-active');
            return;
          }
          var activeHighlight = new Highlight(matchRanges[matchIndex]);
          try { activeHighlight.priority = 1; } catch (err) { /* optional */ }
          CSS.highlights.set('cyber-search-active', activeHighlight);
        } catch (err) { /* ignore */ }
      }

      function rangeRect(range) {
        if (!range) return null;
        try {
          var rect = range.getBoundingClientRect();
          if ((!rect || (rect.width === 0 && rect.height === 0)) && typeof range.getClientRects === 'function') {
            var list = range.getClientRects();
            if (list && list.length) rect = list[0];
          }
          if (rect && (rect.width !== 0 || rect.height !== 0)) return rect;
        } catch (err) { /* ignore */ }
        return null;
      }

      function scrollRectIntoBody(rect, smooth) {
        if (!rect) return;
        var bodyRect = bodyEl.getBoundingClientRect();
        var targetTop;
        if (isBodyScrollable()) {
          var max = Math.max(0, bodyEl.scrollHeight - bodyEl.clientHeight);
          targetTop = clamp(bodyEl.scrollTop + (rect.top - bodyRect.top) - bodyEl.clientHeight * 0.35, 0, max);
        } else {
          var pageY = window.pageYOffset || document.documentElement.scrollTop || 0;
          targetTop = Math.max(0, pageY + rect.top - (window.innerHeight || 600) * 0.32);
        }
        scrollToY(targetTop, smooth);
      }

      function scrollToActiveMatch(smooth) {
        if (matchIndex < 0) return;
        if (searchMode === 'css') {
          var rect = rangeRect(matchRanges[matchIndex]);
          if (rect) scrollRectIntoBody(rect, smooth);
        } else if (searchMode === 'fallback') {
          var mark = matchMarks[matchIndex];
          if (mark && typeof mark.getBoundingClientRect === 'function') {
            scrollRectIntoBody(mark.getBoundingClientRect(), smooth);
          }
        }
      }

      function applyActiveMatch(smooth) {
        if (matchTotal <= 0) return;
        if (searchMode === 'css') {
          applyCssActiveHighlight();
        } else if (searchMode === 'fallback') {
          matchMarks.forEach(function (mark, i) {
            var on = i === matchIndex;
            mark.classList.toggle('is-current', on);
            if (on) mark.setAttribute('aria-current', 'true');
            else mark.removeAttribute('aria-current');
          });
        }
        updateMatchUI();
        scrollToActiveMatch(smooth);
      }

      function collectMatches(query) {
        var raw = [];
        var lowerQuery = query;
        var re;
        try {
          re = new RegExp(escapeRegExp(lowerQuery), 'gi');
        } catch (err) {
          return raw;
        }
        var nodes = [];
        try {
          var walker = document.createTreeWalker(bodyEl, NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
              if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
              var parent = node.parentElement;
              if (!parent) return NodeFilter.FILTER_REJECT;
              var tag = parent.tagName;
              if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEXTAREA') return NodeFilter.FILTER_REJECT;
              if (parent.closest && parent.closest('mark.cyber-search-mark')) return NodeFilter.FILTER_REJECT;
              return NodeFilter.FILTER_ACCEPT;
            }
          });
          var n;
          while ((n = walker.nextNode())) nodes.push(n);
        } catch (err) {
          return raw;
        }
        for (var ni = 0; ni < nodes.length && raw.length < MAX_MATCHES; ni += 1) {
          var node = nodes[ni];
          var text = node.nodeValue || '';
          re.lastIndex = 0;
          var m;
          while ((m = re.exec(text)) !== null) {
            if (!m[0]) {
              re.lastIndex += 1;
              continue;
            }
            raw.push({ node: node, start: m.index, end: m.index + m[0].length });
            if (raw.length >= MAX_MATCHES) break;
          }
        }
        return raw;
      }

      function applySearch(query, smoothScroll) {
        clearHighlightState();
        if (!query) {
          updateMatchUI();
          return 0;
        }
        var raw = collectMatches(query);
        if (!raw.length) {
          updateMatchUI();
          return 0;
        }
        matchTotal = raw.length;
        matchIndex = 0;

        if (useCssHighlights) {
          try {
            var ranges = [];
            var all = new Highlight();
            for (var i = 0; i < raw.length; i += 1) {
              var r = document.createRange();
              r.setStart(raw[i].node, raw[i].start);
              r.setEnd(raw[i].node, raw[i].end);
              ranges.push(r);
              all.add(r);
            }
            CSS.highlights.set('cyber-search', all);
            matchRanges = ranges;
            searchMode = 'css';
            applyActiveMatch(!!smoothScroll);
            return matchTotal;
          } catch (err) {
            clearHighlightState();
            matchTotal = raw.length;
            matchIndex = 0;
          }
        }

        /* Fallback: wrap text nodes in safe <mark> elements (never innerHTML) */
        var byNode = new Map();
        raw.forEach(function (m) {
          if (!byNode.has(m.node)) byNode.set(m.node, []);
          byNode.get(m.node).push(m);
        });
        var marksInOrder = [];
        byNode.forEach(function (list, node) {
          if (!node.parentNode) return;
          var text = node.nodeValue || '';
          var frag = document.createDocumentFragment();
          var cursor = 0;
          list.forEach(function (m) {
            if (m.start > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, m.start)));
            var mark = document.createElement('mark');
            mark.className = 'cyber-search-mark';
            mark.textContent = text.slice(m.start, m.end);
            frag.appendChild(mark);
            marksInOrder.push(mark);
            cursor = m.end;
          });
          if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
          node.parentNode.replaceChild(frag, node);
        });
        /* marksInOrder is in document order because byNode preserves text-node order */
        fallbackMarks = marksInOrder.slice();
        matchMarks = marksInOrder;
        matchTotal = marksInOrder.length;
        matchIndex = matchTotal > 0 ? 0 : -1;
        searchMode = 'fallback';
        applyActiveMatch(!!smoothScroll);
        return matchTotal;
      }

      function runSearchFromInput(smooth) {
        var query = searchInput ? String(searchInput.value || '').trim() : '';
        return applySearch(query, smooth);
      }

      function runSearchQuery(query, smooth) {
        var text = query == null ? '' : String(query);
        if (searchInput && searchInput.value !== text) searchInput.value = text;
        return applySearch(text.trim(), !!smooth);
      }

      function stepMatch(delta) {
        if (matchTotal <= 0) return;
        matchIndex = (matchIndex + delta + matchTotal) % matchTotal;
        applyActiveMatch(true);
      }

      /* ---------------- Reader events ---------------- */
      var suppressScroll = false;
      function updateScrollFromDom() {
        if (suppressScroll) return;
        updateScroll(computeBodyRatio());
      }
      suppressScroll = false;

      function onBodyScroll() {
        updateScrollFromDom();
        syncActiveFromGeometry();
      }
      function onWindowScroll() {
        if (!isBodyScrollable()) {
          updateScrollFromDom();
          syncActiveFromGeometry();
        }
      }
      on(bodyEl, 'scroll', onBodyScroll, { passive: true });
      on(window, 'scroll', onWindowScroll, { passive: true });

      if (searchInput) {
        on(searchInput, 'input', function () {
          runSearchFromInput(false);
        });
        on(searchInput, 'keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (matchTotal > 0) stepMatch(e.shiftKey ? -1 : 1);
            else runSearchFromInput(true);
          } else if (e.key === 'Escape') {
            searchInput.value = '';
            applySearch('', false);
          }
        });
      }
      if (prevMatchBtn) {
        on(prevMatchBtn, 'click', function () { stepMatch(-1); });
      }
      if (nextMatchBtn) {
        on(nextMatchBtn, 'click', function () { stepMatch(1); });
      }

      if (typeof ResizeObserver === 'function') {
        try {
          resizeObs = new ResizeObserver(function () {
            if (typeof active === 'object' && active && active.bodyEl === bodyEl) {
              /* keep scrollspy / telemetry accurate after layout changes */
              syncActiveFromGeometry();
            }
          });
          resizeObs.observe(bodyEl);
        } catch (err) { resizeObs = null; }
      }

      /* Initial pass */
      updateScroll(computeBodyRatio());
      syncActiveFromGeometry();
      if (searchInput && String(searchInput.value || '').trim()) {
        runSearchFromInput(false);
      } else {
        updateMatchUI();
      }

      function cleanup() {
        if (cleaned) return;
        cleaned = true;
        if (observer) {
          try { observer.disconnect(); } catch (err) { /* ignore */ }
          observer = null;
        }
        if (resizeObs) {
          try { resizeObs.disconnect(); } catch (err) { /* ignore */ }
          resizeObs = null;
        }
        offAll();
        clearHighlightState();
      }

      function getState() {
        return {
          mounted: !cleaned,
          headings: sections.length,
          activeHeading: activeSectionId,
          highlights: useCssHighlights ? 'css-highlight' : 'mark-fallback',
          searchMode: searchMode,
          matches: matchTotal,
          activeMatch: matchIndex >= 0 ? matchIndex + 1 : 0,
          chars: telemetryState.chars,
          totalMinutes: telemetryState.totalMinutes,
          remainingMinutes: telemetryState.remainingMinutes,
          progress: telemetryState.progress,
          chunk: telemetryState.chunk,
          decode: 'DECODE_OK // CHUNK-' + pad2(telemetryState.chunk) + ' · UTF-8'
        };
      }

      active = {
        bodyEl: bodyEl,
        cleanup: cleanup,
        updateScroll: updateScroll,
        search: runSearchQuery,
        nextMatch: function () { stepMatch(1); },
        prevMatch: function () { stepMatch(-1); },
        state: getState
      };

      return {
        updateScroll: updateScroll,
        clear: clear,
        search: runSearchQuery,
        nextMatch: function () { stepMatch(1); },
        prevMatch: function () { stepMatch(-1); },
        state: getState
      };
    }

    function updateScroll(ratio) {
      if (active && typeof active.updateScroll === 'function') return active.updateScroll(ratio);
      return null;
    }

    function state() {
      if (active && typeof active.state === 'function') return active.state();
      return {
        mounted: false,
        headings: 0,
        activeHeading: null,
        highlights: 'none',
        searchMode: 'none',
        matches: 0,
        activeMatch: 0,
        chars: 0,
        totalMinutes: 0,
        remainingMinutes: 0,
        progress: 0,
        chunk: 0,
        decode: 'DECODE_OFF'
      };
    }

    return {
      mountReader: mountReader,
      clear: clear,
      updateScroll: updateScroll,
      search: function (query, smooth) {
        if (!active || !active.search) return 0;
        return active.search(query, smooth);
      },
      nextMatch: function () { if (active && active.nextMatch) active.nextMatch(); },
      prevMatch: function () { if (active && active.prevMatch) active.prevMatch(); },
      state: state
    };
  }

  /* ------------------------------------------------------------------------
     Public API
     ------------------------------------------------------------------------ */
  window.CyberWidgets = {
    createLabDeck: createLabDeck,
    createArchiveTools: createArchiveTools
  };
})();
