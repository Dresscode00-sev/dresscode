import { dressSVG, photoHTML } from './art.js';
import { mountRequest } from './request.js';

// عارض الفستان: زوم بالعجلة أو بصباعين، سحب، وعدسة تكبير.
// لو الفستان ليه صور حقيقية، الزوم بيفتح النسخة الأصلية بجودتها الكاملة.
const $ = (s, r = document) => r.querySelector(s);
const MIN = 1, MAX = 6;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let dlg, stage, img, lens, label;
let z = 1, tx = 0, ty = 0, lensOn = false;
let current = null, shot = 0, opener = null;
const pointers = new Map();
let pinch = null, drag = null;

function apply() {
  const r = stage.getBoundingClientRect();
  const maxX = 0, minX = r.width - r.width * z;
  const maxY = 0, minY = r.height - r.height * z;
  tx = Math.min(maxX, Math.max(minX, tx));
  ty = Math.min(maxY, Math.max(minY, ty));
  img.style.transform = `translate(${tx}px,${ty}px) scale(${z})`;
  label.textContent = `${Math.round(z * 10) / 10}×`;
  stage.classList.toggle('is-zoomed', z > 1.01);
}

function zoomAt(nz, cx, cy) {
  nz = Math.min(MAX, Math.max(MIN, nz));
  // نخلي النقطة اللي تحت الماوس ثابتة وإحنا بنكبّر
  tx = cx - (cx - tx) * (nz / z);
  ty = cy - (cy - ty) * (nz / z);
  z = nz;
  apply();
}

function reset() { z = 1; tx = 0; ty = 0; apply(); }

function local(e) { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

function fullHTML(d, i) {
  const alt = `فستان ${d.name} ${d.code}`;
  if (d.photos?.length) {
    const p = d.photos[i] || d.photos[0];
    return photoHTML({ src: p.full || p.src, w: p.w, h: p.h }, { alt, eager: true });
  }
  return dressSVG(d.art, { label: alt, fit: 'meet' });
}

function setShot(i) {
  shot = i;
  img.innerHTML = fullHTML(current, i);
  lens.innerHTML = `<div>${fullHTML(current, i)}</div>`;
  [...$('#viewer-thumbs').children].forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
  reset();
}

function updateLens(e) {
  if (!lensOn) return;
  const p = local(e);
  const r = stage.getBoundingClientRect();
  const k = 3;
  lens.style.left = `${p.x - 90}px`;
  lens.style.top = `${p.y - 90}px`;
  const inner = lens.firstElementChild;
  inner.style.width = `${r.width}px`;
  inner.style.height = `${r.height}px`;
  const ix = (p.x - tx) / z, iy = (p.y - ty) / z;
  inner.style.transform = `translate(${90 - ix * z * k}px,${90 - iy * z * k}px) scale(${z * k})`;
}

export function initViewer() {
  dlg = $('#viewer'); stage = $('#stage'); img = $('#stage-img'); lens = $('#lens'); label = $('#z-label');

  stage.addEventListener('wheel', (e) => {
    e.preventDefault();
    const p = local(e);
    zoomAt(z * (e.deltaY < 0 ? 1.18 : 1 / 1.18), p.x, p.y);
    updateLens(e);
  }, { passive: false });

  stage.addEventListener('dblclick', (e) => { const p = local(e); z > 1.01 ? reset() : zoomAt(2.5, p.x, p.y); });

  stage.addEventListener('pointerdown', (e) => {
    stage.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z };
      drag = null;
    } else if (z > 1.01) {
      drag = { x: e.clientX - tx, y: e.clientY - ty };
      stage.classList.add('is-drag');
    }
  });
  stage.addEventListener('pointermove', (e) => {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, local(e));
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      img.style.transition = 'none';
      zoomAt(pinch.z * (d / pinch.d), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (drag) {
      img.style.transition = 'none';
      tx = e.clientX - drag.x; ty = e.clientY - drag.y; apply();
    }
    updateLens(e);
  });
  const end = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!pointers.size) { drag = null; stage.classList.remove('is-drag'); img.style.transition = ''; }
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('pointerleave', () => { if (lensOn) lens.classList.remove('is-on'); });
  stage.addEventListener('pointerenter', () => { if (lensOn) lens.classList.add('is-on'); });

  const center = () => { const r = stage.getBoundingClientRect(); return [r.width / 2, r.height / 2]; };
  $('#z-in').addEventListener('click', () => zoomAt(z * 1.5, ...center()));
  $('#z-out').addEventListener('click', () => zoomAt(z / 1.5, ...center()));
  $('#z-lens').addEventListener('click', (e) => {
    lensOn = !lensOn;
    e.currentTarget.setAttribute('aria-pressed', String(lensOn));
    lens.classList.toggle('is-on', lensOn);
  });

  addEventListener('keydown', (e) => {
    if (!dlg.open) return;
    if (e.key === '+' || e.key === '=') zoomAt(z * 1.4, ...center());
    if (e.key === '-') zoomAt(z / 1.4, ...center());
    if (e.key === '0') reset();
  });

  $('#viewer-avail').addEventListener('click', (e) => {
    const mv = e.target.closest('[data-mv]');
    if (mv) { const d = new Date(calM[0], calM[1] + Number(mv.dataset.mv), 1); calM = [d.getFullYear(), d.getMonth()]; renderCal(); return; }
    const b = e.target.closest('[data-day]');
    if (b && !b.disabled) pickDay(b.dataset.day);
  });
  $('#viewer-state').addEventListener('click', (e) => { const b = e.target.closest('[data-day]'); if (b) pickDay(b.dataset.day); });
  $('#viewer-x').addEventListener('click', close);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
  dlg.addEventListener('close', () => opener?.focus());
  addEventListener('resize', () => dlg.open && apply());
}

