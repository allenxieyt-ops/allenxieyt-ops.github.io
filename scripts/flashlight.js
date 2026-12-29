/**
 * Gradient Border Flashlight
 * Adapted from MengTo/Skills: agent-skills/web-design/gradient-border-flashlight
 * Uses a single document pointer light and unclamped local coordinates so
 * adjoining card borders across gutters illuminate together.
 */
(function () {
  const RADIUS = 265;
  const capable = window.matchMedia('(hover: hover) and (pointer: fine) and (forced-colors: none)');
  document.documentElement.style.setProperty('--flashlight-radius', RADIUS + 'px');

  let cards = [];
  const visible = new Set();
  let point = null;
  let frame = 0;
  let hasLitCard = false;

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          visible.add(entry.target);
        } else {
          visible.delete(entry.target);
          entry.target.classList.remove('near');
        }
      }
      if (point || hasLitCard) schedule();
    },
    { threshold: 0.01 }
  );

  const resizeObserver = new ResizeObserver(() => {
    if (point || hasLitCard) schedule();
  });

  function schedule() {
    if (!point && !hasLitCard) return;
    if (!frame) frame = requestAnimationFrame(paint);
  }

  function paint() {
    frame = 0;
    const paused = document.documentElement.classList.contains('motion-paused');
    const dialogOpen = !!document.querySelector('dialog[open]');

    if (!point || !capable.matches || paused || dialogOpen) {
      if (hasLitCard) {
        for (const card of cards) card.classList.remove('near');
        hasLitCard = false;
      }
      return;
    }

    // Read every card rect before writing styles to prevent layout thrashing
    const readings = [...visible].map((card) => [card, card.getBoundingClientRect()]);
    let anyLit = false;

    for (const [card, rect] of readings) {
      const x = point.x - rect.left;
      const y = point.y - rect.top;
      const dx = Math.max(0, -x, x - rect.width);
      const dy = Math.max(0, -y, y - rect.height);
      const near = Math.hypot(dx, dy) < RADIUS;

      if (near) {
        anyLit = true;
        // Unclamped coordinates allow neighboring cards across gutters to pick up the shared light
        card.style.setProperty('--x', x.toFixed(1) + 'px');
        card.style.setProperty('--y', y.toFixed(1) + 'px');
      }
      card.classList.toggle('near', near);
    }
    hasLitCard = anyLit;
  }

  function clear() {
    point = null;
    schedule();
  }

  function refresh() {
    for (const old of cards) {
      observer.unobserve(old);
      resizeObserver.unobserve(old);
    }
    visible.clear();
    cards = [...document.querySelectorAll('.flashlight-card')];
    for (const card of cards) {
      observer.observe(card);
      resizeObserver.observe(card);
    }
    schedule();
  }

  document.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'touch' || !capable.matches) {
        if (point) clear();
        return;
      }
      point = { x: e.clientX, y: e.clientY };
      schedule();
    },
    { passive: true }
  );

  document.addEventListener('scroll', schedule, { capture: true, passive: true });
  document.documentElement.addEventListener('pointerleave', clear);
  document.addEventListener('pointercancel', clear);
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear();
  });
  capable.addEventListener('change', clear);

  window.GardenFlashlight = { refresh, clear };
})();
