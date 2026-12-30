(() => {
'use strict';
const { $, h, icon, art, PLACES, pick, toast, edit, put, uid, clamp, mix, back, amt, did, due, rowOf, week, pages, TICK, DAYS } = App;
const S = () => App.S;
const KIND = { body: ['Body', 'M12 4.5a2.2 2.2 0 1 0 0 .1M5 10h14M12 10v5M12 15l-3.5 5.5M12 15l3.5 5.5'], rest: ['Rest', 'M19 14.5A7.5 7.5 0 1 1 10 5a6 6 0 0 0 9 9.5z'], mind: ['Mind', 'M12 6.5C10 5 7 4.6 4 5v13c3-.4 6 0 8 1.5 2-1.5 5-1.9 8-1.5V5c-3-.4-6 0-8 1.5zM12 6.5v13'], grit: ['Grit', 'M3 19l6.4-11 4 6.5 2.2-3.5L21 19z'], us: ['Us', 'M12 19.5C6 15.5 4 12.5 4 9.5a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 3-2 6-8 10z'] };
const KINDS = Object.keys(KIND);

/* ---- ranks: the oak we grow ---- */
const RANKS = [[0, 'Acorn'], [3, 'Sprout'], [7, 'Seedling'], [14, 'Sapling'], [25, 'Young oak'], [40, 'Tall oak'], [55, 'Great oak'], [66, 'King oak']];
const rankOf = w => { let i = 0; RANKS.forEach(([n], j) => { if (w >= n) i = j; }); return i; };

App.rank = w => RANKS[rankOf(w)][1];
let show = 'todo';
function paint() {
  const r = App.run(), i = rankOf(r.wins), [at, name] = RANKS[i], nx = RANKS[i + 1];
  put($('#cRow'), r.row); put($('#cXp'), r.total.toLocaleString('en-GB')); put($('#cLv'), r.lv); put($('#rankT'), name); put($('#qSay'), r.on ? `${App.score()} points. Today counts.` : `${App.score()} points. Reach ${App.bar()} and today counts.`); $('#qBar').style.transform = `scaleX(${App.score() / 100})`; $('#qGoal').style.left = App.bar() + '%'; { const e = $('#qDay'); e.replaceChildren(`Day ${r.n}`, h('small', {}, ` of ${DAYS}`)); }
  put($('#rankP'), nx ? `${nx[0] - r.wins} more ${nx[0] - r.wins === 1 ? 'day' : 'days'} to ${nx[1]}` : 'All 66 days won.');
  $('#rankTree').style.setProperty('--g', mix(.62, 1, clamp(r.wins / DAYS))); $('#rankBar').replaceChildren(...RANKS.slice(1).map(([n], j) => h('i', { style: `--f:${clamp((r.wins - RANKS[j][0]) / (n - RANKS[j][0]))}` })));
  let again = $('#again'); if (r.wins >= DAYS && !again) { again = h('button.pill.wide2', { id: 'again', onclick: () => { const old = S().from; S().from = Parse.addDays(App.today, 1); App.save(); toast('A new 66 starts tomorrow', () => { S().from = old; App.save(); App.lists(); paint(); }); } }, 'Plant a new oak'); $('#rank').after(again); } else if (again && r.wins < DAYS) again.remove();
  const hs = S().habits, open = hs.filter(x => due(x) && !did(x)), done = hs.filter(x => did(x)), rest = hs.filter(x => !due(x)); pick($('#qPick'), [['todo', `To do ${open.length || ''}`.trim()], ['done', `Done ${done.length || ''}`.trim()]], show, v => { show = v; paint(); });
  const now = show === 'todo' ? open : [...done, ...rest];
  $('#qList').replaceChildren(...now.map((x, i) => card(x, show === 'todo' && !i)), ...(now.length ? [] : [h('p.note.none', {}, show === 'todo' ? hs.length ? 'Every quest is done for today.' : 'Add your first quest.' : 'Nothing ticked yet.')]));
}
const xpFor = x => { const hs = App.habits().length || 1; return Math.round((40 / hs + (x.lv - 1) * 10) * (S().hard ? 1.5 : 1)); };
/* a quest: slide along it to fill it up, or tap the bead to finish it; tap the words to change it */
function card(x, first) {
  const c = art(h('article.card.pic.quest' + (first ? '.next' : '')), PLACES[x.art % PLACES.length], first ? .55 : .38), n = amt(x), on = did(x), row = rowOf(x), wk = week(x) + on; let k = clamp(n / x.n); c.style.setProperty('--p', k);
  const val = h('span.val', {}), say = v => { val.textContent = x.n > 1 || x.unit ? `${v} of ${x.n} ${x.unit}`.trim() : ''; }; say(n);
  const setTo = v => { const was = did(x); App.change(d => { d.done[x.id] = v; }); if (did(x) && !was) { const nw = document.querySelector('#quests .none') || $('#qPick'); App.sparks(nw); toast(`${x.t}, done`, () => App.change(d => { d.done[x.id] = n; })); } };
  c.append(h('i.wash'), h('span.flame' + (row ? '' : '.off'), {}, icon('M12 3c1 3.5 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .5 1.5 1.2 2 2 2 .5-3-.5-5 1-8z'), x.per < 7 ? `${row} wk` : `${row} d`),
    h('button.open', { 'aria-label': 'Change ' + x.t, onclick: () => { if (!moved) change(x); } }, first && h('small.over', {}, 'Start here'), h('b', {}, x.t), h('span.facts', {}, h('span', {}, x.per >= 7 ? 'Every day' : `${Math.min(wk, x.per)} of ${x.per} this week`), h('span', {}, `+${xpFor(x)} XP`), h('span.lv', { 'aria-label': ['Easy', 'Medium', 'Hard'][x.lv - 1] }, h('i'), h('i' + (x.lv > 1 ? '' : '.o')), h('i' + (x.lv > 2 ? '' : '.o'))), h('span.lvt', {}, ['Easy', 'Medium', 'Hard'][x.lv - 1]), val)));
  const b = h('button.tick.big', { 'aria-pressed': on, 'aria-label': 'Done: ' + x.t, onclick: () => { if (!on) App.sparks(b); setTimeout(() => setTo(on ? 0 : x.n), on || S().calm ? 0 : 330); if (!on) { b.setAttribute('aria-pressed', true); c.style.setProperty('--p', 1); } } }, icon(TICK), first && h('span', {}, 'I did it')); c.append(b);
  let x0 = null, k0, moved = false;
  if (x.n > 1) { c.classList.add('slides'); c.onpointerdown = e => { if (e.target.closest('.tick')) return; x0 = e.clientX; k0 = k; moved = false; };
    c.onpointermove = e => { if (x0 == null) return; const dx = e.clientX - x0; if (!moved && Math.abs(dx) < 8) return; if (!moved) c.setPointerCapture(e.pointerId); moved = true; k = clamp(k0 + dx / c.clientWidth); c.classList.add('held'); c.style.setProperty('--p', k); say(step(k)); };
    const step = q => { const s = x.n <= 12 ? (Number.isInteger(x.n) ? 1 : .5) : x.n <= 60 ? 1 : 5; return Math.min(x.n, Math.round(q * x.n / s) * s); };
    c.onpointerup = c.onpointercancel = e => { if (x0 == null) return; x0 = null; c.classList.remove('held'); if (moved && e.type === 'pointerup') { setTo(step(k)); setTimeout(() => { moved = false; }, 0); } else if (moved) paint(); }; }
  return c;
}
const change = x => { const fresh = !x; x ||= App.habit('', 'body', { art: S().habits.length % PLACES.length });
  edit(fresh ? 'New quest' : 'Quest', [['t', 'What', 'text', { need: true, big: true, hint: 'Stretch for 10 minutes' }], ['n', 'How many', 'number', { min: .5, max: 1000, step: .5 }], ['unit', 'Of what', 'text', { hint: 'pages, km, reps' }], ['per', 'Days a week', 'pick', { of: [[7, '7'], [5, '5'], [3, '3'], [2, '2'], [1, '1']] }], ['on', 'Grows', 'pick', { of: KINDS.map(k => [k, KIND[k][0]]) }], ['lv', 'Effort', 'pick', { of: [[1, 'Easy'], [2, 'Medium'], [3, 'Hard']] }], ['art', 'Picture', 'art']], x,
    o => { if (!o.t && fresh) return; Object.assign(x, o, { t: o.t || x.t, n: o.n || 1, unit: o.unit.slice(0, 14) }); if (fresh) { S().habits.push(x); show = 'todo'; } App.save(); App.lists(); }, fresh ? null : () => { const i = S().habits.indexOf(x); S().habits.splice(i, 1); App.save(); App.lists(); toast(x.t + ' deleted', () => { S().habits.splice(i, 0, x); App.save(); App.lists(); }); }); };
$('#qAdd').onclick = () => change();
pages.quests = { paint };

/* ---- growth: five strengths, counted from what was really done ---- */
const days = () => Object.keys(S().days).filter(k => k <= App.today).sort();
function gain(k) { const d = S().days[k], g = S().goal, o = { body: 0, rest: 0, mind: 0, grit: 0, us: 0 }; if (!d) return o;
  o.body += (d.walk ? 3 : 0) + (d.work?.length || 0) * 4; o.rest += clamp((d.sleep || 0) / g.sleep) * 4 + clamp(d.water / g.water) * 2; o.mind += Math.min(6, (d.focus || 0) / 25 * 1.5); o.grit += (d.top || []).filter(x => x.d).length + (App.won(k) || (k === App.today && App.score() >= App.bar()) ? 1.5 : 0);
  S().habits.forEach(x => { if (did(x, k)) o[x.on] += 1 + x.lv; }); return o; }
let view = 'now';
function growth() {
  const ks = days(), sum = Object.fromEntries(KINDS.map(k => [k, 10])), first = {}; ks.forEach((k, i) => { const g = gain(k); KINDS.forEach(a => { sum[a] += g[a]; if (!i) first[a] = sum[a]; }); });
  const r = App.run(), used = Math.max(1, ks.length), todo = DAYS - Math.min(DAYS, r.wins), val = a => Math.round(view === 'first' ? first[a] ?? 10 : view === 'now' ? sum[a] : sum[a] + (sum[a] - 10) / used * todo);
  pick($('#gPick'), [['first', 'Day 1'], ['now', 'Now'], ['end', 'Day 66']], view, v => { view = v; growth(); });
  const order = [...KINDS].sort((a, b) => val(b) - val(a)), top = order[0], low = order[4], max = Math.max(...KINDS.map(val), 1), flat = val(top) === val(low), wk = Object.fromEntries(KINDS.map(k => [k, 0])); ks.filter(k => k > back(App.today, 7)).forEach(k => { const g = gain(k); KINDS.forEach(a => { wk[a] += g[a]; }); });
  const lvl = h('article.card.level', {}, h('div.slab', {}, h('b', {}, String(r.lv)), h('span', {}, 'Level')), h('div', {}, h('p.xpn', {}, h('b', {}, r.total.toLocaleString('en-GB')), ' XP'), h('div.meter', {}, h('i', { style: `transform:scaleX(${r.part})` })), h('p.note', {}, `${r.more.toLocaleString('en-GB')} XP to level ${r.lv + 1}`)));
  const NATURE = { body: 'The Hill Walker', rest: 'The Deep Sleeper', mind: 'The Quiet Thinker', grit: 'The Oak Heart', us: 'The Hearth Keeper' }, NEXT = { body: ['A workout is worth 30 XP.', 'Start a workout', 'gym'], rest: ['Log last night and fill your glass.', 'Log sleep', 'me'], mind: ['25 minutes of focus is worth 10 XP.', 'Start focus', 'focus'], grit: ['Clear your Top 3 today.', 'See my Top 3', 'me'], us: ['Do one thing together today.', 'Do something together', 'ours'] };
  const base = 10, shape = f => KINDS.map((k, i) => { const w = i * Math.PI * 2 / 5 - Math.PI / 2, d = 74 * Math.max(.1, Math.min(1, f(k) / max)); return `${(130 + Math.cos(w) * d).toFixed(1)},${(104 + Math.sin(w) * d).toFixed(1)}`; }).join(' '), web = h('div.web', { role: 'img', 'aria-label': KINDS.map(k => `${KIND[k][0]} ${val(k)}`).join(', ') });
  web.innerHTML = `<svg viewBox="0 -8 260 214">${[1, .66, .33].map(z => `<polygon class="g" points="${shape(() => max * z)}"/>`).join('')}<polygon class="now" points="${shape(val)}"/><polygon class="was" points="${shape(() => base)}"/>${KINDS.map((k, i) => { const w = i * Math.PI * 2 / 5 - Math.PI / 2, x = 130 + Math.cos(w) * 96, y = 104 + Math.sin(w) * 90 - (i ? 0 : 9); return `<text x="${x.toFixed(0)}" y="${(y + 1).toFixed(0)}" class="${k === top && !flat ? 'top' : ''}">${KIND[k][0]}</text><text class="n" x="${x.toFixed(0)}" y="${(y + 16).toFixed(0)}">${val(k)}</text>`; }).join('')}</svg>`;
  const wkAvg = (i, n) => { const l = ks.filter(k => k < App.today && k >= back(App.today, i + n) && k < back(App.today, i)).map(k => S().past[k]).filter(v => v != null); return l.length ? l.reduce((x, y) => x + y, 0) / l.length : null; }, w1 = wkAvg(0, 7), w2 = wkAvg(7, 7), up = w1 != null && w2 != null ? Math.round(w1 - w2) : null;
  const band = art(h('div.pic.band', {}, h('p.over', {}, 'Your nature'), h('h2.big', {}, flat ? 'Still an acorn' : NATURE[top])), { body: ['steps'], rest: ['bed'], mind: ['book'], grit: ['tower'], us: ['mugs'] }[top], .6);
  const who = h('article.card.nature', {}, band, web, h('div.trio', {}, h('div', {}, h('small', {}, 'Strongest'), h('b', {}, flat ? 'Too early' : KIND[top][0]), h('span', {}, flat ? '' : `+${Math.round(wk[top])} this week`)), h('div', {}, h('small', {}, 'Grow next'), h('b', {}, flat ? 'All five' : KIND[low][0]), h('span', {}, flat ? '' : `${val(top) - val(low)} behind`)), h('div', {}, h('small', {}, 'This week'), h('b', {}, w1 == null ? 'No days yet' : `${Math.round(w1)} a day`), h('span', {}, up == null ? '' : up === 0 ? 'same as last' : `${up > 0 ? '+' : ''}${up} on last`))),
    h('p.do', {}, flat ? 'Win your first day and your shape starts to show.' : NEXT[low][0]), h('button.pill.wide.lit', { 'data-open': flat ? 'quests' : NEXT[low][2] }, flat ? 'See my quests' : NEXT[low][1]));
  const five = h('article.card.five', {}, ...KINDS.map(a => h('div.stat' + (a === top && !flat ? '.top' : ''), {}, icon(KIND[a][1]), h('span', {}, KIND[a][0], h('small', {}, wk[a] >= 1 && view === 'now' ? `+${Math.round(wk[a])} this week` : '')), h('div.thin', {}, h('i', { style: `--p:${val(a) / max}` })), h('b', {}, String(val(a))))), h('p.note', {}, flat ? 'Everyone starts at 10. What you do raises it.' : view === 'end' ? `Where you land if you keep this pace for ${todo} more days.` : view === 'first' ? 'Where you started.' : `Up from 10 each on day 1.`));
  /* the last two weeks */
  const last = Array.from({ length: 14 }, (_, i) => back(App.today, 13 - i)), sc = k => (k === App.today ? App.score() : S().past[k]), chart = h('article.card', {}, h('h2', {}, 'Score, last 14 days'), h('div.bars', { role: 'img', 'aria-label': last.map(k => `${App.nice(k)} ${sc(k) ?? 'none'}`).join(', '), style: `--bar:${App.bar()}` }, ...last.map(k => { const v = sc(k); return h('div' + (v >= App.bar(k) ? '.on' : '') + (k === App.today ? '.now' : ''), { style: `--v:${v || 0}` }, h('i'), h('small', {}, 'SMTWTFS'[Parse.dow(k)])); })), h('p.note', {}, `The line is ${App.bar()}. Above it, the day counts.`));
  /* then and now */
  const full = ks.filter(k => k < App.today), a = full.slice(0, 5), b = full.slice(-5), avg = (l, f) => l.reduce((x, k) => x + f(S().days[k]), 0) / (l.length || 1), rows = [['Sleep', d => d.sleep || 0, v => App.hm(Math.round(v * 12) / 12)], ['Water', d => d.water, v => v.toFixed(1)], ['Focus', d => d.focus || 0, v => Math.round(v) + ' min']];
  const ba = h('article.card', {}, h('h2', {}, 'Then and now'), full.length >= 10 ? h('div.then', {}, ...rows.map(([t, f, say]) => h('div', {}, h('span', {}, t), h('small', {}, say(avg(a, f))), h('b', {}, say(avg(b, f)))))) : h('p.note', {}, `Ready in ${10 - full.length} ${10 - full.length === 1 ? 'day' : 'days'}: your first five days next to your last five.`), full.length >= 10 && h('p.note', {}, 'A day on average, first five against last five.'));
  /* what helps, only said when there is enough to go on */
  const tests = [['a full night', d => d.sleep >= S().goal.sleep - .5], ['a walk', d => d.walk], ['focus time', d => d.focus >= 25], ['all your water', d => d.water >= S().goal.water]].map(([t, f]) => { const y = full.filter(k => f(S().days[k])), n = full.filter(k => !f(S().days[k])), m = l => l.reduce((x, k) => x + S().past[k], 0) / l.length; return { t, y: y.length, n: n.length, d: m(y) - m(n) }; }).filter(x => x.y >= 3 && x.n >= 3 && x.d >= 3).sort((x, y) => y.d - x.d)[0];
  const tip = art(h('article.card.pic.tip', {}, h('p.over', {}, 'What helps you'), h('h2.big', {}, tests ? `+${Math.round(tests.d)} points` : 'Too early to say'), h('p', {}, tests ? `Your score on days with ${tests.t}, against days without.` : 'This needs at least three days with something and three without.'), tests && h('button.pill', { 'data-open': tests.t === 'focus time' ? 'focus' : 'me' }, 'Do it today')), ['sun', 1.4, .6, .36], .5);
  $('#gBox').replaceChildren(lvl, $('#gPick'), five, who, tip, chart, ba);
}
pages.growth = { paint: growth };

/* ---- badges: 24 places on the hill ---- */
const row = n => () => [best(), n], wins = n => c => [c.wins, n], tot = (f, n) => c => [c.ds.reduce((a, d) => a + f(d), 0), n], cnt = (f, n) => c => [c.ds.filter(f).length, n], yes = f => c => [+!!f(c), 1];
function best() { const l = Object.keys(S().past).filter(k => App.won(k) || (k === App.today && App.score() >= App.bar())).sort(); let m = 0, n = 0; l.forEach((k, i) => { n = i && back(k, 1) === l[i - 1] ? n + 1 : 1; m = Math.max(m, n); }); return m; }
const full3 = d => d.top?.length === 3 && d.top.every(x => x.d && x.t.trim());
const B = [['First light', 'Win one day', wins(1), ['first', 2, .2, .45]], ['Three dawns', 'Win 3 days', wins(3), ['before', 2, .25, .28]], ['One week', '7 days in a row', row(7), ['steps']], ['Full sun', 'Score 100 once', c => [c.hundred, 1], ['sun', 3, .77, .315]],
  ['Good dogs', 'Finish 10 walks', tot(d => +d.walk, 10), ['sun', 5, .655, .565]], ['Clear water', 'Drink 100 glasses', tot(d => d.water, 100), ['jug']], ['Deep sleep', 'Sleep 7 full nights', cnt(d => d.sleep >= S().goal.sleep, 7), ['bed']], ['Quiet hour', 'Focus for 60 minutes', tot(d => d.focus || 0, 60), ['book']],
  ['Strong roots', 'Finish a workout', tot(d => d.work?.length || 0, 1), ['bell']], ['Clean sheet', 'Clear your Top 3 on 5 days', cnt(full3, 5), ['desk']], ['Back again', 'Win the day after a miss', yes(c => c.ks.some((k, i) => i && App.won(k) && !App.won(back(k, 1)) && c.ks[0] < back(k, 1))), ['first', 2.4, .3, .55]], ['Still counts', 'Win on a low day', yes(c => c.ks.some(k => S().days[k]?.rough && App.won(k))), ['mugs']],
  ['Two weeks', '14 days in a row', row(14), ['tower']], ['Ten hours', 'Focus for 600 minutes', tot(d => d.focus || 0, 600), ['fire']], ['Iron bark', 'Finish 10 workouts', tot(d => d.work?.length || 0, 10), ['before', 4, .82, .53]], ['Hard ground', 'Win 3 Hard Mode days', c => [c.ks.filter(k => S().days[k]?.hard && App.won(k)).length, 3], ['gorge']],
  ['Halfway up', 'Win 33 days', wins(33), ['before', 1.6, .7, .3]], ['Five suns', 'Score 100 five times', c => [c.hundred, 5], ['sun', 1.6, .7, .32]], ['Pack leaders', 'Finish 50 walks', tot(d => +d.walk, 50), ['boots']], ['A new habit', '21 days in a row', row(21), ['mat']],
  ['Home team', 'Tick 10 shared to-dos', () => [App.ours.all('todo').filter(([, v]) => v.d).length, 10], ['food']], ['Treat time', 'Reach a week goal together', () => [App.ours.weeks().won, 1], ['frame']], ['Date night', 'Reach your date goal', () => { const g = App.ours.O['goal:us'], t = g?.target || 2; return [Math.max(0, ...Object.values(g?.n || {})), t]; }, ['pub']], ['King oak', 'Win all 66 days', wins(66), ['sun', 1.25, .7, .35]]];
const ctx = () => { const ks = Object.keys(S().past).filter(k => k <= App.today).sort(); return { ks, ds: ks.map(k => S().days[k]).filter(Boolean), wins: ks.filter(k => App.won(k)).length, hundred: ks.filter(k => S().past[k] === 100).length }; };
function earn(quiet) { const c = ctx(), got = S().got ||= {}, fresh = []; B.forEach(([t, , f]) => { const [v, n] = f(c); if (!got[t] && v >= n) { got[t] = App.today; fresh.push(t); } }); if (fresh.length) { App.store(); if (!quiet && fresh.length === 1 && App.tab !== 'badges') toast(`New badge: ${fresh[0]}`); } return got; }
let sel = null;
function badges() {
  const got = earn(true), c = ctx(), n = B.filter(([t]) => got[t]).length, near = B.map(([t, how, f], i) => { const [v, m] = f(c); return { i, t, how, v, m, p: v / m }; }).filter(x => !got[x.t]).sort((a, b) => b.p - a.p)[0]; put($('#bNote'), `${n} of ${B.length} found.` + (near ? ` Closest: ${near.t}.` : ''));
  $('#bGrid').replaceChildren(...B.map(([t, how, f, p], i) => { const on = !!got[t], [v, m] = f(c), b = h('button.badge' + (on ? '.on' : ''), { 'aria-pressed': sel === i, 'aria-label': `${t}. ${how}. ${on ? 'Found' : `${Math.floor(v)} of ${m}`}`, onclick: () => { sel = sel === i ? null : i; badges(); } }, h('span.halo', { style: `--p:${on ? 1 : clamp(v / m)}` }, h('span.disc')), h('b', {}, t), h('small', {}, on && sel !== i ? App.nice(got[t]).replace(/^\w{3}, /, '') : on || m === 1 || sel === i ? how : `${Math.floor(v)} of ${m}`)); art(b.querySelector('.disc'), p, 1); return b; }));
}
pages.badges = { paint: () => { sel = null; badges(); } }; let bt; App.hooks.push(() => { clearTimeout(bt); bt = setTimeout(earn, 700); }); earn(true);

/* ---- focus: the same glass tube, emptying ---- */
let len = 25, ac, rang = 0; const F = () => S().focus, left = () => { const f = F(); return !f ? len * 60 : f.left != null ? f.left : Math.max(0, (f.end - Date.now()) / 1000); };
const chime = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime + .02; [523, 659, 784].forEach((q, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = q; g.gain.setValueAtTime(0, t + i * .22); g.gain.linearRampToValueAtTime(.16, t + i * .22 + .02); g.gain.exponentialRampToValueAtTime(.001, t + i * .22 + 1.6); o.connect(g).connect(ac.destination); o.start(t + i * .22); o.stop(t + i * .22 + 1.7); }); } catch { /* no sound here */ } };
function end(full) { const f = F(); if (!f) return; const was = App.run(); const min = full ? f.len : Math.floor(f.len - left() / 60), k = f.day && S().days[f.day] ? f.day : App.today; S().focus = null; if (min > 0) S().days[k].focus = (S().days[k].focus || 0) + min; if (k !== App.today && S().days[k].xp != null) S().days[k].xp += Math.floor(min / 25) * 10; App.save(); if (full) chime(); toast(min > 0 ? `${min} focused minutes saved` : 'Stopped'); focus(); App.paint(); App.pay(was); }
function focus() {
  const f = F(), run = f && f.left == null, d = S().days[App.today]?.focus || 0; if (f) len = f.len;
  pick($('#fPick'), [[15, '15'], [25, '25'], [50, '50'], [90, '90']], len, v => { if (!F()) { len = v; focus(); } }); $('#fPick').hidden = !!f; put($('#fGo'), !f ? 'Start' : run ? 'Pause' : 'Carry on'); $('#fStop').hidden = !f;
  put($('#fNote'), !f ? d ? `${d} minutes so far today.` : 'Pick a length, put the phone down.' : run ? 'Phone down. The hill can wait.' : 'Paused.');
  const wk = [6, 5, 4, 3, 2, 1, 0].map(i => back(App.today, i)), v = wk.map(k => S().days[k]?.focus || 0), m = Math.max(...v, 50), s = v.reduce((a, b) => a + b, 0);
  $('#fWeek').replaceChildren(h('h2', {}, 'Last 7 days'), h('span.meta', {}, `${Math.floor(s / 60)} h ${s % 60} min`), h('div.bars.low', { role: 'img', 'aria-label': wk.map((k, i) => `${App.nice(k)} ${v[i]} minutes`).join(', ') }, ...wk.map((k, i) => h('div' + (v[i] ? '.on' : '') + (i === 6 ? '.now' : ''), { style: `--v:${v[i] / m * 100}` }, h('i'), h('small', {}, 'SMTWTFS'[Parse.dow(k)])))));
  tickF();
}
const tickF = () => { const s = Math.ceil(left()); put($('#fTime'), `${s / 60 | 0}:${Parse.pad(s % 60)}`); };
$('#fGo').onclick = () => { const f = F(); try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { /* no sound */ } if (!f) S().focus = { len, end: Date.now() + len * 6e4, day: App.today }; else if (f.left == null) S().focus = { ...f, left: left() }; else S().focus = { len: f.len, day: f.day, end: Date.now() + f.left * 1000 }; App.save(); focus(); };
$('#fStop').onclick = () => end(false);
pages.focus = { paint: focus, frame(t) { App.drawRing(t, $('#fRing'), clamp(left() / (len * 60))); tickF(); } };
const due2 = () => { const f = F(); if (f && f.left == null && Date.now() >= f.end) end(true); }; setInterval(due2, 500);

