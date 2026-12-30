(() => {
'use strict';
/* two phones, one shared space. Private rows and shared rows live in two tables; the database itself refuses to hand anyone the other one's private rows (database/setup.sql) */
const C = window.SIXTY || {}, { $, h, SES, toast } = App; if (!C.url) return;
const url = C.url.replace(/\/$/, ''), BASE = 'sixtysix.base.' + (SES?.id || ''), keep = s => localStorage.setItem('sixtysix.session', JSON.stringify(s));
let ses = SES;
const call = async (path, o = {}, again = true) => {
  const r = await fetch(url + path, { method: o.body || o.post ? 'POST' : 'GET', headers: { apikey: C.key, 'content-type': 'application/json', ...(ses && !o.open ? { authorization: 'Bearer ' + ses.a } : {}), ...o.head }, body: o.body || o.post ? JSON.stringify(o.body || {}) : undefined });
  if (r.status === 401 && ses && again && !o.open) { await fresh(); return call(path, o, false); }
  const t = await r.text(), j = t ? JSON.parse(t) : null; if (!r.ok) throw Object.assign(new Error(j?.msg || j?.message || j?.error_description || 'Something went wrong'), { code: r.status }); return j;
};
const fresh = async () => { const s = JSON.parse(localStorage.getItem('sixtysix.session') || 'null'); if (s && s.a !== ses.a) { ses = s; return; } try { const j = await call('/auth/v1/token?grant_type=refresh_token', { open: true, body: { refresh_token: ses.r } }); ses = { ...ses, a: j.access_token, r: j.refresh_token }; keep(ses); } catch (e) { if (e.code >= 400 && e.code < 500) { door('in', 'Please sign in again.'); } throw e; } };

/* ---- the door ---- */
const box = $('#door'), say = e => ({ 'Invalid login credentials': 'That email and password do not match.', 'User already registered': 'This email already has an account. Sign in instead.', 'code not found': 'That code does not work. Ask for it again.', 'Failed to fetch': 'No connection. Try again in a moment.', 'Load failed': 'No connection. Try again in a moment.' }[e.message] || e.message);
function door(kind, note = '') {
  box.hidden = false; const msg = h('p.note', { role: 'status' }, note), run = f => async e => { e?.preventDefault(); const b = [...box.querySelectorAll('button')]; b.forEach(x => { x.disabled = true; }); try { await f(e); } catch (x) { msg.textContent = say(x); } b.forEach(x => { x.disabled = false; }); };
  if (kind === 'in' || kind === 'up') {
    const up = kind === 'up', mail = h('input', { type: 'email', autocomplete: 'email', required: true, placeholder: 'Email', 'aria-label': 'Email' }), pass = h('input', { type: 'password', autocomplete: up ? 'new-password' : 'current-password', required: true, minlength: 8, placeholder: 'Password, 8 letters or more', 'aria-label': 'Password' });
    box.replaceChildren(h('h1', {}, '66 for two'), h('p.note', {}, 'One space each. One for both.'), h('form.card', { onsubmit: run(async () => { const j = await call(up ? '/auth/v1/signup' : '/auth/v1/token?grant_type=password', { open: true, body: { email: mail.value.trim(), password: pass.value } }); if (!j.access_token) return door('in', 'Check your email, tap the link, then sign in here.'); keep({ a: j.access_token, r: j.refresh_token, id: j.user.id }); location.reload(); }) }, mail, pass, h('button.pill.wide.lit', { type: 'submit' }, up ? 'Create my account' : 'Sign in'), msg), h('button.pill', { onclick: () => door(up ? 'in' : 'up') }, up ? 'I have an account' : 'Create an account'));
  } else {
    const code = h('input', { placeholder: 'Code from your partner', 'aria-label': 'Code from your partner', autocomplete: 'off', autocapitalize: 'characters', required: true });
    box.replaceChildren(h('h1', {}, 'Your shared space'), h('p.note', {}, 'One of you starts it, the other joins with the code.'), h('form.card', { onsubmit: run(async () => { await call('/rest/v1/rpc/join_couple', { body: { invite: code.value } }); await into(); }) }, code, h('button.pill.wide.lit', { type: 'submit' }, 'Join with a code'), msg), h('button.pill', { onclick: run(async () => { await call('/rest/v1/rpc/start_couple', { post: true }); await into(); toast('Your code is in Settings'); }) }, 'Start our space'), h('button.pill', { onclick: out }, 'Sign out'));
  }
}
let state = null; const into = async () => { state = await call('/rest/v1/rpc/my_state', { post: true }); if (!state?.couple) return door('pair'); ses.couple = state.couple; keep(ses); box.hidden = true; account(); sync(); };
function account() { $('#account').replaceChildren(state?.code ? h('div.field', {}, h('span', {}, 'Code for your partner'), h('button.pill.wide2.code', { onclick: async () => { try { if (navigator.share) await navigator.share({ text: state.code }); else { await navigator.clipboard.writeText(state.code); toast('Code copied'); } } catch { /* closed */ } } }, state.code)) : '', h('button.pill.wide2', { onclick: out }, 'Sign out')); }
async function out() { try { await sync(); if (dirty()) throw 0; } catch { if (ses?.couple && dirty() && !confirm('Some changes have not been sent yet. Sign out and lose them?')) return; } try { await call('/auth/v1/logout', { post: true }); } catch { /* offline */ } [App.KEY, App.ours.OKEY, BASE, 'sixtysix.session'].forEach(k => localStorage.removeItem(k)); gone = true; location.reload(); }

/* ---- rows ---- */
const stable = v => (v && typeof v === 'object' ? Array.isArray(v) ? '[' + v.map(x => stable(x ?? null)).join() + ']' : '{' + Object.keys(v).filter(k => v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stable(v[k])).join() + '}' : JSON.stringify(v));
const mineOut = () => { const { days, past, ...me } = App.S, o = { me }; for (const k in days) o['day:' + k] = { ...days[k], score: past[k] ?? 0 }; return o; };
const mineIn = o => { const S = { ...App.S, ...o.me, days: {}, past: {} }; for (const k in o) if (k.startsWith('day:')) { const { score, ...d } = o[k]; S.days[k.slice(4)] = { ...App.newDay(), ...d }; S.past[k.slice(4)] = score; } S.id = ses.id; return S; };
/* both of my devices filled in the same day: keep the fuller answer to each question */
const both = (a, b) => { const o = { ...b, ...a, water: Math.max(a.water || 0, b.water || 0), sleep: a.sleep ?? b.sleep, walk: a.walk || b.walk, focus: Math.max(a.focus || 0, b.focus || 0), score: Math.max(a.score || 0, b.score || 0), done: { ...b.done } }; for (const k in a.done) o.done[k] = Math.max(+a.done[k] || 0, +o.done[k] || 0); o.top = [0, 1, 2].map(i => (a.top?.[i]?.t ? { t: a.top[i].t, d: a.top[i].d || (b.top?.[i]?.t === a.top[i].t && b.top[i].d) } : b.top?.[i] || { t: '', d: false })); if ((b.work?.length || 0) > (a.work?.length || 0)) o.work = b.work; return o; };
let base; try { base = JSON.parse(localStorage.getItem(BASE)); } catch { base = null; } base ||= { p: {}, s: {}, pc: null, sc: null };
const T = { p: ['private_rows', mineOut], s: ['shared_rows', () => ({ ...App.ours.O })] };
const changed = t => { const now = T[t][1](), old = base[t], o = []; for (const k in now) { const j = stable(now[k]); if (old[k] !== j) o.push({ key: k, value: now[k], gone: false, j }); } for (const k in old) if (!(k in now)) o.push({ key: k, value: null, gone: true }); return o; };
const dirty = () => changed('p').length + changed('s').length > 0;
const busy = () => $('dialog[open]') || ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) && document.activeElement.type !== 'checkbox' && !box.contains(document.activeElement) || document.querySelector('.held') || $('#slide').held;
async function pull(t) {
  const c = base[t + 'c'], rows = await call(`/rest/v1/${T[t][0]}?select=key,value,gone,updated_at&order=updated_at.asc&limit=1000` + (c ? '&updated_at=gt.' + encodeURIComponent(new Date(new Date(c) - 5000).toISOString()) : ''));
  if (busy() && c) return false; const now = T[t][1](); let hit = false;
  for (const r of rows) { const j = r.gone ? undefined : stable(r.value), was = base[t][r.key], mine = r.key in now ? stable(now[r.key]) : undefined; base[t + 'c'] = r.updated_at; if (j === was) continue;
    if (j === undefined) delete base[t][r.key]; else base[t][r.key] = j; if (j === mine) continue;
    const edited = was !== undefined && mine !== was;                                               // I changed it here too, and it has not gone out yet
    if (t === 'p' && r.key.startsWith('day:') && mine !== undefined && j !== undefined && (edited || was === undefined || Date.now() - sent[r.key] < 10000)) {   // or both devices saved at the same moment
      now[r.key] = edited || was === undefined ? both(now[r.key], r.value) : both(r.value, now[r.key]); hit = true; continue;   // already sent: the server's wording wins, so two devices always settle
      }
    if (edited) continue; if (j === undefined) delete now[r.key]; else now[r.key] = r.value; hit = true; }
  if (hit) { if (t === 'p') { App.S = mineIn(now); App.store(); document.body.classList.toggle('calm', !!App.S.calm); App.lists(); } else App.ours.O = now; }
  save(); if (rows.length === 1000) return pull(t); return true;
}
const sent = {}; let gone = false; const save = () => { if (!gone) localStorage.setItem(BASE, JSON.stringify(base)); };
async function push(t) { const o = changed(t); for (let i = 0; i < o.length; i += 200) { const part = o.slice(i, i + 200); await call(`/rest/v1/${T[t][0]}?on_conflict=${t === 'p' ? 'user_id' : 'couple_id'},key`, { head: { prefer: 'resolution=merge-duplicates,return=minimal' }, body: part.map(({ key, value, gone }) => ({ key, value, gone, ...(t === 's' ? { couple_id: ses.couple } : {}) })) }); part.forEach(x => { if (x.gone) delete base[t][x.key]; else { base[t][x.key] = x.j; sent[x.key] = Date.now(); } }); save(); } }
let on = null, next = null;
function sync() { if (!ses?.couple || gone) return Promise.resolve(); if (on) return next ||= on.then(() => { next = null; return sync(); }); on = (async () => { try { const a = await pull('p'), b = await pull('s'); if (a !== false || base.pc) await push('p'); if (b !== false || base.sc) await push('s'); if (state?.code) { const s = await call('/rest/v1/rpc/my_state', { post: true }); if (s?.code !== state.code) { state = s; account(); } } } catch { /* offline: everything waits here and goes out next time */ } finally { on = null; } })(); return on; }
let tm; App.hooks.push(() => { clearTimeout(tm); tm = setTimeout(sync, 900); });
setInterval(() => { if (!document.hidden) sync(); }, 12000); addEventListener('online', sync); document.addEventListener('visibilitychange', sync);
App.sync = sync;
if (!ses) door('in'); else into().catch(() => { if (ses.couple) account(); else door('pair', 'No connection. Try again in a moment.'); });
})();