const canVT = () => !!document.startViewTransition && !document.hidden && !reduced();

function close() {
  if (canVT()) {
    const vt = document.startViewTransition(() => dlg.close());
    vt.ready.catch(() => {}); vt.finished.catch(() => {});
  } else dlg.close();
}

// ---------- الأيام المتاحة ----------
// الفستان بيتأجر لأكتر من عروسة: الأيام اللي عليها حجز بس هي اللي بتتقفل، وأي يوم تاني متاح.
let ctx = null, calM = null;
const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const plus = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return isoOf(d); };
const todayIso = () => isoOf(new Date());

// أقرب يوم فاضي قبل اليوم المطلوب وبعده (لو المناسبة ممكن تتحرك)
function nearest(day) {
  let before = null, after = null;
  for (let i = 1; i <= 120 && !after; i++) { const x = plus(day, i); if (ctx.isFree(current, x)) after = x; }
  for (let i = 1; i <= 120 && !before; i++) { const x = plus(day, -i); if (x < todayIso()) break; if (ctx.isFree(current, x)) before = x; }
  return [before, after].filter(Boolean);
}

function renderCal() {
  const [y, m] = calM;
  const first = new Date(y, m, 1);
  const lead = (first.getDay() + 1) % 7; // الأسبوع بيبدأ السبت
  const days = new Date(y, m + 1, 0).getDate();
  const now = new Date(), t0 = todayIso();
  const canPrev = y > now.getFullYear() || m > now.getMonth();
  const canNext = (y - now.getFullYear()) * 12 + (m - now.getMonth()) < 11;
  let cells = '<span></span>'.repeat(lead), busyN = 0;
  for (let i = 1; i <= days; i++) {
    const s = isoOf(new Date(y, m, i)), past = s < t0, busy = !past && !ctx.isFree(current, s);
    if (busy) busyN++;
    const cls = past ? 'is-past' : busy ? 'is-busy' : 'is-free';
    cells += `<button type="button" class="av__d ${cls}${s === ctx.date ? ' is-sel' : ''}${s === t0 ? ' is-today' : ''}" data-day="${s}"${past || busy ? ' disabled' : ''} aria-label="${ctx.fmtDay(s)}: ${past ? 'فات' : busy ? 'محجوز' : 'متاح'}">${i.toLocaleString('ar-EG')}</button>`;
  }
  const month = new Intl.DateTimeFormat('ar-EG', { month: 'long', year: 'numeric' }).format(first);
  $('#viewer-avail').innerHTML = `
    <div class="av__head"><b>${esc(ctx.t('viewer.availTitle') || 'الأيام المتاحة')}</b>
      <span class="av__nav"><button type="button" data-mv="-1" aria-label="الشهر اللي فات"${canPrev ? '' : ' disabled'}>›</button><span>${month}</span><button type="button" data-mv="1" aria-label="الشهر الجاي"${canNext ? '' : ' disabled'}>‹</button></span></div>
    <div class="av__wk">${['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'].map((x) => `<span>${x}</span>`).join('')}</div>
    <div class="av__grid">${cells}</div>
    <p class="av__hint"><i class="av__k av__k--free"></i>متاح <i class="av__k av__k--busy"></i>محجوز · ${esc(ctx.t('viewer.availHint') || 'الفستان بيتأجر لأكتر من عروسة، والأيام المحجوزة بس هي اللي مقفولة. دوسي على يوم مناسبتك.')}</p>`;
}

