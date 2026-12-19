import { dressSVG, photoHTML } from './art.js';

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

export function openViewer(d, from, { date, fmtDay, isFree, waLink, t }) {
  current = d; opener = from;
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

  const free = isFree(d, date);
  const st = $('#viewer-state');
  st.textContent = date ? (free ? `متاح يوم ${fmtDay(date)}` : `محجوز يوم ${fmtDay(date)}، اسألي على تاريخ تاني`) : '';
  st.style.color = free ? '#1E6B45' : '#8A5A0B';

  const msg = `أهلًا، عايزة أسأل على فستان ${d.code}` + (date ? ` ليوم ${fmtDay(date)}` : '');
  const ask = $('#viewer-ask');
  ask.href = waLink(msg);
  if (ask.href.startsWith('https')) { ask.target = '_blank'; ask.rel = 'noopener'; } else { ask.removeAttribute('target'); }
  ask.querySelector('span').textContent = free || !date ? t('dresses.ask') : t('dresses.askOther');
  ask.onclick = () => { if (!ask.href.startsWith('https')) close(); };

  const show = () => { dlg.showModal(); setShot(0); };
  if (canVT()) {
    from.style.viewTransitionName = 'dress';
    const vt = document.startViewTransition(() => { from.style.viewTransitionName = ''; stage.style.viewTransitionName = 'dress'; show(); });
    vt.ready.catch(() => {});
    vt.finished.catch(() => {}).finally(() => { stage.style.viewTransitionName = ''; from.style.viewTransitionName = ''; });
  } else show();
}
