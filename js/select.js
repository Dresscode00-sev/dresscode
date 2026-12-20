// قايمة منسدلة بشكل الموقع بدل الشكل العادي بتاع المتصفح.
// الـ select الأصلي بيفضل موجود ومستخبي، فأي كود بيقرا أو بيغيّر قيمته بيشتغل زي ما هو.
// على الموبايل القايمة بتطلع من تحت زي الشيت، وعلى الكمبيوتر بتنزل تحت الخانة.

const mobile = matchMedia('(max-width: 760px)');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let openOne = null;
let n = 0;

export function fancySelect(sel, { grid = false, title = '' } = {}) {
  const id = `fs${++n}`;
  const wrap = document.createElement('div');
  wrap.className = `fs${grid ? ' fs--grid' : ''}`;
  sel.before(wrap);
  sel.classList.add('fs__native');
  sel.tabIndex = -1;
  sel.setAttribute('aria-hidden', 'true');

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'fs__btn';
  btn.setAttribute('aria-haspopup', 'listbox');
  btn.setAttribute('aria-expanded', 'false');
  btn.setAttribute('aria-controls', id);
  const lab = sel.getAttribute('aria-labelledby');
  if (lab) btn.setAttribute('aria-labelledby', `${lab} ${id}-v`);
  btn.innerHTML = `<span class="fs__val" id="${id}-v"></span><svg class="fs__chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>`;

  const pop = document.createElement('div');
  pop.className = 'fs__pop';
  pop.id = id;
  pop.hidden = true;
  pop.setAttribute('role', 'listbox');
  if (lab) pop.setAttribute('aria-labelledby', lab);

  const shade = document.createElement('div');
  shade.className = 'fs__shade';
  shade.hidden = true;

  wrap.append(btn, sel, pop, shade);

  const opts = () => [...sel.options];
  const labelOf = (o) => o.textContent;

  function sync() {
    const o = sel.selectedOptions[0] || sel.options[0];
    const v = btn.querySelector('.fs__val');
    v.textContent = o ? labelOf(o) : '';
    wrap.classList.toggle('is-set', !!sel.value);
  }

  function build() {
    pop.innerHTML = (title ? `<div class="fs__head"><b>${esc(title)}</b><button type="button" class="fs__x" aria-label="قفل">×</button></div>` : '') +
      `<div class="fs__list">${opts().map((o, i) => `<button type="button" role="option" class="fs__opt" data-v="${esc(o.value)}" aria-selected="${o.value === sel.value}" style="--i:${Math.min(i, 10)}" tabindex="-1"><span>${esc(labelOf(o))}</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg></button>`).join('')}</div>`;
  }

  const items = () => [...pop.querySelectorAll('.fs__opt')];

  function open() {
    if (openOne && openOne !== close) openOne();
    build();
    const sheet = mobile.matches;
    pop.classList.toggle('is-sheet', sheet);
    shade.hidden = !sheet;
    pop.hidden = false;
    wrap.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true');
    // لو مفيش مساحة تحت الخانة، القايمة تفتح لفوق
    if (!sheet) {
      pop.classList.remove('is-up');
      const r = pop.getBoundingClientRect();
      if (r.bottom > innerHeight - 8 && btn.getBoundingClientRect().top > r.height + 16) pop.classList.add('is-up');
    }
    if (sheet) document.documentElement.classList.add('fs-lock');
    const cur = items().find((b) => b.getAttribute('aria-selected') === 'true') || items()[0];
    cur?.focus({ preventScroll: true });
    openOne = close;
  }

  function close(focus = false) {
    if (pop.hidden) return;
    const done = () => { pop.hidden = true; shade.hidden = true; pop.classList.remove('is-out'); shade.classList.remove('is-out'); };
    wrap.classList.remove('is-open');
    btn.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('fs-lock');
    if (reduced()) done();
    else { pop.classList.add('is-out'); shade.classList.add('is-out'); setTimeout(done, 220); }
    if (focus) btn.focus({ preventScroll: true });
    if (openOne === close) openOne = null;
  }

  function choose(v) {
    const changed = sel.value !== v;
    sel.value = v;
    sync();
    close(true);
    if (changed) sel.dispatchEvent(new Event('change', { bubbles: true }));
    btn.classList.remove('is-pick'); void btn.offsetWidth; btn.classList.add('is-pick');
  }

  btn.addEventListener('click', () => (pop.hidden ? open() : close()));
  btn.addEventListener('keydown', (e) => {
    if (['ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); open(); }
  });
  if (lab) document.getElementById(lab)?.addEventListener('click', () => (pop.hidden ? open() : close()));

  pop.addEventListener('click', (e) => {
    if (e.target.closest('.fs__x')) { close(true); return; }
    const o = e.target.closest('.fs__opt');
    if (o) choose(o.dataset.v);
  });
  pop.addEventListener('keydown', (e) => {
    const list = items(), i = list.indexOf(document.activeElement);
    const go = (j) => { e.preventDefault(); list[(j + list.length) % list.length]?.focus(); };
    // في الشبكة (المقاسات) الأسهم يمين وشمال كمان بتتحرك، والصفحة من اليمين للشمال
    if (e.key === 'ArrowDown' || (grid && e.key === 'ArrowLeft')) go(i + 1);
    else if (e.key === 'ArrowUp' || (grid && e.key === 'ArrowRight')) go(i - 1);
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(list.length - 1);
    else if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === 'Tab') close();
    else if (e.key.length === 1) {
      // حرف: يروح لأول اختيار بيبدأ بيه
      const k = e.key.toLowerCase();
      const j = list.findIndex((b, x) => x > i && b.textContent.trim().toLowerCase().startsWith(k));
      const f = j >= 0 ? j : list.findIndex((b) => b.textContent.trim().toLowerCase().startsWith(k));
      if (f >= 0) go(f);
    }
  });
  shade.addEventListener('click', () => close(true));
  document.addEventListener('pointerdown', (e) => { if (!pop.hidden && !wrap.contains(e.target)) close(); });
  mobile.addEventListener('change', () => close());
  sel.addEventListener('change', sync);

  sync();
  wrap.sync = sync;
  return wrap;
}
