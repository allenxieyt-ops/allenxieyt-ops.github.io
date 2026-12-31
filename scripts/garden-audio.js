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
  const CYBER_SCALE = [220.0, 261.63, 329.63, 392.0, 493.88, 587.33]; // A3 min9 Neo-Kyoto scale

  function isCyber() {
    return !!(window.GardenTheme && window.GardenTheme.isCyber());
  }

  let ctx = null;
  let master = null;
  let analyser = null;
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
      analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      master.connect(analyser);
      analyser.connect(ctx.destination);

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

      const cyberAmb = isCyber();
      const lowWind = ctx.createBiquadFilter();
      lowWind.type = 'bandpass';
      lowWind.frequency.value = cyberAmb ? 190 : 270;
      lowWind.Q.value = 0.9;

      const pineLeaf = ctx.createBiquadFilter();
      pineLeaf.type = 'bandpass';
      pineLeaf.frequency.value = cyberAmb ? 1180 : 760;
      pineLeaf.Q.value = 1.6;

      const lfo = ctx.createOscillator();
      lfo.type = 'sine';
      lfo.frequency.value = 0.11;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = cyberAmb ? 140 : 180;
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

      const cyberRain = isCyber();
      const eaves = ctx.createBiquadFilter();
      eaves.type = 'bandpass';
      eaves.frequency.value = cyberRain ? 390 : 540;
      eaves.Q.value = 1.1;

      const mist = ctx.createBiquadFilter();
      mist.type = 'bandpass';
      mist.frequency.value = cyberRain ? 2550 : 1650;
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

  function syncThemeTuning() {
    if (!ctx) return;
    const now = ctx.currentTime;
    const cyber = isCyber();
    if (ambNodes) {
      try {
        ambNodes.lowWind.frequency.cancelScheduledValues(now);
        ambNodes.lowWind.frequency.setTargetAtTime(cyber ? 190 : 270, now, 0.35);
        ambNodes.pineLeaf.frequency.cancelScheduledValues(now);
        ambNodes.pineLeaf.frequency.setTargetAtTime(cyber ? 1180 : 760, now, 0.35);
        ambNodes.lfoGain.gain.cancelScheduledValues(now);
        ambNodes.lfoGain.gain.setTargetAtTime(cyber ? 140 : 180, now, 0.35);
      } catch {}
    }
    if (rainNodes) {
      try {
        rainNodes.eaves.frequency.cancelScheduledValues(now);
        rainNodes.eaves.frequency.setTargetAtTime(cyber ? 390 : 540, now, 0.35);
        rainNodes.mist.frequency.cancelScheduledValues(now);
        rainNodes.mist.frequency.setTargetAtTime(cyber ? 2550 : 1650, now, 0.35);
      } catch {}
    }
  }

  function playCyber(cue, o, c, t, jitter) {
    if (cue === 'shishi') {
      // Precision servo latch + charcoal mechanical body tick
      if (!reserveVoice(380)) return false;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      g.connect(sfxBus);

      const servo = c.createOscillator();
      servo.type = 'triangle';
      servo.frequency.setValueAtTime(680 * jitter, t);
      servo.frequency.exponentialRampToValueAtTime(430 * jitter, t + 0.085);
      const gServo = c.createGain();
      gServo.gain.setValueAtTime(0.55, t);
      gServo.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      const body = c.createOscillator();
      body.type = 'sine';
      body.frequency.setValueAtTime(132 * jitter, t);
      body.frequency.exponentialRampToValueAtTime(74, t + 0.06);
      const gBody = c.createGain();
      gBody.gain.setValueAtTime(0.42, t);
      gBody.gain.exponentialRampToValueAtTime(0.001, t + 0.07);

      const click = c.createBufferSource();
      click.buffer = noiseBuf;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2450 * jitter;
      bp.Q.value = 5.5;
      const gClick = c.createGain();
      gClick.gain.setValueAtTime(0.22, t);
      gClick.gain.exponentialRampToValueAtTime(0.001, t + 0.02);

      servo.connect(gServo); gServo.connect(g);
      body.connect(gBody); gBody.connect(g);
      click.connect(bp); bp.connect(gClick); gClick.connect(g);

      servo.start(t); servo.stop(t + 0.34);
      body.start(t); body.stop(t + 0.09);
      click.start(t, Math.random() * 1.2, 0.04);
      return true;
    }

    if (cue === 'drop') {
      if (!reserveVoice(110)) return false;
      const osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(990 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(1480 * jitter, t + 0.038);
      const detune = c.createOscillator();
      detune.type = 'sine';
      detune.frequency.setValueAtTime(994 * jitter, t);
      detune.frequency.exponentialRampToValueAtTime(1488 * jitter, t + 0.038);
      const gDet = c.createGain();
      gDet.gain.setValueAtTime(0.32, t);
      gDet.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.042, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.078);
      osc.connect(g); detune.connect(gDet); gDet.connect(g); g.connect(sfxBus);
      osc.start(t); osc.stop(t + 0.085);
      detune.start(t); detune.stop(t + 0.065);
      return true;
    }

    if (cue === 'paper') {
      // Crisp digital archival scan tick
      if (!reserveVoice(210)) return false;
      const src = c.createBufferSource();
      src.buffer = noiseBuf;
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 1700;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3300 * jitter, t);
      bp.frequency.exponentialRampToValueAtTime(5400 * jitter, t + 0.11);
      bp.Q.value = 2.4;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.052, t + 0.016);
      g.gain.linearRampToValueAtTime(0.028, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(sfxBus);
      src.start(t, Math.random() * 1.4, 0.18);

      const tick = c.createOscillator();
      tick.type = 'triangle';
      tick.frequency.setValueAtTime(2100 * jitter, t);
      tick.frequency.exponentialRampToValueAtTime(1500 * jitter, t + 0.028);
      const gt = c.createGain();
      gt.gain.setValueAtTime(0.018, t);
      gt.gain.exponentialRampToValueAtTime(0.0001, t + 0.032);
      tick.connect(gt); gt.connect(sfxBus);
      tick.start(t); tick.stop(t + 0.04);
      return true;
    }

    if (cue === 'seal') {
      // Deep low-pass synth pluck with restrained sub body
      if (!reserveVoice(160)) return false;
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(98 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(54, t + 0.1);
      const lp = c.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 4.5;
      lp.frequency.setValueAtTime(620, t);
      lp.frequency.exponentialRampToValueAtTime(170, t + 0.11);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(lp); lp.connect(g); g.connect(sfxBus);
      osc.start(t); osc.stop(t + 0.15);

      const sub = c.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(66 * jitter, t);
      sub.frequency.exponentialRampToValueAtTime(46, t + 0.09);
      const gs = c.createGain();
      gs.gain.setValueAtTime(0.05, t);
      gs.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      sub.connect(gs); gs.connect(sfxBus);
      sub.start(t); sub.stop(t + 0.11);
      return true;
    }

    if (cue === 'ripple' || cue === 'chime') {
      // Icy glass harmonic pulse on A3 min9 cyber scale
      if (!reserveVoice(480)) return false;
      const idx = typeof o.step === 'number'
        ? Math.abs(o.step) % CYBER_SCALE.length
        : Math.floor(Math.random() * CYBER_SCALE.length);
      const freq = CYBER_SCALE[idx] * (o.octave || 1);
      const osc = c.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq * jitter, t);
      const glass = c.createOscillator();
      glass.type = 'sine';
      glass.frequency.setValueAtTime(freq * 2.004 * jitter, t);
      const gg = c.createGain();
      gg.gain.setValueAtTime(0.14, t);
      gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);

      osc.connect(g);
      glass.connect(gg); gg.connect(g);
      g.connect(sfxBus);
      osc.start(t); osc.stop(t + 0.44);
      glass.start(t); glass.stop(t + 0.25);
      return true;
    }

    if (cue === 'bird') {
      // Crisp two-pulse micro-tuned signal chirp
      if (!reserveVoice(240)) return false;
      [0, 0.075].forEach((offset, k) => {
        const osc = c.createOscillator();
        osc.type = 'triangle';
        const base = (1880 + k * 190) * jitter;
        osc.frequency.setValueAtTime(base, t + offset);
        osc.frequency.exponentialRampToValueAtTime(base * 1.16, t + offset + 0.026);
        osc.frequency.exponentialRampToValueAtTime(base * 1.03, t + offset + 0.055);
        const sine = c.createOscillator();
        sine.type = 'sine';
        sine.frequency.setValueAtTime(base * 1.006, t + offset);
        const gs = c.createGain();
        gs.gain.setValueAtTime(0.32, t + offset);
        gs.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.058);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t + offset);
        g.gain.linearRampToValueAtTime(0.022, t + offset + 0.009);
        g.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.062);
        osc.connect(g); sine.connect(gs); gs.connect(g); g.connect(sfxBus);
        osc.start(t + offset); osc.stop(t + offset + 0.07);
        sine.start(t + offset); sine.stop(t + offset + 0.065);
      });
      return true;
    }

    if (cue === 'bell') {
      // Cold glass discovery chime tuned to A3 min9
      if (!reserveVoice(620)) return false;
      const base = (o.step === 2 ? CYBER_SCALE[5] : o.step === 1 ? CYBER_SCALE[4] : CYBER_SCALE[3]) * jitter;
      [1, 2.004, 3.01].forEach((ratio, idx) => {
        const osc = c.createOscillator();
        osc.type = idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(base * ratio, t);
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(idx === 0 ? 0.058 : idx === 1 ? 0.018 : 0.008, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + (idx === 0 ? 0.54 : idx === 1 ? 0.24 : 0.16));
        osc.connect(g); g.connect(sfxBus);
        osc.start(t); osc.stop(t + 0.58);
      });
      return true;
    }

    return false;
  }

  function play(cue, opts) {
    const o = opts || {};
    const minGap = cue === 'drop' ? 320 : cue === 'shishi' ? 1200 : 75;
    if (!canTrigger(cue, minGap)) return false;
    const c = ensureContext();
    if (!c || c.state !== 'running') return false;
    const t = c.currentTime;
    const jitter = 0.965 + Math.random() * 0.07;

    if (isCyber()) return playCyber(cue, o, c, t, jitter);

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
  window.addEventListener('garden:theme', syncThemeTuning);
  // Observe html.motion-paused class changes for seamless sync with 静/动 button
  if (typeof MutationObserver !== 'undefined') {
    new MutationObserver(syncPowerState).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
  }

  function getAnalyser() {
    return analyser;
  }

  function getBus(createIfMissing) {
    if (!ctx && createIfMissing) ensureContext();
    if (!ctx || !master) return null;
    if (ctx.state === 'suspended' && enabled && !isPaused()) {
      ctx.resume().catch(() => {});
    }
    return { ctx, master, sfxBus, analyser };
  }

  window.GardenAudio = {
    toggle,
    play,
    enableAmbience,
    setRain,
    bindButton,
    getAnalyser,
    getBus,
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
