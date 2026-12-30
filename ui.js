(() => {
'use strict';
const { $ } = App;
/* small builder: h('li.on', {onclick}, 'text', child) ; text is always text, never markup */
function h(tag, o = {}, ...kids) { const [t, ...c] = tag.split('.'), e = document.createElement(t || 'div'); if (c.length) e.className = c.join(' '); for (const k in o) { if (k.startsWith('on')) e[k] = o[k]; else if (k === 'style') e.style.cssText = o[k]; else if (k.startsWith('aria-')) e.setAttribute(k, String(o[k])); else if (o[k] != null && o[k] !== false) e.setAttribute(k, o[k] === true ? '' : o[k]); } if (t === 'button' && !o.type) e.type = 'button'; e.append(...kids.flat().filter(x => x != null && x !== false)); return e; }
const icon = (d, c = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); if (c) s.setAttribute('class', c); const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); s.append(p); return s; };

/* pictures: [file] fills the card; [scene, zoom, x, y] is a place on our own hill */
const PLACES = ['shoes', 'bell', 'book', 'steps', 'mugs', 'phone', 'mat', 'desk', 'bed', 'jug', 'food', 'fire'].map(x => [x]);
function art(el, p, ratio) { if (p.length === 1) { el.style.backgroundImage = `url(img/${p[0]}.webp)`; el.style.backgroundSize = 'cover'; el.style.backgroundPosition = '60% 55%'; return el; } const [s, z, u, v] = p, H = 1.768 * z, x = App.clamp((u * z - .5) / (z - 1)), y = App.clamp((v * H - ratio / 2) / (H - ratio)); el.style.backgroundImage = `url(img/${s}.webp)`; el.style.backgroundSize = z * 100 + '% auto'; el.style.backgroundPosition = `${x * 100}% ${y * 100}%`; return el; }

/* one choice out of a few, with a sliding thumb */
function pick(box, opts, val, on) {
  if (box.childElementCount !== opts.length + 1) { box.replaceChildren(h('i'), ...opts.map(() => h('button'))); box.setAttribute('role', 'group'); box.style.setProperty('--n', opts.length); }
  opts.forEach(([v, t], i) => { const b = box.children[i + 1]; if (b.textContent !== t) b.textContent = t; b.setAttribute('aria-pressed', v === val); b.onclick = () => on(v); if (v === val) box.style.setProperty('--i', i); });
}

let tm; function toast(text, undo) { const t = $('#toast'); t.firstElementChild.textContent = text; t.lastElementChild.hidden = !undo; t.lastElementChild.onclick = () => { t.hidden = true; undo(); }; t.hidden = true; void t.offsetWidth; t.hidden = false; clearTimeout(tm); tm = setTimeout(() => { t.hidden = true; }, 5000); }

/* one form for everything: fields are [key, label, type, options] */
function edit(title, fields, v, save, del) {
  const d = $('#edit'); $('#eTitle').textContent = title; $('#eDel').hidden = !del;
  const got = {}; $('#eBox').replaceChildren(...fields.map(([k, label, type, opt = {}]) => {
    if (type === 'pick') { const box = h('div.pick.wide3'), set = x => { got[k] = x; pick(box, opt.of, x, set); }; set(v[k] ?? opt.of[0][0]); return h('div.field', {}, h('span', {}, label), box); }
    if (type === 'art') { const box = h('div.arts'); got[k] = v[k] || 0; PLACES.forEach((p, i) => { const b = art(h('button', { 'aria-label': 'Picture ' + (i + 1), 'aria-pressed': i === got[k], onclick: () => { got[k] = i; [...box.children].forEach((x, j) => x.setAttribute('aria-pressed', j === i)); } }), p, 1); box.append(b); }); return h('div.field', {}, h('span', {}, label), box); }
    if (type === 'lines') { const a = h('textarea', { rows: 4, placeholder: opt.hint, 'aria-label': label }); a.value = v[k] || ''; got[k] = () => a.value; return h('div.field', {}, h('span', {}, label), a); }
    const i = h('input', { type, autocomplete: 'off', placeholder: opt.hint, min: opt.min, max: opt.max, step: opt.step, required: opt.need, inputmode: type === 'number' ? 'decimal' : null, maxlength: 90 }); i.value = v[k] ?? '';
    got[k] = () => (type === 'number' ? (i.value === '' ? null : App.clamp(+i.value, opt.min ?? 0, opt.max ?? 1e9)) : i.value.trim()); return h(opt.big ? 'label.tall' : 'label', {}, label, i);
  }));
  d.firstElementChild.onsubmit = e => { e.preventDefault(); d.close(); if (e.submitter?.value === 'del') return del(); const o = {}; for (const k in got) o[k] = typeof got[k] === 'function' ? got[k]() : got[k]; save(o); };
  d.onclick = e => { if (e.target === d) d.close(); }; d.showModal(); d.scrollTop = 0;
}
const money = n => (n % 1 ? n.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' }) : '£' + n.toLocaleString('en-GB'));
const nice = k => { const t = App.keyOf(App.now()); return k === t ? 'Today' : k === Parse.addDays(t, 1) ? 'Tomorrow' : k === Parse.addDays(t, -1) ? 'Yesterday' : new Date(k + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); };
Object.assign(App, { h, icon, art, PLACES, pick, toast, edit, money, nice, TICK: 'M7 12.6l3.3 3.3L17 9' });
})();
