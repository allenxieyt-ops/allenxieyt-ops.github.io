/**
 * Neo-Kyoto Cyber Shell — Lifecycle, Five Workspaces & Engine Orchestration
 * Zero-build classic IIFE (100% file:// compatible). No top-level import/export.
 */
(function () {
  'use strict';

  const VIEWS = ['override', 'profile', 'archives', 'hardware', 'orbital', 'lab'];
  const VIEW_META = {
    override: { index: '00', label: '总控', en: 'OVERRIDE', beam: 0.24 },
    profile: { index: '01', label: '档案', en: 'PROFILE', beam: -0.26 },
    archives: { index: '02', label: '手稿', en: 'ARCHIVES', beam: 0.06 },
    hardware: { index: '03', label: '器物', en: 'HARDWARE', beam: 0.34 },
    orbital: { index: '04', label: '星图', en: 'ORBITAL', beam: -0.12 },
    lab: { index: '05', label: '实验', en: 'LAB', beam: 0.18 },
  };
  const VIEW_ALIASES = {
    override: 'override',
    profile: 'profile',
    archives: 'archives',
    notes: 'archives',
    hardware: 'hardware',
    orbital: 'orbital',
    lab: 'lab',
    radio: 'lab',
    tactics: 'lab',
    dissect: 'lab',
  };
  const SCAN_MS = 360;
  const reducedMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  let host = null;
  let mounted = false;
  let active = false;
  let view = 'override';
  let activeNoteId = null;
  let activeCartridge = -1;
  let activeStation = 0;
  let asciiRevealed = false;

  let cfg = {};
  let notes = [];
  let noteIndexById = new Map();
  let noteEls = new Map();
  let activeStage = 'all';
  let searchQuery = '';

  let cartItems = [];
  let activeGroup = 0;
  let dissolveOn = false;

  let clockTimer = 0;
  let scanTimer = 0;
  let clockFormatter = null;
  let asciiRaf = 0;
  let asciiPending = null;

  let bg = null;
  let wordmark = null;
  let core = null;
  let globe = null;
  let cartridges = null;

  let labDeck = null;
  let archiveTools = null;

  let refs = {};

  /* ------------------------------------------------------------------------
     DOM helpers (all config text enters via textContent — zero HTML concat)
     ------------------------------------------------------------------------ */
  function arr(value) {
    return Array.isArray(value) ? value : [];
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach((key) => {
        const value = attrs[key];
        if (value === null || value === undefined || value === false) return;
        if (key === 'class') node.className = value;
        else if (key === 'text') node.textContent = value == null ? '' : String(value);
        else if (key === 'dataset') {
          Object.keys(value).forEach((name) => {
            if (value[name] != null) node.dataset[name] = String(value[name]);
          });
        } else if (key === 'style') node.setAttribute('style', value);
        else if (key === 'hidden') {
          if (value) node.setAttribute('hidden', '');
        } else if (value === true) node.setAttribute(key, '');
        else node.setAttribute(key, String(value));
      });
    }
    if (children !== null && children !== undefined) {
      const list = Array.isArray(children) ? children : [children];
      list.forEach((child) => {
        if (child === null || child === undefined || child === false) return;
        node.appendChild(child.nodeType ? child : document.createTextNode(String(child)));
      });
    }
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (attrs) {
      Object.keys(attrs).forEach((key) => {
        if (attrs[key] != null) node.setAttribute(key, String(attrs[key]));
      });
    }
    return node;
  }

  function noteCode(index) {
    return 'LOG-' + String(index + 1).padStart(2, '0');
  }

  function isMotionPaused() {
    return document.documentElement.classList.contains('motion-paused');
  }

  function frameHead(num, title, metaText) {
    return el('div', { class: 'cyber-frame-head' }, [
      el('span', { class: 'cyber-frame-num', text: num }),
      el('span', { class: 'cyber-frame-title', text: title }),
      metaText ? el('span', { class: 'cyber-frame-meta', text: metaText }) : null,
    ]);
  }

  /* ------------------------------------------------------------------------
     00 · OVERRIDE
     ------------------------------------------------------------------------ */
  function buildOverride(theme, main) {
    const section = el('section', {
      class: 'cyber-view',
      dataset: { view: 'override' },
      'aria-label': '00 总控台 OVERRIDE',
    });

    const wordmarkCanvas = el('canvas', {
      id: 'cyber-chrome-wordmark',
      class: 'cyber-chrome-wordmark',
      'aria-hidden': 'true',
    });

    const meta = theme.meta || {};
    const hero = theme.hero || {};
    const heroTitle = el('h1', {
      class: 'cyber-hero-title',
      text: '数字观察终端 · 09 篇随笔 / 3D 器物与星图',
    });
    const heroSub = el('p', {
      class: 'cyber-hero-sub',
      text: hero.subtitle || '',
    });

    const archiveBtn = el('button', {
      type: 'button',
      id: 'cyber-hero-archives',
      class: 'cyber-btn cyber-btn-metal',
    }, '解锁 09 篇手稿档案');
    archiveBtn.addEventListener('click', () => openView('archives'));

    const roomLink = el('a', {
      id: 'cyber-room-link',
      class: 'cyber-btn cyber-btn-accent',
      href: './cyber-room.html',
    }, '进入 3D 赛博房间');

    const replayBtn = el('button', {
      type: 'button',
      id: 'cyber-hero-replay',
      class: 'cyber-btn cyber-btn-ghost',
    }, '重播线框扫描');
    replayBtn.addEventListener('click', () => replayScan());

    const heroActions = el('div', { class: 'cyber-hero-actions' }, [
      archiveBtn,
      roomLink,
      replayBtn,
    ]);

    const telemetry = el('div', { class: 'cyber-telemetry-row' });
    arr(hero.telemetry).slice(0, 3).forEach((item) => {
      telemetry.appendChild(el('div', { class: 'cyber-telemetry-cell' }, [
        el('span', { class: 'cyber-telemetry-label', text: (item && item.label) || '' }),
        el('strong', { class: 'cyber-telemetry-value', text: (item && item.value) || '' }),
      ]));
    });

    const heroFrame = el('div', {
      class: 'cyber-frame cyber-brackets cyber-hero-frame span-7',
    }, [
      frameHead('00', 'NEO-KYOTO // OVERRIDE', hero.eyebrow || 'DIGITAL GARDEN'),
      wordmarkCanvas,
      heroTitle,
      heroSub,
      heroActions,
      telemetry,
    ]);

    const scanStatus = el('span', {
      class: 'cyber-frame-meta',
      id: 'cyber-scan-status',
      role: 'status',
      'aria-live': 'polite',
      text: 'SCANNING TOPOLOGY · 00%',
    });
    const scanReplayBtn = el('button', {
      type: 'button',
      id: 'cyber-scan-replay',
      class: 'cyber-btn',
    }, 'REPLAY');
    scanReplayBtn.addEventListener('click', () => replayScan());

    const coreHead = el('div', { class: 'cyber-frame-head' }, [
      el('span', { class: 'cyber-frame-num', text: 'CORE' }),
      el('span', { class: 'cyber-frame-title', text: 'OCTA-PRISM' }),
      scanStatus,
      el('div', { class: 'cyber-frame-actions' }, [scanReplayBtn]),
    ]);

    const coreCanvas = el('canvas', {
      id: 'cyber-core-canvas',
      class: 'cyber-core-canvas',
      'aria-label': '3D 线框扫描核心画布',
    });

    const coreFrame = el('div', {
      class: 'cyber-frame cyber-brackets cyber-core-frame span-5',
    }, [
      coreHead,
      coreCanvas,
      el('span', {
        class: 'cyber-ar-tag',
        style: '--ar-x:18px;--ar-y:78px;',
        text: 'SYS.CORE // OCTA-PRISM',
      }),
      el('span', {
        class: 'cyber-ar-tag',
        style: '--ar-x:50%;--ar-y:58%;',
        text: 'R188 // ZERO-BUILD',
      }),
      el('span', {
        class: 'cyber-ar-tag',
        style: 'right:18px;--ar-y:78px;',
        text: 'COORD // 31.23°N',
      }),
    ]);

    const grid = el('div', { class: 'cyber-grid' }, [heroFrame, coreFrame]);

    const modules = el('div', { class: 'cyber-module-grid span-12' });
    const cards = [
      {
        view: 'archives',
        index: '02 // ARCHIVES',
        title: '09 篇手稿档案',
        desc: '双栏终端解码器 · 阶段筛选与关联跳转',
      },
      {
        view: 'hardware',
        index: '03 // HARDWARE',
        title: '09 枚 3D 卡带',
        desc: '复古主机检视柜 · 粒子消融与拾起把玩',
      },
      {
        view: 'orbital',
        index: '04 // ORBITAL',
        title: '3D 星图球',
        desc: '粒子知识星座 · 空间 AR 坐标与年份站',
      },
      {
        view: 'lab',
        index: '05 // LAB',
        title: '实验工作台',
        desc: '深夜电台 · 曼城战术板 · 四层解剖工作台',
      },
    ];
    cards.forEach((card) => {
      const link = el('a', {
        class: 'cyber-module-card',
        href: '#cyber-' + card.view,
        dataset: { view: card.view },
      }, [
        el('span', { class: 'cyber-module-index', text: card.index }),
        el('span', { class: 'cyber-module-title', text: card.title }),
        el('p', { class: 'cyber-module-desc', text: card.desc }),
      ]);
      link.addEventListener('click', (e) => {
        e.preventDefault();
        openView(card.view);
      });
      modules.appendChild(link);
    });

    section.appendChild(grid);
    section.appendChild(modules);
    main.appendChild(section);

    refs.wordmarkCanvas = wordmarkCanvas;
    refs.coreCanvas = coreCanvas;
    refs.scanStatus = scanStatus;
  }

  /* ------------------------------------------------------------------------
     01 · PROFILE
     ------------------------------------------------------------------------ */
  function legacyCopy(text) {
    try {
      const area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-9999px';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch (err) {
      return false;
    }
  }

  function copyText(text) {
    if (!text) return Promise.resolve(false);
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(text)
          .then(() => true)
          .catch(() => legacyCopy(text));
      }
    } catch (err) {
      return Promise.resolve(legacyCopy(text));
    }
    return Promise.resolve(legacyCopy(text));
  }

  function buildProfile(theme, main) {
    const section = el('section', {
      class: 'cyber-view',
      dataset: { view: 'profile' },
      hidden: true,
      'aria-label': '01 档案 PROFILE',
    });

    const about = theme.about || {};
    const meta = theme.meta || {};
    const connect = theme.connect || {};
    const cards = arr(about.cards);

    const tabs = el('div', {
      class: 'cyber-tabs',
      role: 'tablist',
      'aria-label': '个人档案切换',
    });
    const paneWrap = el('div', { class: 'cyber-profile-pane' });
    const tabButtons = [];
    const panes = [];

    cards.forEach((card, index) => {
      const tabId = 'cyber-profile-tab-' + index;
      const paneId = 'cyber-profile-pane-' + index;
      const tab = el('button', {
        type: 'button',
        class: 'cyber-tab-btn',
        role: 'tab',
        id: tabId,
        'aria-controls': paneId,
        'aria-selected': index === 0 ? 'true' : 'false',
        tabindex: index === 0 ? '0' : '-1',
      }, card.tab || ('档案 ' + (index + 1)));

      const pane = el('div', {
        class: 'cyber-dossier-body',
        role: 'tabpanel',
        id: paneId,
        'aria-labelledby': tabId,
        hidden: index !== 0,
      }, [
        el('h2', { text: card.title || '' }),
        el('p', { text: card.body || '' }),
        card.detailSummary ? el('h4', { text: card.detailSummary }) : null,
        card.detailBody ? el('p', { text: card.detailBody }) : null,
      ]);

      tab.addEventListener('click', () => selectTab(index));
      tabs.appendChild(tab);
      paneWrap.appendChild(pane);
      tabButtons.push(tab);
      panes.push(pane);
    });

    function selectTab(index) {
      tabButtons.forEach((tab, i) => {
        const on = i === index;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.tabIndex = on ? 0 : -1;
        panes[i].hidden = !on;
      });
    }

    tabs.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      if (!tabButtons.length) return;
      e.preventDefault();
      const current = tabButtons.findIndex((b) => b.getAttribute('aria-selected') === 'true');
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      const next = (Math.max(0, current) + delta + tabButtons.length) % tabButtons.length;
      selectTab(next);
      tabButtons[next].focus();
    });

    /* Connect block */
    const connectTitle = el('h2', {
      class: 'cyber-section-title',
      style: 'margin-top:28px;',
      text: connect.title || '写一封慢信，或在别处相遇',
    });
    const connectLead = el('p', {
      class: 'cyber-muted',
      style: 'margin:0 0 12px;font-size:12.5px;line-height:1.7;',
      text: connect.lead || '',
    });

    const email = meta.email || '';
    const copyBtn = el('button', {
      type: 'button',
      id: 'cyber-copy-email',
      class: 'cyber-btn cyber-copy-email',
      dataset: { copyEmail: email },
      'aria-label': '复制邮箱 ' + email,
    }, [
      el('span', { text: '复制邮箱' }),
      el('span', { class: 'cyber-mono', text: email }),
    ]);

    const copyStatus = el('p', {
      id: 'cyber-copy-status',
      class: 'cyber-mono cyber-muted',
      role: 'status',
      'aria-live': 'polite',
      style: 'margin:8px 0 4px;font-size:10px;line-height:1.6;',
      text: '点击复制邮箱地址',
    });

    copyBtn.addEventListener('click', () => {
      copyText(email).then((ok) => {
        copyStatus.textContent = ok
          ? ('已复制到剪贴板 · ' + email)
          : ('复制受限，请手动复制 · ' + email);
        if (ok && window.GardenAudio && typeof window.GardenAudio.play === 'function') {
          window.GardenAudio.play('ripple', { step: 3 });
        }
      });
    });

    const connectGrid = el('div', { class: 'cyber-connect-grid' }, [copyBtn]);
    let hasRoomPortal = false;
    arr(connect.links).forEach((link) => {
      if (!link) return;
      const href = String(link.href || '#');
      if (href.indexOf('cyber-room.html') !== -1) hasRoomPortal = true;
      const external = /^https?:/i.test(href);
      const attrs = { href: href };
      if (external) {
        attrs.target = '_blank';
        attrs.rel = 'noopener noreferrer';
      }
      connectGrid.appendChild(el('a', attrs, [
        el('span', { text: link.label || href }),
        el('span', { class: 'cyber-mono cyber-muted', text: link.handle || '' }),
      ]));
    });
    if (!hasRoomPortal) {
      connectGrid.appendChild(el('a', {
        href: './cyber-room.html',
        style: 'grid-column: 1 / -1;',
      }, [
        el('span', { text: '赛博房间 3D' }),
        el('span', { class: 'cyber-mono cyber-muted', text: 'cyber-room.html · 实时交互房间' }),
      ]));
    }

    const mainCol = el('div', { class: 'cyber-profile-main' }, [
      tabs,
      paneWrap,
      connectTitle,
      connectLead,
      connectGrid,
      copyStatus,
    ]);

    /* Right side: ASCII dither ink hover plate + meta spec list (Nano Banana NB-06 specimen) */
    const specimenSrc = './assets/cyber/cyber-specimen.webp';
    const baseImg = el('img', {
      class: 'cyber-ascii-base',
      src: specimenSrc,
      alt: '新京都暗调光学玻璃棱镜与微缩黑松坐标标本',
      width: '960',
      height: '960',
      loading: 'lazy',
      decoding: 'async',
    });
    const overlayImg = el('img', {
      class: 'cyber-ascii-overlay',
      src: specimenSrc,
      alt: '',
      'aria-hidden': 'true',
      width: '960',
      height: '960',
      loading: 'lazy',
      decoding: 'async',
    });
    const plate = el('figure', {
      class: 'cyber-ascii-plate',
      id: 'cyber-ascii-plate',
    }, [
      baseImg,
      overlayImg,
      el('figcaption', {
        class: 'cyber-ascii-caption',
        text: 'SPECIMEN // DITHER ASCII INK HOVER',
      }),
    ]);

    plate.addEventListener('pointermove', (e) => {
      const rect = plate.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      asciiPending = {
        x: ((e.clientX - rect.left) / rect.width) * 100,
        y: ((e.clientY - rect.top) / rect.height) * 100,
      };
      if (!asciiRaf) {
        asciiRaf = window.requestAnimationFrame(() => {
          asciiRaf = 0;
          if (!asciiPending || !refs.asciiPlate) return;
          refs.asciiPlate.style.setProperty('--mx', asciiPending.x.toFixed(2) + '%');
          refs.asciiPlate.style.setProperty('--my', asciiPending.y.toFixed(2) + '%');
        });
      }
    });

    plate.addEventListener('pointerleave', () => {
      asciiPending = null;
      plate.style.setProperty('--mx', '-20%');
      plate.style.setProperty('--my', '-20%');
    });

    const asciiToggle = el('button', {
      type: 'button',
      id: 'cyber-ascii-toggle',
      class: 'cyber-btn',
      'aria-pressed': 'false',
      style: 'margin:10px 0 16px;',
    }, 'ASCII 解码 · OFF');
    asciiToggle.addEventListener('click', () => {
      asciiRevealed = !asciiRevealed;
      plate.classList.toggle('is-revealed', asciiRevealed);
      asciiToggle.setAttribute('aria-pressed', asciiRevealed ? 'true' : 'false');
      asciiToggle.textContent = asciiRevealed ? 'ASCII 解码 · ON' : 'ASCII 解码 · OFF';
    });

    const specList = el('dl', {
      style: 'margin:14px 0 0;',
      'aria-label': '系统规格清单',
    });
    const specLabels = {
      siteTitle: 'SYS_NODE',
      brandCode: 'ARCHIVE_ID',
      ownerName: 'OPERATOR',
      ownerHandle: 'HANDLE',
      role: 'DOMAIN',
      location: 'COORDS',
      email: 'UPLINK',
      year: 'EPOCH',
    };
    const specValues = {
      siteTitle: 'NEO-KYOTO.OS // 静谧花园双壳终端',
      brandCode: 'CYBER-09 // SYNCED',
    };
    Object.keys(meta).forEach((key) => {
      const value = specValues[key] !== undefined ? specValues[key] : meta[key];
      if (value === '' || value === null || value === undefined) return;
      specList.appendChild(el('div', { class: 'cyber-dossier-row' }, [
        el('dt', { text: specLabels[key] || key.toUpperCase() }),
        el('dd', { text: String(value) }),
      ]));
    });

    const sideCol = el('div', { class: 'cyber-profile-side' }, [
      plate,
      asciiToggle,
      el('p', {
        class: 'cyber-kicker',
        style: 'margin-top:2px;',
        text: 'SYSTEM SPEC // META',
      }),
      specList,
    ]);

    const frame = el('div', {
      class: 'cyber-frame cyber-brackets cyber-profile-frame',
    }, [
      frameHead('01', 'PROFILE // DOSSIER', about.index || '01 / ABOUT'),
      el('div', { class: 'cyber-profile-grid' }, [mainCol, sideCol]),
    ]);

    section.appendChild(frame);
    main.appendChild(section);

    refs.asciiPlate = plate;
    refs.asciiToggle = asciiToggle;
  }

  /* ------------------------------------------------------------------------
     02 · ARCHIVES (dual-column terminal decoder)
     ------------------------------------------------------------------------ */
  function buildArchives(theme, main) {
    const section = el('section', {
      class: 'cyber-view',
      dataset: { view: 'archives' },
      hidden: true,
      'aria-label': '02 手稿 ARCHIVES',
    });

    const notesCfg = theme.notes || {};
    notes = arr(notesCfg.items);
    noteIndexById = new Map();
    noteEls = new Map();
    notes.forEach((note, index) => noteIndexById.set(note.id, index));
    activeStage = 'all';
    searchQuery = '';

    const grid = el('div', { class: 'cyber-grid' });

    /* Left column */
    const indexFrame = el('div', {
      class: 'cyber-frame cyber-brackets cyber-archive-index span-4',
    });

    const noteCount = el('span', {
      class: 'cyber-frame-meta',
      id: 'cyber-note-count',
      text: String(notes.length).padStart(2, '0') + ' / ' + String(notes.length).padStart(2, '0') + ' ENTRIES',
    });
    const indexHead = el('div', { class: 'cyber-frame-head' }, [
      el('span', { class: 'cyber-frame-num', text: '02' }),
      el('span', { class: 'cyber-frame-title', text: 'ARCHIVE // INDEX' }),
      noteCount,
    ]);

    const filterRow = el('div', {
      class: 'cyber-filter-row',
      role: 'group',
      'aria-label': '按阶段筛选手稿',
    });
    const categories = arr(notesCfg.categories);
    const categoryList = categories.length ? categories : [
      { id: 'all', label: '全部随笔' },
      { id: 'evergreen', label: '常青笔记' },
      { id: 'bud', label: '修枝演进' },
      { id: 'seed', label: '萌芽想法' },
    ];
    const stageButtons = [];
    categoryList.forEach((cat) => {
      const stageId = cat && cat.id ? cat.id : 'all';
      const btn = el('button', {
        type: 'button',
        class: 'cyber-filter-btn',
        dataset: { stage: stageId },
        'aria-pressed': stageId === 'all' ? 'true' : 'false',
      }, (cat && cat.label) || stageId);
      btn.addEventListener('click', () => {
        activeStage = stageId;
        syncArchiveList();
      });
      stageButtons.push(btn);
      filterRow.appendChild(btn);
    });

    const filterInput = el('input', {
      id: 'cyber-archive-filter',
      type: 'search',
      placeholder: 'FILTER // 输入编码、标题、标签或关键词',
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-label': '实时过滤手稿列表',
    });
    filterInput.addEventListener('input', () => {
      searchQuery = filterInput.value || '';
      syncArchiveList();
    });

    const noteList = el('ul', {
      class: 'cyber-note-list',
      id: 'cyber-note-list',
    });
    notes.forEach((note, index) => {
      const code = noteCode(index);
      const btn = el('button', {
        type: 'button',
        class: 'cyber-note-item',
        dataset: { noteId: note.id },
        'aria-selected': 'false',
      }, [
        el('span', { class: 'cyber-note-id', text: code }),
        el('span', { class: 'cyber-note-code', text: note.stageLabel || note.stage || '' }),
        el('span', {
          class: 'cyber-note-meta',
          text: [note.date, note.readTime].filter(Boolean).join(' · '),
        }),
        el('span', { class: 'cyber-note-title', text: note.title || '' }),
        el('p', { text: note.excerpt || '' }),
      ]);
      btn.addEventListener('click', () => openNote(note.id));
      const li = el('li', {}, [btn]);
      noteList.appendChild(li);
      noteEls.set(note.id, { li: li, btn: btn, note: note, code: code, index: index });
    });

    const emptyState = el('div', {
      class: 'cyber-empty',
      hidden: true,
      text: 'NO MATCHING MANUSCRIPT // 调整阶段或关键词',
    });

    indexFrame.appendChild(indexHead);
    indexFrame.appendChild(filterRow);
    indexFrame.appendChild(filterInput);
    indexFrame.appendChild(noteList);
    indexFrame.appendChild(emptyState);

    /* Right column */
    const readerFrame = el('div', {
      class: 'cyber-frame cyber-brackets cyber-archive-reader span-8',
    });

    const readerBannerImg = el('img', {
      class: 'cyber-archive-banner-img',
      id: 'cyber-reader-banner-img',
      src: './assets/cyber/vignette-archives-thought.webp',
      alt: '',
      width: '960',
      height: '420',
      loading: 'lazy',
      decoding: 'async',
    });
    const readerBannerCode = el('span', {
      class: 'cyber-archive-banner-code',
      id: 'cyber-reader-banner-code',
      text: 'ARCHIVE // VISUAL BANNER',
    });
    const readerBanner = el('div', {
      class: 'cyber-archive-banner',
      id: 'cyber-reader-banner',
    }, [
      readerBannerImg,
      el('span', { class: 'cyber-archive-banner-shade', 'aria-hidden': 'true' }),
      readerBannerCode,
    ]);

    const readerMeta = el('div', { class: 'cyber-reader-meta' });
    const readerCode = el('span', {
      class: 'cyber-note-code cyber-reader-id',
      id: 'cyber-reader-code',
    });
    const readerStage = el('span', { class: 'cyber-tag', id: 'cyber-reader-stage' });
    const readerDate = el('span', { id: 'cyber-reader-date' });
    const readerTime = el('span', { id: 'cyber-reader-time' });
    const readerTags = el('div', {
      class: 'cyber-dossier-tags',
      id: 'cyber-reader-tags',
      style: 'flex:1 1 100%;margin:2px 0 2px;',
    });
    const readerTitle = el('h2', {
      class: 'cyber-reader-title',
      id: 'cyber-reader-title',
      style: 'flex:1 1 100%;',
    });

    const prevBtn = el('button', {
      type: 'button',
      class: 'cyber-btn cyber-reader-prev',
      id: 'cyber-reader-prev',
    }, '← 上一篇');
    const nextBtn = el('button', {
      type: 'button',
      class: 'cyber-btn cyber-reader-next',
      id: 'cyber-reader-next',
    }, '下一篇 →');
    prevBtn.addEventListener('click', () => stepNote(-1));
    nextBtn.addEventListener('click', () => stepNote(1));

    const readerNav = el('div', {
      class: 'cyber-reader-nav',
      style: 'flex:1 1 100%;',
    }, [prevBtn, nextBtn]);

    readerMeta.appendChild(readerCode);
    readerMeta.appendChild(readerStage);
    readerMeta.appendChild(readerDate);
    readerMeta.appendChild(readerTime);
    readerMeta.appendChild(readerTags);
    readerMeta.appendChild(readerTitle);
    readerMeta.appendChild(readerNav);

    const readTrack = el('div', {
      class: 'cyber-read-track',
      role: 'progressbar',
      'aria-label': '手稿阅读进度',
      'aria-valuemin': '0',
      'aria-valuemax': '100',
      'aria-valuenow': '0',
    });
    const readProgress = el('span', { id: 'cyber-read-progress' });
    readTrack.appendChild(readProgress);

    const readerSearch = el('input', {
      id: 'cyber-reader-search',
      class: 'cyber-reader-search-input',
      type: 'search',
      placeholder: 'SEARCH // 正文内搜索高亮',
      autocomplete: 'off',
      spellcheck: 'false',
      'aria-label': '在正文内搜索并高亮关键词',
    });
    const readerMatchCount = el('span', {
      id: 'cyber-reader-match-count',
      class: 'cyber-reader-match-count',
      role: 'status',
      'aria-live': 'polite',
      text: '00 / 00',
    });
    const readerMatchPrev = el('button', {
      type: 'button',
      id: 'cyber-reader-match-prev',
      class: 'cyber-btn cyber-reader-match-btn',
      'aria-label': '上一处命中',
      disabled: true,
    }, '↑');
    const readerMatchNext = el('button', {
      type: 'button',
      id: 'cyber-reader-match-next',
      class: 'cyber-btn cyber-reader-match-btn',
      'aria-label': '下一处命中',
      disabled: true,
    }, '↓');
    const readerSearchRow = el('div', {
      class: 'cyber-reader-search-row',
      role: 'search',
    }, [
      readerSearch,
      readerMatchCount,
      readerMatchPrev,
      readerMatchNext,
    ]);
    const readerTelemetry = el('div', {
      id: 'cyber-reader-telemetry',
      class: 'cyber-reader-telemetry',
      'aria-label': '阅读遥测',
    });
    const readerTools = el('div', { class: 'cyber-reader-tools' }, [
      readerSearchRow,
      readerTelemetry,
    ]);

    const readerTocMobileNav = el('nav', {
      id: 'cyber-reader-toc-mobile',
      class: 'cyber-reader-toc-mobile-nav',
      'aria-label': '移动端章节大纲',
    });
    const readerTocMobile = el('details', {
      class: 'cyber-reader-toc-mobile',
    }, [
      el('summary', { text: '章节大纲 TOC' }),
      readerTocMobileNav,
    ]);

    const readerBody = el('div', {
      class: 'cyber-reader-body',
      id: 'cyber-reader-body',
      tabindex: '0',
      'aria-label': '手稿正文',
    });
    readerBody.addEventListener('scroll', updateReadProgress, { passive: true });

    const readerToc = el('aside', {
      class: 'cyber-reader-toc',
      id: 'cyber-reader-toc',
      'aria-label': '章节大纲',
    });
    const readerLayout = el('div', { class: 'cyber-reader-layout' }, [
      readerBody,
      readerToc,
    ]);

    const linksBar = el('div', {
      class: 'cyber-links-bar',
      id: 'cyber-reader-links',
    });

    readerFrame.appendChild(frameHead('DECODE', 'TERMINAL READER', 'UTF-8 // 结构化解码'));
    readerFrame.appendChild(readerBanner);
    readerFrame.appendChild(readerMeta);
    readerFrame.appendChild(readTrack);
    readerFrame.appendChild(readerTools);
    readerFrame.appendChild(readerTocMobile);
    readerFrame.appendChild(readerLayout);
    readerFrame.appendChild(linksBar);

    grid.appendChild(indexFrame);
    grid.appendChild(readerFrame);
    section.appendChild(grid);
    main.appendChild(section);

    refs.noteCount = noteCount;
    refs.stageButtons = stageButtons;
    refs.filterInput = filterInput;
    refs.noteList = noteList;
    refs.emptyState = emptyState;
    refs.readerCode = readerCode;
    refs.readerStage = readerStage;
    refs.readerDate = readerDate;
    refs.readerTime = readerTime;
    refs.readerTags = readerTags;
    refs.readerTitle = readerTitle;
    refs.prevBtn = prevBtn;
    refs.nextBtn = nextBtn;
    refs.readerBody = readerBody;
    refs.readTrack = readTrack;
    refs.readProgress = readProgress;
    refs.linksBar = linksBar;
    refs.readerBanner = readerBanner;
    refs.readerBannerImg = readerBannerImg;
    refs.readerBannerCode = readerBannerCode;
    refs.readerSearch = readerSearch;
    refs.readerMatchCount = readerMatchCount;
    refs.readerMatchPrev = readerMatchPrev;
    refs.readerMatchNext = readerMatchNext;
    refs.readerTelemetry = readerTelemetry;
    refs.readerToc = readerToc;
    refs.readerTocMobile = readerTocMobile;
    refs.readerTocMobileNav = readerTocMobileNav;
    refs.readerLayout = readerLayout;

    if (!activeNoteId || !noteIndexById.has(activeNoteId)) {
      activeNoteId = notes.length ? notes[0].id : null;
    }
  }

  function getNote(noteId) {
    if (!noteId || !noteIndexById.has(noteId)) return null;
    return notes[noteIndexById.get(noteId)] || null;
  }

  function syncArchiveList() {
    if (!noteEls.size) return;
    let visible = 0;
    const query = String(searchQuery || '').trim().toLowerCase();
    notes.forEach((note) => {
      const entry = noteEls.get(note.id);
      if (!entry) return;
      const stageOk = activeStage === 'all' || note.stage === activeStage;
      const haystack = [
        entry.code,
        note.id,
        note.title,
        note.shortTitle,
        note.stageLabel,
        note.stage,
        note.date,
        note.excerpt,
      ].concat(arr(note.tags)).join(' ').toLowerCase();
      const queryOk = !query || haystack.indexOf(query) !== -1;
      const show = stageOk && queryOk;
      entry.li.hidden = !show;
      if (show) visible += 1;
      entry.btn.setAttribute('aria-selected', note.id === activeNoteId ? 'true' : 'false');
    });
    if (refs.emptyState) refs.emptyState.hidden = visible > 0;
    if (refs.noteCount) {
      refs.noteCount.textContent =
        String(visible).padStart(2, '0') + ' / ' + String(notes.length).padStart(2, '0') + ' ENTRIES';
    }
    if (refs.stageButtons) {
      refs.stageButtons.forEach((btn) => {
        btn.setAttribute('aria-pressed', btn.dataset.stage === activeStage ? 'true' : 'false');
      });
    }
  }

  function updateReadProgress() {
    const body = refs.readerBody;
    if (!body) return;
    const max = body.scrollHeight - body.clientHeight;
    const ratio = max > 0 ? Math.min(1, Math.max(0, body.scrollTop / max)) : 1;
    const pct = Math.round(ratio * 1000) / 10;
    if (refs.readProgress) refs.readProgress.style.setProperty('--read-progress', pct.toFixed(1) + '%');
    if (refs.readTrack) refs.readTrack.setAttribute('aria-valuenow', String(Math.round(pct)));
    if (archiveTools && typeof archiveTools.updateScroll === 'function') {
      archiveTools.updateScroll(ratio);
    }
  }

  function archiveBannerSrc(note) {
    const haystack = [
      note && note.id,
      note && note.shortTitle,
      note && note.title,
      arr(note && note.tags).join(' '),
    ].join(' ').toLowerCase();
    /* 思辨 / 人际 / AI -> thought; 琴声 / Persona / 足球 -> night */
    if (/\bpersona\b|guitar|吉他|琴|p\s*系列|\bost\b|曼城|mancity|足球|绿茵|夜赛|\bpitch\b/.test(haystack)) {
      return './assets/cyber/vignette-archives-night.webp';
    }
    return './assets/cyber/vignette-archives-thought.webp';
  }

  function renderReader(note, index) {
    if (!note || !refs.readerBody) return;
    if (refs.readerCode) refs.readerCode.textContent = noteCode(index);
    if (refs.readerBannerImg) {
      const bannerSrc = archiveBannerSrc(note);
      if (refs.readerBannerImg.getAttribute('src') !== bannerSrc) {
        refs.readerBannerImg.setAttribute('src', bannerSrc);
      }
      refs.readerBannerImg.alt = (note.shortTitle || note.title || '手稿') + ' 视觉横幅';
    }
    if (refs.readerBannerCode) {
      refs.readerBannerCode.textContent =
        noteCode(index) + ' // ' + (note.stageLabel || note.stage || 'ARCHIVE') + ' // UTF-8';
    }
    if (refs.readerStage) refs.readerStage.textContent = note.stageLabel || note.stage || '';
    if (refs.readerDate) refs.readerDate.textContent = note.date || '';
    if (refs.readerTime) refs.readerTime.textContent = note.readTime || '';
    if (refs.readerTitle) refs.readerTitle.textContent = note.title || '';

    if (refs.readerTags) {
      clearNode(refs.readerTags);
      arr(note.tags).forEach((tag) => {
        refs.readerTags.appendChild(el('span', { class: 'cyber-tag', text: tag }));
      });
    }

    const count = notes.length;
    if (count && refs.prevBtn && refs.nextBtn) {
      const prevNote = notes[(index - 1 + count) % count];
      const nextNote = notes[(index + 1) % count];
      refs.prevBtn.disabled = false;
      refs.nextBtn.disabled = false;
      refs.prevBtn.title = prevNote ? (prevNote.title || '') : '';
      refs.nextBtn.title = nextNote ? (nextNote.title || '') : '';
    }

    const body = refs.readerBody;
    clearNode(body);
    const content = arr(note.content);
    let i = 0;
    while (i < content.length) {
      const raw = content[i] == null ? '' : String(content[i]);
      if (!raw.trim()) {
        i += 1;
        continue;
      }
      if (raw.indexOf('### ') === 0) {
        body.appendChild(el('h3', { text: raw.slice(4) }));
      } else if (raw.indexOf('## ') === 0) {
        body.appendChild(el('h2', { text: raw.slice(3) }));
      } else if (raw.indexOf('# ') === 0) {
        body.appendChild(el('h2', { text: raw.slice(2) }));
      } else if (raw.indexOf('> ') === 0) {
        body.appendChild(el('blockquote', { text: raw.slice(2) }));
      } else if (raw.indexOf('- ') === 0) {
        const ul = el('ul');
        while (i < content.length && String(content[i]).indexOf('- ') === 0) {
          ul.appendChild(el('li', { text: String(content[i]).slice(2) }));
          i += 1;
        }
        body.appendChild(ul);
        continue;
      } else {
        body.appendChild(el('p', { text: raw }));
      }
      i += 1;
    }

    const links = refs.linksBar;
    if (links) {
      clearNode(links);
      const linkedNotes = arr(note.links).map((id) => getNote(id)).filter(Boolean);
      if (linkedNotes.length) {
        links.appendChild(el('span', {
          class: 'cyber-links-label',
          text: 'LINKED NOTES // 关联手稿',
        }));
        linkedNotes.forEach((target) => {
          const targetIdx = noteIndexById.get(target.id);
          const chip = el('button', {
            type: 'button',
            class: 'cyber-link-chip',
          }, noteCode(targetIdx) + ' · ' + (target.shortTitle || target.title || target.id));
          chip.addEventListener('click', () => openNote(target.id));
          links.appendChild(chip);
        });
      }
    }

    body.scrollTop = 0;
    if (archiveTools && typeof archiveTools.mountReader === 'function') {
      archiveTools.mountReader({
        bodyEl: body,
        tocEl: refs.readerToc,
        mobileTocEl: refs.readerTocMobileNav,
        searchInput: refs.readerSearch,
        matchCountEl: refs.readerMatchCount,
        prevMatchBtn: refs.readerMatchPrev,
        nextMatchBtn: refs.readerMatchNext,
        telemetryEl: refs.readerTelemetry,
      });
      if (refs.readerTocMobileNav) {
        const nested = refs.readerTocMobileNav.querySelector('details');
        if (nested) {
          nested.open = true;
          nested.classList.add('cyber-toc-nested');
        }
      }
    }
    updateReadProgress();
  }

  function renderActiveReader() {
    const note = getNote(activeNoteId);
    if (!note) return;
    renderReader(note, noteIndexById.get(note.id));
  }

  function stepNote(delta) {
    const count = notes.length;
    if (!count) return false;
    let index = noteIndexById.has(activeNoteId) ? noteIndexById.get(activeNoteId) : 0;
    index = (index + delta + count) % count;
    return openNote(notes[index].id);
  }

  /* ------------------------------------------------------------------------
     03 · HARDWARE
     ------------------------------------------------------------------------ */
  function buildHardware(theme, main) {
    const section = el('section', {
      class: 'cyber-view',
      dataset: { view: 'hardware' },
      hidden: true,
      'aria-label': '03 器物 HARDWARE',
    });

    const tools = theme.tools || {};
    const groups = arr(tools.groups);
    cartItems = [];
    groups.forEach((group, groupIndex) => {
      arr(group.items).forEach((item) => {
        cartItems.push({
          item: item,
          group: group,
          groupIndex: groupIndex,
          flatIndex: cartItems.length,
        });
      });
    });
    activeGroup = 0;
    dissolveOn = false;

    const grid = el('div', { class: 'cyber-grid' });

    /* Left stage */
    const stage = el('div', {
      class: 'cyber-frame cyber-brackets cyber-hw-stage span-7',
    });
    const cartCanvas = el('canvas', {
      id: 'cyber-cartridge-canvas',
      class: 'cyber-cartridge-canvas',
      'aria-label': '3D 复古主机与九枚卡带检视画布',
    });
    cartCanvas.addEventListener('pointerdown', () => stage.classList.add('is-dragging'));
    window.addEventListener('pointerup', () => stage.classList.remove('is-dragging'));

    const banner = el('div', {
      class: 'cyber-hw-inspect-banner',
      id: 'cyber-hw-banner',
    });

    const dissolveBtn = el('button', {
      type: 'button',
      id: 'cyber-hw-dissolve-btn',
      class: 'cyber-btn',
      'aria-pressed': 'false',
    }, '粒子消融');
    const resetBtn = el('button', {
      type: 'button',
      id: 'cyber-hw-reset-btn',
      class: 'cyber-btn',
    }, '复位视角');
    const backBtn = el('button', {
      type: 'button',
      id: 'cyber-hw-back-btn',
      class: 'cyber-btn',
    }, '放下卡带');

    dissolveBtn.addEventListener('click', () => {
      if (cartridges && typeof cartridges.toggleDissolveDemo === 'function') {
        dissolveOn = !!cartridges.toggleDissolveDemo();
      } else {
        dissolveOn = !dissolveOn;
      }
      syncDissolveButton();
    });
    resetBtn.addEventListener('click', () => {
      if (cartridges && typeof cartridges.resetView === 'function') cartridges.resetView();
      dissolveOn = false;
      syncDissolveButton();
    });
    backBtn.addEventListener('click', () => {
      dissolveOn = false;
      if (cartridges && typeof cartridges.releaseInspect === 'function') {
        cartridges.releaseInspect();
      } else {
        applyCartridgeSelection(-1);
      }
      syncDissolveButton();
    });

    const hud = el('div', { class: 'cyber-hw-hud' }, [
      dissolveBtn,
      resetBtn,
      backBtn,
      el('span', { text: 'DRAG TO ORBIT · CLICK CARTRIDGE' }),
    ]);

    stage.appendChild(frameHead('03', 'HARDWARE // CARTRIDGE BAY', 'R188 // 09 UNITS'));
    stage.appendChild(cartCanvas);
    stage.appendChild(banner);
    stage.appendChild(hud);

    /* Right ledger */
    const listFrame = el('div', {
      class: 'cyber-frame cyber-brackets cyber-hw-list span-5',
    });
    const hwCount = el('span', {
      class: 'cyber-frame-meta',
      id: 'cyber-hw-count',
      text: String(cartItems.length).padStart(2, '0') + ' UNITS · GROUP 01',
    });
    const listHead = el('div', { class: 'cyber-frame-head' }, [
      el('span', { class: 'cyber-frame-num', text: 'LEDGER' }),
      el('span', { class: 'cyber-frame-title', text: 'CARTRIDGE INVENTORY' }),
      hwCount,
    ]);

    const groupTabs = el('div', {
      class: 'cyber-hw-tabs',
      role: 'tablist',
      'aria-label': '器物分组切换',
    });
    const groupButtons = [];
    groups.forEach((group, groupIndex) => {
      const tab = el('button', {
        type: 'button',
        class: 'cyber-hw-tab',
        role: 'tab',
        dataset: { group: String(groupIndex) },
        'aria-selected': groupIndex === 0 ? 'true' : 'false',
        'aria-pressed': groupIndex === 0 ? 'true' : 'false',
      }, group.category || ('GROUP ' + (groupIndex + 1)));
      tab.addEventListener('click', () => {
        activeGroup = groupIndex;
        syncHardwareUI();
      });
      groupButtons.push(tab);
      groupTabs.appendChild(tab);
    });

    const cartList = el('ul', {
      class: 'cyber-cart-list',
      id: 'cyber-cart-list',
    });
    const cartButtons = [];
    const cartLis = [];
    cartItems.forEach((entry, index) => {
      const item = entry.item || {};
      const btn = el('button', {
        type: 'button',
        class: 'cyber-cart-btn',
        dataset: { cartIndex: String(index) },
        'aria-pressed': 'false',
        'aria-label': '检视 ' + (item.code || '') + ' ' + (item.name || ''),
      }, [
        el('span', {
          class: 'cyber-cart-fig',
          text: item.code || ('FIG. ' + String(index + 1).padStart(2, '0')),
        }),
        el('span', { class: 'cyber-cart-title', text: item.name || '' }),
        el('span', { class: 'cyber-cart-spec', text: item.material || '' }),
      ]);
      btn.addEventListener('click', () => inspectCartridge(index));
      const li = el('li', {}, [btn]);
      cartList.appendChild(li);
      cartButtons.push(btn);
      cartLis.push(li);
    });

    listFrame.appendChild(listHead);
    listFrame.appendChild(groupTabs);
    listFrame.appendChild(cartList);

    grid.appendChild(stage);
    grid.appendChild(listFrame);
    section.appendChild(grid);
    main.appendChild(section);

    refs.cartCanvas = cartCanvas;
    refs.cartStage = stage;
    refs.hwBanner = banner;
    refs.dissolveBtn = dissolveBtn;
    refs.resetBtn = resetBtn;
    refs.backBtn = backBtn;
    refs.hwTabs = groupButtons;
    refs.cartList = cartList;
    refs.cartButtons = cartButtons;
    refs.cartLis = cartLis;
    refs.hwCount = hwCount;
  }

  function syncDissolveButton() {
    if (!refs.dissolveBtn) return;
    refs.dissolveBtn.setAttribute('aria-pressed', dissolveOn ? 'true' : 'false');
    refs.dissolveBtn.classList.toggle('is-active', dissolveOn);
    refs.dissolveBtn.textContent = dissolveOn ? '粒子消融 · ON' : '粒子消融';
  }

  function syncHardwareUI() {
    const entry = (activeCartridge >= 0 && activeCartridge < cartItems.length)
      ? cartItems[activeCartridge]
      : null;

    if (refs.hwBanner) {
      clearNode(refs.hwBanner);
      if (entry) {
        const item = entry.item || {};
        const category = (entry.group && entry.group.category) || '';
        refs.hwBanner.appendChild(el('span', {
          class: 'cyber-hw-fig',
          text: (item.code || ('FIG. ' + String(activeCartridge + 1).padStart(2, '0'))) +
            (category ? (' // ' + category) : ''),
        }));
        refs.hwBanner.appendChild(el('strong', {
          class: 'cyber-hw-inspect-title',
          text: item.name || '',
        }));
        refs.hwBanner.appendChild(el('span', {
          class: 'cyber-hw-spec',
          text: item.material || '',
        }));
        if (item.cadence) {
          refs.hwBanner.appendChild(el('span', {
            class: 'cyber-hw-spec',
            text: item.cadence,
          }));
        }
      } else {
        refs.hwBanner.appendChild(el('strong', { text: 'NO CARTRIDGE SELECTED' }));
        refs.hwBanner.appendChild(el('span', {
          class: 'cyber-hw-spec',
          text: '在右侧清单或 3D 画布中拾起一枚卡带',
        }));
      }
    }

    if (refs.cartButtons) {
      refs.cartButtons.forEach((btn, index) => {
        btn.setAttribute('aria-pressed', index === activeCartridge ? 'true' : 'false');
      });
    }
    if (refs.cartLis) {
      refs.cartLis.forEach((li, index) => {
        const entryAtIndex = cartItems[index];
        li.hidden = !entryAtIndex || entryAtIndex.groupIndex !== activeGroup;
      });
    }
    if (refs.hwTabs) {
      refs.hwTabs.forEach((tab, index) => {
        const on = index === activeGroup;
        tab.setAttribute('aria-selected', on ? 'true' : 'false');
        tab.setAttribute('aria-pressed', on ? 'true' : 'false');
        tab.classList.toggle('is-active', on);
      });
    }
    if (refs.hwCount) {
      refs.hwCount.textContent =
        String(cartItems.length).padStart(2, '0') + ' UNITS · GROUP ' +
        String(activeGroup + 1).padStart(2, '0');
    }
    syncDissolveButton();
  }

  function applyCartridgeSelection(index) {
    const valid = Number.isInteger(index) && index >= 0 && index < cartItems.length;
    activeCartridge = valid ? index : -1;
    dissolveOn = false;
    if (valid) {
      const entry = cartItems[index];
      if (entry && Number.isInteger(entry.groupIndex)) activeGroup = entry.groupIndex;
    }
    syncHardwareUI();
  }

  /* ------------------------------------------------------------------------
     04 · ORBITAL
     ------------------------------------------------------------------------ */
  function buildOrbital(theme, main) {
    const section = el('section', {
      class: 'cyber-view',
      dataset: { view: 'orbital' },
      hidden: true,
      'aria-label': '04 星图 ORBITAL',
    });

    const stations = arr(theme.atlas && theme.atlas.stations);
    if (!Number.isInteger(activeStation) || activeStation < 0 || activeStation >= stations.length) {
      activeStation = 0;
    }

    const grid = el('div', { class: 'cyber-grid' });

    /* Left globe stage */
    const stage = el('div', {
      class: 'cyber-frame cyber-brackets cyber-globe-stage span-7',
    });
    const globeViewport = el('div', {
      class: 'cyber-globe-viewport',
      style: 'position:relative;display:flex;flex-direction:column;flex:1 1 auto;min-height:0;',
    });
    const globeCanvas = el('canvas', {
      id: 'cyber-globe-canvas',
      class: 'cyber-globe-canvas',
      'aria-label': '3D 粒子知识星图球画布',
    });
    const arLayer = el('div', {
      id: 'cyber-ar-layer',
      class: 'cyber-ar-layer',
      role: 'group',
      'aria-label': '星图节点空间 AR 坐标层',
    });
    globeViewport.appendChild(globeCanvas);
    globeViewport.appendChild(arLayer);
    globeCanvas.addEventListener('pointerdown', () => stage.classList.add('is-dragging'));
    window.addEventListener('pointerup', () => stage.classList.remove('is-dragging'));

    stage.appendChild(frameHead('04', 'ORBITAL // KNOWLEDGE CONSTELLATION', '09 NOTES · 03 STATIONS'));
    stage.appendChild(globeViewport);

    /* Right panel */
    const panel = el('div', {
      class: 'cyber-frame cyber-brackets cyber-orbital-panel span-5',
    });

    const yearTabs = el('div', {
      class: 'cyber-year-tabs',
      role: 'group',
      'aria-label': '选择年份轨道站',
    });
    const yearButtons = [];
    stations.forEach((station, index) => {
      const btn = el('button', {
        type: 'button',
        class: 'cyber-year-tab',
        dataset: { station: String(index) },
        'aria-pressed': index === activeStation ? 'true' : 'false',
      }, (station && station.year) || String(index));
      btn.addEventListener('click', () => applyStation(index, true));
      yearButtons.push(btn);
      yearTabs.appendChild(btn);
    });

    const stationCard = el('div', {
      class: 'cyber-station-card',
      id: 'cyber-station-card',
      'aria-live': 'polite',
    });

    const orbitalList = el('ul', {
      class: 'cyber-orbital-list',
      id: 'cyber-orbital-list',
    });
    const orbitalItems = new Map();
    notes.forEach((note, index) => {
      const btn = el('button', {
        type: 'button',
        class: 'cyber-orbital-item',
        dataset: { noteId: note.id },
        'aria-selected': 'false',
      }, [
        el('span', { class: 'cyber-orbital-code', text: noteCode(index) }),
        el('span', {
          class: 'cyber-orbital-title',
          text: note.shortTitle || note.title || '',
        }),
        el('span', { class: 'cyber-orbital-year', text: note.date || '' }),
      ]);
      btn.addEventListener('click', () => highlightOrbitalNote(note.id));
      const li = el('li', {}, [btn]);
      orbitalList.appendChild(li);
      orbitalItems.set(note.id, btn);
    });

    panel.appendChild(frameHead('ATLAS', 'STATIONS // YEARLY ORBIT', '2022 · 2024 · 2026'));
    panel.appendChild(yearTabs);
    panel.appendChild(stationCard);
    panel.appendChild(el('p', {
      class: 'cyber-kicker',
      style: 'margin:6px 0 2px;',
      text: 'CONSTELLATION INDEX // 快速高亮',
    }));
    panel.appendChild(orbitalList);

    grid.appendChild(stage);
    grid.appendChild(panel);
    section.appendChild(grid);
    main.appendChild(section);

    refs.globeCanvas = globeCanvas;
    refs.globeStage = stage;
    refs.arLayer = arLayer;
    refs.yearTabs = yearButtons;
    refs.stationCard = stationCard;
    refs.orbitalItems = orbitalItems;
  }

  function renderStationCard(station, index) {
    const card = refs.stationCard;
    if (!card) return;
    const stations = arr(cfg.atlas && cfg.atlas.stations);
    clearNode(card);
    if (!station) {
      card.appendChild(el('p', {
        class: 'cyber-station-desc',
        text: '选择年份站以查看阶段摘要。',
      }));
      return;
    }
    const coords = arr(station.coords);
    card.appendChild(el('p', {
      class: 'cyber-station-kicker',
      text: 'STATION // STA-' + String(index + 1).padStart(2, '0'),
    }));
    card.appendChild(el('span', {
      class: 'cyber-station-year',
      text: station.year || '',
    }));
    card.appendChild(el('h3', {
      class: 'cyber-station-title',
      text: station.title || '',
    }));
    card.appendChild(el('p', {
      class: 'cyber-station-desc',
      text: station.summary || '',
    }));
    card.appendChild(el('div', { class: 'cyber-station-meta' }, [
      el('div', { class: 'cyber-station-stats' }, [
        el('div', { class: 'cyber-station-stat' }, [
          el('span', { class: 'cyber-station-stat-label', text: 'ORBIT INDEX' }),
          el('span', {
            class: 'cyber-station-stat-value',
            text: String(index + 1).padStart(2, '0') + ' / ' + String(stations.length).padStart(2, '0'),
          }),
        ]),
        el('div', { class: 'cyber-station-stat' }, [
          el('span', { class: 'cyber-station-stat-label', text: 'COORD' }),
          el('span', {
            class: 'cyber-station-stat-value',
            text: coords.length ? coords.join(' / ') : '--',
          }),
        ]),
      ]),
    ]));
  }

  function applyStation(index, rotate) {
    const stations = arr(cfg.atlas && cfg.atlas.stations);
    if (!stations.length) return false;
    const target = Number(index);
    if (!Number.isInteger(target) || target < 0 || target >= stations.length) return false;
    activeStation = target;
    if (refs.yearTabs) {
      refs.yearTabs.forEach((btn, i) => {
        const on = i === activeStation;
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.classList.toggle('is-active', on);
      });
    }
    renderStationCard(stations[activeStation], activeStation);
    if (rotate && globe && typeof globe.focusStation === 'function') {
      globe.focusStation(activeStation);
    }
    return true;
  }

  function highlightOrbitalNote(noteId) {
    if (!refs.orbitalItems) return;
    refs.orbitalItems.forEach((btn, id) => {
      const on = id === noteId;
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.classList.toggle('is-active', on);
    });
    if (globe && typeof globe.highlightNote === 'function') {
      globe.highlightNote(noteId);
    }
  }

  /* ------------------------------------------------------------------------
     05 · LAB (radio / tactics / dissect workbench)
     ------------------------------------------------------------------------ */
  function buildLab(theme, main) {
    const section = el('section', {
      class: 'cyber-view',
      dataset: { view: 'lab' },
      hidden: true,
      'aria-label': '05 实验 LAB',
    });
    const frame = el('div', {
      class: 'cyber-frame cyber-brackets cyber-lab-frame',
    });
    const labHost = el('div', {
      class: 'cyber-lab-host',
      id: 'cyber-lab-host',
    });
    frame.appendChild(frameHead('05', 'LAB // 实验工作台', 'RADIO · TACTICS · DISSECT'));
    frame.appendChild(labHost);
    section.appendChild(frame);
    main.appendChild(section);
    refs.labHost = labHost;
  }

  function decorateLabDeck(hostEl) {
    if (!hostEl) return;
    const add = (selector, className) => {
      const node = hostEl.querySelector(selector);
      if (node) node.classList.add(className);
    };
    add('.cw-tabs', 'cyber-lab-tablist');
    add('.cw-panel[data-panel="radio"]', 'cyber-lab-radio');
    add('.cw-panel[data-panel="tactics"]', 'cyber-lab-tactics');
    add('.cw-panel[data-panel="dissect"]', 'cyber-lab-dissect');
    add('.cw-radio-stage', 'cyber-lab-stage');
    add('.cw-vinyl', 'cyber-lab-vinyl');
    add('.cw-spectrum-wrap', 'cyber-lab-spectrum');
    add('.cw-channel-list', 'cyber-lab-channels');
    add('.cw-tactic-scenarios', 'cyber-lab-scenarios');
    add('.cw-tactic-stage', 'cyber-lab-tactic-stage');
    add('.cw-tactic-controls', 'cyber-lab-script-bar');
    add('.cw-player-cards', 'cyber-lab-players');
    add('.cw-precheck', 'cyber-lab-precheck');
    add('.cw-case-row', 'cyber-lab-cases');
    add('.cw-dissect-grid', 'cyber-lab-layers');
  }

  /* ------------------------------------------------------------------------
     Topbar & rail
     ------------------------------------------------------------------------ */
  function buildTopbar(theme, hostEl) {
    const meta = theme.meta || {};

    const brand = el('a', {
      class: 'cyber-brand',
      href: '#cyber-top',
      'aria-label': 'XINGSU // NEO-KYOTO 返回顶部',
    }, [
      el('span', { class: 'cyber-status-dot', 'aria-hidden': 'true' }),
      el('span', { class: 'cyber-brand-text' }, [
        el('span', { class: 'cyber-brand-name', text: 'XINGSU // NEO-KYOTO' }),
        el('span', {
          class: 'cyber-coords',
          text: meta.location || '上海 · 31.23°N 121.47°E',
        }),
      ]),
    ]);

    /* Clock dial: dual-ring SVG ticks */
    const dial = el('span', { class: 'cyber-clock-dial', 'aria-hidden': 'true' });
    const svg = svgEl('svg', {
      viewBox: '0 0 40 40',
      focusable: 'false',
      'aria-hidden': 'true',
    });
    svg.appendChild(svgEl('circle', {
      cx: '20', cy: '20', r: '18', fill: 'none', stroke: 'currentColor',
      'stroke-width': '0.8', 'stroke-opacity': '0.38',
    }));
    svg.appendChild(svgEl('circle', {
      cx: '20', cy: '20', r: '12.5', fill: 'none', stroke: 'currentColor',
      'stroke-width': '0.7', 'stroke-opacity': '0.5', 'stroke-dasharray': '1.4 2.4',
    }));
    const outerRing = svgEl('g', { 'data-clock-ring': 'outer' });
    for (let i = 0; i < 12; i += 1) {
      const tick = svgEl('line', {
        x1: '20', y1: '2', x2: '20', y2: i % 3 === 0 ? '5.4' : '4.2',
        stroke: 'currentColor', 'stroke-width': '0.8',
        'stroke-opacity': i % 3 === 0 ? '0.85' : '0.45',
        transform: 'rotate(' + (i * 30) + ' 20 20)',
      });
      outerRing.appendChild(tick);
    }
    const innerRing = svgEl('g', { 'data-clock-ring': 'inner' });
    for (let j = 0; j < 8; j += 1) {
      const tick = svgEl('line', {
        x1: '20', y1: '6.2', x2: '20', y2: '8.2',
        stroke: 'currentColor', 'stroke-width': '0.7', 'stroke-opacity': '0.6',
        transform: 'rotate(' + (j * 45 + 22.5) + ' 20 20)',
      });
      innerRing.appendChild(tick);
    }
    svg.appendChild(outerRing);
    svg.appendChild(innerRing);
    svg.appendChild(svgEl('circle', { cx: '20', cy: '20', r: '1.8', fill: '#3cf2e6' }));
    dial.appendChild(svg);

    const clockTime = el('span', { class: 'cyber-clock-time', text: '--:--:--' });
    const clockDate = el('span', { class: 'cyber-clock-date', text: '----.--.-- · SHA' });
    const clockWidget = el('div', {
      class: 'cyber-clock-widget',
      role: 'group',
      'aria-label': '上海实时时钟 Asia/Shanghai',
    }, [
      dial,
      el('div', { class: 'cyber-clock-read' }, [clockTime, clockDate]),
    ]);

    const eqBars = el('span', { class: 'cyber-eq-bars', 'aria-hidden': 'true' }, [
      el('span'), el('span'), el('span'), el('span'), el('span'),
    ]);

    const audioBtn = el('button', {
      type: 'button',
      id: 'cyber-audio-btn',
      class: 'cyber-btn',
      'aria-pressed': 'false',
      'aria-label': '开关赛博环境音效',
      title: '赛博环境音效',
    }, 'AUDIO');
    const motionBtn = el('button', {
      type: 'button',
      id: 'cyber-motion-btn',
      class: 'cyber-btn',
      'aria-pressed': isMotionPaused() ? 'true' : 'false',
      'aria-label': '暂停或恢复赛博动态',
      title: '暂停 / 恢复全部赛博动效',
    }, isMotionPaused() ? '动效 · 暂停' : '动效 · 运行');
    const cmdOpenBtn = el('button', {
      type: 'button',
      id: 'cyber-cmd-open',
      class: 'cyber-btn',
      'aria-haspopup': 'dialog',
      'aria-controls': 'cyber-cmd-palette',
      title: '指令与检索 (Ctrl / ⌘ + K)',
    }, '⌘K');
    const exitBtn = el('button', {
      type: 'button',
      id: 'cyber-exit-garden',
      class: 'cyber-btn cyber-btn-exit',
      'aria-label': '切回静谧花园',
    }, '返回花园');

    if (window.GardenAudio && typeof window.GardenAudio.bindButton === 'function') {
      window.GardenAudio.bindButton(audioBtn, { ambience: true });
    } else {
      audioBtn.addEventListener('click', () => {
        const next = audioBtn.getAttribute('aria-pressed') !== 'true';
        audioBtn.setAttribute('aria-pressed', next ? 'true' : 'false');
        syncAudioEq();
      });
    }
    audioBtn.addEventListener('click', () => syncAudioEq());
    motionBtn.addEventListener('click', () => toggleMotion());
    exitBtn.addEventListener('click', (e) => {
      if (window.GardenTheme && typeof window.GardenTheme.set === 'function') {
        window.GardenTheme.set('garden', { event: e });
      }
    });

    const topActions = el('div', { class: 'cyber-top-actions' }, [
      eqBars,
      audioBtn,
      motionBtn,
      cmdOpenBtn,
      exitBtn,
    ]);

    const topbar = el('header', { class: 'cyber-topbar' }, [
      brand,
      clockWidget,
      topActions,
    ]);

    hostEl.appendChild(topbar);

    refs.clockTime = clockTime;
    refs.clockDate = clockDate;
    refs.clockOuterRing = outerRing;
    refs.clockInnerRing = innerRing;
    refs.eqBars = eqBars;
    refs.audioBtn = audioBtn;
    refs.motionBtn = motionBtn;
    refs.cmdOpenBtn = cmdOpenBtn;
  }

  function buildRail(hostEl) {
    const rail = el('nav', {
      class: 'cyber-rail',
      'aria-label': '赛博工作区导航',
    });
    const buttons = [];
    VIEWS.forEach((name) => {
      const info = VIEW_META[name];
      const btn = el('button', {
        type: 'button',
        class: 'cyber-rail-btn',
        dataset: { view: name },
        'aria-current': name === view ? 'page' : null,
        'aria-label': info.index + ' ' + info.label + ' ' + info.en,
      }, [
        el('span', { class: 'cyber-rail-index', text: info.index }),
        el('span', { class: 'cyber-rail-label', text: info.label }),
      ]);
      btn.addEventListener('click', () => openView(name));
      buttons.push(btn);
      rail.appendChild(btn);
    });
    hostEl.appendChild(rail);
    refs.railButtons = buttons;
  }

  function buildSectionRefs() {
    refs.sections = [];
    VIEWS.forEach((name) => {
      const node = host.querySelector('.cyber-view[data-view="' + name + '"]');
      if (node) refs.sections.push(node);
    });
  }

  /* ------------------------------------------------------------------------
     Clock (Asia/Shanghai with local fallback)
     ------------------------------------------------------------------------ */
  function setupClockFormatter() {
    clockFormatter = null;
    try {
      clockFormatter = new Intl.DateTimeFormat('zh-CN', {
        timeZone: 'Asia/Shanghai',
        hour12: false,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        weekday: 'short',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch (err) {
      clockFormatter = null;
    }
  }

  function updateClock() {
    const now = new Date();
    let timeText = '';
    let dateText = '';
    let second = now.getSeconds();

    if (clockFormatter) {
      try {
        const parts = {};
        clockFormatter.formatToParts(now).forEach((part) => {
          if (part && part.type) parts[part.type] = part.value;
        });
        let hour = parts.hour || '00';
        if (hour === '24') hour = '00';
        timeText = (hour || '00') + ':' + (parts.minute || '00') + ':' + (parts.second || '00');
        dateText = (parts.year || '----') + '.' + (parts.month || '--') + '.' +
          (parts.day || '--') + ' ' + (parts.weekday || '') + ' · SHA';
        const parsedSecond = parseInt(parts.second, 10);
        if (!Number.isNaN(parsedSecond)) second = parsedSecond;
      } catch (err) {
        clockFormatter = null;
      }
    }

    if (!timeText) {
      const pad = (n) => String(n).padStart(2, '0');
      timeText = pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds());
      dateText = now.getFullYear() + '.' + pad(now.getMonth() + 1) + '.' + pad(now.getDate()) + ' · LOCAL';
    }

    if (refs.clockTime) refs.clockTime.textContent = timeText;
    if (refs.clockDate) refs.clockDate.textContent = dateText;
    if (refs.clockOuterRing) {
      refs.clockOuterRing.setAttribute('transform', 'rotate(' + (second * 6) + ' 20 20)');
    }
    if (refs.clockInnerRing) {
      const minutes = now.getMinutes();
      refs.clockInnerRing.setAttribute('transform', 'rotate(' + (-(minutes * 6 + second * 0.1)) + ' 20 20)');
    }
  }

  function startClock() {
    stopClock();
    setupClockFormatter();
    updateClock();
    clockTimer = window.setInterval(updateClock, 1000);
  }

  function stopClock() {
    if (clockTimer) {
      window.clearInterval(clockTimer);
      clockTimer = 0;
    }
    if (clockTimer === null) clockTimer = 0;
  }

  /* ------------------------------------------------------------------------
     Scan veil & motion state
     ------------------------------------------------------------------------ */
  function triggerScanVeil() {
    if (!refs.scanVeil) return;
    if (scanTimer) {
      window.clearTimeout(scanTimer);
      scanTimer = 0;
    }
    refs.scanVeil.classList.remove('is-scanning');
    if (reducedMotion.matches || isMotionPaused()) return;
    void refs.scanVeil.offsetWidth;
    refs.scanVeil.classList.add('is-scanning');
    scanTimer = window.setTimeout(() => {
      scanTimer = 0;
      if (refs.scanVeil) refs.scanVeil.classList.remove('is-scanning');
    }, SCAN_MS);
  }

  function syncMotionButton() {
    if (!refs.motionBtn) return;
    const paused = isMotionPaused();
    refs.motionBtn.setAttribute('aria-pressed', paused ? 'true' : 'false');
    refs.motionBtn.textContent = paused ? '动效 · 暂停' : '动效 · 运行';
    refs.motionBtn.classList.toggle('is-active', paused);
  }

  function toggleMotion() {
    const next = !isMotionPaused();
    document.documentElement.classList.toggle('motion-paused', next);
    try {
      window.dispatchEvent(new Event('garden:motionchange'));
    } catch (err) { /* ignore */ }
    syncMotionButton();
    if (active) syncEngines(view);
    else pauseAllEngines();
    return next;
  }

  function syncAudioEq() {
    let on = false;
    if (window.GardenAudio && typeof window.GardenAudio.state === 'function') {
      try {
        on = !!(window.GardenAudio.state() || {}).enabled;
      } catch (err) {
        on = false;
      }
    } else if (refs.audioBtn) {
      on = refs.audioBtn.getAttribute('aria-pressed') === 'true';
    }
    if (refs.eqBars) refs.eqBars.classList.toggle('is-active', on);
    if (refs.audioBtn) refs.audioBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function pauseAllEngines() {
    if (bg && typeof bg.pause === 'function') bg.pause();
    if (wordmark && typeof wordmark.pause === 'function') wordmark.pause();
    if (core && typeof core.pause === 'function') core.pause();
    if (globe && typeof globe.pause === 'function') globe.pause();
    if (cartridges && typeof cartridges.pause === 'function') cartridges.pause();
    if (labDeck && typeof labDeck.pause === 'function') labDeck.pause();
  }

  function syncEngines(name) {
    if (!active || isMotionPaused()) {
      pauseAllEngines();
      return;
    }
    if (bg && typeof bg.resume === 'function') bg.resume();

    if (name === 'override') {
      if (wordmark && typeof wordmark.resume === 'function') wordmark.resume();
      if (core && typeof core.resume === 'function') core.resume();
    } else {
      if (wordmark && typeof wordmark.pause === 'function') wordmark.pause();
      if (core && typeof core.pause === 'function') core.pause();
    }

    if (name === 'hardware') {
      if (cartridges && typeof cartridges.resume === 'function') cartridges.resume();
    } else if (cartridges && typeof cartridges.pause === 'function') {
      cartridges.pause();
    }

    if (name === 'orbital') {
      if (globe && typeof globe.resume === 'function') globe.resume();
    } else if (globe && typeof globe.pause === 'function') {
      globe.pause();
    }

    if (name === 'lab') {
      if (labDeck && typeof labDeck.activate === 'function') labDeck.activate();
    } else if (labDeck && typeof labDeck.pause === 'function') {
      labDeck.pause();
    }
  }

  /* ------------------------------------------------------------------------
     View switching & lifecycle
     ------------------------------------------------------------------------ */
  function applyView(name, opts) {
    const options = opts || {};
    const next = VIEW_ALIASES[String(name || '').toLowerCase()] || 'override';
    view = next;

    if (refs.sections) {
      refs.sections.forEach((section) => {
        section.hidden = section.dataset.view !== next;
      });
    }
    if (refs.railButtons) {
      refs.railButtons.forEach((btn) => {
        if (btn.dataset.view === next) btn.setAttribute('aria-current', 'page');
        else btn.removeAttribute('aria-current');
      });
    }
    if (bg && typeof bg.setBeamOffset === 'function') {
      bg.setBeamOffset((VIEW_META[next] && VIEW_META[next].beam) || 0.24);
    }
    if (!options.initial && window.CyberTerminal && typeof window.CyberTerminal.closeDrawer === 'function') {
      window.CyberTerminal.closeDrawer();
    }
    if (!options.initial && options.scan !== false) triggerScanVeil();
    syncEngines(next);
    if (!options.initial && options.scroll !== false) {
      try {
        window.scrollTo(0, 0);
      } catch (err) { /* ignore */ }
      if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    }
  }

  function activate() {
    if (!mounted) mount();
    if (active) return state();
    active = true;
    if (window.CyberCursorFX && typeof window.CyberCursorFX.setActive === 'function') {
      window.CyberCursorFX.setActive(true);
    }
    startClock();
    syncMotionButton();
    syncAudioEq();
    syncEngines(view);
    return state();
  }

  function hibernate() {
    if (window.CyberCursorFX && typeof window.CyberCursorFX.setActive === 'function') {
      window.CyberCursorFX.setActive(false);
    }
    if (labDeck && typeof labDeck.hibernate === 'function') labDeck.hibernate();
    if (archiveTools && typeof archiveTools.clear === 'function') archiveTools.clear();
    if (!mounted) {
      active = false;
      stopClock();
      return state();
    }
    active = false;
    pauseAllEngines();
    stopClock();
    if (scanTimer) {
      window.clearTimeout(scanTimer);
      scanTimer = 0;
    }
    if (refs.scanVeil) refs.scanVeil.classList.remove('is-scanning');
    if (asciiRaf) {
      window.cancelAnimationFrame(asciiRaf);
      asciiRaf = 0;
    }
    asciiPending = null;
    if (window.CyberTerminal && typeof window.CyberTerminal.closePalette === 'function') {
      window.CyberTerminal.closePalette();
    }
    return state();
  }

  function openView(viewName) {
    const key = VIEW_ALIASES[String(viewName || '').toLowerCase()];
    if (!key) return false;
    if (!mounted) mount();
    if (!active) activate();
    applyView(key, { scan: true, scroll: true });
    return true;
  }

  function openNote(noteId) {
    if (!mounted) mount();
    if (!active) activate();
    const note = getNote(noteId);
    if (!note) return false;
    if (view !== 'archives') openView('archives');
    activeNoteId = note.id;
    renderReader(note, noteIndexById.get(note.id));
    syncArchiveList();
    return true;
  }

  function inspectCartridge(index) {
    if (!mounted) mount();
    if (!active) activate();
    const target = Number(index);
    if (!Number.isInteger(target) || target < 0 || target >= cartItems.length) return false;
    if (view !== 'hardware') openView('hardware');
    if (cartridges && typeof cartridges.selectIndex === 'function') {
      cartridges.selectIndex(target);
    } else {
      applyCartridgeSelection(target);
    }
    return true;
  }

  function focusStation(index) {
    if (!mounted) mount();
    if (!active) activate();
    const stations = arr(cfg.atlas && cfg.atlas.stations);
    const target = Number(index);
    if (!Number.isInteger(target) || target < 0 || target >= stations.length) return false;
    if (view !== 'orbital') openView('orbital');
    applyStation(target, true);
    return true;
  }

  function openLabTab(tabId) {
    const id = String(tabId == null ? '' : tabId).toLowerCase();
    if (id !== 'radio' && id !== 'tactics' && id !== 'dissect') return false;
    if (!mounted) mount();
    if (!active) activate();
    if (view !== 'lab') openView('lab');
    else {
      applyView('lab', { scan: false, scroll: false });
    }
    const switched = labDeck && typeof labDeck.setTab === 'function'
      ? labDeck.setTab(id)
      : false;
    return switched !== false;
  }

  function replayScan() {
    if (!mounted) mount();
    if (!active) activate();
    if (view !== 'override') openView('override');
    if (core && typeof core.replay === 'function') {
      core.replay();
    } else if (refs.scanStatus) {
      refs.scanStatus.textContent = 'CORE ENGINE OFFLINE';
    }
    return true;
  }

  function state() {
    return {
      mounted: mounted,
      active: active,
      view: view,
      activeNoteId: activeNoteId,
      activeCartridge: activeCartridge,
      activeStation: activeStation,
      asciiRevealed: asciiRevealed,
    };
  }

  /* ------------------------------------------------------------------------
     Mount
     ------------------------------------------------------------------------ */
  function mount() {
    if (mounted) return;
    host = document.getElementById('cyber-shell');
    if (!host) {
      host = el('div', { id: 'cyber-shell', class: 'cyber-shell' });
      document.body.appendChild(host);
    }

    cfg = window.SITE_CONFIG || {};
    clearNode(host);

    refs = {};
    view = 'override';
    activeNoteId = null;
    activeCartridge = -1;
    activeStation = 0;
    asciiRevealed = false;
    activeStage = 'all';
    searchQuery = '';
    activeGroup = 0;
    dissolveOn = false;
    asciiPending = null;
    if (asciiRaf) {
      window.cancelAnimationFrame(asciiRaf);
      asciiRaf = 0;
    }

    const bgCanvas = el('canvas', {
      id: 'cyber-bg-canvas',
      class: 'cyber-bg-canvas',
      'aria-hidden': 'true',
    });
    const scanVeil = el('div', {
      id: 'cyber-scan-veil',
      class: 'cyber-scan-veil',
      'aria-hidden': 'true',
    });
    refs.bgCanvas = bgCanvas;
    refs.scanVeil = scanVeil;

    buildTopbar(cfg, host);
    buildRail(host);

    const main = el('main', {
      id: 'cyber-top',
      class: 'cyber-main',
    });
    buildOverride(cfg, main);
    buildProfile(cfg, main);
    buildArchives(cfg, main);
    buildHardware(cfg, main);
    buildOrbital(cfg, main);
    buildLab(cfg, main);

    host.appendChild(bgCanvas);
    host.appendChild(scanVeil);
    host.appendChild(main);
    buildSectionRefs();

    mounted = true;

    /* Engines */
    const Bg = window.CyberBgWebGL;
    bg = Bg && typeof Bg.initBackground === 'function'
      ? Bg.initBackground(refs.bgCanvas)
      : null;
    wordmark = Bg && typeof Bg.initChromeWordmark === 'function'
      ? Bg.initChromeWordmark(refs.wordmarkCanvas, 'XINGSU // NEO-KYOTO')
      : null;
    core = Bg && typeof Bg.initCoreWireframe === 'function'
      ? Bg.initCoreWireframe(refs.coreCanvas, refs.scanStatus)
      : null;
    globe = window.CyberGlobe && typeof window.CyberGlobe.create === 'function'
      ? window.CyberGlobe.create(refs.globeCanvas, refs.arLayer, {
        notes: notes,
        stations: arr(cfg.atlas && cfg.atlas.stations),
        onSelectNote: openNote,
        onSelectStation: (idx) => applyStation(Number(idx), true),
      })
      : null;
    cartridges = window.CyberCartridges && typeof window.CyberCartridges.create === 'function'
      ? window.CyberCartridges.create(refs.cartCanvas, {
        groups: arr(cfg.tools && cfg.tools.groups),
        onSelect: (idx) => applyCartridgeSelection(idx),
      })
      : null;

    archiveTools = window.CyberWidgets && typeof window.CyberWidgets.createArchiveTools === 'function'
      ? window.CyberWidgets.createArchiveTools()
      : null;
    labDeck = window.CyberWidgets && typeof window.CyberWidgets.createLabDeck === 'function'
      ? window.CyberWidgets.createLabDeck(refs.labHost, {
        cfg: cfg,
        notes: notes,
        openNote: openNote,
        openView: openView,
        isMotionPaused: isMotionPaused,
      })
      : null;
    if (labDeck) decorateLabDeck(refs.labHost);

    applyView('override', { initial: true, skipScroll: true });

    if (notes.length) {
      if (!activeNoteId || !noteIndexById.has(activeNoteId)) activeNoteId = notes[0].id;
      renderActiveReader();
    }
    syncArchiveList();

    if (cartItems.length) {
      if (cartridges && typeof cartridges.selectIndex === 'function') {
        cartridges.selectIndex(0);
      } else {
        applyCartridgeSelection(0);
      }
    } else {
      applyCartridgeSelection(-1);
    }

    applyStation(activeStation, false);
    syncMotionButton();
    syncAudioEq();

    if (window.CyberCursorFX && typeof window.CyberCursorFX.mount === 'function') {
      window.CyberCursorFX.mount(host);
    }

    if (window.CyberTerminal && typeof window.CyberTerminal.init === 'function') {
      window.CyberTerminal.init(api);
    }
  }

  const api = {
    activate: activate,
    hibernate: hibernate,
    openView: openView,
    openNote: openNote,
    inspectCartridge: inspectCartridge,
    focusStation: focusStation,
    openLabTab: openLabTab,
    replayScan: replayScan,
    state: state,
  };

  window.CyberShell = api;
})();
