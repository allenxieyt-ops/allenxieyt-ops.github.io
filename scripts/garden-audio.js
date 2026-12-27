/**
 * Restrained Kyoto Foley & Interactive Audio Engine (Zero External Audio Assets)
 * Adapted from MengTo/Skills:
 *   - agent-skills/game-development/author-game-foley
 *   - agent-skills/game-development/build-game-audio-feedback
 *
 * Strictly opt-in (default muted), gesture-unlocked, capped at 6 concurrent voices,
 * auto-suspends on hidden tab / global motion pause, and works identically over http:// and file://.
 */
(function () {
  'use strict';

  const MAX_VOICES = 6;
  const PENTATONIC = [293.66, 329.63, 392.0, 440.0, 493.88, 587.33]; // D4 Ritsu/Yo Kyoto scale

  let ctx = null;
  let master = null;
  let sfxBus = null;
  let ambBus = null;
  let noiseBuf = null;
  let enabled = false;
  let wantAmbience = false;
  let rainOn = false;
  let ambNodes = null;
  let rainNodes = null;
  let activeVoices = 0;
  let lastCueAt = Object.create(null);
  const buttons = new Set();

  function isPaused() {
    return document.hidden || document.documentElement.classList.contains('motion-paused');
  }

  function ensureContext() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);

      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.72;
      sfxBus.connect(master);

      ambBus = ctx.createGain();
      ambBus.gain.value = 0.0001;
      ambBus.connect(master);

      // Pre-bake one 2.5s pink-tinted noise buffer once (zero per-cue allocation)
      const len = Math.floor(ctx.sampleRate * 2.5);
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + w * 0.14) * 1.4));
      }
      return ctx;
    } catch {
      ctx = null;
      return null;
    }
  }

  function startAmbienceNodes() {
    if (!ctx || !noiseBuf || ambNodes) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;

      const lowWind = ctx.createBiquadFilter();
      lowWind.type = 'bandpass';
      lowWind.frequency.value = 270;
      lowWind.Q.value = 0.9;

      const pineLeaf = ctx.createBiquadFilter();
      pineLeaf.type = 'bandpass';
      pineLeaf.frequency.value = 760;
      pineLeaf.Q.value = 1.6;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 180;
      lfo.connect(lfoGain);
      lfoGain.connect(pineLeaf.frequency);

      const gLow = ctx.createGain();
      gLow.gain.value = 0.65;
      const gHigh = ctx.createGain();
      gHigh.gain.value = 0.28;

      src.connect(lowWind);
      lowWind.connect(gLow);
      gLow.connect(ambBus);

      src.connect(pineLeaf);
      pineLeaf.connect(gHigh);
      gHigh.connect(ambBus);

      src.start();
      lfo.start();
      ambNodes = { src, lfo, lowWind, pineLeaf, lfoGain, gLow, gHigh };
    } catch {
      ambNodes = null;
    }
  }

  function startRainNodes() {
    if (!ctx || !noiseBuf || rainNodes) return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;

      const eaves = ctx.createBiquadFilter();
      eaves.type = 'bandpass';
      eaves.frequency.value = 540;
      eaves.Q.value = 1.1;

      const mist = ctx.createBiquadFilter();
      mist.type = 'bandpass';
      mist.frequency.value = 1650;
      mist.Q.value = 0.75;

      const rainBus = ctx.createGain();
      rainBus.gain.value = 0.0001;

      const gEaves = ctx.createGain();
      gEaves.gain.value = 0.58;
      const gMist = ctx.createGain();
      gMist.gain.value = 0.34;

      src.connect(eaves); eaves.connect(gEaves); gEaves.connect(rainBus);
      src.connect(mist); mist.connect(gMist); gMist.connect(rainBus);
      rainBus.connect(master);

      src.start(0, 0.35);
      rainNodes = { src, eaves, mist, rainBus };
    } catch {
      rainNodes = null;
    }
  }

  function syncPowerState() {
    buttons.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(enabled));
      btn.classList.toggle('is-audio-on', enabled);
      btn.title = enabled ? '关闭环境拟音与交互声效' : '开启克制东方环境拟音（默认静音）';
    });
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const active = enabled && !isPaused();
    if (active) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0.85, now, 0.045);
      if (wantAmbience) {
        startAmbienceNodes();
        ambBus.gain.cancelScheduledValues(now);
        ambBus.gain.setTargetAtTime(rainOn ? 0.028 : 0.046, now, 0.45);
      }
      if (rainOn) {
        startRainNodes();
        if (rainNodes) {
          rainNodes.rainBus.gain.cancelScheduledValues(now);
          rainNodes.rainBus.gain.setTargetAtTime(0.052, now, 0.4);
        }
      } else if (rainNodes) {
        rainNodes.rainBus.gain.cancelScheduledValues(now);
        rainNodes.rainBus.gain.setTargetAtTime(0.0001, now, 0.25);
      }
    } else {
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(0.0001, now, 0.03);
      ambBus.gain.cancelScheduledValues(now);
      ambBus.gain.setTargetAtTime(0.0001, now, 0.03);
      if (rainNodes) {
        rainNodes.rainBus.gain.cancelScheduledValues(now);
        rainNodes.rainBus.gain.setTargetAtTime(0.0001, now, 0.03);
      }
      setTimeout(() => {
        if ((!enabled || isPaused()) && ctx && ctx.state === 'running') {
          ctx.suspend().catch(() => {});
        }
      }, 140);
    }
  }

  function reserveVoice(durationMs) {
    if (activeVoices >= MAX_VOICES) return false;
    activeVoices++;
    setTimeout(() => {
      activeVoices = Math.max(0, activeVoices - 1);
    }, durationMs + 40);
    return true;
  }

  function canTrigger(name, minGapMs) {
    if (!enabled || isPaused()) return false;
    const nowMs = performance.now();
    if (lastCueAt[name] && nowMs - lastCueAt[name] < minGapMs) return false;
    lastCueAt[name] = nowMs;
    return true;
  }

  function play(cue, opts) {
    const o = opts || {};
    const minGap = cue === 'drop' ? 320 : cue === 'shishi' ? 1200 : 75;
    if (!canTrigger(cue, minGap)) return false;
    const c = ensureContext();
    if (!c || c.state !== 'running') return false;
    const t = c.currentTime;
    const jitter = 0.965 + Math.random() * 0.07;

    if (cue === 'shishi') {
      // Hollow Kyoto bamboo Shishi-odoshi knock against wet stone
      if (!reserveVoice(380)) return false;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      g.connect(sfxBus);

      const f1 = c.createOscillator();
      f1.type = 'triangle';
      f1.frequency.setValueAtTime(396 * jitter, t);
      f1.frequency.exponentialRampToValueAtTime(348 * jitter, t + 0.14);

      const f2 = c.createOscillator();
      f2.type = 'sine';
      f2.frequency.setValueAtTime(782 * jitter, t);
      const g2 = c.createGain();
      g2.gain.setValueAtTime(0.42, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      const stone = c.createOscillator();
      stone.type = 'sine';
      stone.frequency.setValueAtTime(168 * jitter, t);
      stone.frequency.exponentialRampToValueAtTime(92, t + 0.055);
      const gStone = c.createGain();
      gStone.gain.setValueAtTime(0.5, t);
      gStone.gain.exponentialRampToValueAtTime(0.001, t + 0.065);

      const click = c.createBufferSource();
      click.buffer = noiseBuf;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1220 * jitter;
      bp.Q.value = 4.2;
      const gClick = c.createGain();
      gClick.gain.setValueAtTime(0.32, t);
      gClick.gain.exponentialRampToValueAtTime(0.001, t + 0.032);

      f1.connect(g);
      f2.connect(g2); g2.connect(g);
      stone.connect(gStone); gStone.connect(g);
      click.connect(bp); bp.connect(gClick); gClick.connect(g);

      f1.start(t); f1.stop(t + 0.36);
      f2.start(t); f2.stop(t + 0.14);
      stone.start(t); stone.stop(t + 0.08);
      click.start(t, Math.random() * 1.2, 0.05);
      return true;
    }

    if (cue === 'drop') {
      if (!reserveVoice(110)) return false;
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(1260 * jitter, t + 0.048);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.052, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
      osc.connect(g); g.connect(sfxBus);
      osc.start(t); osc.stop(t + 0.095);
      return true;
    }

    if (cue === 'paper') {
      // Soft archival washi sheet turn rustle
      if (!reserveVoice(210)) return false;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(880 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(2150 * jitter, t + 0.13);
      bp.Q.value = 1.35;

      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 480;

      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.028);
      g.gain.linearRampToValueAtTime(0.055, t + 0.085);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.185);

      src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(sfxBus);
      src.start(t, Math.random() * 1.4, 0.2);
      return true;
    }

    if (cue === 'seal') {
      // Warm vermilion wax press thump
      if (!reserveVoice(160)) return false;
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(132 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(52, t + 0.085);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
      osc.connect(g); g.connect(sfxBus);
      osc.start(t); osc.stop(t + 0.14);

      const rub = c.createBufferSource();
      rub.buffer = noiseBuf;
      const lp = c.createBiquadFilter();
      lp.type = 'bandpass';
      lp.frequency.value = 640;
      lp.Q.value = 2.0;
      const gr = c.createGain();
      gr.gain.setValueAtTime(0.04, t);
      gr.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
      rub.connect(lp); lp.connect(gr); gr.connect(sfxBus);
      rub.start(t, Math.random() * 1.2, 0.08);
      return true;
    }

    if (cue === 'ripple' || cue === 'chime') {
      if (!reserveVoice(480)) return false;
      const idx = typeof o.step === 'number'
        ? Math.abs(o.step) % PENTATONIC.length
        : Math.floor(Math.random() * PENTATONIC.length);
      const freq = PENTATONIC[idx] * (o.octave || 1);
      const osc = c.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const over = c.createOscillator();
      over.type = 'triangle';
      over.frequency.setValueAtTime(freq * 1.5, t);
      const go = c.createGain();
      go.gain.setValueAtTime(0.12, t);
      go.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.016);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.44);

      osc.connect(g);
      over.connect(go); go.connect(g);
      g.connect(sfxBus);
      osc.start(t); osc.stop(t + 0.46);
      over.start(t); over.stop(t + 0.25);
      return true;
    }

    if (cue === 'bird') {
      // Gentle two-note Japanese wagtail flight chirp
      if (!reserveVoice(240)) return false;
      [0, 0.085].forEach((offset, k) => {
        const osc = c.createOscillator();
        osc.type = 'sine';
        const base = (3550 + k * 240) * jitter;
        osc.frequency.setValueAtTime(base, t + offset);
        osc.frequency.exponentialRampToValueAtTime(base * 1.19, t + offset + 0.032);
        osc.frequency.exponentialRampToValueAtTime(base * 1.04, t + offset + 0.062);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t + offset);
        g.gain.linearRampToValueAtTime(0.028, t + offset + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.068);
        osc.connect(g); g.connect(sfxBus);
        osc.start(t + offset); osc.stop(t + offset + 0.075);
      });
      return true;
    }

    if (cue === 'bell') {
      // Soft Kyoto bronze furin discovery chime
      if (!reserveVoice(620)) return false;
      const base = (o.step === 2 ? 784 : o.step === 1 ? 659.25 : 587.33) * jitter;
      [1, 2.756].forEach((ratio, idx) => {
        const osc = c.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * ratio, t);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.068 : 0.022, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (idx === 0 ? 0.56 : 0.24));
        osc.connect(g); g.connect(sfxBus);
        osc.start(t); osc.stop(t + 0.6);
      });
      return true;
    }

    return false;
  }

  function toggle(force) {
    const next = typeof force === 'boolean' ? force : !enabled;
    if (next) {
      const c = ensureContext();
      if (!c) return false;
      enabled = true;
      syncPowerState();
      // Subtle confirmation chime so user knows sound is live
      setTimeout(() => play('ripple', { step: 2 }), 45);
    } else {
      enabled = false;
      syncPowerState();
    }
    return enabled;
  }

  function enableAmbience(on) {
    wantAmbience = !!on;
    syncPowerState();
  }

  function setRain(on) {
    rainOn = !!on;
    syncPowerState();
  }

  function bindButton(btnEl, opts) {
    if (!btnEl || buttons.has(btnEl)) return;
    if (opts && opts.ambience) wantAmbience = true;
    buttons.add(btnEl);
    btnEl.setAttribute('aria-pressed', String(enabled));
    btnEl.title = '开启克制东方环境拟音（默认静音）';
    btnEl.addEventListener('click', () => toggle());
  }

  document.addEventListener('visibilitychange', syncPowerState);
  window.addEventListener('garden:motionchange', syncPowerState);
  // Observe html.motion-paused class changes for seamless sync with 静/动 button
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(syncPowerState).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  window.GardenAudio = {
    toggle,
    play,
    enableAmbience,
    setRain,
    bindButton,
    sync: syncPowerState,
    state: () => ({
      enabled,
      rainOn,
      ctxState: ctx ? ctx.state : 'idle',
      activeVoices,
      wantAmbience,
    }),
  };
})();
