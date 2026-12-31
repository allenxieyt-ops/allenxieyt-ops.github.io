/**
 * Neo-Kyoto Cyber Shell — Persistent Command Dock, Echo Drawer & Unified Palette
 * Zero-build classic IIFE (100% file:// compatible). No top-level import/export.
 * Uses window.SITE_CONFIG, window.GardenTheme, window.GardenAudio and window.GardenLib.Fuse.
 */
(function () {
  'use strict';

  const VIEW_ITEMS = [
    { id: 'override', code: '00', title: '总控台 OVERRIDE', desc: '液态铬金字标 · 线框核心 · 遥测总览' },
    { id: 'profile', code: '01', title: '档案 PROFILE', desc: '个人档案 Tab · ASCII 像框 · 系统规格' },
    { id: 'archives', code: '02', title: '手稿 ARCHIVES', desc: '双栏终端解码器 · 09 篇随笔' },
    { id: 'hardware', code: '03', title: '器物 HARDWARE', desc: '3D 复古主机与 09 枚卡带检视柜' },
    { id: 'orbital', code: '04', title: '星图 ORBITAL', desc: '3D 粒子星图球 · AR 坐标 · 年份站' },
    { id: 'lab', code: '05', title: '实验 LAB', desc: '深夜电台频谱 · 曼城战术板 · 四层解剖台' },
  ];

  const COMMAND_NAMES = [
    'help', 'ls', 'open', 'read', 'inspect', 'scan', 'audio',
    'room', 'pavilion', 'switch', 'garden', 'exit', 'clear',
    'radio', 'tactics', 'dissect',
  ];

  const VIEW_ALIASES = {
    override: 'override',
    profile: 'profile',
    archives: 'archives',
    notes: 'archives',
    hardware: 'hardware',
    orbital: 'orbital',
    lab: 'lab',
  };

  const COMMAND_ITEMS = [
    { cmd: 'help', title: 'help · 列出全部可用命令', desc: 'CLI 指令帮助', keywords: '帮助 指令 命令 help commands' },
    { cmd: 'ls', title: 'ls · 列出工作区与手稿编码', desc: '06 views · LOG-01..09', keywords: 'list 列表 工作区 手稿 编码' },
    { cmd: 'open archives', title: 'open <view> · 切换工作区', desc: 'override / profile / archives / notes / hardware / orbital / lab', keywords: '切换 视图 工作区 open 打开 notes override profile archives hardware orbital lab' },
    { cmd: 'read 1', title: 'read <1-9 | id | 关键词> · 解码手稿', desc: '打开手稿解码阅读器', keywords: '阅读 手稿 文件 read note 文章' },
    { cmd: 'inspect 1', title: 'inspect <1-9 | 关键词> · 检视卡带', desc: '拾起对应 3D 卡带', keywords: '检视 卡带 器物 inspect cartridge hardware' },
    { cmd: 'scan', title: 'scan · 重播线框扫描', desc: '切至总控并重播 3D 线框核心扫描', keywords: '扫描 线框 总控 scan core replay' },
    { cmd: 'audio', title: 'audio · 开关赛博环境音效', desc: '切换环境拟音与交互音效', keywords: '音频 声音 音效 环境音 audio sound' },
    { cmd: 'room', title: 'room · 进入 3D 赛博房间', desc: './cyber-room.html', keywords: '房间 赛博 3d room cyber' },
    { cmd: 'pavilion', title: 'pavilion · 进入京都茶阁 3D', desc: './pavilion.html', keywords: '茶阁 展馆 京都 3d pavilion' },
    { cmd: 'radio', title: 'radio · 打开 05 LAB 深夜电台', desc: '虚拟黑胶 · 实时频谱 · 4 频道', keywords: '电台 深夜 黑胶 频谱 音乐 radio lab 实验' },
    { cmd: 'tactics', title: 'tactics · 打开 05 LAB 曼城战术板', desc: '3-2-4-1 控场 · KDB 直塞 · 多库突破', keywords: '战术 曼城 足球 德布劳内 哈兰德 多库 tactics lab 实验' },
    { cmd: 'dissect', title: 'dissect · 打开 05 LAB 四层解剖台', desc: '事实 → 逻辑 → 情绪需求 → 边界动作', keywords: '解剖 四层 复盘 对话 情绪 边界 dissect lab 实验' },
    { cmd: 'switch garden', title: 'switch garden · 切回静谧花园', desc: 'garden / exit 同样可用', keywords: '切回 花园 退出 主题 garden exit switch' },
    { cmd: 'clear', title: 'clear · 清空终端输出', desc: '清空回显抽屉', keywords: '清空 清除 终端 clear' },
  ];

  const HELP_LINES = [
    'NEO-KYOTO.OS // COMMAND REFERENCE',
    '  help                              列出全部可用命令',
    '  ls                                列出 6 个工作区视图与 09 篇手稿编码',
    '  open <override|profile|archives|notes|hardware|orbital|lab>  切换工作区',
    '  read <1-9 | id | 关键词>           打开手稿解码阅读',
    '  inspect <1-9 | 关键词>             拾起检视对应 3D 卡带',
    '  scan                              切至总控并重播 3D 线框扫描',
    '  audio                             开关赛博环境音效',
    '  room                              跳转 ./cyber-room.html',
    '  pavilion                          跳转 ./pavilion.html',
    '  radio                             打开 05 LAB · 深夜电台',
    '  tactics                           打开 05 LAB · 曼城赛博战术板',
    '  dissect                           打开 05 LAB · 四层解剖工作台',
    '  switch garden | garden | exit     切回静谧花园',
    '  clear                             清空终端输出',
  ];

  let shellApi = null;
  let initialized = false;
  let bound = false;
  let refs = {};
  let history = [];
  let historyIndex = 0;
  let indexItems = [];
  let fuse = null;
  let paletteResults = [];
  let paletteButtons = [];
  let paletteActive = -1;
  let paletteReturnFocus = null;

  /* ------------------------------------------------------------------------
     Helpers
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

  function noteCode(index) {
    return 'LOG-' + String(index + 1).padStart(2, '0');
  }

  function getNotes() {
    const config = window.SITE_CONFIG || {};
    return arr(config.notes && config.notes.items);
  }

  function getCartEntries() {
    const config = window.SITE_CONFIG || {};
    const result = [];
    arr(config.tools && config.tools.groups).forEach((group, groupIndex) => {
      arr(group.items).forEach((item) => {
        result.push({
          item: item,
          group: group,
          groupIndex: groupIndex,
          flatIndex: result.length,
        });
      });
    });
    return result;
  }

  function isCyberActive() {
    return document.documentElement.classList.contains('garden-dormant');
  }

  /* ------------------------------------------------------------------------
     DOM construction
     ------------------------------------------------------------------------ */
  function ensureDom() {
    const shell = document.getElementById('cyber-shell') || document.body;

    let dock = document.getElementById('cyber-cmd-dock');
    if (!dock) {
      dock = el('div', {
        class: 'cyber-cmd-dock',
        id: 'cyber-cmd-dock',
        role: 'region',
        'aria-label': '终端命令行与回显',
      });

      const output = el('div', {
        id: 'cyber-cmd-output',
        class: 'cyber-cmd-output',
        role: 'log',
        'aria-live': 'polite',
        'aria-label': '终端输出回显',
        hidden: true,
      });

      const prompt = el('span', {
        class: 'cyber-cmd-prompt',
        'aria-hidden': 'true',
      }, 'xingsu@neo-kyoto:~$');

      const input = el('input', {
        id: 'cyber-cmd-input',
        type: 'text',
        autocomplete: 'off',
        autocapitalize: 'off',
        spellcheck: 'false',
        placeholder: 'help · ls · radio · tactics · dissect',
        'aria-label': '终端命令行，输入 help 查看全部指令',
        'aria-describedby': 'cyber-cmd-output',
      });

      const chips = el('div', {
        class: 'cyber-cmd-chips',
        role: 'group',
        'aria-label': '快捷指令',
      });
      ['help', 'ls', 'scan', 'read 1', 'audio'].forEach((cmd) => {
        chips.appendChild(el('button', {
          type: 'button',
          class: 'cyber-cmd-chip',
          dataset: { cmd: cmd },
          title: '运行指令: ' + cmd,
        }, cmd));
      });

      const toggleBtn = el('button', {
        type: 'button',
        id: 'cyber-cmd-toggle',
        class: 'cyber-btn',
        'aria-expanded': 'false',
        'aria-controls': 'cyber-cmd-output',
        title: '展开或折叠终端回显',
      }, 'LOG');
      const clearBtn = el('button', {
        type: 'button',
        id: 'cyber-cmd-clear',
        class: 'cyber-btn',
        title: '清空终端回显',
      }, 'CLR');

      dock.appendChild(output);
      dock.appendChild(prompt);
      dock.appendChild(input);
      dock.appendChild(chips);
      dock.appendChild(toggleBtn);
      dock.appendChild(clearBtn);
      shell.appendChild(dock);
    }

    let palette = document.getElementById('cyber-cmd-palette');
    if (!palette) {
      palette = el('div', {
        id: 'cyber-cmd-palette',
        class: 'cyber-palette',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': '指令与全局检索',
        hidden: true,
      });

      const panel = el('div', { class: 'cyber-palette-panel' });
      const searchRow = el('div', { class: 'cyber-palette-search' });
      const glyph = el('span', {
        class: 'cyber-cmd-prompt',
        'aria-hidden': 'true',
      }, '⌘K');
      const paletteInput = el('input', {
        id: 'cyber-palette-input',
        class: 'cyber-palette-input',
        type: 'search',
        autocomplete: 'off',
        spellcheck: 'false',
        placeholder: '搜索手稿 / 器物 / 工作区 / 3D 展馆 / 指令…',
        role: 'combobox',
        'aria-expanded': 'true',
        'aria-controls': 'cyber-palette-results',
        'aria-autocomplete': 'list',
        'aria-label': '搜索或输入指令',
      });
      searchRow.appendChild(glyph);
      searchRow.appendChild(paletteInput);

      const results = el('ul', {
        id: 'cyber-palette-results',
        class: 'cyber-palette-results',
        role: 'listbox',
        'aria-label': '检索结果',
      });

      const foot = el('div', { class: 'cyber-palette-foot' }, [
        el('span', {}, [el('kbd', {}, '↑'), el('kbd', {}, '↓'), ' 选择']),
        el('span', {}, [el('kbd', {}, 'Enter'), ' 执行']),
        el('span', {}, [el('kbd', {}, 'Esc'), ' 关闭']),
      ]);

      panel.appendChild(searchRow);
      panel.appendChild(results);
      panel.appendChild(foot);
      palette.appendChild(panel);
      shell.appendChild(palette);
    }

    refs = {
      dock: document.getElementById('cyber-cmd-dock'),
      input: document.getElementById('cyber-cmd-input'),
      output: document.getElementById('cyber-cmd-output'),
      toggleBtn: document.getElementById('cyber-cmd-toggle'),
      clearBtn: document.getElementById('cyber-cmd-clear'),
      palette: document.getElementById('cyber-cmd-palette'),
      paletteInput: document.getElementById('cyber-palette-input'),
      results: document.getElementById('cyber-palette-results'),
      openBtn: document.getElementById('cyber-cmd-open'),
    };
  }

  /* ------------------------------------------------------------------------
     Output drawer
     ------------------------------------------------------------------------ */
  function setDrawerOpen(open) {
    if (!refs.output) return;
    refs.output.hidden = !open;
    if (refs.toggleBtn) {
      refs.toggleBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      refs.toggleBtn.classList.toggle('is-active', open);
    }
  }

  function writeLine(text, type, silent) {
    if (!refs.output) ensureDom();
    if (!refs.output) return;
    if (!silent) setDrawerOpen(true);
    const classes = 'cyber-cmd-line' + (type ? ' is-' + type : '');
    refs.output.appendChild(el('div', {
      class: classes,
      text: text == null ? '' : String(text),
    }));
    while (refs.output.children.length > 240) {
      refs.output.removeChild(refs.output.firstChild);
    }
    refs.output.scrollTop = refs.output.scrollHeight;
  }

  function emitLines(lines, type, silent) {
    const list = Array.isArray(lines) ? lines : String(lines == null ? '' : lines).split('\n');
    list.forEach((line) => writeLine(line, type, silent));
  }

  function clearOutput() {
    if (!refs.output) return;
    clearNode(refs.output);
    setDrawerOpen(false);
  }

  function toggleDrawer() {
    if (!refs.output) return;
    setDrawerOpen(refs.output.hidden);
  }

  function closeDrawer() {
    setDrawerOpen(false);
  }

  /* ------------------------------------------------------------------------
     Unified search index (Fuse when available, substring fallback)
     ------------------------------------------------------------------------ */
  function rebuildIndex() {
    const config = window.SITE_CONFIG || {};
    const items = [];

    VIEW_ITEMS.forEach((v) => {
      items.push({
        kind: 'view',
        kindLabel: 'VIEW',
        code: v.code,
        title: v.title,
        subtitle: v.desc,
        keywords: [v.id, v.title, v.desc, '工作区 视图 view'].join(' '),
        run: () => {
          if (shellApi && typeof shellApi.openView === 'function') shellApi.openView(v.id);
        },
      });
    });

    const notes = getNotes();
    notes.forEach((note, index) => {
      const code = noteCode(index);
      const subtitle = [note.shortTitle, note.stageLabel, note.date, note.readTime]
        .filter(Boolean).join(' · ');
      const keywords = [
        note.id,
        note.shortTitle,
        note.stage,
        note.stageLabel,
        note.date,
        ...(arr(note.tags)),
        '手稿 随笔 note essay',
      ].filter(Boolean).join(' ');
      items.push({
        kind: 'note',
        kindLabel: 'NOTE',
        code: code,
        title: note.title || code,
        subtitle: subtitle,
        keywords: keywords,
        noteId: note.id,
        refIndex: index,
        run: () => {
          if (shellApi && typeof shellApi.openNote === 'function') shellApi.openNote(note.id);
        },
      });
    });

    const carts = getCartEntries();
    carts.forEach((entry, index) => {
      const item = entry.item || {};
      const category = (entry.group && entry.group.category) || '';
      items.push({
        kind: 'hardware',
        kindLabel: 'CART',
        code: item.code || ('FIG. ' + String(index + 1).padStart(2, '0')),
        title: item.name || '',
        subtitle: [item.material, category].filter(Boolean).join(' · '),
        keywords: [
          item.code, item.name, item.material, item.cadence, item.role,
          category, '器物 卡带 硬件 hardware cartridge',
        ].filter(Boolean).join(' '),
        refIndex: index,
        run: () => {
          if (shellApi && typeof shellApi.inspectCartridge === 'function') {
            shellApi.inspectCartridge(index);
          }
        },
      });
    });

    items.push({
      kind: 'portal',
      kindLabel: '3D',
      code: 'PAVILION',
      title: '京都茶阁 3D 展馆',
      subtitle: 'pavilion.html · 实时交互展馆',
      keywords: 'pavilion 茶阁 京都 展馆 3d 交互',
      run: () => navigate('./pavilion.html'),
    });
    items.push({
      kind: 'portal',
      kindLabel: '3D',
      code: 'ROOM 07',
      title: '未来东京赛博房间 3D',
      subtitle: 'cyber-room.html · 交互空间',
      keywords: 'room 赛博 房间 东京 3d cyber neo tokyo space',
      run: () => navigate('./cyber-room.html'),
    });

    COMMAND_ITEMS.forEach((cmd) => {
      items.push({
        kind: 'command',
        kindLabel: 'CMD',
        code: 'CLI',
        title: cmd.title,
        subtitle: cmd.desc,
        keywords: [cmd.cmd, cmd.keywords].filter(Boolean).join(' '),
        cmd: cmd.cmd,
        run: () => {
          if (refs.input) refs.input.value = cmd.cmd;
          executeCommand(cmd.cmd, { fromPalette: true });
        },
      });
    });

    items.forEach((item) => {
      item.searchText = [
        item.code, item.title, item.subtitle, item.keywords, item.kindLabel,
      ].filter(Boolean).join(' ').toLowerCase();
    });
    indexItems = items;

    const FuseCtor = window.GardenLib && window.GardenLib.Fuse;
    if (typeof FuseCtor === 'function') {
      try {
        fuse = new FuseCtor(indexItems, {
          keys: [
            { name: 'title', weight: 0.5 },
            { name: 'subtitle', weight: 0.24 },
            { name: 'code', weight: 0.14 },
            { name: 'keywords', weight: 0.12 },
          ],
          threshold: 0.36,
          ignoreLocation: true,
          minMatchCharLength: 1,
        });
      } catch (err) {
        fuse = null;
      }
    } else {
      fuse = null;
    }
  }

  function substringSearch(query, kind) {
    const needle = String(query || '').trim().toLowerCase();
    if (!needle) return [];
    return indexItems.filter((item) => {
      if (kind && item.kind !== kind) return false;
      return item.searchText.indexOf(needle) !== -1;
    });
  }

  function searchDocs(query, kind) {
    const q = String(query || '').trim();
    if (!q) return [];
    let matched = [];
    if (fuse) {
      try {
        matched = fuse.search(q).map((result) => result.item);
      } catch (err) {
        matched = [];
      }
    }
    let filtered = kind ? matched.filter((item) => item.kind === kind) : matched;
    if (!filtered.length) filtered = substringSearch(q, kind);
    return filtered;
  }

  /* ------------------------------------------------------------------------
     Command palette
     ------------------------------------------------------------------------ */
  function setPaletteActive(index) {
    if (!paletteButtons.length) {
      paletteActive = -1;
      if (refs.paletteInput) refs.paletteInput.removeAttribute('aria-activedescendant');
      return;
    }
    const next = (index + paletteButtons.length) % paletteButtons.length;
    paletteActive = next;
    paletteButtons.forEach((btn, i) => {
      btn.setAttribute('aria-selected', i === next ? 'true' : 'false');
    });
    const activeBtn = paletteButtons[next];
    if (activeBtn) {
      if (refs.paletteInput) refs.paletteInput.setAttribute('aria-activedescendant', activeBtn.id);
      const li = activeBtn.parentElement;
      if (li && typeof li.scrollIntoView === 'function') {
        try {
          li.scrollIntoView({ block: 'nearest' });
        } catch (err) { /* ignore */ }
      }
    }
  }

  function renderPalette(query) {
    if (!refs.results) return;
    const q = String(query || '').trim();
    paletteResults = q
      ? searchDocs(q).slice(0, 60)
      : indexItems.slice(0, 60);
    paletteButtons = [];
    paletteActive = -1;
    clearNode(refs.results);

    if (!paletteResults.length) {
      refs.results.appendChild(el('li', {
        class: 'cyber-palette-empty',
        role: 'presentation',
        text: 'NO MATCH // 换个关键词试试，或输入 help 查看指令',
      }));
      if (refs.paletteInput) refs.paletteInput.removeAttribute('aria-activedescendant');
      return;
    }

    paletteResults.forEach((item, index) => {
      const btn = el('button', {
        type: 'button',
        class: 'cyber-palette-item',
        id: 'cyber-palette-opt-' + index,
        role: 'option',
        'aria-selected': index === 0 ? 'true' : 'false',
      }, [
        el('span', { class: 'cyber-palette-kind', text: item.kindLabel || item.kind || '' }),
        el('span', { class: 'cyber-palette-code', text: item.code || '' }),
        el('span', { class: 'cyber-palette-title', text: item.title || '' }),
        el('span', { class: 'cyber-palette-meta', text: item.subtitle || '' }),
      ]);
      btn.addEventListener('click', () => runPaletteItem(item));
      btn.addEventListener('mouseenter', () => {
        if (paletteActive !== index) setPaletteActive(index);
      });
      const li = el('li', { role: 'presentation' }, [btn]);
      refs.results.appendChild(li);
      paletteButtons.push(btn);
    });
    setPaletteActive(0);
  }

  function runPaletteItem(item) {
    if (!item) return;
    paletteReturnFocus = null;
    closePalette();
    if (typeof item.run === 'function') item.run();
  }

  function openPalette() {
    if (!refs.palette) ensureDom();
    if (!refs.palette) return false;
    paletteReturnFocus = document.activeElement;
    refs.palette.hidden = false;
    refs.palette.setAttribute('aria-hidden', 'false');
    if (refs.paletteInput) {
      refs.paletteInput.value = '';
      renderPalette('');
      try {
        refs.paletteInput.focus({ preventScroll: true });
      } catch (err) {
        try { refs.paletteInput.focus(); } catch (err2) { /* ignore */ }
      }
    } else {
      renderPalette('');
    }
    return true;
  }

  function closePalette() {
    if (!refs.palette) return false;
    const wasOpen = !refs.palette.hidden;
    refs.palette.hidden = true;
    refs.palette.setAttribute('aria-hidden', 'true');
    const target = paletteReturnFocus;
    paletteReturnFocus = null;
    if (wasOpen && target && isCyberActive() && document.contains(target) &&
        typeof target.focus === 'function') {
      try {
        target.focus({ preventScroll: true });
      } catch (err) { /* ignore */ }
    }
    return wasOpen;
  }

  function togglePalette() {
    if (!refs.palette || refs.palette.hidden) return openPalette();
    return closePalette();
  }

  /* ------------------------------------------------------------------------
     Command execution
     ------------------------------------------------------------------------ */
  function setInput(value) {
    if (!refs.input) return;
    refs.input.value = value == null ? '' : String(value);
  }

  function pushHistory(raw) {
    if (!raw) return;
    if (history[history.length - 1] !== raw) history.push(raw);
    if (history.length > 120) history.shift();
    historyIndex = history.length;
  }

  function fail(lines) {
    emitLines(lines, 'error');
    return { ok: false };
  }

  function ok(lines, keepClosed) {
    emitLines(lines, 'ok', !!keepClosed);
    if (keepClosed) closeDrawer();
    return { ok: true };
  }

  function navigate(url) {
    try {
      window.location.href = url;
    } catch (err) { /* ignore in restricted test shells */ }
  }

  function exitToGarden() {
    if (window.GardenTheme && typeof window.GardenTheme.set === 'function') {
      window.GardenTheme.set('garden');
    } else {
      document.documentElement.classList.remove('garden-dormant');
    }
  }

  function resolveNote(arg) {
    const notes = getNotes();
    if (!notes.length) return null;
    const text = String(arg || '').trim();
    if (!text) return null;
    if (/^\d+$/.test(text)) {
      const idx = parseInt(text, 10) - 1;
      if (idx >= 0 && idx < notes.length) return { note: notes[idx], index: idx };
      return null;
    }
    const low = text.toLowerCase();
    let idx = notes.findIndex((note) => String(note.id || '').toLowerCase() === low);
    if (idx < 0) {
      idx = notes.findIndex((note) =>
        String(note.shortTitle || '').toLowerCase() === low ||
        String(note.title || '').toLowerCase() === low);
    }
    if (idx < 0) {
      idx = notes.findIndex((note, i) => noteCode(i).toLowerCase() === low);
    }
    if (idx >= 0) return { note: notes[idx], index: idx };
    const matched = searchDocs(text, 'note');
    if (matched.length) {
      const targetId = matched[0].noteId;
      const found = notes.findIndex((note) => note.id === targetId);
      if (found >= 0) return { note: notes[found], index: found };
    }
    return null;
  }

  function resolveCartridge(arg) {
    const carts = getCartEntries();
    if (!carts.length) return null;
    const text = String(arg || '').trim();
    if (!text) return null;
    if (/^\d+$/.test(text)) {
      const idx = parseInt(text, 10) - 1;
      if (idx >= 0 && idx < carts.length) return { entry: carts[idx], index: idx };
      return null;
    }
    const low = text.toLowerCase();
    let idx = carts.findIndex((entry) => {
      const item = entry.item || {};
      return String(item.code || '').toLowerCase() === low ||
        String(item.name || '').toLowerCase() === low;
    });
    if (idx >= 0) return { entry: carts[idx], index: idx };
    const matched = searchDocs(text, 'hardware');
    if (matched.length) {
      const found = typeof matched[0].refIndex === 'number' ? matched[0].refIndex : -1;
      if (found >= 0 && found < carts.length) return { entry: carts[found], index: found };
    }
    return null;
  }

  function lsLines() {
    const lines = ['VIEWS // 06'];
    VIEW_ITEMS.forEach((v) => {
      lines.push('  ' + v.code + '  ' + v.id + '  ·  ' + v.title + '  —  ' + v.desc);
    });
    lines.push('NOTES // 09');
    getNotes().forEach((note, index) => {
      lines.push('  ' + noteCode(index) + '  ' + (note.shortTitle || note.title || '') +
        '  [' + (note.stageLabel || note.stage || '') + ']');
    });
    return lines;
  }

  function executeCommand(rawInput) {
    if (!refs.output) ensureDom();
    const raw = String(rawInput == null ? '' : rawInput).trim();
    if (!raw) return { ok: false, empty: true };

    pushHistory(raw);

    if (raw.toLowerCase() === 'clear') {
      clearOutput();
      return { ok: true, cleared: true };
    }

    writeLine('> ' + raw, 'echo');

    const tokens = raw.split(/\s+/);
    const head = tokens[0].toLowerCase();
    const rest = raw.slice(tokens[0].length).trim();

    if (head === 'help') {
      emitLines(HELP_LINES, '');
      return { ok: true };
    }

    if (head === 'ls') {
      emitLines(lsLines(), '');
      return { ok: true };
    }

    if (head === 'open') {
      if (!rest) {
        return fail([
          'ERR // open 需要一个工作区名称',
          '用法: open <override|profile|archives|notes|hardware|orbital|lab>',
        ]);
      }
      const target = VIEW_ALIASES[rest.toLowerCase()];
      if (!target) {
        return fail([
          'ERR // 未知工作区: ' + rest,
          '可用: override / profile / archives / notes / hardware / orbital / lab',
        ]);
      }
      if (shellApi && typeof shellApi.openView === 'function') shellApi.openView(target);
      return ok(['VIEW → ' + target.toUpperCase()]);
    }

    if (head === 'read') {
      if (!rest) {
        return fail(['ERR // read 需要编号、id 或关键词', '用法: read <1-9 | note-id | 关键词>']);
      }
      const resolved = resolveNote(rest);
      if (!resolved) {
        return fail(['ERR // 未找到匹配手稿: ' + rest, '输入 ls 查看 LOG-01..09 编码。']);
      }
      if (shellApi && typeof shellApi.openNote === 'function') {
        shellApi.openNote(resolved.note.id);
      } else {
        writeLine('WARN // shell API 未就绪', 'warn');
      }
      return ok([
        'DECODE → ' + noteCode(resolved.index) + ' · ' + (resolved.note.title || resolved.note.id),
      ]);
    }

    if (head === 'inspect') {
      if (!rest) {
        return fail(['ERR // inspect 需要编号或关键词', '用法: inspect <1-9 | 关键词>']);
      }
      const resolved = resolveCartridge(rest);
      if (!resolved) {
        return fail(['ERR // 未找到匹配卡带: ' + rest, '试试 inspect 1 .. inspect 9。']);
      }
      if (shellApi && typeof shellApi.inspectCartridge === 'function') {
        shellApi.inspectCartridge(resolved.index);
      }
      const item = resolved.entry.item || {};
      return ok([
        'CARTRIDGE → ' + (item.code || ('FIG. ' + String(resolved.index + 1).padStart(2, '0'))) +
        ' · ' + (item.name || ''),
      ]);
    }

    if (head === 'radio' || head === 'tactics' || head === 'dissect') {
      const tabLabel = head === 'radio'
        ? '深夜电台'
        : head === 'tactics' ? '曼城赛博战术板' : '四层解剖工作台';
      if (shellApi && typeof shellApi.openLabTab === 'function') {
        shellApi.openLabTab(head);
      } else if (shellApi && typeof shellApi.openView === 'function') {
        shellApi.openView('lab');
      }
      return ok(['VIEW → 05 LAB · ' + tabLabel], true);
    }

    if (head === 'scan') {
      if (shellApi && typeof shellApi.openView === 'function') shellApi.openView('override');
      if (shellApi && typeof shellApi.replayScan === 'function') {
        shellApi.replayScan();
      } else {
        const replayBtn = document.getElementById('cyber-scan-replay');
        if (replayBtn) replayBtn.click();
      }
      return ok(['CORE // 3D 线框扫描重播 · VIEW → OVERRIDE']);
    }

    if (head === 'audio') {
      const btn = document.getElementById('cyber-audio-btn');
      if (btn) btn.click();
      else if (window.GardenAudio && typeof window.GardenAudio.toggle === 'function') {
        window.GardenAudio.toggle();
      } else {
        return fail(['ERR // 音频引擎尚未就绪']);
      }
      let enabled = false;
      if (window.GardenAudio && typeof window.GardenAudio.state === 'function') {
        try {
          enabled = !!(window.GardenAudio.state() || {}).enabled;
        } catch (err) {
          enabled = false;
        }
      } else if (btn) {
        enabled = btn.getAttribute('aria-pressed') === 'true';
      }
      emitLines([
        'AUDIO // ' + (enabled ? 'ON · 赛博环境音效已开启' : 'OFF · 赛博环境音效已静音'),
      ], enabled ? 'ok' : 'warn');
      return { ok: true };
    }

    if (head === 'room') {
      ok(['NAVIGATING → ./cyber-room.html']);
      navigate('./cyber-room.html');
      return { ok: true };
    }

    if (head === 'pavilion') {
      ok(['NAVIGATING → ./pavilion.html']);
      navigate('./pavilion.html');
      return { ok: true };
    }

    if (head === 'garden' || head === 'exit') {
      ok(['SWITCH → GARDEN · 正在切回静谧花园…']);
      exitToGarden();
      return { ok: true };
    }

    if (head === 'switch') {
      if (rest.toLowerCase() === 'garden') {
        ok(['SWITCH → GARDEN · 正在切回静谧花园…']);
        exitToGarden();
        return { ok: true };
      }
      return fail(['ERR // 用法: switch garden']);
    }

    return fail([
      'ERR // 未知指令 "' + head + '"',
      '输入 help 查看全部可用命令。',
    ]);
  }

  /* ------------------------------------------------------------------------
     Key handling & bindings
     ------------------------------------------------------------------------ */
  function setCaretToEnd(input) {
    try {
      const len = input.value.length;
      input.setSelectionRange(len, len);
    } catch (err) { /* ignore */ }
  }

  function handleHistoryKey(e) {
    const input = refs.input;
    if (!input) return;
    if (e.key === 'ArrowUp') {
      if (!history.length) return;
      e.preventDefault();
      if (historyIndex > 0) historyIndex -= 1;
      else historyIndex = 0;
      input.value = history[historyIndex] || '';
      setCaretToEnd(input);
      return;
    }
    if (e.key === 'ArrowDown') {
      if (!history.length) return;
      e.preventDefault();
      if (historyIndex < history.length - 1) {
        historyIndex += 1;
        input.value = history[historyIndex] || '';
      } else {
        historyIndex = history.length;
        input.value = '';
      }
      setCaretToEnd(input);
    }
  }

  function handleTabComplete(e) {
    const input = refs.input;
    if (!input) return;
    const value = input.value;
    const trimmed = value.trim();
    if (!trimmed) {
      e.preventDefault();
      input.value = 'help ';
      setCaretToEnd(input);
      return;
    }
    const tokens = trimmed.split(/\s+/);
    const trailingSpace = /\s$/.test(value);
    const tokenIndex = trailingSpace ? tokens.length : tokens.length - 1;
    const current = trailingSpace ? '' : String(tokens[tokenIndex] || '');
    const lower = current.toLowerCase();
    let candidates = [];

    if (tokenIndex === 0) {
      candidates = COMMAND_NAMES.filter((cmd) => cmd.indexOf(lower) === 0);
    } else if (tokens[0].toLowerCase() === 'open' && tokenIndex === 1) {
      candidates = Object.keys(VIEW_ALIASES).filter((v) => v.indexOf(lower) === 0);
    } else if (tokens[0].toLowerCase() === 'switch' && tokenIndex === 1) {
      candidates = ['garden'].filter((v) => v.indexOf(lower) === 0);
    }

    if (!candidates.length) return;
    e.preventDefault();
    let chosen = candidates[0];
    if (candidates.length > 1) {
      const currentIndex = candidates.indexOf(lower);
      chosen = currentIndex >= 0
        ? candidates[(currentIndex + 1) % candidates.length]
        : candidates[0];
    }
    const base = trailingSpace ? tokens.slice(0, tokenIndex) : tokens.slice(0, tokenIndex);
    base.push(chosen);
    input.value = base.join(' ') + (tokenIndex === 0 ? ' ' : ' ');
    setCaretToEnd(input);
  }

  function handlePaletteKeydown(e) {
    if (e.key === 'ArrowDown') {
      if (!paletteButtons.length) return;
      e.preventDefault();
      setPaletteActive(paletteActive + 1);
      return;
    }
    if (e.key === 'ArrowUp') {
      if (!paletteButtons.length) return;
      e.preventDefault();
      setPaletteActive(paletteActive - 1);
      return;
    }
    if (e.key === 'Enter') {
      if (!paletteResults.length) return;
      e.preventDefault();
      const item = paletteResults[paletteActive >= 0 ? paletteActive : 0];
      runPaletteItem(item);
    }
  }

  function onGlobalKeydown(e) {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) {
      if (!isCyberActive()) return;
      e.preventDefault();
      togglePalette();
      return;
    }
    if (e.key === 'Escape') {
      if (refs.palette && !refs.palette.hidden) {
        e.preventDefault();
        closePalette();
        return;
      }
      if (isCyberActive() && refs.output && !refs.output.hidden) {
        closeDrawer();
      }
    }
  }

  function bindEvents() {
    if (bound) return;
    bound = true;

    if (refs.openBtn) {
      refs.openBtn.addEventListener('click', () => togglePalette());
    }

    if (refs.input) {
      refs.input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const raw = refs.input.value;
          refs.input.value = '';
          historyIndex = history.length;
          executeCommand(raw);
          return;
        }
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          handleHistoryKey(e);
          return;
        }
        if (e.key === 'Tab') {
          handleTabComplete(e);
        }
      });
      refs.input.addEventListener('input', () => {
        historyIndex = history.length;
      });
    }

    if (refs.dock) {
      refs.dock.querySelectorAll('.cyber-cmd-chip').forEach((chip) => {
        chip.addEventListener('click', () => {
          const cmd = chip.dataset.cmd || '';
          if (!cmd) return;
          if (refs.input) {
            refs.input.value = cmd;
            try { refs.input.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
          }
          executeCommand(cmd);
        });
      });
    }

    if (refs.toggleBtn) {
      refs.toggleBtn.addEventListener('click', () => toggleDrawer());
    }
    if (refs.clearBtn) {
      refs.clearBtn.addEventListener('click', () => clearOutput());
    }

    if (refs.paletteInput) {
      refs.paletteInput.addEventListener('input', () => {
        renderPalette(refs.paletteInput.value);
      });
      refs.paletteInput.addEventListener('keydown', handlePaletteKeydown);
    }

    window.addEventListener('keydown', onGlobalKeydown);

    document.addEventListener('pointerdown', (e) => {
      if (!refs.palette || refs.palette.hidden) return;
      const target = e.target;
      if (target && refs.palette.contains(target)) return;
      if (refs.openBtn && target && (target === refs.openBtn || refs.openBtn.contains(target))) return;
      paletteReturnFocus = null;
      closePalette();
    });
  }

  /* ------------------------------------------------------------------------
     Public API
     ------------------------------------------------------------------------ */
  function init(shellApiArg) {
    if (shellApiArg) shellApi = shellApiArg;
    ensureDom();
    rebuildIndex();
    bindEvents();
    initialized = true;
    return api;
  }

  const api = {
    init: init,
    execute: executeCommand,
    exec: executeCommand,
    openPalette: openPalette,
    closePalette: closePalette,
    togglePalette: togglePalette,
    openDrawer: () => setDrawerOpen(true),
    closeDrawer: closeDrawer,
    clearOutput: clearOutput,
    isPaletteOpen: () => !!(refs.palette && !refs.palette.hidden),
    isInitialized: () => initialized,
    search: (query) => searchDocs(query),
  };

  window.CyberTerminal = api;
})();
