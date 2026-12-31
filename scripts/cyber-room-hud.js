/**
 * Neo-Kyoto Cyber Room 07 — HUD Controller
 * Classic IIFE, zero module syntax, 100% offline file:// compatible.
 * Exposes window.CyberRoomHUD consumed by scripts/cyber-room-3d.js.
 */
(function () {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var FALLBACK_HINT = '拖拽环视 · 快捷键 1-6 切换机位（含 06 露台俯瞰新京都）· 点击物件交互';

  function byId(id) {
    return document.getElementById(id);
  }

  function finiteNumber(value) {
    if (value === null || value === undefined || value === '') return null;
    var n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  function trimNumber(value, digits) {
    var scale = Math.pow(10, digits == null ? 2 : digits);
    return Math.round(value * scale) / scale;
  }

  var dom = {
    canvas: byId('cr-canvas'),
    loader: byId('cr-loader'),
    hoverLabel: byId('cr-hover-label'),
    trainReadout: byId('cr-train-readout'),
    minimapBox: byId('cr-minimap-box'),
    mapToggle: byId('cr-map-toggle'),
    minimapBody: byId('cr-minimap-body'),
    mapLandmarks: byId('cr-map-landmarks'),
    mapCam: byId('cr-map-cam'),
    stationButtons: Array.prototype.slice.call(document.querySelectorAll('button[data-station]')),
    sitBtn: byId('cr-btn-sit'),
    essayBtn: byId('cr-btn-essay'),
    rainBtn: byId('cr-btn-rain'),
    hdrBtn: byId('cr-btn-hdr'),
    audioBtn: byId('cr-btn-audio'),
    motionBtn: byId('cr-btn-motion'),
    inspector: byId('cr-inspector'),
    inspCode: byId('cr-insp-code'),
    inspTitle: byId('cr-insp-title'),
    inspDesc: byId('cr-insp-desc'),
    inspActions: byId('cr-insp-actions'),
    inspClose: byId('cr-insp-close')
  };

  var DEFAULT_HINT = (dom.hoverLabel && dom.hoverLabel.textContent.trim()) || FALLBACK_HINT;

  var state = {
    callbacks: {},
    bound: false,
    stationCount: Math.max(dom.stationButtons.length, 6),
    activeStation: 0,
    sitMode: false,
    rain: true,
    hdr: true,
    motionPaused: false,
    inspectorOpen: false,
    inspectorItem: null,
    mapExpanded: dom.minimapBody ? !dom.minimapBody.hidden : true,
    userToggledMap: false,
    lastMapCam: '',
    lastTrain: dom.trainReadout ? dom.trainReadout.textContent : null,
    lastHint: dom.hoverLabel ? dom.hoverLabel.textContent.trim() : null,
    lastInspTransform: '',
    lastAnchor: null
  };

  function invoke(name) {
    var fn = state.callbacks && state.callbacks[name];
    if (typeof fn !== 'function') return undefined;
    var args = Array.prototype.slice.call(arguments, 1);
    return fn.apply(state.callbacks, args);
  }

  function setMapExpanded(expanded) {
    state.mapExpanded = !!expanded;
    if (dom.minimapBody) dom.minimapBody.hidden = !state.mapExpanded;
    if (dom.minimapBox) dom.minimapBox.classList.toggle('is-collapsed', !state.mapExpanded);
    if (dom.mapToggle) {
      dom.mapToggle.setAttribute('aria-expanded', String(state.mapExpanded));
      dom.mapToggle.setAttribute('aria-label', state.mapExpanded ? '收起平面雷达图' : '展开平面雷达图');
      dom.mapToggle.textContent = state.mapExpanded ? '—' : '+';
    }
  }

  function updateMapHighlight() {
    if (!dom.mapLandmarks) return;
    var dots = dom.mapLandmarks.querySelectorAll('.cr-map-lm');
    for (var i = 0; i < dots.length; i++) {
      var dot = dots[i];
      var idx = finiteNumber(dot.getAttribute('data-station'));
      var active = idx !== null && Math.round(idx) === state.activeStation;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-pressed', String(active));
    }
  }

  function renderLandmarks(landmarks) {
    if (!dom.mapLandmarks) return;
    while (dom.mapLandmarks.firstChild) dom.mapLandmarks.removeChild(dom.mapLandmarks.firstChild);

    var list = Array.isArray(landmarks) ? landmarks : [];
    for (var i = 0; i < list.length; i++) {
      var lm = list[i];
      if (!lm || !lm.xy || lm.xy.length < 2) continue;
      var x = finiteNumber(lm.xy[0]);
      var y = finiteNumber(lm.xy[1]);
      if (x === null || y === null) continue;

      var stationValue = finiteNumber(lm.station);
      var idx = stationValue === null ? i : Math.round(stationValue);
      var label = lm.label == null ? String(idx + 1).padStart(2, '0') : String(lm.label);

      var g = document.createElementNS(SVG_NS, 'g');
      g.setAttribute('class', 'cr-map-lm');
      g.setAttribute('data-station', String(idx));
      g.setAttribute('transform', 'translate(' + trimNumber(x, 2) + ' ' + trimNumber(y, 2) + ')');
      g.setAttribute('role', 'button');
      g.setAttribute('tabindex', '0');
      g.setAttribute('aria-label', '切换至机位 ' + label);
      g.setAttribute('aria-pressed', String(idx === state.activeStation));
      if (idx === state.activeStation) g.classList.add('is-active');

      var hit = document.createElementNS(SVG_NS, 'circle');
      hit.setAttribute('class', 'cr-map-lm-hit');
      hit.setAttribute('r', '10');

      var ring = document.createElementNS(SVG_NS, 'circle');
      ring.setAttribute('class', 'cr-map-lm-ring');
      ring.setAttribute('r', '6');

      var text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('class', 'cr-map-lm-text');
      text.setAttribute('text-anchor', 'middle');
      text.setAttribute('dominant-baseline', 'central');
      text.textContent = label;

      g.appendChild(hit);
      g.appendChild(ring);
      g.appendChild(text);

      (function (stationIndex) {
        g.addEventListener('click', function () {
          invoke('onStation', stationIndex);
        });
        g.addEventListener('keydown', function (event) {
          if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
            event.preventDefault();
            invoke('onStation', stationIndex);
          }
        });
      })(idx);

      dom.mapLandmarks.appendChild(g);
    }
  }

  function renderInspectorActions(actions) {
    if (!dom.inspActions) return;
    while (dom.inspActions.firstChild) dom.inspActions.removeChild(dom.inspActions.firstChild);

    for (var i = 0; i < actions.length; i++) {
      var act = actions[i];
      if (!act || typeof act !== 'object') continue;
      var label = act.label == null ? '' : String(act.label);
      var hasHref = act.href !== null && act.href !== undefined && act.href !== '';
      var hasId = act.id !== null && act.id !== undefined && act.id !== '';

      if (hasHref) {
        var link = document.createElement('a');
        link.className = 'cr-insp-action';
        link.textContent = label;
        link.setAttribute('href', String(act.href));
        if (/^https?:\/\//i.test(String(act.href))) {
          link.setAttribute('target', '_blank');
          link.setAttribute('rel', 'noopener noreferrer');
        }
        dom.inspActions.appendChild(link);
      } else if (hasId) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'cr-insp-action';
        btn.textContent = label;
        btn.setAttribute('data-action', String(act.id));
        (function (actionId) {
          btn.addEventListener('click', function () {
            invoke('onInspectorAction', actionId);
          });
        })(act.id);
        dom.inspActions.appendChild(btn);
      }
    }
  }

  function bindAudioButton() {
    if (!dom.audioBtn) return;
    var audio = window.GardenAudio;
    if (audio && typeof audio.bindButton === 'function') {
      audio.bindButton(dom.audioBtn, { ambience: true });
    }
  }

  function syncStation(idx, sitMode) {
    var raw = finiteNumber(idx);
    var maxIdx = Math.max(0, state.stationCount - 1);
    var station = raw === null ? 0 : Math.max(0, Math.min(maxIdx, Math.round(raw)));
    state.activeStation = station;
    if (sitMode !== undefined) state.sitMode = !!sitMode;

    for (var i = 0; i < dom.stationButtons.length; i++) {
      var btn = dom.stationButtons[i];
      var btnIdx = finiteNumber(btn.getAttribute('data-station'));
      var active = btnIdx !== null && Math.round(btnIdx) === station;
      btn.setAttribute('aria-pressed', String(active));
    }
    if (dom.sitBtn) dom.sitBtn.setAttribute('aria-pressed', String(state.sitMode));
    updateMapHighlight();
  }

  function syncRain(active) {
    state.rain = !!active;
    if (dom.rainBtn) dom.rainBtn.setAttribute('aria-pressed', String(state.rain));
  }

  function syncHdr(enabled) {
    state.hdr = !!enabled;
    if (dom.hdrBtn) dom.hdrBtn.setAttribute('aria-pressed', String(state.hdr));
  }

  function syncMotion(paused) {
    state.motionPaused = !!paused;
    if (dom.motionBtn) {
      dom.motionBtn.textContent = state.motionPaused ? '动' : '静';
      dom.motionBtn.setAttribute('aria-pressed', String(state.motionPaused));
    }
  }

  function setHoverHint(textOrNull) {
    if (!dom.hoverLabel) return;
    var raw = textOrNull == null ? '' : String(textOrNull).trim();
    var next = raw || DEFAULT_HINT;
    if (state.lastHint === next) return;
    dom.hoverLabel.textContent = next;
    state.lastHint = next;
  }

  function setInspector(itemOrNull) {
    if (!dom.inspector) return;

    if (!itemOrNull || typeof itemOrNull !== 'object') {
      state.inspectorOpen = false;
      state.inspectorItem = null;
      state.lastInspTransform = '';
      dom.inspector.hidden = true;
      dom.inspector.classList.remove('is-open', 'is-below');
      return;
    }

    state.inspectorItem = itemOrNull;
    state.inspectorOpen = true;
    state.lastInspTransform = '';

    if (dom.inspCode) dom.inspCode.textContent = itemOrNull.code == null ? '' : String(itemOrNull.code);
    if (dom.inspTitle) dom.inspTitle.textContent = itemOrNull.title == null ? '' : String(itemOrNull.title);
    if (dom.inspDesc) dom.inspDesc.textContent = itemOrNull.desc == null ? '' : String(itemOrNull.desc);
    renderInspectorActions(Array.isArray(itemOrNull.actions) ? itemOrNull.actions : []);

    dom.inspector.hidden = false;
    dom.inspector.classList.add('is-open');
  }

  function positionInspector(anchorX, anchorY) {
    var inspector = dom.inspector;
    if (!inspector) return;

    var vw = window.innerWidth || document.documentElement.clientWidth || 0;
    var vh = window.innerHeight || document.documentElement.clientHeight || 0;
    if (!vw || !vh) return;

    var rect = inspector.getBoundingClientRect();
    var measuredW = (rect && rect.width) || inspector.offsetWidth || 0;
    var measuredH = (rect && rect.height) || inspector.offsetHeight || 0;
    var width = Math.ceil(measuredW > 0 ? measuredW : Math.min(300, Math.max(0, vw - 24)));
    var height = Math.ceil(measuredH > 0 ? measuredH : 168);

    var margin = 12;
    var gap = vw <= 720 ? 10 : 14;

    var left = anchorX - width / 2;
    var maxLeft = Math.max(margin, vw - margin - width);
    left = Math.min(Math.max(margin, left), maxLeft);

    // Prefer placing the card above the world anchor; flip below only when space above is insufficient.
    var top = anchorY - gap - height;
    var isBelow = false;
    if (top < margin) {
      top = anchorY + gap;
      isBelow = true;
    }
    var maxTop = Math.max(margin, vh - margin - height);
    top = Math.min(Math.max(margin, top), maxTop);

    var x = Math.round(left);
    var y = Math.round(top);
    var transform = 'translate3d(' + x + 'px, ' + y + 'px, 0)';
    if (state.lastInspTransform !== transform) {
      inspector.style.transform = transform;
      state.lastInspTransform = transform;
    }
    inspector.classList.toggle('is-below', isBelow);
    state.lastAnchor = { x: anchorX, y: anchorY };
  }

  function updateFrame(frame) {
    if (!frame || typeof frame !== 'object') return;

    var mapX = finiteNumber(frame.mapX);
    var mapY = finiteNumber(frame.mapY);
    if (dom.mapCam && mapX !== null && mapY !== null) {
      var headingRaw = finiteNumber(frame.headingDeg);
      var heading = headingRaw === null ? 0 : headingRaw;
      var camTransform =
        'translate(' + trimNumber(mapX, 2) + ' ' + trimNumber(mapY, 2) + ') rotate(' + trimNumber(heading, 2) + ')';
      if (state.lastMapCam !== camTransform) {
        dom.mapCam.setAttribute('transform', camTransform);
        state.lastMapCam = camTransform;
      }
    }

    if (dom.trainReadout && frame.trainStatus !== null && frame.trainStatus !== undefined) {
      var statusText = String(frame.trainStatus);
      if (state.lastTrain !== statusText) {
        dom.trainReadout.textContent = statusText;
        state.lastTrain = statusText;
      }
    }

    var screen = frame.inspScreen;
    if (state.inspectorOpen && dom.inspector && !dom.inspector.hidden && screen && typeof screen === 'object') {
      var ax = finiteNumber(screen.x);
      var ay = finiteNumber(screen.y);
      if (ax !== null && ay !== null) positionInspector(ax, ay);
    }
  }

  function isEditableTarget(target) {
    if (!target) return false;
    var tag = target.tagName ? String(target.tagName).toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return target.isContentEditable === true;
  }

  function bindEvents() {
    for (var i = 0; i < dom.stationButtons.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var idx = finiteNumber(btn.getAttribute('data-station'));
          if (idx !== null) invoke('onStation', Math.round(idx));
        });
      })(dom.stationButtons[i]);
    }

    if (dom.sitBtn) dom.sitBtn.addEventListener('click', function () { invoke('onSit'); });
    if (dom.essayBtn) dom.essayBtn.addEventListener('click', function () { invoke('onCycleEssay'); });
    if (dom.rainBtn) dom.rainBtn.addEventListener('click', function () { invoke('onToggleRain'); });
    if (dom.hdrBtn) dom.hdrBtn.addEventListener('click', function () { invoke('onToggleHdr'); });
    if (dom.motionBtn) dom.motionBtn.addEventListener('click', function () { invoke('onToggleMotion'); });
    if (dom.inspClose) dom.inspClose.addEventListener('click', function () { invoke('onCloseInspector'); });

    if (dom.mapToggle) {
      if (dom.minimapBody && !dom.mapToggle.hasAttribute('aria-controls')) {
        dom.mapToggle.setAttribute('aria-controls', 'cr-minimap-body');
      }
      dom.mapToggle.addEventListener('click', function () {
        state.userToggledMap = true;
        setMapExpanded(!state.mapExpanded);
      });
    }

    var handledKeyEvents = typeof WeakSet === 'function' ? new WeakSet() : null;
    var onKeyDown = function (event) {
      if (handledKeyEvents) {
        if (handledKeyEvents.has(event)) return;
        handledKeyEvents.add(event);
      }
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === 'Escape' || event.key === 'Esc') {
        if (state.inspectorOpen) invoke('onCloseInspector');
        return;
      }

      if (isEditableTarget(event.target)) return;
      if (event.repeat) return;

      var key = event.key;
      if (key && key.length === 1 && key >= '1' && key <= String(Math.min(9, state.stationCount))) {
        invoke('onStation', Number(key) - 1);
        return;
      }
      if (key === 'r' || key === 'R') {
        invoke('onToggleRain');
      }
    };

    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('keydown', onKeyDown);

    window.addEventListener('resize', function () {
      if (!state.userToggledMap) {
        var shouldCollapse = window.innerWidth <= 640;
        if (shouldCollapse && state.mapExpanded) setMapExpanded(false);
        else if (!shouldCollapse && !state.mapExpanded) setMapExpanded(true);
      }
      if (state.inspectorOpen && state.lastAnchor) {
        positionInspector(state.lastAnchor.x, state.lastAnchor.y);
      }
    });
  }

  function init(callbacks) {
    state.callbacks = callbacks && typeof callbacks === 'object' ? callbacks : {};
    var countVal = finiteNumber(state.callbacks.stationCount);
    state.stationCount = countVal !== null && countVal > 0
      ? Math.round(countVal)
      : Math.max(dom.stationButtons.length, 6);

    if (!state.bound) {
      bindEvents();
      state.bound = true;
    }

    if (Array.isArray(state.callbacks.landmarks)) {
      renderLandmarks(state.callbacks.landmarks);
    }
    if (window.innerWidth <= 640) state.mapExpanded = false;
    setMapExpanded(state.mapExpanded);
    bindAudioButton();
    syncStation(state.activeStation, state.sitMode);
    syncRain(state.rain);
    syncHdr(state.hdr);
    syncMotion(document.documentElement.classList.contains('motion-paused'));
  }

  window.CyberRoomHUD = {
    init: init,
    syncStation: syncStation,
    syncRain: syncRain,
    syncHdr: syncHdr,
    syncMotion: syncMotion,
    setHoverHint: setHoverHint,
    setInspector: setInspector,
    updateFrame: updateFrame
  };
})();
