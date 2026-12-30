/* Quick typing: "vet thu 3pm", "rent £950 on the 1st", "milk". */
(() => {
'use strict';
const pad = n => String(n).padStart(2, '0'), iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (k, n) => { const d = new Date(k + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); };
const dow = k => new Date(k + 'T12:00').getDay(), mondayOf = k => addDays(k, -((dow(k) + 6) % 7)), daysInMonth = (y, m) => new Date(y, m, 0).getDate();
const ALLDAYS = [0, 1, 2, 3, 4, 5, 6], WEEKDAYS = [1, 2, 3, 4, 5];
/* "dentist tue 4pm" -> { title, date, time, dur, repeat, kind }. English and French. */
const DAYS = {
  en: [['sun', 'sunday'], ['mon', 'monday'], ['tue', 'tues', 'tuesday'], ['wed', 'weds', 'wednesday'], ['thu', 'thur', 'thurs', 'thursday'], ['fri', 'friday'], ['sat', 'saturday']],
  fr: [['dim', 'dimanche'], ['lun', 'lundi'], ['mar', 'mardi'], ['mer', 'mercredi'], ['jeu', 'jeudi'], ['ven', 'vendredi'], ['sam', 'samedi']],
};
const MONTHS = {
  en: [['jan', 'january'], ['feb', 'february'], ['mar', 'march'], ['apr', 'april'], ['may'], ['jun', 'june'], ['jul', 'july'], ['aug', 'august'], ['sep', 'sept', 'september'], ['oct', 'october'], ['nov', 'november'], ['dec', 'december']],
  fr: [['janv', 'janvier', 'jan'], ['fév', 'févr', 'février', 'fevrier', 'fev'], ['mars'], ['avr', 'avril'], ['mai'], ['juin'], ['juil', 'juillet'], ['août', 'aout'], ['sept', 'septembre'], ['oct', 'octobre'], ['nov', 'novembre'], ['déc', 'décembre', 'dec', 'decembre']],
};
const B = '(?=$|[\\s,.;!?])';                              // word end that also works after accents
const alt = a => [...a].sort((x, y) => y.length - x.length).join('|');

function parseLine(raw, { base, min = 0, lang = 'en', force = null } = {}) {
  let s = ' ' + raw.trim().replace(/[\u2019]/g, "'").replace(/\s+/g, ' ') + ' ';
  const src = s.trim(), r = { date: null, time: null, end: null, dur: null, repeat: null };
  let half = null, picked = null, nextWeek = false;
  const eat = (re, fn) => { let hit = false; s = s.replace(re, (...m) => { if (fn(m) === false) return m[0]; hit = true; return ' '; }); return hit; };

  /* vocab for this language, plus the full names of the other one */
  const other = lang === 'fr' ? 'en' : 'fr';
  const dayOf = {}, monOf = {};
  DAYS[lang].forEach((w, i) => w.forEach(x => { dayOf[x] = i; }));
  DAYS[other].forEach((w, i) => { dayOf[w[w.length - 1]] = i; });
  MONTHS[lang].forEach((w, i) => w.forEach(x => { monOf[x] = i + 1; }));
  const D = `(?:${alt(Object.keys(dayOf))})s?`, M = `(?:${alt(Object.keys(monOf))})\\.?`;
  const dayNo = w => dayOf[w.toLowerCase()] ?? dayOf[w.toLowerCase().replace(/s$/, '')];
  const monNo = w => monOf[w.toLowerCase().replace(/\.$/, '')];
  const SHAKY = lang === 'fr' ? /^(mar|mer|jeu|sam|dim|ven|lun)$/i : /^(sun|sat|mon)$/i;
  const after = new RegExp(`^\\s*(?:$|[,.;]|\\d|@|(?:et|and|&|at|à|a|for|pour|pendant|de|from|noon|midi|minuit|midnight|prochain|matin|soir|morning|evening|afternoon|night)${B}|${D}${B})`, 'i');
  const okDay = (word, rest, before) => !SHAKY.test(word) || (after.test(rest) && !/(?:avec|with|chez|la|le|un|mon)\s$/i.test(before));

  /* length: "for 45 min", "pendant 1h30" */
  eat(new RegExp(`\\s(?:for|pendant|durant)\\s+(?:(\\d+(?:[.,]\\d+)?)\\s*(?:hours?|hrs?|heures?|h)\\s*(\\d{1,2})?(?:\\s*(?:minutes?|mins?|m))?|(\\d+)\\s*(?:minutes?|mins?|m)|(half an hour|une demi-heure|30)|(an hour|one hour|une heure))${B}`, 'i'), m => {
    r.dur = m[1] ? Math.round(parseFloat(m[1].replace(',', '.')) * 60) + (+m[2] || 0) : m[3] ? +m[3] : m[4] ? 30 : 60;
  });

  /* repeats */
  const birthday = /\b(birthday|anniversary|anniversaire)\b/i.test(s);
  const list = `(${D}(?:\\s*(?:,|et|and|&|\\s)\\s*${D})*)`;
  const setWeek = days => { r.repeat = { type: 'week', days: [...new Set(days)].sort() }; };
  eat(new RegExp(`\\s(?:every\\s?day|each day|daily|tous les jours(?! de semaine)|chaque jour)${B}`, 'i'), () => setWeek(ALLDAYS)) ||
  eat(new RegExp(`\\s(?:every weekday|(?:on )?weekdays|tous les jours de semaine|en semaine)${B}`, 'i'), () => setWeek(WEEKDAYS)) ||
  eat(new RegExp(`\\s(?:every weekend|(?:on )?weekends|tous les week-?ends|chaque week-?end)${B}`, 'i'), () => setWeek([0, 6])) ||
  eat(new RegExp(`\\s(?:every month|monthly|tous les mois|chaque mois)${B}`, 'i'), () => { r.repeat = { type: 'month' }; }) ||
  eat(new RegExp(`\\s(?:every year|yearly|annually|tous les ans|chaque année)${B}`, 'i'), () => { r.repeat = { type: 'year' }; }) ||
  eat(new RegExp(`\\s(?:every|each|tous les|chaque)\\s+${list}${B}`, 'i'), m => setWeek(m[1].match(new RegExp(D, 'gi')).map(dayNo))) ||
  eat(new RegExp(`\\s(?:on\\s+)?((?:${alt(DAYS.en.map(w => w[w.length - 1]))})s(?:\\s*(?:,|and|&|\\s)\\s*(?:${alt(DAYS.en.map(w => w[w.length - 1]))})s)*)${B}`, 'i'), m => setWeek(m[1].match(/[a-z]+days/gi).map(dayNo)));
  let weekly = false;
  if (!r.repeat) weekly = eat(new RegExp(`\\s(?:every week|weekly|toutes les semaines|chaque semaine)${B}`, 'i'), () => {});

  /* dates */
  const setMD = (m, d, y) => {
    if (!m || d < 1 || d > 31 || m > 12) return false;
    let yy = y ? (+y < 100 ? 2000 + +y : +y) : +base.slice(0, 4);
    if (d > daysInMonth(yy, m)) return false;
    let v = `${yy}-${pad(m)}-${pad(d)}`;
    if (!y && v < base) v = `${yy + 1}-${pad(m)}-${pad(d)}`;
    r.date = v;
  };
  const rel = (words, n, h2) => eat(new RegExp(`\\s(?:${words})${B}`, 'i'), () => { r.date = addDays(base, n); if (h2) half = h2; });
  rel("day after tomorrow|après-demain|apres-demain", 2) ||
  rel('tomorrow morning|demain matin', 1, 'am') || rel('tomorrow (?:evening|night)|demain soir', 1, 'pm') || rel('tomorrow afternoon|demain après-midi', 1, 'noon') ||
  rel('tomorrow|demain|tmrw|tmr', 1) ||
  rel('tonight|this evening|ce soir', 0, 'pm') || rel('this morning|ce matin', 0, 'am') || rel('this afternoon|cet après-midi', 0, 'noon') ||
  rel("today|aujourd'hui", 0) ||
  eat(new RegExp(`\\s(?:in|dans)\\s+(\\d+)\\s+(days?|weeks?|jours?|semaines?)${B}`, 'i'), m => { r.date = addDays(base, +m[1] * (/^(w|s)/i.test(m[2]) ? 7 : 1)); }) ||
  eat(/\s(?:on\s+|le\s+)?(\d{4})-(\d{2})-(\d{2})(?=\s)/, m => setMD(+m[2], +m[3], m[1])) ||
  eat(new RegExp(`\\s(?:on\\s+|le\\s+)?(${M})\\s+(\\d{1,2})(?:st|nd|rd|th|er)?(?:,?\\s+(20\\d{2}))?(?!\\s*(?:am|pm|h|:))${B}`, 'i'), m => (/^mar$/i.test(m[1]) && lang === 'fr' ? false : setMD(monNo(m[1]), +m[2], m[3]))) ||
  eat(new RegExp(`\\s(?:on\\s+(?:the\\s+)?|le\\s+)?(\\d{1,2})(?:st|nd|rd|th|er)?\\s+(?:of\\s+)?(${M})(?:,?\\s+(20\\d{2}))?${B}`, 'i'), m => setMD(monNo(m[2]), +m[1], m[3])) ||
  eat(/\s(?:on\s+|le\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/, m => (lang === 'fr' ? setMD(+m[2], +m[1], m[3]) : setMD(+m[1], +m[2], m[3]))) ||
  eat(new RegExp(`\\s(?:on the (\\d{1,2})(?:st|nd|rd|th)|le (\\d{1,2})(?:er)?(?!\\s*h))${B}`, 'i'), m => {
    const d = +(m[1] || m[2]); let [y, mo] = base.split('-').map(Number);
    if (d < +base.slice(8)) { mo++; if (mo > 12) { mo = 1; y++; } }
    return d > daysInMonth(y, mo) ? false : void (r.date = `${y}-${pad(mo)}-${pad(d)}`);
  });
  if (!r.date && !r.repeat) {
    const re = new RegExp(`\\s(?:(on|next|this|ce)\\s+)?(${D})(\\s+prochain)?${B}`, 'gi');
    let done = false;
    s = s.replace(re, (all, pre, w, post, at, whole) => {
      if (done || !okDay(w, whole.slice(at + all.length), whole.slice(0, at + 1))) return all;
      done = true; picked = dayNo(w); nextWeek = /next/i.test(pre || '') || !!post; return ' ';
    });
  }
  if (!r.date && picked == null) eat(new RegExp(`\\s(?:next week|la semaine prochaine|semaine prochaine)${B}`, 'i'), () => { r.date = addDays(mondayOf(base), 7); });

  /* clock */
  const T = '(\\d{1,2})(?:(?::|h|\\.)([0-5]\\d)|\\s?(h))?\\s?(am|pm|a\\.m\\.|p\\.m\\.)?';
  const mins = (hh, mm, hFlag, ap, loose) => {
    let H = +hh; const m = +(mm || 0);
    if (H > 24) return null;
    if (ap) { ap = ap[0].toLowerCase(); if (H > 12) return null; H = H % 12 + (ap === 'p' ? 12 : 0); }
    else if (half === 'pm' && H < 12) H += 12;
    else if (!hFlag && lang !== 'fr' && H >= 1 && H <= (loose ? 7 : 6)) H += 12; // "at 4" means the afternoon
    return (H % 24) * 60 + m;
  };
  const clock = m => m[2] || m[3] || m[4];                 // has :30, h or am/pm
  eat(new RegExp(`\\s(?:from\\s+|de\\s+|at\\s+)?${T}\\s?(?:-|–|to|until|till|à|a)\\s?${T.replace(/\(/g, '(').replace(/\\\\/g, '\\\\')}${B}`, 'i'), m => {
    const a = m.slice(1, 5), b = m.slice(5, 9);
    if (!(a[1] || a[2] || a[3] || b[1] || b[2] || b[3])) return false;
    const bv = mins(b[0], b[1], b[2], b[3], true); let av = mins(a[0], a[1], a[2], a[3] || (b[3] && +a[0] <= +b[0] % 12 + (+b[0] === 12 ? 0 : 12) ? b[3] : null), true);
    if (av == null || bv == null) return false;
    if (av >= bv && av >= 720) av -= 720;
    if (bv <= av) return false;
    r.time = av; r.dur = bv - av;
  });
  if (r.time == null) {
    eat(new RegExp(`\\s(?:at\\s+|à\\s+)?(?:(noon|midday|midi)|(midnight|minuit))${B}`, 'i'), m => { r.time = m[1] ? 720 : 0; }) ||
    eat(new RegExp(`\\s(?:at|@|à|vers|around)\\s?${T}${B}`, 'i'), m => { const v = mins(m[1], m[2], m[3], m[4], !m[2]); if (v == null) return false; r.time = v; }) ||
    eat(new RegExp(`\\s${T}${B}`, 'i'), m => { if (!clock(m)) return false; const v = mins(m[1], m[2], m[3], m[4]); if (v == null) return false; r.time = v; });
  }
  if (r.time == null && half) r.time = half === 'am' ? 540 : half === 'noon' ? 840 : 1140;

  /* settle the date */
  if (picked != null) {
    let d = nextWeek ? addDays(mondayOf(base), 7) : base;
    while (dow(d) !== picked) d = addDays(d, 1);
    if (!nextWeek && d === base && r.time != null && r.time <= min) d = addDays(d, 7);
    r.date = d;
  }
  if (birthday && r.date && !r.repeat) r.repeat = { type: 'year' };
  if (weekly) { r.date = r.date || base; r.repeat = { type: 'week', days: [dow(r.date)] }; }
  if (force && !r.date && !r.repeat) r.date = force;
  if (r.repeat && !r.date) { r.date = base; if (r.repeat.type === 'week') while (!r.repeat.days.includes(dow(r.date))) r.date = addDays(r.date, 1); }
  if (!r.date && r.time != null) r.date = r.time <= min ? addDays(base, 1) : base;

  /* what is left is the title */
  let t = s.replace(/\s+/g, ' ').replace(/\s+([,.;!?])/g, '$1').trim()
    .replace(/^(?:[-*•,.;:]\s*)+/, '').replace(/[\s,;:-]+$/, '');
  for (let i = 0; i < 2; i++) t = t.replace(/\s+(?:at|on|from|to|the|every|à|le|les|de|du|en|for|@)$/i, '');
  t = t.trim() || src;
  t = t[0].toUpperCase() + t.slice(1);
  return { title: t, date: r.date, time: r.time, dur: r.dur, repeat: r.repeat, kind: r.date || r.repeat ? 'event' : 'task' };
}

/* one line in, one shared thing out: an event, a bill, something to buy, or a to-do */
function sort(raw, base, min, list = 'do') {
  let amt = null, s = raw.replace(/(\d{1,2})\/(\d{1,2})(?=\/|\s|$)/g, '$2/$1');                        // British dates: day first
  s = s.replace(/(?:£|€)\s?(\d[\d,]*(?:\.\d{1,2})?)|\b(\d[\d,]*(?:\.\d{1,2})?)\s?(?:£|€|pounds?|quid|euros?)/i, (_, a, b) => { amt = parseFloat((a || b).replace(/,/g, '')); return ' '; });
  const nth = /\bon the \d{1,2}(?:st|nd|rd|th)\b/i.test(s), r = parseLine(s.trim() || raw, { base, min });
  if (amt != null) return { kind: 'bill', v: { t: r.title, amt, day: r.date || base, every: r.repeat ? (r.repeat.type === 'year' ? 'year' : 'month') : nth ? 'month' : 'once', who: null, paid: {} } };
  if (r.time != null || r.repeat) return { kind: 'event', v: { t: r.title, day: r.date, time: r.time, dur: r.dur || 60, rep: r.repeat, who: null } };
  const buy = /^buy\s+/i.test(r.title); return { kind: 'todo', v: { t: buy ? r.title.replace(/^buy\s+(.)/i, (_, c) => c.toUpperCase()) : r.title, list: buy ? 'buy' : list, due: r.date, who: null, d: false } };
}
window.Parse = { sort, addDays, dow, mondayOf, daysInMonth, pad };
})();
