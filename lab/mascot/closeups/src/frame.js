// frame.js: the page runtime for the close-up mockups. A scene returns, for any t:
//   { art: svg string (under the chrome), top: svg string (over the chrome, rarely used),
//     photos: [{ name, x, y, w, h, clip: [x, y, w, h] }], kicker: 'HOW DOES THAT WORK' | null,
//     caps: { lines: [[word, ...], ...], n: words shown, aside: bool } | null, credit: 'NASA' | null }
// and renderAt(t) draws it. Nothing is carried between frames.
function mount(name) {
  const sc = SC[name];
  const $ = (id) => document.getElementById(id);
  const imgs = {};
  const pics = sc.photos || {};
  const loads = [];
  for (const [k, src] of Object.entries(pics)) {
    const wrap = document.createElement('div');
    wrap.style.position = 'absolute'; wrap.style.overflow = 'hidden'; wrap.style.display = 'none';
    const im = document.createElement('img'); im.src = src; im.style.position = 'absolute'; im.style.display = 'block';
    wrap.appendChild(im); $('photos').appendChild(wrap);
    imgs[k] = { wrap, im };
    loads.push(im.decode().catch(() => null));
  }
  window.__ready = Promise.all(loads);
  window.renderAt = (t) => {
    const o = sc.render(t, FMT);
    $('art').innerHTML = o.art || '';
    $('top').innerHTML = o.top || '';
    for (const k of Object.keys(imgs)) imgs[k].wrap.style.display = 'none';
    for (const p of o.photos || []) {
      const I = imgs[p.name]; if (!I) continue;
      const c = p.clip || [0, 0, FMT.W, FMT.H];
      Object.assign(I.wrap.style, { display: 'block', left: c[0] + 'px', top: c[1] + 'px', width: c[2] + 'px', height: c[3] + 'px', opacity: p.opacity ?? 1 });
      Object.assign(I.im.style, { left: (p.x - c[0]) + 'px', top: (p.y - c[1]) + 'px', width: p.w + 'px', height: p.h + 'px', filter: p.filter || 'none' });
    }
    const kk = $('kicker');
    kk.style.display = o.kicker ? 'flex' : 'none';
    if (o.kicker) $('kText').textContent = o.kicker;
    const cr = $('credit');
    cr.style.display = o.credit ? 'block' : 'none';
    if (o.credit) cr.textContent = o.credit;
    const cp = $('caps');
    if (!o.caps || !o.caps.n) { cp.innerHTML = ''; return; }
    const { lines, n, aside } = o.caps;
    let i = 0, html = '';
    const total = Math.min(n, lines.flat().length);
    for (const ln of lines) {
      const ws = [];
      for (const w of ln) { i++; if (i <= total) ws.push(`<span class="w${i === total ? ' on' : ''}">${w}</span>`); }
      if (ws.length) html += `<div class="line">${ws.join(' ')}</div>`;
    }
    cp.className = aside ? 'aside' : '';
    cp.innerHTML = html;
  };
}
