// طلب حجز من صفحة الفستان: الاسم والرقم ويوم المناسبة، ويوصل للمحل جوه البرنامج.
// بيظهر بس لو المحل مشغّله (site.json ← request). السيرفر هو اللي بيتأكد إن الفستان فاضي في اليوم ده.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ERR = {
  name: 'اكتبي اسمك', phone: 'الرقم ناقص أو غلط', date: 'اختاري يوم مناسبتك من التقويم اللي فوق',
  busy: 'الفستان لسه محجوز حالاً في اليوم ده. اختاري يوم تاني أو كلمينا واتساب.', dress: 'الفستان ده مش متاح دلوقتي. كلمينا واتساب.',
  off: 'الطلبات من الموقع مقفولة دلوقتي. كلمينا واتساب.', many: 'بعتي كذا طلب. هنكلمك، أو ابعتيلنا على الواتساب.', net: 'النت فصل والطلب ماوصلش. جربي تاني.',
};
let cfg = null, sent = new Set();
export const initRequest = (site) => { const r = site.request; cfg = r?.on && /^https:\/\/|^http:\/\/localhost/.test(r.url || '') && r.shop && r.key ? r : null; };
export const requestOn = () => !!cfg;

export function mountRequest(box, { dress, date, day, free }) {
  if (!cfg) { box.hidden = true; return; }
  box.hidden = false;
  const key = `${dress.code}|${date}`;
  if (sent.has(key)) { box.innerHTML = `<p class="rqf__ok"><b>طلبك وصلنا</b>هنراجعه ونكلمك نأكد معاكي. الفستان لسه ماتحجزش لحد ما نأكدلك.</p>`; return; }
  const open = box.querySelector('form') && !box.querySelector('form').hidden, old = { n: box.querySelector('[name=n]')?.value || '', p: box.querySelector('[name=p]')?.value || '', t: box.querySelector('[name=t]')?.value || '' };
  if (!date || !free) { box.innerHTML = `<p class="rqf__hint">${date ? 'اختاري يوم فاضي من التقويم عشان تبعتي طلب حجز.' : 'اختاري يوم مناسبتك من التقويم وابعتي طلب حجز.'}</p>`; return; }
  box.innerHTML = `<button type="button" class="btn rqf__open"${open ? ' hidden' : ''}>اطلبي حجز الفستان ليوم ${esc(day)}</button>
    <form novalidate${open ? '' : ' hidden'}><b class="rqf__t">طلب حجز ${esc(dress.code)} ليوم ${esc(day)}</b>
      <label>الاسم<input name="n" maxlength="80" autocomplete="name" value="${esc(old.n)}"></label>
      <label>رقم الموبايل (عليه واتساب)<input name="p" type="tel" inputmode="tel" maxlength="20" autocomplete="tel" dir="ltr" value="${esc(old.p)}"></label>
      <label>مقاسك أو أي ملاحظة <small>اختياري</small><input name="t" maxlength="300" value="${esc(old.t)}"></label>
      <input name="w" tabindex="-1" autocomplete="off" aria-hidden="true" class="rqf__w">
      <p class="rqf__e" role="alert" hidden></p>
      <button class="btn">ابعتي الطلب</button><small class="rqf__s">الطلب مش حجز نهائي. هنكلمك نأكد، ورقمك بيوصل للمحل بس.</small></form>`;
  const f = box.querySelector('form'), op = box.querySelector('.rqf__open'), er = box.querySelector('.rqf__e'), go = f.querySelector('button');
  op.onclick = () => { op.hidden = true; f.hidden = false; f.n.focus(); };
  const bad = (k) => { er.textContent = ERR[k] || ERR.net; er.hidden = false; (k === 'name' ? f.n : k === 'phone' ? f.p : null)?.focus(); };
  f.onsubmit = async (e) => {
    e.preventDefault(); er.hidden = true;
    const digits = f.p.value.replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/\D/g, '');
    if (f.n.value.trim().length < 2) return bad('name');
    if (digits.length < 10 || (/^0?1/.test(digits) && !/^01\d{9}$/.test(digits))) return bad('phone');
    go.disabled = true; go.textContent = 'بنبعت…';
    let r = null;
    // مش AbortSignal.timeout: مش موجودة في الآيفون القديم، والطلب ماكانش بيتبعت خالص
    const stop = new AbortController(), clock = setTimeout(() => stop.abort(), 15000);
    try {
      const x = await fetch(`${cfg.url}/rest/v1/rpc/submit_request`, { method: 'POST', headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, signal: stop.signal,
        body: JSON.stringify({ p_shop: cfg.shop, p_code: dress.code, p_event: date, p_name: f.n.value.trim(), p_phone: digits, p_note: f.t.value.trim(), p_web: f.w.value }) });
      r = x.ok ? await x.json() : null;
    } catch { /* النت */ }
    clearTimeout(clock);
    if (r?.ok) {
      sent.add(key);
      if (r.id) fetch(`${cfg.url}/functions/v1/push`, { method: 'POST', keepalive: true, headers: { apikey: cfg.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'request', ref: r.id }) }).catch(() => {});
      mountRequest(box, { dress, date, day, free });
      box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      return;
    }
    go.disabled = false; go.textContent = 'ابعتي الطلب'; bad(r?.error || 'net');
  };
}
