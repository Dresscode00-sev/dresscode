import { dressSVG, photoHTML } from './art.js';
import { initEffects, observeReveals, splitWords, countUp, popCards } from './effects.js';
import { initViewer, openViewer } from './viewer.js';
import { initRequest } from './request.js';
import { fancySelect } from './select.js';

// كل محتوى الموقع جاي من ملفين بيانات. البرنامج هو اللي بيكتبهم،
// فأي تعديل في البرنامج بيظهر هنا من غير ما حد يلمس الكود.
const DATA_BASE = 'data/';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const canTransition = () => !!document.startViewTransition && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches;
export const esc =(s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const state = { site: null, dresses: [], type: '', size: '', date: '' };
const fancy = [];

async function load(name) {
  const res = await fetch(DATA_BASE + name + '?v=' + Date.now(), { cache: 'no-store' });
  if (!res.ok) throw new Error(name + ' ' + res.status);
  return res.json();
}

// الموبايل والكمبيوتر ليهم إعدادات منفصلة: أي حاجة متحددة للجهاز بتكسب على العامة.
const mobileQ = matchMedia('(max-width: 760px)');
const device = () => (mobileQ.matches ? 'mobile' : 'desktop');
const dev = () => state.site.devices?.[device()] || {};

// كلام جديد اتضاف بعد ما الموقع اتعمل: لو البرنامج لسه منشرهوش، الموقع بيستخدم ده
const FALLBACK = {
  'nav.tiktok': 'تابعينا على تيك توك',
  'viewer.availTitle': 'الأيام المتاحة',
  'viewer.availHint': 'الفستان بيتأجر لأكتر من عروسة، والأيام المحجوزة بس هي اللي مقفولة. دوسي على يوم مناسبتك.',
};
function t(key) { return dev().texts?.[key] ?? state.site.texts[key] ?? FALLBACK[key] ?? ''; }

function applyDeviceStyle() {
  const s = dev().style || {};
  const root = document.documentElement;
  root.dataset.device = device();
  if (s.heroTitle) root.style.setProperty('--hero-title', `${s.heroTitle}px`);
  if (s.heroText) root.style.setProperty('--hero-text', `${s.heroText}px`);
  if (s.cardsPerRow) root.style.setProperty('--cards', s.cardsPerRow);
  root.classList.toggle('no-hero-art', s.heroArt === false);
  root.classList.toggle('has-mbar', !!s.bottomBar && device() === 'mobile');
}

function applyTheme(theme) {
  const root = document.documentElement.style;
  const map = { plum: '--plum', plum2: '--plum2', rose: '--rose', gold: '--gold', blush: '--blush', ivory: '--ivory', ink: '--ink' };
  for (const [k, v] of Object.entries(map)) if (theme[k]) root.setProperty(v, theme[k]);
  if (theme.fontDisplay) root.setProperty('--f-display', `'${theme.fontDisplay}', serif`);
  if (theme.fontBody) root.setProperty('--f-body', `'${theme.fontBody}', system-ui, sans-serif`);
  if (theme.fontLogo) root.setProperty('--f-logo', `'${theme.fontLogo}', serif`);
  if (theme.fontAccent) root.setProperty('--f-accent', `'${theme.fontAccent}', serif`);
  const meta = $('meta[name="theme-color"]');
  if (meta && theme.plum) meta.content = theme.plum;
}

function applyTexts() {
  const { brand } = state.site;
  $$('[data-k]').forEach((el) => {
    const k = el.dataset.k;
    el.textContent = k === 'promo' ? state.site.promo.text : t(k);
  });
  $$('[data-brand]').forEach((el) => (el.textContent = brand.name));
  $$('[data-b]').forEach((el) => {
    const v = brand[el.dataset.b];
    el.textContent = v || '—';
  });
  // الإطار اللي في آخر الموقع: صورة لو في، والاسم والجملة تحتها أصغر
  const vi = brand.visitImage, img = $('#visit-img');
  if (vi?.src) {
    img.src = vi.src;
    if (vi.srcset) { img.srcset = vi.srcset; img.sizes = '(max-width: 760px) 70vw, 340px'; }
    if (vi.w) { img.width = vi.w; img.height = vi.h; }
    img.alt = brand.name;
  }
  img.hidden = !vi?.src;
  $('#visit-frame').classList.toggle('has-img', !!vi?.src);
  document.title = `${brand.name} — ${brand.tagline}`;
  $('#year').textContent = new Date().getFullYear();

  const social = $('#social');
  const names = { facebook: 'فيسبوك', instagram: 'إنستجرام', tiktok: 'تيك توك' };
  social.innerHTML = Object.entries(brand.social || {})
    .map(([k, url]) => [k, k === 'tiktok' ? tiktokUrl(url) : url])
    .filter(([, url]) => /^https:\/\//.test(url))
    .map(([k, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${names[k] || esc(k)}</a>`)
    .join('');
}

function applySections() {
  const main = $('#main');
  const order = dev().order || state.site.sections.map((s) => s.id);
  order.forEach((id) => {
    const base = state.site.sections.find((s) => s.id === id);
    const el = $(`[data-section="${id}"]`);
    if (!el || !base) return;
    main.appendChild(el); // الترتيب زي ما اتحدد في البرنامج، ولكل جهاز ترتيبه لو حابة
    el.hidden = !(dev().sections?.[id] ?? base.visible);
  });
  if (!state.site.reviews?.length) $('#reviews').hidden = true;

  const p = state.site.promo;
  const today = isoDay(new Date());
  $('#promo').hidden = !(p.visible && (!p.from || today >= p.from) && (!p.to || today <= p.to));
}

export function waLink(text) {
  const num = String(state.site.brand.whatsapp || '').replace(/\D/g, '');
  return num ? `https://wa.me/${num}?text=${encodeURIComponent(text)}` : '#visit';
}

// تيك توك: بيقبل لينك الحساب أو اسمه بس (@dresscode)، ولو مفيش الزراير بتستخبى
export function tiktokUrl(v) {
  v = String(v || '').trim();
  if (!v) return '';
  if (/^https:\/\/(www\.|vm\.|vt\.)?tiktok\.com\//i.test(v)) return v;
  const h = v.replace(/^@/, '').replace(/^(https?:\/\/)?(www\.)?tiktok\.com\/@?/i, '').split(/[/?#\s]/)[0];
  return /^[\w.]{2,24}$/.test(h) ? `https://www.tiktok.com/@${h}` : '';
}

function wireTikTok() {
  const url = tiktokUrl(state.site.brand.social?.tiktok);
  const bar = dev().style?.tiktokBar !== false;
  $$('[data-tt]').forEach((a) => {
    a.hidden = !url || (a.hasAttribute('data-tt-bar') && !bar);
    if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; }
  });
}

function wireWhatsApp() {
  const href = waLink(`أهلًا ${state.site.brand.name}، عايزة أسأل على فستان`);
  $$('[data-wa]').forEach((a) => {
    a.href = href;
    if (href.startsWith('https')) { a.target = '_blank'; a.rel = 'noopener'; }
  });
}

function renderReviews() {
  const row = $('#reviews-row');
  row.innerHTML = (state.site.reviews || []).map((r, i) =>
    `<figure class="review reveal" style="--d:${i * 0.1}s"><blockquote style="margin:0">${esc(r.text)}</blockquote><b>${esc(r.name)}</b></figure>`).join('');
}

// ---------- الفساتين ----------
const SIZE_RANK = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', 'XXXL', '4XL', '5XL'];
function sizeRank(z) {
  const v = String(z).trim().toUpperCase(), i = SIZE_RANK.indexOf(v);
  if (i >= 0) return i;
  const n = parseFloat(v);
  return Number.isFinite(n) ? 100 + n : 1000;
}

function isoDay(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); }

export function isFree(dress, day) {
  if (!day) return true;
  return !(dress.booked || []).some(([s, e]) => day >= s && day <= e);
}

function fmtDay(iso) {
  return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long' }).format(new Date(iso + 'T12:00:00'));
}

export function mediaHTML(d, opts = {}) {
  const alt = `فستان ${d.name} ${d.code}`;
  return d.photos?.length ? photoHTML(d.photos[0], { alt, ...opts }) : dressSVG(d.art, { label: alt });
}

function buildFilters() {
  const types = [...new Set(state.dresses.map((d) => d.type))];
  // المقاسات بالترتيب اللي بيتقال في المحل: S ثم M ثم L ثم XL، وبعدها أي أرقام أو كلام تاني
  const sizes = [...new Set(state.dresses.flatMap((d) => d.sizes.map(String)))].sort((a, b) => sizeRank(a) - sizeRank(b) || a.localeCompare(b, 'ar'));
  $('#f-type').insertAdjacentHTML('beforeend', types.map((x) => `<option>${esc(x)}</option>`).join(''));
  $('#f-size').insertAdjacentHTML('beforeend', sizes.map((x) => `<option>${esc(x)}</option>`).join(''));

  const chips = $('#chips');
  const all = ['', ...types, ...(state.dresses.some((d) => d.forSale) ? ['للبيع'] : [])];
  chips.innerHTML = all.map((x) => `<button class="chip" type="button" data-type="${esc(x)}" aria-pressed="${x === '' ? 'true' : 'false'}">${x ? esc(x) : 'الكل'}</button>`).join('');
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    state.type = b.dataset.type;
    $('#f-type').value = types.includes(state.type) ? state.type : '';
    update();
  });

  // القوايم بشكل الموقع: النوع ليستة، والمقاسات دواير جنب بعض
  fancy.push(fancySelect($('#f-type'), { title: 'نوع الفستان' }), fancySelect($('#f-size'), { grid: true, title: 'المقاس' }));

  const date = $('#f-date');
  date.min = isoDay(new Date());
  $('#finder').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!date.value) { $('#finder-msg').textContent = 'اختاري تاريخ مناسبتك الأول.'; date.focus(); return; }
    state.date = date.value;
    state.type = $('#f-type').value;
    state.size = $('#f-size').value;
    update({ pop: true });
    $('#dresses').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  date.addEventListener('input', () => ($('#finder-msg').textContent = ''));
}

function matches(d) {
  if (!d.visible) return false;
  if (state.type === 'للبيع') return d.forSale;
  if (state.type && d.type !== state.type) return false;
  if (state.size && !d.sizes.map(String).includes(state.size)) return false;
  return true;
}

function cardHTML(d, i) {
  const free = isFree(d, state.date);
  const badge = state.date
    ? (free ? `<span class="card__badge">متاح يوم ${fmtDay(state.date)}</span>` : `<span class="card__badge card__badge--no">محجوز في التاريخ ده</span>`)
    : (d.forSale ? `<span class="card__badge card__badge--no">إيجار أو بيع</span>` : '');
  // الفستان المحجوز في يوم مش بيختفي: بيفضل ظاهر ويتحجز لأي يوم تاني
  const ask = free || !state.date ? t('dresses.ask') : t('dresses.askOther');
  const msg = `أهلًا، عايزة أسأل على فستان ${d.code}` + (state.date ? ` ليوم ${fmtDay(state.date)}` : '');
  const price = state.site.settings.showPrices && d.price ? ` · ${Number(d.price).toLocaleString('ar-EG')} ج` : '';
  return `<article class="card enter${state.date && !free ? ' is-off' : ''}" style="--d:${Math.min(i, 8) * 0.07}s" data-code="${esc(d.code)}">
    <button class="card__media tilt" type="button" style="--tint:${esc(d.art?.tint || '#F6DDE3')}" aria-label="كبّري صور فستان ${esc(d.code)}">${mediaHTML(d)}${badge}</button>
    <div class="card__row"><span class="card__code">${esc(d.code)}</span><span class="card__meta">${esc(d.type)} · مقاس ${esc(d.sizes.join('، '))}${price}</span></div>
    <a class="card__ask" href="${esc(waLink(msg))}"${waLink(msg).startsWith('https') ? ' target="_blank" rel="noopener"' : ''}>${esc(ask)}</a>
  </article>`;
}

function update({ pop = false } = {}) {
  $$('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c.dataset.type === state.type)));
  fancy.forEach((f) => f.sync());
  let list = state.dresses.filter(matches);
  if (state.date) list = [...list.filter((d) => isFree(d, state.date)), ...list.filter((d) => !isFree(d, state.date))];

  const freeCount = list.filter((d) => isFree(d, state.date)).length;
  $('#dresses-ctx').textContent = state.date
    ? `${freeCount} فستان متاح يوم ${fmtDay(state.date)}` + (list.length > freeCount ? `، و${list.length - freeCount} محجوزين في اليوم ده` : '')
    : '';

  const render = () => {
    $('#grid').innerHTML = list.map(cardHTML).join('');
    $('#empty').hidden = list.length > 0;
    if (pop) popCards($$('#grid .card:not(.is-off)'));
  };
  if (canTransition()) {
    const vt = document.startViewTransition(render);
    vt.ready.catch(() => {});
    vt.finished.catch(() => {});
  } else render();

  $('#hero-badge-l').textContent = state.date ? `متاح يوم ${fmtDay(state.date)}` : 'متاح دلوقتي';
  countUp($('#hero-badge-n'), state.dresses.filter((d) => d.visible && isFree(d, state.date || isoDay(new Date()))).length);
}

function wireGrid() {
  $('#grid').addEventListener('click', (e) => {
    const m = e.target.closest('.card__media');
    if (!m) return;
    const code = m.closest('.card').dataset.code;
    const d = state.dresses.find((x) => x.code === code);
    openViewer(d, m, { date: state.date, fmtDay, isFree, waLink, t, onPick: (day) => {
      // اليوم اللي اختارته من الفستان بيبقى تاريخها في الموقع كله
      state.date = day; $('#f-date').value = day; $('#finder-msg').textContent = '';
      update();
    } });
  });
}

function heroArt() {
  const featured = state.dresses.find((d) => d.visible && d.featured) || state.dresses.find((d) => d.visible);
  if (featured) $('#hero-arch').innerHTML = mediaHTML(featured, { eager: true, sizes: '400px' });
}

async function start() {
  try {
    const [site, dresses] = await Promise.all([load('site.json'), load('dresses.json')]);
    state.site = site;
    state.dresses = dresses.dresses || [];
  } catch (err) {
    console.error(err);
    document.body.classList.remove('is-loading');
    $('#intro')?.remove();
    $('#main').insertAdjacentHTML('afterbegin', '<p style="padding:2rem;text-align:center">في مشكلة في تحميل الفساتين. جربي تعملي ريفريش.</p>');
    return;
  }
  initRequest(state.site);
  applyTheme(state.site.theme);
  applyDeviceStyle();
  applyTexts();
  applySections();
  wireWhatsApp();
  wireTikTok();
  renderReviews();
  splitWords($('.hero__title'));
  mobileQ.addEventListener('change', () => {
    applyDeviceStyle();
    applyTexts();
    applySections();
    wireTikTok();
    splitWords($('.hero__title'));
    $('.hero__title').classList.add('is-in');
    update();
  });
  $('#mbar-find').addEventListener('click', () => {
    $('#finder').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    setTimeout(() => $('#f-date').focus({ preventScroll: true }), 500);
  });
  heroArt();
  buildFilters();
  wireGrid();
  initViewer();
  update();
  initEffects(state.site.settings);
  observeReveals();
}

start();
