// كل الأنيميشن بتاع الموقع. كله بيقف لو الزبونة مشغّلة "تقليل الحركة" في جهازها.
const motionQ = matchMedia('(prefers-reduced-motion: reduce)');
const reduced = () => motionQ.matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function splitWords(el) {
  if (!el) return;
  const words = el.textContent.trim().split(/\s+/);
  el.textContent = '';
  words.forEach((w, i) => {
    const s = document.createElement('span');
    s.className = 'w' + (words.length > 2 && i === 1 ? ' w--gold' : '');
    s.style.transitionDelay = `${0.15 + i * 0.13}s`;
    s.textContent = w;
    el.append(s);
    if (i < words.length - 1) el.append(' ');
  });
}

export function observeReveals() {
  const items = $$('.reveal:not(.is-in)');
  if (reduced() || !('IntersectionObserver' in window)) { items.forEach((x) => x.classList.add('is-in')); return; }
  const groups = new Map();
  items.forEach((el) => {
    if (el.style.getPropertyValue('--d')) return;
    const n = groups.get(el.parentElement) || 0;
    el.style.setProperty('--d', `${n * 0.09}s`);
    groups.set(el.parentElement, n + 1);
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
  }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
  items.forEach((x) => io.observe(x));
}

export function countUp(el, to) {
  if (!el) return;
  const from = Number(el.dataset.n || 0);
  el.dataset.n = to;
  if (reduced() || from === to) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 900;
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - p, 3);
    el.textContent = Math.round(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

export function popCards(cards) {
  if (reduced()) return;
  cards.forEach((c, i) => setTimeout(() => c.classList.add('is-pop'), 300 + i * 90));
}

// ---------- الستارة في أول فتحة ----------
function intro(settings) {
  const el = $('#intro');
  const title = $('.hero__title');
  const done = () => {
    document.body.classList.remove('is-loading');
    requestAnimationFrame(() => title?.classList.add('is-in'));
  };
  const seen = sessionStorage.getItem('dc-intro');
  if (!el || reduced() || !settings.introCurtain || seen) { el?.classList.add('is-gone'); done(); return; }
  sessionStorage.setItem('dc-intro', '1');
  setTimeout(() => el.classList.add('is-open'), 1500);
  setTimeout(done, 2000);
  setTimeout(() => el.classList.add('is-gone'), 3300);
}

// ---------- الهيدر واللينك الحالي ----------
function nav() {
  const navEl = $('#nav');
  const wa = $('.wa-float');
  const links = $$('.nav__links a');
  const sections = $$('main > section');
  let waShown = false;
  const onScroll = () => {
    const y = scrollY;
    navEl.classList.toggle('is-stuck', y > 24);
    if (y > 360) waShown = true;
    wa.classList.toggle('is-in', waShown);
    const mid = innerHeight / 2;
    const cur = sections.find((s) => { if (s.hidden) return false; const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom > mid; });
    links.forEach((a) => a.classList.toggle('is-active', !!cur && a.getAttribute('href') === '#' + cur.id));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  setTimeout(() => { waShown = true; wa.classList.add('is-in'); }, 4000);
}

// ---------- بارالاكس والخيط الدهبي ----------
function scrollFx() {
  const arch = $('.arch');
  const lace = $('.lace-bg');
  const path = $('#thread-path');
  const how = $('#how');
  if (path) {
    const len = path.getTotalLength();
    path.parentElement.style.setProperty('--len', len);
  }
  let ticking = false;
  const frame = () => {
    ticking = false;
    const vh = innerHeight;
    if (arch) arch.style.setProperty('--py', `${Math.min(scrollY, vh) * 0.12}px`);
    if (lace) {
      const r = lace.parentElement.getBoundingClientRect();
      lace.style.setProperty('--py', `${(r.top - vh / 2) * -0.18}px`);
    }
    if (path && how) {
      const r = how.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (vh * 0.85 - r.top) / (r.height * 0.7)));
      path.parentElement.style.setProperty('--p', p.toFixed(3));
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }, { passive: true });
  addEventListener('resize', frame);
  frame();
}

// ---------- الكيرسر الدهبي ----------
function cursor() {
  const c = $('.cursor');
  const dot = $('.cursor__dot');
  const ring = $('.cursor__ring');
  document.documentElement.classList.add('has-cursor');
  let x = -100, y = -100, rx = -100, ry = -100;
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    dot.style.transform = `translate3d(${x}px,${y}px,0)`;
    const t = e.target;
    c.classList.toggle('is-zoom', !!t.closest?.('.viewer__stage, .card__media'));
    c.classList.toggle('is-hover', !!t.closest?.('a, button, select, input, label'));
  }, { passive: true });
  const loop = () => {
    rx += (x - rx) * 0.18; ry += (y - ry) * 0.18;
    ring.style.transform = `translate3d(${rx}px,${ry}px,0)`;
    requestAnimationFrame(loop);
  };
  loop();
}

