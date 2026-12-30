(() => {
'use strict';
const $ = s => document.querySelector(s), Q = new URLSearchParams(location.search);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
const now = () => (Q.get('now') ? new Date(Q.get('now')) : new Date());
const keyOf = d => { const x = new Date(d); x.setHours(x.getHours() - 4); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };  // a day ends at 4 am
const back = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() - n); return keyOf(d); };
const COUNTS = 60, HARD = 80, DAYS = 66, HMAX = 12;

/* ---- data: one private space, on this device for now ---- */
let SES = null; if (window.SIXTY?.url) try { SES = JSON.parse(localStorage.getItem('sixtysix.session')); } catch { /* signed out */ }
const DEMO = false, KEY = 'sixtysix.' + (SES ? 'u.' + SES.id : Q.get('space') || (DEMO ? 'demo' : 'me'));
const uid = () => Math.random().toString(36).slice(2, 9);
const habit = (t, on = 'grit', o = {}) => ({ id: uid(), t, on, n: 1, unit: '', per: 7, lv: 1, art: 0, ...o });
function blank() {
  const s = { id: uid(), name: '', goal: { water: 8, sleep: 8, walk: 30 }, calm: false, hard: false, share: false, past: {}, days: {}, focus: null, plans: null,
    habits: [habit('Train or stretch', 'body', { lv: 2, art: 1 }), habit('Read a few pages', 'mind', { n: 10, unit: 'pages', art: 2 }), habit('Phones off at dinner', 'us', { art: 5 }), habit('A real talk together', 'us', { art: 4 })] };
  return s;
}
const newDay = () => ({ water: 0, sleep: null, walk: false, rough: false, focus: 0, top: [0, 1, 2].map(() => ({ t: '', d: false })), done: {} });
let S; try { S = JSON.parse(localStorage.getItem(KEY)); } catch { /* unreadable: start clean, the old text stays until the first save */ }
S = S || blank();
if (SES) S.id = SES.id; S.id ||= uid(); S.focus ??= null; S.habits.forEach((h, i) => { h.on ||= 'grit'; h.n ||= 1; h.per ||= 7; h.lv ||= 1; h.unit ||= ''; h.art ??= i % 12; });
let late = false, today = keyOf(now());                       // late: filling in yesterday
const day = () => (S.days[today] ||= newDay());
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* private mode */ } };
const hooks = [];                                             // the shared space and the sync listen here
const save = () => { S.past[today] = score(); day().hard = !!S.hard; day().xp = xpOf(today); store(); hooks.forEach(f => f()); };

/* quests: "10 pages" fills up bit by bit; "3 a week" rests once the week is full */
const amt = (h, k = today) => { const v = S.days[k]?.done[h.id]; return v === true ? h.n : +v || 0; };
const did = (h, k = today) => amt(h, k) >= h.n;
const week = (h, k = today) => { let n = 0, d = Parse.mondayOf(k); for (; d < k; d = Parse.addDays(d, 1)) if (did(h, d)) n++; return n; };   // done this week, before that day
const due = (h, k = today) => did(h, k) || h.per >= 7 || week(h, k) < h.per;
const habits = () => S.habits.filter(h => due(h));
const rowOf = h => { let n = did(h) ? 1 : 0; if (h.per >= 7) { while (did(h, back(today, n + !did(h)))) n++; return n; }          // days in a row, or full weeks in a row
  let w = Parse.mondayOf(today), c = week(h) + did(h); n = c >= h.per ? 1 : 0; for (;;) { w = Parse.addDays(w, -7); let m = 0; for (let i = 0; i < 7; i++) if (did(h, Parse.addDays(w, i))) m++; if (m < h.per) return n; n++; } };
const bar = (k = today) => ((k === today ? S.hard : S.days[k]?.hard) ? HARD : COUNTS);
const won = k => S.past[k] >= bar(k);

/* ---- score: every part moves the ring ---- */
const goals = () => (day().rough && !S.hard ? { water: Math.ceil(S.goal.water / 2), sleep: S.goal.sleep, walk: 10 } : S.goal);
function parts() {
  const d = day(), g = goals(), top = d.top.filter(x => x.t.trim()), hb = habits();
  const list = [[15, clamp(d.water / g.water)], [15, d.sleep == null ? 0 : clamp(d.sleep / g.sleep)], [20, d.walk ? 1 : 0]];
  if (d.rough && !S.hard) return [[35, list[0][1]], [30, list[2][1]], [35, top.some(x => x.d) ? 1 : 0]];
  list.push([30, top.length ? top.filter(x => x.d).length / top.length : 0]);
  if (hb.length) list.push([20, hb.reduce((a, h) => a + clamp(amt(h) / h.n), 0) / hb.length]);
  return list;
}
function score() { const p = parts(), w = p.reduce((a, x) => a + x[0], 0), v = p.reduce((a, x) => a + x[0] * x[1], 0) / w * 100; return v > 99.99 ? 100 : Math.min(99, Math.round(v)); }
function left() {
  const d = day(), g = goals(), top = d.top.filter(x => x.t.trim()); let n = (d.water < g.water) + !d.walk;
  if (d.rough && !S.hard) return n + !top.some(x => x.d);
  return n + (d.sleep == null || d.sleep < g.sleep) + (top.length ? top.filter(x => !x.d).length : 1) + habits().filter(h => !did(h)).length;
}
/* XP: twice the score, plus hard quests, focus and workouts; Hard Mode adds half again */
function xpOf(k) { const d = S.days[k]; if (k !== today && d?.xp != null) return d.xp; const base = (k === today ? score() : S.past[k] || 0) * 2; if (!d) return base; const extra = S.habits.reduce((a, h) => a + (did(h, k) ? (h.lv - 1) * 10 : 0), 0) + Math.floor((d.focus || 0) / 25) * 10 + (d.work?.length || 0) * 30; return Math.round((base + extra) * ((k === today ? S.hard : d.hard) ? 1.5 : 1)); }
function run() {                                             // 66 days: a missed day never takes one away
  const before = Object.keys(S.past).filter(k => k < today && k >= (S.from || '') && won(k)).length, on = score() >= bar();
  let row = on ? 1 : 0; for (let i = 1; won(back(today, i)); i++) row++;
  let total = xpOf(today); for (const k in S.past) if (k < today) total += xpOf(k);
  let xp = total, lv = 1, need = 200; while (xp >= need) { xp -= need; lv++; need = 200 + (lv - 1) * 60; }
  return { n: Math.min(DAYS, before + 1), before, wins: before + on, on, row, lv, part: xp / need, total, more: need - xp };
}

