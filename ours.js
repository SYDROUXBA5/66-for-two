(() => {
'use strict';
/* what belongs to both: one flat box of rows, "kind:id" -> value. Each row travels alone, so two phones rarely collide */
const { $, Q, DEMO, h, icon, pick, toast, edit, money, nice, art, put, uid, clamp, TICK } = App, { addDays, mondayOf, dow, daysInMonth, pad } = Parse;
const OKEY = 'sixtysix.ours.' + (App.SES ? 'u.' + App.SES.id : Q.get('ours') || (DEMO ? 'demo' : Q.get('space') || 'me'));
const real = () => App.keyOf(App.now()), me = () => App.S.id;
let O; const read = () => { try { O = JSON.parse(localStorage.getItem(OKEY)); } catch { O = null; } O = O || ({}); }; read();
const keep = () => { try { localStorage.setItem(OKEY, JSON.stringify(O)); } catch { /* private mode */ } };
const set = (k, v) => { if (v == null) delete O[k]; else O[k] = v; keep(); App.hooks.forEach(f => f()); redraw(); };
const all = kind => Object.keys(O).filter(k => k.startsWith(kind + ':')).map(k => [k, O[k]]);
const people = () => all('person').map(([k, v]) => ({ id: k.slice(7), ...v })).sort((a, b) => (b.id === me()) - (a.id === me()));
const other = () => people().find(p => p.id !== me());
const nameOf = id => (id === me() ? App.S.name || 'Me' : O['person:' + id]?.name || 'Partner');
/* the week game: shared to-dos and bills give 1, time together gives 2. Each phone writes only its own points, so none get lost */
const earn = n => { const k = `pts:${mondayOf(real())}:${me()}`; O[k] = { n: Math.max(0, (O[k]?.n || 0) + n) }; };
const aim = () => O['treat:now']?.target || 12, got = (w, id) => all('pts').filter(([k]) => k.startsWith(`pts:${w}:`) && (!id || k.endsWith(':' + id))).reduce((a, [, v]) => a + v.n, 0);
const weeks = () => { const ws = new Set(all('pts').map(([k]) => k.split(':')[1])), w = mondayOf(real()); let row = got(w) >= aim() ? 1 : 0; for (let x = addDays(w, -7); got(x) >= aim(); x = addDays(x, -7)) row++; return { won: [...ws].filter(x => got(x) >= aim()).length, row }; };
const redraw = () => { if (App.tab === 'ours') paint(); if (App.tab === 'goals') goals(); };
const drop = (k, what) => { const v = O[k]; set(k, null); toast(what + ' deleted', () => set(k, v)); };


/* I am here: my name for the other one, and today's score only if I said so */
function hello() {
  const p = O['person:' + me()], n = App.S.name || 'Me', key = 'peek:' + me(), t = real(); let ch = false;
  if (p?.name !== n) { O['person:' + me()] = { name: n }; ch = true; }
  if (App.S.share) { if (!App.late) { const v = { k: t, score: App.score(), row: App.run().row }; if (JSON.stringify(O[key]) !== JSON.stringify(v)) { O[key] = v; ch = true; } } } else if (O[key]) { delete O[key]; ch = true; }
  if (ch) keep();
}
App.hooks.unshift(hello); addEventListener('storage', e => { if (e.key === OKEY) { read(); redraw(); } });

/* ---- schedule ---- */
const falls = (e, k) => { if (k < e.day) return false; if (k === e.day) return true; const r = e.rep; if (!r) return false; if (r.type === 'week') return r.days.includes(dow(k)); const last = daysInMonth(+k.slice(0, 4), +k.slice(5, 7)), d = Math.min(+e.day.slice(8), last); return +k.slice(8) === d && (r.type === 'month' || k.slice(5, 7) === e.day.slice(5, 7)); };
const onDay = k => [...all('event').filter(([, e]) => falls(e, k)), ...all('todo').filter(([, e]) => e.due === k && !e.d), ...bills(k.slice(0, 7)).filter(b => b.on === k && !b.paid).map(b => [b.key, { ...b.v, bill: true }])].sort((a, b) => (a[1].time ?? -1) - (b[1].time ?? -1));
const clock = m => `${m / 60 | 0}:${pad(m % 60)}`;
let sel = real(), wk = 0, list = 'do';
const whoDot = id => (id ? h('span.who' + (id === me() ? '.mine' : ''), { title: nameOf(id), 'aria-label': 'for ' + nameOf(id) }, nameOf(id)[0]?.toUpperCase()) : null);

/* ---- bills ---- */
function bills(m) {                                              // what falls in month m, plus what was left unpaid the month before
  const out = [], one = (key, v, mm, late) => { const first = v.day.slice(0, 7); if (mm < first || (v.every === 'once' && mm !== first) || (v.every === 'year' && mm.slice(5) !== first.slice(5))) return; const paid = v.paid?.[mm], on = `${mm}-${pad(Math.min(+v.day.slice(8), daysInMonth(+mm.slice(0, 4), +mm.slice(5))))}`; if (late && paid) return; out.push({ key, v, mm, on, paid, late }); };
  const prev = addDays(m + '-01', -1).slice(0, 7); for (const [k, v] of all('bill')) { if (m === real().slice(0, 7)) one(k, v, prev, true); one(k, v, m, false); } return out.sort((a, b) => !!a.paid - !!b.paid || (a.on < b.on ? -1 : 1));
}

const of = () => [['', 'Both'], ...people().slice(0, 2).map(p => [p.id, nameOf(p.id)])];
const F = {
  event: (k, v) => edit(v.t ? 'Event' : 'New event', [['t', 'What', 'text', { need: true, big: true }], ['day', 'Day', 'date', { need: true }], ['time', 'Time', 'time'], ['dur', 'Minutes', 'number', { min: 5, max: 1440 }], ['who', 'For', 'pick', { of: of() }], ['rep', 'Again', 'pick', { of: [['', 'Once'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']] }]],
    { ...v, who: v.who || '', time: v.time == null ? '' : `${pad(v.time / 60 | 0)}:${pad(v.time % 60)}`, rep: v.rep?.type || '' }, o => { const keepDays = v.rep?.type === 'week' && o.rep === 'week' && o.day === v.day; set(k, { ...v, ...o, t: o.t || v.t || 'Event', day: o.day || v.day, who: o.who || null, dur: o.dur || 60, time: o.time ? +o.time.slice(0, 2) * 60 + +o.time.slice(3, 5) : null, rep: !o.rep ? null : o.rep === 'week' ? { type: 'week', days: keepDays ? v.rep.days : [dow(o.day)] } : { type: o.rep } }); }, O[k] && (() => drop(k, v.t))),
  todo: (k, v) => edit('To-do', [['t', 'What', 'text', { need: true, big: true }], ['list', 'List', 'pick', { of: [['do', 'To do'], ['buy', 'Shopping']] }], ['who', 'For', 'pick', { of: of() }], ['due', 'By', 'date']], { ...v, who: v.who || '' }, o => set(k, { ...v, ...o, t: o.t || v.t, who: o.who || null, due: o.due || null }), O[k] && (() => drop(k, v.t))),
  bill: (k, v) => edit('Bill', [['t', 'What', 'text', { need: true, big: true }], ['amt', 'Amount in £', 'number', { min: 0, step: .01, need: true }], ['day', 'Due', 'date', { need: true }], ['every', 'Again', 'pick', { of: [['once', 'Once'], ['month', 'Monthly'], ['year', 'Yearly']] }], ['who', 'Who pays', 'pick', { of: of() }]], { ...v, who: v.who || '' }, o => set(k, { ...v, ...o, t: o.t || v.t, amt: o.amt ?? v.amt, day: o.day || v.day, who: o.who || null }), O[k] && (() => drop(k, v.t))),
};
const open = k => F[k.split(':')[0]](k, O[k]);
$('#quick').onsubmit = e => {
  e.preventDefault(); const raw = $('#quickText').value.trim(); if (!raw) return; $('#quickText').value = '';
  const n = App.now(), r = Parse.sort(raw, sel > real() && !/\b(today|tomorrow|tonight|mon|tue|wed|thu|fri|sat|sun|next|in|on)/i.test(raw) && /\d\s?(am|pm|:)/i.test(raw) ? sel : real(), n.getHours() * 60 + n.getMinutes(), list), k = r.kind + ':' + uid(); if (r.kind === 'todo') { r.v.at = Date.now(); list = r.v.list; } set(k, r.v);
  if (r.kind === 'event') { sel = r.v.day; wk = Math.round((new Date(mondayOf(sel) + 'T12:00') - new Date(mondayOf(real()) + 'T12:00')) / 6048e5); paint(); }
  toast(r.kind === 'event' ? `${r.v.t}, ${nice(r.v.day)}${r.v.time == null ? '' : ' ' + clock(r.v.time)}` : r.kind === 'bill' ? `${r.v.t}, ${money(r.v.amt)}, ${{ once: 'once', month: 'every month', year: 'every year' }[r.v.every]}` : `${r.v.t}, on ${r.v.list === 'buy' ? 'the shopping list' : 'your to-dos'}`, () => set(k, null));
};

const tickBtn = (on, label, f) => { const b = h('button.tick', { 'aria-pressed': on, 'aria-label': label, onclick: () => { if (!on) App.sparks(b); f(); } }, icon(TICK)); return b; };
const line = (key, title, sub, right, tick) => h('li' + (tick?.on ? '.on' : ''), {}, tick && tickBtn(tick.on, 'Done: ' + title, tick.f), h('button.open', { onclick: () => open(key) }, h('b', {}, title), sub && h('small', {}, sub)), right);
const empty = t => h('li.empty', {}, t);

const rings = {};
function duo() {
  const t = real(), ps = people(), o = other(), box = $('#duo'), pk = id => { const v = O['peek:' + id]; return v?.k === t ? v : null; };
  const one = (id, name) => { const mine = id === me(), v = mine ? { score: App.late ? O['peek:' + id]?.score ?? 0 : App.score() } : pk(id); const c = rings[id] ||= h('canvas', { width: 1, height: 1 }); return h('div.mini', {}, h('div.r', {}, c, v ? h('b', {}, String(v.score)) : icon('M7 11V8.5a5 5 0 0 1 10 0V11M6 11h12v8.5H6z', 'lock')), h('span', {}, name), h('small', {}, v ? 'score today' : o || mine ? 'keeps it private' : 'not here yet')); };
  const left = all('todo').filter(([, x]) => !x.d && x.list === 'do').length + onDay(t).filter(([k]) => k.startsWith('event')).length;
  put($('#oTitle'), left ? `${left} ${left === 1 ? 'thing' : 'things'} for us.` : 'Nothing waiting for us.');
  const n = all('note').filter(([, v]) => v.to === me()).sort((a, b) => (a[1].at < b[1].at ? 1 : -1))[0], both = pk(me()) && o && pk(o.id);
  box.replaceChildren(one(me(), App.S.name || 'Me'), h('div.say', {}, n ? h('p.love', {}, '“' + n[1].t + '”', h('small', {}, nameOf(n[1].by))) : h('p.love.dim', {}, both ? `${Math.min(pk(me()).row, pk(o.id).row)} days in a row, both of you.` : o ? 'A kind word goes a long way.' : 'Your partner shows up here once they join.'), h('button.pill', { onclick: send, disabled: !o }, 'Leave a note')), one(o?.id || 'none', o ? o.name : 'Partner'),
    team(o));
  App.drawRing(1, rings[me()], (App.late ? 0 : App.score()) / 100, 104); App.drawRing(1, rings[o?.id || 'none'], o && pk(o.id) ? pk(o.id).score / 100 : 0, 104);
}
function team(o) {
  const w = mondayOf(real()), a = got(w, me()), b = got(w) - a, n = a + b, T = aim(), t = O['treat:now']?.t, row = weeks().row, win = n >= T, left = 7 - (dow(real()) + 6) % 7;
  return h('div.team', {}, h('div.foot', {}, h('div', {}, h('b', {}, win ? (t ? `Earned: ${t}` : 'Week won together') : t || 'Pick a treat to win'), h('span', {}, win ? `${n} points this week` : `${T - n} more ${T - n === 1 ? 'point' : 'points'}, ${left} ${left === 1 ? 'day' : 'days'} left`)), h('button.pill' + (t ? '' : '.lit'), { onclick: treat }, t ? 'Change' : 'Pick')), h('div.tube.two2', { role: 'progressbar', 'aria-valuenow': n, 'aria-valuemax': T, 'aria-label': 'Points this week' }, h('i', { style: `width:${clamp(a / Math.max(T, n)) * 100}%` }), h('i.b', { style: `width:${clamp(b / Math.max(T, n)) * 100}%` })), h('p.key', {}, h('span', {}, h('i'), `Me ${a}`), h('span', {}, h('i.b'), `${o ? o.name : 'Partner'} ${b}`), row > 0 && h('span', {}, `${row} ${row === 1 ? 'week' : 'weeks'} won in a row`)));
}
const treat = () => edit('Our weekly treat', [['t', 'If we make it, we get', 'text', { need: true, big: true, hint: 'Pub lunch, film night, lie-in' }], ['target', 'Points to reach', 'number', { min: 3, max: 200 }]], { t: O['treat:now']?.t, target: aim() }, v => set('treat:now', { t: v.t, target: Math.round(v.target || 12) }));
const send = () => edit('Leave a note', [['t', 'Your note', 'lines', { hint: 'One line is plenty' }]], {}, v => { const t = v.t.trim().slice(0, 240); if (!t) return; all('note').filter(([, x]) => x.by === me()).forEach(([k]) => { delete O[k]; }); set('note:' + uid(), { t, by: me(), to: other().id, at: App.now().toISOString() }); toast('Note left for ' + other().name); });

function paint() {
  const t = real(), w = addDays(mondayOf(t), wk * 7); duo();
  /* week */
  $('#strip').replaceChildren(h('button.nudge', { 'aria-label': 'Week before', onclick: () => { wk--; sel = addDays(sel, -7); paint(); } }, icon('M14 6l-6 6 6 6')), ...[0, 1, 2, 3, 4, 5, 6].map(i => { const k = addDays(w, i), n = onDay(k).length; return h('button.dayb' + (k === t ? '.now' : ''), { 'aria-pressed': k === sel, 'aria-label': `${nice(k)}, ${n} planned`, onclick: () => { sel = k; paint(); } }, h('small', {}, 'MTWTFSS'[i]), h('b', {}, String(+k.slice(8))), h('i', { style: `--n:${Math.min(3, n)}` })); }), h('button.nudge', { 'aria-label': 'Week after', onclick: () => { wk++; sel = addDays(sel, 7); paint(); } }, icon('M10 6l6 6-6 6')));
  put($('#weekMeta'), nice(sel)); const day = onDay(sel);
  $('#agenda').replaceChildren(...(day.length ? day.map(([k, e]) => { const li = line(k, e.t, e.bill ? 'Bill, ' + money(e.amt) : k[0] === 't' ? 'To-do' : e.time == null ? 'All day' : `${clock(e.time)} to ${clock((e.time + e.dur) % 1440)}`, whoDot(e.who)); li.prepend(h('i.stem' + (e.who ? e.who === me() ? '.mine' : '.theirs' : ''))); return li; }) : [empty('A free day.')]));
  /* lists */
  const todo = all('todo'), of2 = x => todo.filter(([, v]) => v.list === x && !v.d).length; pick($('#tPick'), [['do', `To do ${of2('do') || ''}`.trim()], ['buy', `Shopping ${of2('buy') || ''}`.trim()]], list, v => { list = v; paint(); });
  const show = todo.filter(([, v]) => v.list === list && (!v.d || v.on === t)).sort((a, b) => a[1].d - b[1].d || (a[1].at || 0) - (b[1].at || 0));
  $('#tList').replaceChildren(...(show.length ? show.map(([k, v]) => line(k, v.t, v.d ? 'Done by ' + nameOf(v.by) : v.due ? v.due < t ? 'Late, ' + nice(v.due) : 'By ' + nice(v.due).replace(/^To/, 'to') : null, whoDot(v.who), { on: v.d, f: () => { if (!v.d) earn(1); else if (v.by === me() && v.on >= mondayOf(t)) earn(-1); set(k, { ...v, d: !v.d, by: me(), on: t }); } })) : [empty(list === 'buy' ? 'Nothing to buy.' : 'All done here.')]));
  /* bills */
  const m = t.slice(0, 7), bs = bills(m), sum = f => bs.filter(f).reduce((a, b) => a + b.v.amt, 0), tot = sum(() => true), paid = sum(b => b.paid);
  put($('#billMeta'), App.now().toLocaleDateString('en-GB', { month: 'long' })); put($('#billLeft'), money(tot - paid)); put($('#billSay'), tot ? tot === paid ? 'left. All paid.' : `left of ${money(tot)}` : 'to pay. Type one above.'); $('#billBar').style.transform = `scaleX(${tot ? paid / tot : 0})`;
  $('#billList').replaceChildren(...bs.map(b => line(b.key, b.v.t, b.paid ? 'Paid by ' + nameOf(b.paid) : (b.on < t ? 'Late, ' : '') + nice(b.on), h('span.sum', {}, money(b.v.amt)), { on: !!b.paid, f: () => { const p = { ...b.v.paid }; if (p[b.mm]) { delete p[b.mm]; earn(-1); } else { p[b.mm] = b.v.who || me(); earn(1); } set(b.key, { ...b.v, paid: p }); } })));
}

/* ---- four goals for two ---- */
const G = [['money', 'Money', 'Savings', 10], ['health', 'Health', 'Walks together', 4], ['us', 'Us', 'Date nights', 1], ['big', 'Big project', 'Our big project', 6]];
const pics = { money: ['jar'], health: ['boots'], us: ['pub'], big: ['frame'] };
const part = (g, v) => (g === 'money' ? (v.target ? clamp((v.now || 0) / v.target) : 0) : g === 'big' ? (v.steps?.length ? v.steps.filter(s => s.d).length / v.steps.length : 0) : clamp((v.n?.[span(g)] || 0) / (v.target || 1)));
const span = g => (g === 'health' ? mondayOf(real()) : real().slice(0, 7)), goalOf = ([g, , t]) => ({ t, target: g === 'health' ? 3 : g === 'us' ? 2 : null, ...O['goal:' + g] });
function goals() {
  $('#goalList').replaceChildren(...G.map(g => {
    const [k, label] = g, v = goalOf(g), p = part(k, v), key = 'goal:' + k, n = v.n?.[span(k)] || 0;
    const c = art(h('article.card.pic.goal'), pics[k], .62); c.style.setProperty('--p', p);
    const big = k === 'money' ? (v.target ? money(v.now || 0) : 'Pick a target') : k === 'big' ? (v.steps?.length ? v.steps.find(s => !s.d)?.t || 'Finished' : 'Add the first step') : `${n} of ${v.target}`;
    const sub = k === 'money' ? (v.target ? `of ${money(v.target)}` : '') : k === 'big' ? (v.steps?.length ? `Step ${Math.min(v.steps.length, v.steps.filter(s => s.d).length + 1)} of ${v.steps.length}` : '') : k === 'health' ? 'this week' : 'this month';
    const act = k === 'money' ? ['Add money', () => edit('Add money', [['x', 'Amount in £', 'number', { min: -1e7, step: .01, need: true, big: true }]], {}, o => { if (o.x) { set(key, { ...v, now: Math.max(0, Math.round(((v.now || 0) + o.x) * 100) / 100) }); toast(`${money(o.x)} added`, () => set(key, v)); } })]
      : k === 'big' ? [v.steps?.some(s => !s.d) ? 'Step done' : 'Edit steps', () => { const i = v.steps?.findIndex(s => !s.d) ?? -1; if (i < 0) return change(); set(key, { ...v, steps: v.steps.map((s, j) => (j === i ? { ...s, d: true } : s)) }); toast(v.steps[i].t + ' done', () => set(key, v)); }]
        : ['We did it', () => { earn(2); set(key, { ...v, n: { ...v.n, [span(k)]: n + 1 } }); toast(v.t + ', 2 points for us', () => { earn(-2); set(key, v); }); }];
    const change = () => edit(label, k === 'big' ? [['t', 'Name', 'text', { need: true, big: true }], ['steps', 'Steps, one per line', 'lines', { hint: 'Get three quotes' }]] : k === 'money' ? [['t', 'Name', 'text', { need: true, big: true }], ['target', 'Target in £', 'number', { min: 1 }], ['now', 'Saved so far', 'number', { min: 0, step: .01 }]] : [['t', 'Name', 'text', { need: true, big: true }], ['target', k === 'health' ? 'Times a week' : 'Times a month', 'number', { min: 1, max: 31 }]],
      { ...v, steps: v.steps?.map(s => s.t).join('\n') }, o => { if (k === 'big') o.steps = o.steps.split('\n').map(s => s.trim()).filter(Boolean).map(t => ({ t, d: !!v.steps?.find(s => s.t === t)?.d })); else o.target = o.target || v.target; set(key, { ...v, ...o, t: o.t || v.t }); });
    c.append(h('button.round.sm', { 'aria-label': 'Change ' + v.t, onclick: change }, icon('M4 20l1-4L16 5l3 3L8 19z')), h('p.over', {}, label), h('h2.big', {}, v.t), h('div.foot', {}, h('div', {}, h('b', {}, big), h('span', {}, sub)), h('button.pill.lit', { onclick: act[1] }, act[0])), h('div.tube', { role: 'progressbar', 'aria-valuenow': Math.round(p * 100), 'aria-label': v.t }, h('i')));
    return c;
  }));
}
App.pages.ours = { paint }; App.pages.goals = { paint: goals };
App.ours = { weeks, got, aim, get O() { return O; }, set O(v) { O = v; keep(); redraw(); }, all, set, keep, people, falls, bills, read, OKEY };
hello();
})();