function refresh() {
  const d = current, date = ctx.date;
  const free = ctx.isFree(d, date);
  const st = $('#viewer-state');
  if (!date) st.innerHTML = '';
  else if (free) st.innerHTML = `<span class="vs vs--ok">متاح يوم ${esc(ctx.fmtDay(date))}</span>`;
  else {
    const alt = nearest(date);
    st.innerHTML = `<span class="vs vs--no">محجوز يوم ${esc(ctx.fmtDay(date))}</span>` +
      (alt.length ? `<span class="vs__alt">أقرب يوم فاضي: ${alt.map((x) => `<button type="button" class="vs__chip" data-day="${x}">${esc(ctx.fmtDay(x))}</button>`).join('')}</span>` : '');
  }
  const msg = `أهلًا، عايزة أسأل على فستان ${d.code}` + (date ? ` ليوم ${ctx.fmtDay(date)}` : '');
  const ask = $('#viewer-ask');
  // المكتوب نفسه، مش ask.href: ده بيرجع لينك الصفحة كامل، فدايماً بيبدأ بـ https
  const wa = ctx.waLink(msg); ask.setAttribute('href', wa);
  if (wa.startsWith('https')) { ask.target = '_blank'; ask.rel = 'noopener'; } else { ask.removeAttribute('target'); }
  ask.querySelector('span').textContent = free || !date ? ctx.t('dresses.ask') : ctx.t('dresses.askOther');
  mountRequest($('#viewer-req'), { dress: d, date, day: date ? ctx.fmtDay(date) : '', free });
  renderCal();
}

function pickDay(day) {
  ctx.date = day;
  const [y, m] = day.split('-').map(Number); calM = [y, m - 1];
  ctx.onPick?.(day);
  refresh();
}

export function openViewer(d, from, opts) {
  const { date } = opts;
  current = d; opener = from;
  ctx = { ...opts };
  const base = date ? new Date(date + 'T12:00:00') : new Date();
  calM = [base.getFullYear(), base.getMonth()];
  const tint = d.art?.tint || '#F6DDE3';
  stage.style.setProperty('--tint', tint);
  lens.style.setProperty('--tint', tint);
  $('#viewer-type').textContent = `${d.type}${d.forSale ? ' · إيجار أو بيع' : ''}`;
  $('#viewer-title').textContent = `${d.name} · ${d.code}`;
  $('#viewer-dl').innerHTML = [
    ['المقاسات', d.sizes.join('، ')],
    ['اللون', d.color],
  ].map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');

  const shots = d.photos?.length ? d.photos : [null];
  $('#viewer-thumbs').innerHTML = shots.length > 1
    ? shots.map((p, i) => `<button type="button" aria-label="صورة ${i + 1}">${photoHTML(p, { alt: '' , sizes: '64px' })}</button>`).join('')
    : '';
  [...$('#viewer-thumbs').children].forEach((b, i) => b.addEventListener('click', () => setShot(i)));

  $('#viewer-req').innerHTML = '';
  refresh();
  const ask = $('#viewer-ask');
  ask.onclick = () => { if (!ask.getAttribute('href').startsWith('https')) close(); };

  const show = () => { dlg.showModal(); setShot(0); };
  if (canVT()) {
    from.style.viewTransitionName = 'dress';
    const vt = document.startViewTransition(() => { from.style.viewTransitionName = ''; stage.style.viewTransitionName = 'dress'; show(); });
    vt.ready.catch(() => {});
    vt.finished.catch(() => {}).finally(() => { stage.style.viewTransitionName = ''; from.style.viewTransitionName = ''; });
  } else show();
}