/* ---- motion ---- */
class Spring { constructor(v, k = 90, c = 17) { this.v = this.to = v; this.s = 0; this.k = k; this.c = c; }
  step(dt) { if (S.calm) { this.v = this.to; this.s = 0; return; } for (let i = 0; i < 2; i++) { this.s += (-(this.v - this.to) * this.k - this.s * this.c) * dt / 2; this.v += this.s * dt / 2; } if (Math.abs(this.v - this.to) < .0005 && Math.abs(this.s) < .003) { this.v = this.to; this.s = 0; } } }
const pct = new Spring(0, 38, 11.5), wat = new Spring(0, 40, 11), slp = new Spring(0, 160, 24);
const ctxOf = (c, w, h) => { const r = Math.min(3, devicePixelRatio || 1); if (c.width !== Math.round(w * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); } const x = c.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h); return x; };
const pic = s => { const i = new Image(); i.src = s; return i; };
const iGlass = pic('img/glass.webp'), iMoon = pic('img/moon.webp');

/* the ring: a hollow glass tube, amber light inside it, reflections on top */
const span0 = v => v * Math.PI * 2;
function drawRing(t, el = $('#ring'), val = pct.v, size = 290) {
  const x = ctxOf(el, size, size), c = 145, R = 96, W = 10.5, a0 = -Math.PI / 2, v = clamp(val), a1 = a0 + v * Math.PI * 2, full = v > .995; x.scale(size / 290, size / 290);
  const arc = (r, a, b, w, s) => { x.beginPath(); x.arc(c, c, r, a, b); x.lineWidth = w; x.strokeStyle = s; x.stroke(); };
  /* a reflection that swells and thins out along the curve, slightly off the circle like a real one */
  const gleam = (r, a, l, w, o, bend = 0, col = '255,255,255') => { const n = Math.max(14, Math.ceil(l * 34)); for (let i = 0; i < n; i++) { const q = (i + .5) / n, k = Math.sin(q * Math.PI) ** .8; arc(r + bend * (q - .5) * (q - .5) * 4, a + l * i / n, a + l * (i + 1) / n + .0012, Math.max(.4, w * k), `rgba(${col},${o * k})`); } };
  const cone = stops => { const g = x.createConicGradient(-2.2, c, c); stops.forEach(([p, o]) => g.addColorStop(p, `rgba(240,246,255,${o})`)); return g; };
  x.lineCap = 'butt';
  /* body: clear in the middle, thicker glass towards both walls */
  x.save(); x.shadowColor = 'rgba(6,10,30,.45)'; x.shadowBlur = 16; x.shadowOffsetY = 6; arc(R, 0, 7, W * 2, 'rgba(210,224,250,.07)'); x.restore();
  /* a second, inner wall: a dark gap, then a thin bright edge */
  arc(R - W - 2.6, 0, 7, 4, 'rgba(10,18,48,.3)'); arc(R - W - 4.6, 0, 7, 1.1, cone([[0, .3], [.12, .04], [.3, .4], [.48, .06], [.62, .42], [.8, .03], [1, .3]])); if (size < 200) arc(R, 0, 7, W * 2, 'rgba(96,128,188,.3)');
  const body = x.createRadialGradient(c, c, R - W, c, c, R + W); [[0, .5], [.08, .22], [.2, .08], [.36, .03], [.6, .03], [.76, .08], [.9, .24], [1, .56]].forEach(([p, o]) => body.addColorStop(p, `rgba(206,222,252,${o})`)); arc(R, 0, 7, W * 2, body);
  arc(R, 0, 7, W * 2, cone([[0, .2], [.1, .02], [.3, .08], [.42, 0], [.55, .18], [.68, .01], [.9, .06], [1, .2]]));
  /* amber: it lights the tube around it, and lies between the walls */
  if (v > .004) {
    /* the light fills the tube wall to wall, starts clean and melts away at its end */
    const span = a1 - a0, tail = full ? 0 : Math.min(.34, span * .55 + .06), TAU = Math.PI * 2, e1 = full ? a0 + TAU : Math.min(a0 + TAU - .02, a1 + tail * .4), k = z => clamp(z / TAU);
    const fade = (m, o) => { if (full) return `rgba(${m},${o})`; const g = x.createConicGradient(a0 - .03, c, c), z = e1 - a0 + .03; g.addColorStop(0, `rgba(${m},0)`); g.addColorStop(k(.06), `rgba(${m},${o * .45})`); g.addColorStop(k(.15), `rgba(${m},${o})`); g.addColorStop(k(Math.max(.151, z - tail)), `rgba(${m},${o})`); g.addColorStop(k(Math.max(.152, z - tail * .45)), `rgba(${m},${o * .55})`); g.addColorStop(k(z), `rgba(${m},0)`); return g; };
    const line = (r, w, st) => arc(r, full ? 0 : a0 - .03, full ? 7 : e1, w, st);
    x.save(); x.globalCompositeOperation = 'lighter'; for (const [w, o] of [[56, .035], [44, .05], [33, .08], [26, .1]]) line(R, w, fade('255,120,24', o * (.8 + v * .7))); if (!full) { const g = x.createConicGradient(a0 - .5, c, c); g.addColorStop(0, 'rgba(255,140,44,0)'); g.addColorStop(k(.5), 'rgba(255,140,44,.26)'); g.addColorStop(k(.62), 'rgba(255,140,44,0)'); arc(R, a0 - .5, a0 + .1, W * 2 - 2, g); } x.restore();
    if (!full) { const far = Math.min(.9, TAU - (e1 - a0)), g = x.createConicGradient(e1 - tail * .5, c, c); g.addColorStop(0, 'rgba(255,150,54,.34)'); g.addColorStop(k(far), 'rgba(255,140,40,0)'); arc(R, e1 - tail * .5, e1 + far - .02, W * 2 - 2, g); }
    const heat = [[214, 78, 6], [240, 104, 14], [255, 134, 28], [255, 168, 54], [255, 206, 112], [255, 240, 200]];   // wall to core, blended so no step shows
    for (let i = 0; i <= 13; i++) { const q = i / 13, p = q * 4.999, j = p | 0, m = heat[j].map((z, n) => Math.round(mix(z, heat[j + 1][n], p - j))).join(); line(R - q * 2.6, mix(W * 2 - 1.6, 2, q ** .8), fade(m, i ? .5 : .86)); }
    if (!S.calm) { const q = (t * .16) % 1.3; if (q < 1) gleam(R - .8, a0 + q * Math.max(0, span - .4), Math.min(.4, span), 6, .75 * Math.sin(q * Math.PI), 0, '255,252,236'); }
  }
  /* glass is never even: slow lighter and darker stretches round the tube */
  arc(R + 2, 0, 7, W * 1.3, cone([[0, .13], [.07, 0], [.16, .1], [.24, 0], [.37, .09], [.46, .01], [.58, .14], [.66, 0], [.79, .08], [.88, 0], [1, .13]]));
  { const g = x.createConicGradient(-1.2, c, c); [[0, .05], [.14, .3], [.3, .08], [.46, .34], [.6, .06], [.74, .28], [.88, .1], [1, .05]].forEach(([p, o]) => g.addColorStop(p, `rgba(10,20,52,${o})`)); if (v < .995) arc(R + 3.4, v > .004 ? a1 + .12 : 0, v > .004 ? a0 + Math.PI * 2 - .04 : 7, 5, g); }
  /* walls: outer pair and inner pair, bright only where light falls */
  const rim = cone([[0, .95], [.1, .5], [.22, .22], [.36, .6], [.5, .9], [.62, .5], [.76, .2], [.88, .55], [1, .95]]);
  arc(R + W - .6, 0, 7, 2.6, cone([[0, .3], [.1, .16], [.22, .05], [.36, .2], [.5, .3], [.62, .14], [.76, .04], [.88, .18], [1, .3]])); arc(R + W, 0, 7, 1, cone([[0, .75], [.1, .3], [.22, .1], [.36, .42], [.5, .7], [.62, .28], [.76, .08], [.88, .36], [1, .75]]));
  arc(R - W, 0, 7, 1.2, rim); arc(R - W + 2.8, 0, 7, .7, cone([[0, .1], [.25, .45], [.5, .1], [.7, .5], [1, .1]]));  arc(R - W + 1.4, 0, 7, 1.3, 'rgba(8,14,40,.2)');
  /* reflections of a bright window, uneven on purpose */
  x.save(); x.shadowColor = 'rgba(255,255,255,.7)'; x.shadowBlur = 5;
  gleam(R + 5.8, -2.5, .95, 3.6, 1, 1.2); gleam(R + 6.6, 2.75, .7, 2, .85, .8); gleam(R + 5.8, .68, .75, 3.2, 1, -1.2); gleam(R + 6.8, -.5, .8, 1.8, .8); gleam(R - 6.6, 2, 1.1, 2.6, .95, .8); gleam(R - 6.4, -1.1, .9, 2, .85, -.8); gleam(R + 7.4, 1.5, .7, 1.1, .6); gleam(R - 6.6, .3, .7, 1.2, .55, .6);
  x.restore();
  if (v > .004) { gleam(R + 5.4, a0 + .06, Math.max(.05, Math.min(a1 - a0, 5.9) - .1), 1.9, .8, .6, '255,250,236'); gleam(R - 6.2, a0 + .1, Math.max(.05, Math.min(a1 - a0, 5.9) - .2), 1.2, .5, -.5, '255,240,214'); }
  /* the front of the glass runs over the amber too, so the light sits inside and not on top */
  if (v > .004) { const l = Math.min(span0(v), 1.5); gleam(R + 3.4, a0 + l * .12, l * .62, 3, .55, .8); gleam(R - 3.6, a0 + l * .3, l * .55, 2, .32, -.6); }
  /* two window panes bent round the tube, crisp, each with its glazing bar */
  x.save(); x.shadowColor = 'rgba(255,255,255,.55)'; x.shadowBlur = 4; for (const [a, l, w] of [[-2.86, .32, 5.4], [.46, .24, 4.6]]) for (let i = 0; i < 5; i++) gleam(R + 2.6, a + i * .012, l - i * .024, w - i * .9, .34, .5); x.restore(); gleam(R + 3.2, -2.62, .5, 4.4, .5, 1); gleam(R + 3.4, .58, .34, 3.4, .42, 1); gleam(R - 4.6, 2.55, .3, 2.6, .5);
}