/* ---- workout: tick the sets, the rest starts itself ---- */
let front = null;
const PLANS = () => S().plans ||= [{ id: 'full', t: 'Full body', art: 1, moves: [['Squat', 3, 12], ['Push-up', 3, 10], ['Row', 3, 12], ['Plank, seconds', 3, 40]] }, { id: 'legs', t: 'Legs and hills', art: 3, moves: [['Lunge', 3, 12], ['Hip raise', 3, 15], ['Calf raise', 3, 20], ['Hill sprint', 4, 1]] }, { id: 'ease', t: 'Slow stretch', art: 6, moves: [['Hips, seconds', 2, 60], ['Back, seconds', 2, 60], ['Shoulders, seconds', 2, 45]] }];
const setsOf = p => p.moves.reduce((a, m) => a + m[1], 0), mins = p => Math.round(setsOf(p) * 2.3 + 4), lastOf = p => days().reverse().find(k => S().days[k].work?.some(w => w.t === p.t));
let rest = 0;
function gym() {
  const g = S().gym, box = $('#gymBox'), p = g && PLANS().find(x => x.id === g.id);
  if (!p) { S().gym = null; const l = days().reverse().flatMap(k => (S().days[k].work || []).map(w => [k, w])).slice(0, 5);
    const go = q => { S().gym = { id: q.id, at: Date.now(), sets: q.moves.map(() => 0) }; App.save(); gym(); $('#gym').scrollTop = 0; }, order = [...PLANS()].sort((a, b) => ((lastOf(a) || '') < (lastOf(b) || '') ? -1 : (lastOf(a) || '') > (lastOf(b) || '') ? 1 : 0));   // longest ago comes first
const first = order.find(q => q.id === front) || order[0], d = lastOf(first), info = q => `${mins(q)} min, ${setsOf(q)} sets`;
    return box.replaceChildren(h('article.card.plan.first', {}, art(h('div.pic.band', {}, h('button.round.sm', { 'aria-label': 'Change ' + first.t, onclick: () => plan(first) }, icon('M4 20l1-4L16 5l3 3L8 19z')), h('p.over', {}, front ? 'Your pick' : 'Best next'), h('h2.big', {}, first.t)), PLACES[first.art % PLACES.length], .6), h('p.facts2', {}, info(first), h('b', {}, `+${S().hard ? 45 : 30} XP`)), h('ol.moves', {}, ...first.moves.map(m => h('li', {}, m[0].replace(', seconds', ''), h('small', {}, `${m[1]} x ${m[2]}${/seconds/.test(m[0]) ? ' s' : ''}`)))), d && h('p.note', {}, `Last done ${App.nice(d).toLowerCase()}.`), h('button.pill.wide.lit', { onclick: () => go(first) }, 'Start workout')),
      h('article.card.others', {}, h('h2', {}, 'Or choose'), ...order.filter(q => q !== first).map(q => h('button.other', { onclick: () => { front = q.id; gym(); $('#gym').scrollTo({ top: 0, behavior: 'smooth' }); } }, art(h('i.thumb'), PLACES[q.art % PLACES.length], 1), h('span', {}, h('b', {}, q.t), h('small', {}, info(q)))))),
      h('button.pill.wide2', { onclick: () => plan() }, 'Build a session'), h('article.card', {}, h('h2', {}, 'Recent'), h('ul', {}, ...(l.length ? l.map(([k, w]) => h('li.plain', {}, h('b', {}, w.t), h('small', {}, `${App.nice(k)}, ${w.min} min, ${w.sets} sets`))) : [h('li.empty', {}, 'Your sessions land here.')])))); }
  const doneN = g.sets.reduce((a, b) => a + b, 0), all = setsOf(p);
  box.replaceChildren(h('article.card.live', {}, h('h2.big', {}, p.t), h('p.note', { id: 'gClock' }), h('div.meter', {}, h('i', { style: `transform:scaleX(${doneN / all})` }))), ...p.moves.map(([t, n, r], i) => h('article.card.move' + (g.sets[i] >= n ? '.ok' : ''), {}, h('b', {}, t), h('small', {}, `${n} sets of ${r}`), h('div.sets', {}, ...Array.from({ length: n }, (_, j) => { const on = j < g.sets[i], b = h('button.tick', { 'aria-pressed': on, 'aria-label': `${t}, set ${j + 1}`, onclick: () => { g.sets[i] = on && j === g.sets[i] - 1 ? j : j + 1; if (!on) { rest = Date.now() + 6e4; } else rest = 0; App.save(); gym(); if (!on) App.sparks([...document.querySelectorAll('#gymBox .move')][i].querySelectorAll('.tick')[j]); } }, icon(TICK)); return b; })))),
    h('button.pill.wide.lit', { onclick: () => { const min = Math.max(1, Math.round((Date.now() - g.at) / 6e4)); if (doneN) App.change(d => { (d.work ||= []).push({ t: p.t, min: Math.min(min, 240), sets: doneN }); }); S().gym = null; rest = 0; App.save(); gym(); toast(doneN ? `${p.t} saved, ${doneN} sets` : 'Nothing ticked, not saved'); } }, 'Finish'), h('button.pill.wide2', { onclick: () => { const o = S().gym; S().gym = null; App.save(); gym(); toast('Session dropped', () => { S().gym = o; App.save(); gym(); }); } }, 'Drop this session')); clock();
}
const clock = () => { const g = S().gym, e = $('#gClock'); if (!g || !e) return; const s = Math.floor((Date.now() - g.at) / 1000), r = Math.ceil((rest - Date.now()) / 1000); if (rest && r <= 0) { rest = 0; chime(); } put(e, rest ? `Rest, ${r} s` : `${s / 60 | 0}:${Parse.pad(s % 60)} on the clock`); }; setInterval(clock, 500);
const plan = q => { const fresh = !q; q ||= { id: uid(), t: '', art: 0, moves: [] }; edit(fresh ? 'New session' : 'Session', [['t', 'Name', 'text', { need: true, big: true }], ['moves', 'Moves, one per line', 'lines', { hint: 'Squat 3x12' }], ['art', 'Picture', 'art']], { ...q, moves: q.moves.map(m => `${m[0]} ${m[1]}x${m[2]}`).join('\n') }, o => {
  const mv = o.moves.split('\n').map(s => s.trim()).filter(Boolean).map(s => { const m = s.match(/^(.*?)\s+(\d+)\s*[x×*]\s*(\d+)$/i); return m ? [m[1], clamp(+m[2], 1, 10), clamp(+m[3], 1, 999)] : [s, 3, 10]; }); if (!mv.length) return; Object.assign(q, { t: o.t || q.t || 'Session', art: o.art, moves: mv }); if (fresh) PLANS().push(q); App.save(); gym(); }, fresh ? null : () => { const i = PLANS().indexOf(q); PLANS().splice(i, 1); App.save(); gym(); toast(q.t + ' deleted', () => { PLANS().splice(i, 0, q); App.save(); gym(); }); }); };
pages.gym = { paint: gym };
App.badges = B;
})();
