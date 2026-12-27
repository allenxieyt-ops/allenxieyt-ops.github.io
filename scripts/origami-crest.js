/**
 * Folded-Washi Origami Crest with Exact Crease-Hinge Rotation
 * Adapted from MengTo/Skills: agent-skills/web-design/fold-origami-lettering
 *
 * Implements genuine 3D Rodrigues crease-hinge math around exact rest-pose crease
 * endpoints (preserving edge length through every fold angle), projected cleanly onto
 * crisp SVG polygons with charcoal front, warm washi reverse, and vermilion accent wing.
 * Zero dependencies, file:// safe, 0 rAF frames when idle, static under reduced-motion.
 */
(function () {
  'use strict';

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function isMotionBlocked() {
    return reducedMotion.matches || document.documentElement.classList.contains('motion-paused');
  }

  /* Exact Rodrigues rotation of 3D point p around the line segment a -> b by angle rad */
  function rotateAroundCrease(p, a, b, rad) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const len = Math.hypot(ux, uy, uz) || 1;
    const ax = ux / len, ay = uy / len, az = uz / len;
    const px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
    const c = Math.cos(rad), s = Math.sin(rad), ic = 1 - c;
    const dot = ax * px + ay * py + az * pz;
    const cx = ay * pz - az * py;
    const cy = az * px - ax * pz;
    const cz = ax * py - ay * px;
    return [
      a[0] + px * c + cx * s + ax * dot * ic,
      a[1] + py * c + cy * s + ay * dot * ic,
      a[2] + pz * c + cz * s + az * dot * ic,
    ];
  }

  function faceNormalZ(p0, p1, p2) {
    const ux = p1[0] - p0[0], uy = p1[1] - p0[1];
    const vx = p2[0] - p0[0], vy = p2[1] - p0[1];
    return ux * vy - uy * vx;
  }

  function project(pt) {
    const d = 160;
    const scale = d / (d - pt[2]);
    return [34 + (pt[0] - 34) * scale, 18 + (pt[1] - 18) * scale];
  }

  function toPointsAttr(verts) {
    return verts
      .map((v) => {
        const [x, y] = project(v);
        return `${x.toFixed(2)},${y.toFixed(2)}`;
      })
      .join(' ');
  }

  function mountCrest(el) {
    if (!el || el.dataset.origamiMounted) return;
    el.dataset.origamiMounted = '1';
    const isLight = el.dataset.origamiTone === 'paper';
    const tagText = el.dataset.origamiTag || '42° FOLD';

    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 68 36');
    svg.setAttribute('width', '54');
    svg.setAttribute('height', '28');
    svg.setAttribute('aria-hidden', 'true');

    // Static charcoal folded architectural gable strip (open counter preserved)
    const baseFront = document.createElementNS(ns, 'polygon');
    const baseRight = document.createElementNS(ns, 'polygon');
    const foldWing = document.createElementNS(ns, 'polygon');
    const creaseLine = document.createElementNS(ns, 'line');
    const counterCut = document.createElementNS(ns, 'polygon');

    const colFront = isLight ? '#223127' : '#d8decb';
    const colShade = isLight ? '#384c3e' : '#8b9987';
    const colAccentFront = '#c45134'; // Kyoto vermilion accent facet
    const colAccentBack = isLight ? '#e9dfca' : '#ebd39c'; // Warm washi reverse
    const colCrease = isLight ? 'rgba(242,240,230,0.65)' : 'rgba(15,24,18,0.58)';

    // Fixed left architectural stem & ridge
    baseFront.setAttribute('points', '6,30 18,8 30,8 22,30');
    baseFront.setAttribute('fill', colFront);

    // Fixed right structural counter-fold
    baseRight.setAttribute('points', '30,8 44,8 50,30 34,30');
    baseRight.setAttribute('fill', colShade);

    // Open interior architectural counter diamond (background breathes through)
    counterCut.setAttribute('points', '24,22 30,14 35,22 29,26');
    counterCut.setAttribute('fill', isLight ? '#f4f0e4' : '#131f18');

    // Hinged vermilion origami wing (exact crease line from A=(44,8,0) to B=(50,30,0))
    const creaseA = [44, 8, 0];
    const creaseB = [50, 30, 0];
    const wingRest = [
      [44, 8, 0],
      [62, 12, 0],
      [58, 28, 0],
      [50, 30, 0],
    ];

    creaseLine.setAttribute('x1', '44');
    creaseLine.setAttribute('y1', '8');
    creaseLine.setAttribute('x2', '50');
    creaseLine.setAttribute('y2', '30');
    creaseLine.setAttribute('stroke', colCrease);
    creaseLine.setAttribute('stroke-width', '0.9');

    svg.append(baseFront, baseRight, counterCut, foldWing, creaseLine);
    el.innerHTML = '';
    el.appendChild(svg);
    if (tagText) {
      const span = document.createElement('span');
      span.className = 'origami-crest-tag';
      span.textContent = tagText;
      el.appendChild(span);
    }

    let angle = 0.42; // Rest 24 deg lift
    let targetAngle = 0.42;
    let pulseStart = -1;
    let rafId = 0;

    function renderFold(rad) {
      const posed = wingRest.map((v) => rotateAroundCrease(v, creaseA, creaseB, rad));
      foldWing.setAttribute('points', toPointsAttr(posed));
      // Flip face tone cleanly if crease passes 90 deg (front vs warm reverse paper stock)
      const nz = faceNormalZ(posed[0], posed[1], posed[2]);
      const front = nz >= 0;
      const shadeMix = Math.min(1, Math.abs(Math.sin(rad)) * 0.35);
      if (front) {
        foldWing.setAttribute('fill', colAccentFront);
        foldWing.setAttribute('fill-opacity', (1 - shadeMix * 0.18).toFixed(2));
      } else {
        foldWing.setAttribute('fill', colAccentBack);
        foldWing.setAttribute('fill-opacity', '0.95');
      }
    }

    function tick(now) {
      rafId = 0;
      if (isMotionBlocked()) {
        angle = 0.42;
        pulseStart = -1;
        renderFold(angle);
        return;
      }
      if (pulseStart >= 0) {
        const u = Math.min(1, (now - pulseStart) / 1450);
        // Smooth full origami crease turn (24 deg -> 132 deg -> 24 deg)
        const lift = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
        angle = 0.42 + lift * 1.88;
        renderFold(angle);
        if (u < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          pulseStart = -1;
          angle = targetAngle;
          renderFold(angle);
        }
        return;
      }
      const diff = targetAngle - angle;
      if (Math.abs(diff) > 0.004) {
        angle += diff * 0.16;
        renderFold(angle);
        rafId = requestAnimationFrame(tick);
      } else {
        angle = targetAngle;
        renderFold(angle);
      }
    }

    function schedule() {
      if (!rafId) rafId = requestAnimationFrame(tick);
    }

    el.addEventListener('pointerenter', () => {
      if (isMotionBlocked()) return;
      targetAngle = 1.28; // Open wing crisp fold on hover
      schedule();
    });
    el.addEventListener('pointerleave', () => {
      targetAngle = 0.42;
      schedule();
    });
    el.addEventListener('click', () => {
      if (isMotionBlocked()) return;
      pulseStart = performance.now();
      window.GardenAudio?.play?.('paper');
      schedule();
    });

    reducedMotion.addEventListener('change', () => {
      pulseStart = -1;
      angle = 0.42;
      renderFold(angle);
    });

    renderFold(angle);
  }

  function init() {
    document.querySelectorAll('[data-origami-crest]').forEach(mountCrest);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  window.GardenOrigamiCrest = { init, mountCrest };
})();