/* the water: a real surface that takes the pour */
const N = 30, hgt = new Float32Array(N), vel = new Float32Array(N); let pour = 0, bubbles = [];
function drawGlass(t, dt) {
  const el = $('#glass'), W = el.clientWidth || 140, H = 150, x = ctxOf(el, W, H), sz = 164, ox = (W - sz) / 2, oy = -9;
  const X = u => ox + u * sz, Y = u => oy + u * sz, yT = .1, yB = .785;                       // inside of the glass
  const L = y => mix(.142, .214, (y - .07) / .73), Rr = y => 1 - mix(.137, .211, (y - .07) / .73);
  const f = clamp(wat.v), ys = mix(yB, yT + .035, f), show = f > .004;
  const steps = Math.ceil(dt * 2 / .012), q = dt * 2 / steps;   // small fixed steps: a slow phone must not shake the water apart
  for (let k = 0; k < steps; k++) { for (let i = 0; i < N; i++) { const a = hgt[Math.max(0, i - 1)], b = hgt[Math.min(N - 1, i + 1)]; vel[i] += (a + b - 2 * hgt[i]) * 190 * q - hgt[i] * 26 * q; vel[i] *= 1 - 2.1 * q; } for (let i = 0; i < N; i++) hgt[i] = Math.max(-12, Math.min(12, hgt[i] + vel[i] * q * 5)); }
  if (pour > 0) { pour -= dt; const m = N / 2 | 0; vel[m] -= 26 * dt * 6; vel[m + (Math.random() * 5 - 2 | 0)] += (Math.random() - .5) * 9; if (Math.random() < .5) bubbles.push({ u: .5 + (Math.random() - .5) * .16, y: ys + .04, d: ys + .1 + Math.random() * .24, r: .7 + Math.random() ** 2 * 2.2, down: true, a: 1 }); }
  if (show) {
    const e = .046;
    const body = () => { x.beginPath(); x.moveTo(X(L(ys)), Y(ys)); for (let i = 0; i <= N; i++) { const u = i / N; x.lineTo(X(mix(L(ys), Rr(ys), u)), Y(ys + Math.sin(u * Math.PI) * e) + (hgt[Math.min(i, N - 1)] || 0)); } x.lineTo(X(Rr(yB)), Y(yB)); x.quadraticCurveTo(X(.5), Y(yB + .05), X(L(yB)), Y(yB)); x.closePath(); };
    const g = x.createLinearGradient(0, Y(ys), 0, Y(yB)); g.addColorStop(0, 'rgba(58,132,206,.9)'); g.addColorStop(.3, 'rgba(74,152,224,.88)'); g.addColorStop(.72, 'rgba(38,112,196,.92)'); g.addColorStop(1, 'rgba(16,72,152,.96)');
    x.save(); body(); x.fillStyle = g; x.fill(); x.clip();
    const s = x.createLinearGradient(X(.2), 0, X(.8), 0); s.addColorStop(0, 'rgba(3,22,72,.75)'); s.addColorStop(.16, 'rgba(6,44,116,.35)'); s.addColorStop(.5, 'rgba(176,222,255,.34)'); s.addColorStop(.84, 'rgba(6,44,116,.3)'); s.addColorStop(1, 'rgba(3,22,72,.75)'); x.fillStyle = s; x.fillRect(X(0), 0, sz, H);
    const lens = x.createRadialGradient(X(.5), Y(yB), 2, X(.5), Y(yB), sz * .34); lens.addColorStop(0, 'rgba(190,232,255,.6)'); lens.addColorStop(.4, 'rgba(110,188,250,.28)'); lens.addColorStop(1, 'rgba(110,188,250,0)'); x.fillStyle = lens; x.fillRect(X(0), 0, sz, H);
    const lit = x.createLinearGradient(0, Y(ys), 0, Y(ys) + 26); lit.addColorStop(0, 'rgba(6,40,110,.5)'); lit.addColorStop(1, 'rgba(6,40,110,0)'); x.fillStyle = lit; x.fillRect(X(0), Y(ys), sz, 26);
    [[.31, .03, .3], [.37, .012, .4], [.66, .02, .24]].forEach(([u, w, o]) => { const q = x.createLinearGradient(0, Y(ys), 0, Y(yB)); q.addColorStop(0, `rgba(214,240,255,0)`); q.addColorStop(.3, `rgba(214,240,255,${o})`); q.addColorStop(1, `rgba(214,240,255,${o * .3})`); x.fillStyle = q; x.beginPath(); x.moveTo(X(u - .02), Y(ys)); x.lineTo(X(u - .02 + w), Y(ys)); x.lineTo(X(u + .02 + w), Y(yB)); x.lineTo(X(u + .02), Y(yB)); x.fill(); });
    bubbles = bubbles.filter(b => { b.y += (b.down ? .5 : -.17) * dt; if (b.down && b.y > Math.min(b.d, yB - .02)) b.down = false; b.u += Math.sin(t * 5 + b.r * 9) * .0006; if (!b.down && b.y < ys + .02) return false; const bx = X(b.u), by = Y(b.y), q = x.createRadialGradient(bx - b.r * .3, by - b.r * .35, 0, bx, by, b.r); q.addColorStop(0, 'rgba(255,255,255,.75)'); q.addColorStop(.4, 'rgba(190,228,255,.12)'); q.addColorStop(.8, 'rgba(8,48,110,.3)'); q.addColorStop(1, 'rgba(214,240,255,.75)'); x.beginPath(); x.arc(bx, by, b.r, 0, 7); x.fillStyle = q; x.fill(); return true; });
    x.restore();
    /* the surface, seen a little from above: dark, with light caught on it */
    const h = i => hgt[Math.min(i, N - 1)] || 0, edge = (x2, back) => { for (let i = 0; i <= N; i++) { const q = back ? N - i : i, u = q / N, d = Math.sin(u * Math.PI) * e; x2.lineTo(X(mix(L(ys), Rr(ys), u)), Y(ys + (back ? -d : d)) + h(q) * (back ? .4 : 1)); } };
    const cx = X(.5), cy = Y(ys), rx = sz * (Rr(ys) - L(ys)) / 2, ry = sz * e, stir = clamp(hgt.reduce((m, v) => Math.max(m, Math.abs(v)), 0) / 4);
    x.save(); x.beginPath(); edge(x); edge(x, true); x.closePath();
    const top = x.createLinearGradient(0, cy - ry, 0, cy + ry); top.addColorStop(0, 'rgba(120,186,236,.95)'); top.addColorStop(.3, 'rgba(34,92,160,.96)'); top.addColorStop(.7, 'rgba(8,38,92,.97)'); top.addColorStop(1, 'rgba(30,96,172,.96)'); x.fillStyle = top; x.fill(); x.clip();
    x.translate(cx, cy); x.scale(1, ry / rx);
    for (let k = 0; k < 4; k++) { const q = ((t * .55 + k / 4) % 1), o = (1 - q) * (.16 + stir * .7); x.beginPath(); x.arc(0, 0, rx * (.08 + q * .92), 0, 7); x.strokeStyle = `rgba(178,226,255,${o})`; x.lineWidth = 2.2; x.stroke(); }
    [[-.72, .5, .82, .9], [-.2, .34, .6, .5], [2.5, .55, .86, .85], [3.5, .4, .68, .55], [1.1, .3, .74, .4]].forEach(([p, l, r, o], i) => { x.beginPath(); x.arc(0, 0, rx * r, p + Math.sin(t * .8 + i) * .12, p + l + Math.sin(t * .8 + i) * .12); x.strokeStyle = `rgba(206,238,255,${o * (.65 + .35 * Math.sin(t * 1.7 + i * 2))})`; x.lineWidth = 5; x.lineCap = 'round'; x.stroke(); });
    x.restore();
    x.beginPath(); edge(x); x.strokeStyle = 'rgba(4,20,54,.75)'; x.lineWidth = 1.5; x.stroke(); x.save(); x.translate(0, 1.6); x.beginPath(); edge(x); x.strokeStyle = 'rgba(190,230,255,.55)'; x.lineWidth = .8; x.stroke(); x.restore();
    x.beginPath(); edge(x, true); x.strokeStyle = 'rgba(220,242,255,.6)'; x.lineWidth = .8; x.stroke();
  }
  if (pour > 0) { const a = clamp(pour * 5), y2 = Y(ys), w = 3.4 + Math.sin(t * 31) * .5, g = x.createLinearGradient(X(.5) - 5, 0, X(.5) + 5, 0); g.addColorStop(0, `rgba(210,238,255,${.85 * a})`); g.addColorStop(.45, `rgba(96,170,236,${.6 * a})`); g.addColorStop(.7, `rgba(255,255,255,${.95 * a})`); g.addColorStop(1, `rgba(120,190,245,${.7 * a})`); x.fillStyle = g; x.beginPath(); x.moveTo(X(.5) - w - 1, 0); for (let y = 0; y <= y2; y += 5) x.lineTo(X(.5) - w + Math.sin(y * .13 - t * 24) * .8, y); for (let y = y2; y >= 0; y -= 5) x.lineTo(X(.5) + w + Math.sin(y * .11 - t * 22) * .8, y); x.fill(); }
  if (pour > .05) for (let i = 0; i < 7; i++) { const a = t * 9 + i * 2.4, r = 3 + (i * 37 % 9); x.beginPath(); x.arc(X(.5) + Math.cos(a) * r, Y(ys) - Math.abs(Math.sin(a * 1.3)) * 5 + 1, .7 + i % 3 * .5, 0, 7); x.fillStyle = 'rgba(224,244,255,.85)'; x.fill(); }
  if (iGlass.complete && iGlass.naturalWidth) {
    x.drawImage(glassArt(), ox, oy, sz, sz);
    x.save(); x.globalAlpha = .5; [[.2, .245, .3], [.79, .752, .22]].forEach(([u1, u2, w]) => { x.beginPath(); x.moveTo(X(u1), Y(.13)); x.lineTo(X(u2), Y(.7)); x.lineWidth = w * 8; x.lineCap = 'round'; x.strokeStyle = 'rgba(255,255,255,.95)'; x.stroke(); }); x.restore();
    
  }
}