// ---------- أزرار مغناطيسية ----------
function magnetic() {
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = e.target.closest?.('.magnetic');
    $$('.magnetic.is-pull').forEach((m) => { if (m !== b) { m.classList.remove('is-pull'); m.style.transform = ''; } });
    if (!b) return;
    const r = b.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    b.classList.add('is-pull');
    b.style.transform = `translate(${dx * 0.25}px, ${dy * 0.35}px)`;
  }, { passive: true });
}

// ---------- كروت بتميل مع الماوس ----------
function tilt() {
  const grid = $('#grid');
  grid.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const m = e.target.closest('.tilt');
    if (!m) return;
    const r = m.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    m.style.setProperty('--ry', `${px * 10}deg`);
    m.style.setProperty('--rx', `${py * -8}deg`);
  });
  grid.addEventListener('pointerout', (e) => {
    const m = e.target.closest('.tilt');
    if (m && !m.contains(e.relatedTarget)) { m.style.setProperty('--rx', '0deg'); m.style.setProperty('--ry', '0deg'); }
  });
}

// ---------- لمعة دهب وورد بيطير في الواجهة ----------
function sparkles() {
  const cv = $('#sparkles');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const hero = cv.parentElement;
  let w = 0, h = 0, dpr = 1, parts = [], running = true, mx = -999, my = -999;
  const golds = ['#E3BE73', '#F0D49B', '#D9B26A'];
  const petals = ['#F4C0D1', '#F6DDE3', '#ED93B1'];
  const make = (fresh) => {
    const petal = Math.random() < 0.3;
    return {
      x: Math.random() * w, y: fresh ? Math.random() * h : -20,
      r: petal ? 5 + Math.random() * 5 : 0.8 + Math.random() * 2,
      vx: (Math.random() - 0.5) * 0.25, vy: 0.15 + Math.random() * 0.45,
      a: Math.random() * Math.PI * 2, va: (Math.random() - 0.5) * 0.03,
      tw: Math.random() * Math.PI * 2, petal,
      c: petal ? petals[(Math.random() * 3) | 0] : golds[(Math.random() * 3) | 0]
    };
  };
  const size = () => {
    dpr = Math.min(2, devicePixelRatio || 1);
    w = hero.clientWidth; h = hero.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(90, (w * h) / 16000));
    parts = Array.from({ length: n }, () => make(true));
  };
  hero.addEventListener('pointermove', (e) => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
  hero.addEventListener('pointerleave', () => { mx = my = -999; });
  let looping = false;
  const start = () => { if (!looping && running) { looping = true; requestAnimationFrame(draw); } };
  const draw = () => {
    if (!running) { looping = false; return; }
    ctx.clearRect(0, 0, w, h);
    for (const p of parts) {
      const dx = p.x - mx, dy = p.y - my, d2 = dx * dx + dy * dy;
      if (d2 < 14000) { const f = (14000 - d2) / 14000; p.x += (dx / Math.sqrt(d2 + 1)) * f * 3; p.y += (dy / Math.sqrt(d2 + 1)) * f * 3; }
      p.x += p.vx + Math.sin(p.tw) * 0.3; p.y += p.vy; p.a += p.va; p.tw += 0.02;
      if (p.y > h + 20 || p.x < -30 || p.x > w + 30) Object.assign(p, make(false));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.a);
      if (p.petal) {
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = 0.45 + Math.sin(p.tw * 3) * 0.4;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.moveTo(0, -p.r * 2); ctx.lineTo(p.r * 0.5, 0); ctx.lineTo(0, p.r * 2); ctx.lineTo(-p.r * 0.5, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    requestAnimationFrame(draw);
  };
  size();
  addEventListener('resize', size);
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; running = visible && !document.hidden; start(); }).observe(hero);
  document.addEventListener('visibilitychange', () => { running = visible && !document.hidden; start(); });
  start();
}

export function initEffects(settings = {}) {
  intro(settings);
  nav();
  if (reduced()) return;
  scrollFx();
  tilt();
  magnetic();
  if (settings.sparkles !== false) sparkles();
  if (settings.customCursor !== false && matchMedia('(hover: hover) and (pointer: fine)').matches) cursor();
}