/* the photo glass, tinted once: its white walls turn blue, its bright edges stay */
let tinted; function glassArt() { if (tinted) return tinted; const c = tinted = document.createElement('canvas'); c.width = c.height = iGlass.naturalWidth; const x = c.getContext('2d'); x.globalAlpha = .82; x.drawImage(iGlass, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(34,108,196,.62)'; x.fillRect(0, 0, c.width, c.height); x.globalCompositeOperation = 'multiply'; x.globalAlpha = .55; x.drawImage(iGlass, 0, 0); x.globalCompositeOperation = 'destination-in'; x.globalAlpha = 1; x.drawImage(iGlass, 0, 0); return c; }

/* the moon: drag round the dial, more sleep lights more of it */
const A0 = Math.PI * .75, SW = Math.PI * 1.5;
function drawMoon() {
  const x = ctxOf($('#moonC'), 142, 142), c = 71, h = slp.v, f = clamp(h / goals().sleep), a = A0 + h / HMAX * SW, r = 45;
  x.lineCap = 'round'; const arc = (p, q, w, s) => { x.beginPath(); x.arc(c, c, 61, p, q); x.lineWidth = w; x.strokeStyle = s; x.stroke(); };
  for (let i = 0; i <= 24; i++) { const k = A0 + i / 24 * SW, l = i % 6 ? 53.5 : 52; x.beginPath(); x.moveTo(c + Math.cos(k) * l, c + Math.sin(k) * l); x.lineTo(c + Math.cos(k) * 55.5, c + Math.sin(k) * 55.5); x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,.38)'; x.stroke(); }
  arc(A0, A0 + SW, 3, 'rgba(255,255,255,.2)');
  if (h > .02) { x.save(); x.shadowColor = '#8f92ff'; x.shadowBlur = 9; arc(A0, a, 4, '#a9abff'); x.restore(); }
  if (iMoon.complete && iMoon.naturalWidth) {
    x.save(); x.shadowColor = `rgba(214,222,255,${f * .55})`; x.shadowBlur = 20; x.drawImage(iMoon, c - r, c - r, r * 2, r * 2); x.restore();
    if (f < .995) { x.save(); x.beginPath(); x.arc(c, c, r + .6, 0, 7); x.clip(); x.filter = 'none'; const k = Math.cos(f * Math.PI); for (let i = 0; i < 5; i++) { const w = r * k + (i - 2) * 1.6; x.beginPath(); x.arc(c, c, r + 2, Math.PI / 2, -Math.PI / 2); x.ellipse(c, c, Math.abs(w), r + 2, 0, -Math.PI / 2, Math.PI / 2, w < 0); x.fillStyle = 'rgba(9,14,34,.42)'; x.fill(); } x.restore(); }
  }
  x.save(); x.shadowColor = '#fff'; x.shadowBlur = 9; x.beginPath(); x.arc(c + Math.cos(a) * 61, c + Math.sin(a) * 61, 7.5, 0, 7); x.fillStyle = '#fff'; x.fill(); x.restore();
}

/* the hill: four lights of one place, stars, then pollen in the sun */
const lights = [...document.querySelectorAll('#scene img')], KEYS = [0, .34, .74, 1], IMG = [1520, 2688], SUN = [.77, .315], DOGS = .583; let box = {};
function measure() { const w = $('#scene').clientWidth, h = $('#scene').clientHeight, k = Math.max(w / IMG[0], h / IMG[1]) * 1.07, pg = $('#today'), top = pg.hidden ? DOGS * IMG[1] * k + (box.y ?? 0) : $('.pair').offsetTop; box = { w, h, k, x: (w - IMG[0] * k) * .5, y: clamp(top - DOGS * IMG[1] * k - 1, h - IMG[1] * k, 0) };
  lights.forEach(i => { i.style.cssText += `;width:${IMG[0] * k}px;height:${IMG[1] * k}px;left:${box.x}px;top:${box.y}px`; }); $('#burst').style.setProperty('--x', box.x + SUN[0] * IMG[0] * k + 'px'); $('#burst').style.setProperty('--y', box.y + SUN[1] * IMG[1] * k + 'px'); $('#slide').style.setProperty('--w', $('#slide').clientWidth + 'px'); }
const stars = Array.from({ length: 34 }, (_, i) => ({ u: Math.random(), v: Math.random() ** 1.4 * .3, r: .5 + Math.random() * .9, p: i * 1.7 })), motes = Array.from({ length: 26 }, () => ({ u: Math.random(), v: Math.random(), r: .7 + Math.random() * 1.6, s: .006 + Math.random() * .014, p: Math.random() * 7 }));
let lastV = -1;
function drawScene(t, dt) {
  const v = clamp(pct.v);
  if (v !== lastV) { lights.forEach((el, i) => { if (i) el.style.opacity = i === 3 ? clamp((v - .8) / .2) ** 1.5 : clamp((v - KEYS[i - 1]) / (KEYS[i] - KEYS[i - 1])); }); document.querySelectorAll('.mist').forEach(m => m.style.setProperty('--o', (1 - v) * .9)); $('#burst').style.opacity = v > .985 ? .62 : 0; lastV = v; }
  if (S.calm) return;
  const x = ctxOf($('#air'), box.w, box.h), n = clamp(1 - v / .4);
  if (n > 0) for (const s of stars) { if (s.u > .5 && s.v > .13) continue; x.globalAlpha = n * (.25 + .6 * Math.abs(Math.sin(t * .7 + s.p))); x.fillStyle = '#eaf0ff'; x.beginPath(); x.arc(s.u * box.w, s.v * box.h, s.r, 0, 7); x.fill(); }
  const m = clamp((v - .8) / .2); if (m > 0) for (const p of motes) { p.v -= p.s * dt * 2; p.u += Math.sin(t * .5 + p.p) * .0005; if (p.v < -.02) p.v = 1.02; x.globalAlpha = m * (.2 + .6 * Math.abs(Math.sin(t * .9 + p.p))); x.fillStyle = '#ffe6ab'; x.beginPath(); x.arc(p.u * box.w, p.v * box.h, p.r, 0, 7); x.fill(); }
  x.globalAlpha = 1;
}
let last = 0, shown = -1;
function frame(ms) {
  const t = ms / 1000, dt = clamp(t - last, .001, .034); last = t;
  pct.step(dt); wat.step(dt); slp.step(dt);
  drawScene(t, dt);
  pages[tab]?.frame?.(t, dt);
  if (!$('#today').hidden) { const y = $('#today').scrollTop; if (y < 420) drawRing(t); if (y < 760) { drawGlass(t, dt); drawMoon(); } }
  const n = Math.round(clamp(pct.v) * 100); if (n !== shown) { shown = n; $('#score').textContent = n; }
  requestAnimationFrame(frame);
}

/* ---- screen ---- */
const put = (el, t) => { if (el.textContent !== String(t)) el.textContent = t; };
let title = '', wasFull = null;
function setTitle(t) { if (t === title) return; title = t; const h = $('#title'); h.textContent = ''; t.split(' ').forEach((w, i) => { const s = document.createElement('span'); s.textContent = w; s.style.animationDelay = i * 45 + 'ms'; h.append(s, ' '); }); }
const hm = h => `${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, '0')}`;
function paint() {
  const d = day(), g = goals(), s = score(), r = run(), n = left(), hr = now().getHours();
  pct.to = s / 100; wat.to = clamp(d.water / g.water); slp.to = d.sleep ?? 0;
  const hi = hr < 4 || hr >= 18 ? 'Good evening' : hr < 12 ? 'Good morning' : 'Good afternoon';
  setTitle(s === 100 ? 'Everything done.' : s === 0 ? `${hi}${S.name ? ', ' + S.name : ''}.` : `${s >= 50 ? 'On track.' : 'Good start.'} ${n} left today.`);
  $('#dayBtn').setAttribute('aria-pressed', late); put($('#dayBtn'), late ? 'Back to today' : 'Yesterday'); put($('#date'), new Date(today + 'T12:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })); put($('#dayChip'), `Day ${r.n} of ${DAYS}`);
  put($('#line'), s === 100 ? `The sun is up on day ${r.n}.` : r.on ? `Day ${r.n} counts. Now bring the sun up.` : `Reach ${bar()} and day ${r.n} counts.`);
  put($('#streak'), r.row); put($('#streak').nextElementSibling, r.row === 1 ? 'day in a row' : 'days in a row'); put($('#level'), r.lv); $('#xp').style.transform = `scaleX(${r.part})`;
  $('#rough').hidden = S.hard; $('#hardChip').hidden = !S.hard; $('#rough').setAttribute('aria-pressed', d.rough); put($('#rough'), d.rough ? 'Low day' : 'Low day?');
  put($('#waterMeta'), `${d.water} of ${g.water}`); $('#less').disabled = !d.water;
  put($('#sleepMeta'), `Goal ${hm(g.sleep).replace(':00', '')}`); put($('#hours'), d.sleep == null ? 'Drag me' : hm(d.sleep));
  put($('#sleepNote'), d.sleep == null ? 'How long was it?' : d.sleep >= g.sleep ? 'Good night.' : d.sleep >= g.sleep - 1.5 ? 'Nearly there.' : 'Go easy today.');
  $('#moon').setAttribute('aria-valuenow', d.sleep ?? 0); $('#moon').setAttribute('aria-valuetext', d.sleep == null ? 'Not logged' : hm(d.sleep) + ' hours');
  put($('#walkMeta'), `${g.walk} min`); $('#walkCard').classList.toggle('done', d.walk); const sl = $('#slide'); sl.classList.toggle('done', d.walk); put(sl.querySelector('span'), d.walk ? 'Done' : 'Slide to finish'); if (!sl.held) glide(d.walk ? 1 : 0);
  document.querySelectorAll('#lists li').forEach(li => { const on = li.isOn(); li.classList.toggle('on', on); const b = li.querySelector('.tick'); b.setAttribute('aria-pressed', on); b.disabled = !li.querySelector('input').value.trim(); });
  $('#habitBox').hidden = d.rough && !S.hard;
  put($('#pathDay'), `Day ${r.n} of ${DAYS}`); $('#dots').childNodes.forEach((i, k) => { i.className = (k < r.before || (k === r.before && r.on) ? 'on' : '') + (k === r.before ? ' now' : ''); });
  $('#sapling').style.setProperty('--g', mix(.46, 1, (r.before + r.on) / DAYS));
  pages[tab]?.paint?.();
  if (wasFull === false && s === 100 && tab === 'me') celebrate(); wasFull = s === 100;
}
const change = f => { const a = run(); f(day()); save(); paint(); pay(a); };
/* every step pays out where the finger was: "+12 XP", and a new level gets its moment */
let at = [200, 400]; addEventListener('pointerup', e => { const r = $('#phone').getBoundingClientRect(); at = [e.clientX - r.left, e.clientY - r.top]; }, true);
const nameRank = w => App.rank?.(w) || '';
function pay(a) {
  const b = run(), n = b.total - a.total; if (n < 1) return; const el = (c, t) => { const e = document.createElement('div'); e.className = c; e.textContent = t; $('#phone').append(e); return e; };
  const old = document.querySelector('.pop'), sum = n + (old && performance.now() - old.at < 900 ? old.sum : 0); old?.remove(); const p = el('pop', `+${sum} XP`); p.sum = sum; p.at = performance.now(); p.style.left = clamp(at[0], 44, $('#phone').clientWidth - 44) + 'px'; p.style.top = at[1] - 26 + 'px'; p.animate(S.calm ? [{ opacity: 1 }, { opacity: 1, offset: .7 }, { opacity: 0 }] : [{ opacity: 0, transform: 'translate(-50%,10px) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-14px) scale(1.1)', offset: .22 }, { opacity: 1, transform: 'translate(-50%,-34px) scale(1)', offset: .7 }, { opacity: 0, transform: 'translate(-50%,-56px)' }], { duration: 1150, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => p.remove();
  const ra = nameRank(a.wins), rb = nameRank(b.wins), up = b.lv > a.lv, rk = rb !== ra && b.wins > a.wins; if (!up && !rk) return;
  document.querySelector('.lvup')?.remove(); const l = el('lvup', ''); l.setAttribute('role', 'status'); const i = document.createElement('img'), t = document.createElement('b'), s = document.createElement('span'); i.src = 'img/sapling.webp'; i.alt = ''; t.textContent = rk ? rb : `Level ${b.lv}`; s.textContent = rk ? `${b.wins} days won` : 'New level'; l.append(i, t, s);
  l.animate(S.calm ? [{ opacity: 1 }, { opacity: 1, offset: .9 }, { opacity: 0 }] : [{ opacity: 0, transform: 'scale(.7)' }, { opacity: 1, transform: 'scale(1)', offset: .14 }, { opacity: 1, transform: 'scale(1)', offset: .82 }, { opacity: 0, transform: 'scale(1.06)' }], { duration: 2400, easing: 'ease-out' }).onfinish = () => l.remove();
}
function celebrate() {
  if (S.calm) return; $('#today').scrollTo({ top: 0, behavior: 'smooth' });
  $('#burst').animate([{ opacity: 0, transform: 'scale(.15)' }, { opacity: 1, transform: 'scale(1.35)', offset: .45 }, { opacity: .62, transform: 'scale(1)' }], { duration: 2600, delay: 500, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
  $('.dial').animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }, { transform: 'scale(1)' }], { duration: 1100, delay: 650, easing: 'ease-in-out' });
}
function sparks(el) { if (S.calm) return; for (let i = 0; i < 11; i++) { const s = document.createElement('i'), a = i / 11 * 6.28 + Math.random() * .4, r = 24 + Math.random() * 22; s.className = 'spark'; el.append(s); s.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(.1)`, opacity: 0 }], { duration: 620 + Math.random() * 260, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => s.remove(); } }

/* lists: tap the bead to tick, tap the words to change them, empty the words to remove a habit */
function row(text, hint, isOn, toggle, rename) {
  const li = document.createElement('li'), b = document.createElement('button'), i = document.createElement('input');
  b.className = 'tick'; b.type = 'button'; b.setAttribute('aria-label', 'Done: ' + (text || hint)); b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 12.6l3.3 3.3L17 9"/></svg>';
  i.value = text; i.placeholder = hint; i.setAttribute('aria-label', hint); i.autocomplete = 'off'; i.enterKeyHint = 'done';
  li.isOn = isOn; b.onclick = () => { const was = isOn(); change(toggle); if (!was) sparks(b); };
  i.oninput = () => { b.setAttribute('aria-label', 'Done: ' + (i.value || hint)); rename(i.value, false); }; i.onkeydown = e => { if (e.key === 'Enter') i.blur(); }; i.onblur = () => rename(i.value, true);
  li.append(b, i); return li;
}
function lists() {
  $('#top').replaceChildren(...day().top.map((_, n) => row(day().top[n].t, ['The one that matters most', 'Then this', 'And this'][n], () => { const x = day().top[n]; return x.d && !!x.t.trim(); }, d => { d.top[n].d = !d.top[n].d; }, v => change(d => { d.top[n].t = v; if (!v.trim()) d.top[n].d = false; }))));
  $('#habits').replaceChildren(...S.habits.map(h => row(h.t, 'Habit', () => did(h), d => { d.done[h.id] = did(h) ? 0 : h.n; }, (v, end) => { if (end && !v.trim()) { S.habits = S.habits.filter(x => x !== h); save(); lists(); } else { h.t = v; save(); } paint(); })));
  paint();
}
$('#add').onsubmit = e => { e.preventDefault(); const v = $('#addText').value.trim(); if (!v) return; S.habits.push(habit(v, 'grit', { art: S.habits.length % 12 })); $('#addText').value = ''; save(); lists(); };

$('#plus').onclick = () => { change(d => { d.water = Math.min(20, d.water + 1); }); pour = S.calm ? 0 : .95; };
$('#less').onclick = () => change(d => { d.water = Math.max(0, d.water - 1); });
$('#rough').onclick = () => change(d => { d.rough = !d.rough; });

{ const m = $('#moon'); let on = false;
  const set = h => { const v = clamp(Math.round(h * 4) / 4, 0, HMAX); if (v !== day().sleep) change(d => { d.sleep = v; }); };
  const at = e => { const r = m.getBoundingClientRect(); let a = Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) - A0; a = (a + Math.PI * 4) % (Math.PI * 2); if (a > SW) a = a > SW + (Math.PI * 2 - SW) / 2 ? 0 : SW; const h = a / SW * HMAX; if (on === 2 && Math.abs(h - (day().sleep ?? 0)) > 6) return; on = 2; set(h); };
  m.onpointerdown = e => { on = 1; m.setPointerCapture(e.pointerId); at(e); }; m.onpointermove = e => { if (on) at(e); }; m.onpointerup = e => { if (on) at(e); on = false; }; m.onpointercancel = () => { on = false; };
  m.onkeydown = e => { const k = { ArrowRight: .25, ArrowUp: .25, ArrowLeft: -.25, ArrowDown: -.25 }[e.key]; if (k) { e.preventDefault(); set((day().sleep ?? 7) + k); } }; }

const sl = $('#slide'); let sk = 0, sa;
const setK = k => { sk = k; sl.style.setProperty('--k', k); };
function glide(to) { cancelAnimationFrame(sa); if (S.calm) return setK(to); const sp = new Spring(sk, 260, 28); sp.to = to; let p = performance.now(); const go = n => { sp.step(clamp((n - p) / 1000, .001, .034)); p = n; setK(clamp(sp.v)); if (sp.v !== sp.to) sa = requestAnimationFrame(go); }; if (sk !== to) sa = requestAnimationFrame(go); }
{ let x0 = 0, k0 = 0, moved = false; const span = () => sl.clientWidth - 52;
  sl.onpointerdown = e => { cancelAnimationFrame(sa); sl.held = true; moved = false; x0 = e.clientX; k0 = sk; sl.setPointerCapture(e.pointerId); };
  sl.onpointermove = e => { if (!sl.held) return; if (Math.abs(e.clientX - x0) > 4) moved = true; setK(clamp(k0 + (e.clientX - x0) / span())); };
  const end = () => { if (!sl.held) return; sl.held = false; const was = day().walk, is = moved ? (was ? sk > .55 : sk > .7) : was; change(d => { d.walk = is; }); if (is && !was) sparks(sl.querySelector('.knob')); };
  sl.onpointerup = end; sl.onpointercancel = end;
  sl.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); change(d => { d.walk = !d.walk; }); } }; }

/* pages: four tabs, plus screens that open on top of a tab */
const pages = { me: {} }, elOf = p => $(p === 'me' ? '#today' : '#' + p); let tab = 'me', from = 'me';
function show(p) {
  const el = elOf(p), sub = el.classList.contains('sub'); if (sub && !elOf(tab).classList.contains('sub')) from = tab; if (p !== tab) pages[tab]?.leave?.(); tab = p;
  document.querySelectorAll('main.page').forEach(m => { m.hidden = m !== el; }); el.scrollTop = p === 'me' ? el.scrollTop : 0;
  if (!sub) document.querySelectorAll('nav button').forEach((b, i) => { if (b.dataset.tab === p) { b.setAttribute('aria-current', 'page'); $('#thumb').style.setProperty('--i', i); } else b.removeAttribute('aria-current'); });
  deep(); if (p === 'me') lists(); else pages[p]?.paint?.();
}
document.querySelectorAll('nav button').forEach(b => { b.onclick = () => show(b.dataset.tab); });
document.addEventListener('click', e => { const b = e.target.closest('[data-open],.back'); if (b) show(b.classList.contains('back') ? from : b.dataset.open); });
const deep = () => $('#scene').style.setProperty('--deep', tab === 'me' ? clamp($('#today').scrollTop / 420) : clamp(.25 + elOf(tab).scrollTop / 420));
document.querySelectorAll('main.page').forEach(m => m.addEventListener('scroll', deep, { passive: true }));

$('#more').onclick = () => { $('#sName').value = S.name; $('#sWater').value = S.goal.water; $('#sSleep').value = S.goal.sleep; $('#sWalk').value = S.goal.walk; $('#sCalm').checked = S.calm; $('#sHard').checked = S.hard; $('#sShare').checked = S.share; $('#sheet').showModal(); };
$('#sheet').onclose = () => { const num = (el, a, b, old) => { const v = parseFloat($(el).value); return Number.isFinite(v) ? clamp(v, a, b) : old; }; S.name = $('#sName').value.trim(); S.goal = { water: Math.round(num('#sWater', 1, 16, S.goal.water)), sleep: num('#sSleep', 4, 11, S.goal.sleep), walk: Math.round(num('#sWalk', 5, 240, S.goal.walk)) }; S.calm = $('#sCalm').checked; S.hard = $('#sHard').checked; S.share = $('#sShare').checked; document.body.classList.toggle('calm', S.calm); save(); paint(); };
$('#sheet').onclick = e => { if (e.target === $('#sheet')) $('#sheet').close(); };

const turn = () => { const k = late ? back(keyOf(now()), 1) : keyOf(now()); if (k !== today) { today = k; wasFull = null; $('#today').scrollTop = 0; lists(); pages[tab]?.paint?.(); } };
document.addEventListener('visibilitychange', () => { if (!document.hidden) turn(); }); setInterval(turn, 30000);
$('#dayBtn').onclick = () => { late = !late; turn(); };
$('#dots').append(...Array.from({ length: DAYS }, () => document.createElement('i')));
document.body.classList.toggle('calm', S.calm); addEventListener('resize', measure);
window.App = { wave: () => [...hgt], $, Q, DEMO, KEY, SES, DAYS, now, uid, clamp, mix, back, keyOf, get S() { return S; }, set S(v) { S = v; }, get today() { return today; }, get late() { return late; }, get tab() { return tab; }, day, newDay, blank, change, save, store, hooks, habit, habits, amt, did, week, due, rowOf, won, bar, xpOf, score, run, goals, pages, show, lists, paint, pay, put, hm, sparks, drawRing, Spring, turn,
  start() { measure(); lists(); requestAnimationFrame(frame); } };
})();
