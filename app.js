// Florian's Job Radar, Website Beta 3 (Leitstand)
// Aufbau: Daten laden → Kopf + Radar → vier Ansichten (Briefing, Karte, Firmentypen, Dashboard) → Detail-Schublade
{
const CFG = Object.assign({ csvUrl: '', feedbackUrl: '' }, window.JOBRADAR_CONFIG || {});
const STAEDTE = window.STAEDTE || {};
const PN = { P1: 'HR Strategy / AI Implementation', P2: 'Pharma Marketing / Commercial', P3: 'Business Excellence / Ops / CoS', keine: 'ohne Persona' };
const PORDER = ['P1', 'P2', 'P3', 'keine'];
const FTYPEN = ['Start-up', 'Scale-up', 'Mittelstand', 'Konzern', 'Öffentlicher Dienst', 'Beratung', 'unbekannt'];
const RUHIG = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let JOBS = [], BYKEY = {}, PRIV = {}, SUCHEN = [], VERLAUF = [];
const SRAW = {};
const STATI = ['neu', 'gemerkt', 'beworben', 'Gespräch', 'Angebot', 'Absage', 'verworfen'];
const F = { p: '', s: 0, q: '' };

// ---------- Daten ----------
function parseCSV(t) {
  const rows = []; let r = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++ } else q = false } else f += c }
    else if (c === '"') q = true;
    else if (c === ',') { r.push(f); f = '' }
    else if (c === '\n') { r.push(f); rows.push(r); r = []; f = '' }
    else if (c !== '\r') f += c;
  }
  if (f !== '' || r.length) { r.push(f); rows.push(r) }
  return rows;
}
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return (h >>> 0) / 4294967295 }
// Ortsnamen zusammenführen (Flo 07.12.): „Mainz, Rheinland-Pfalz“ = „Mainz, Rhineland-Palatinate“, „Copenhagen Municipality“ = „Copenhagen Metropolitan Area“.
// Die Stadt wird über die Koordinatenliste erkannt (längster passender Name am Anfang), alles dahinter (Region, Bundesland, Area) zählt nicht.
const ALIAS = { frankfurt: 'Frankfurt am Main', 'offenbach am main': 'Offenbach', 'bad homburg vor der höhe': 'Bad Homburg', zurich: 'Zürich', vienna: 'Wien', munich: 'München', cologne: 'Köln', geneva: 'Genf', lucerne: 'Luzern', nuremberg: 'Nürnberg', brussels: 'Brüssel', lisbon: 'Lissabon', milan: 'Mailand', rome: 'Rom', prague: 'Prag', warsaw: 'Warschau', kopenhagen: 'Copenhagen', luxemburg: 'Luxembourg', 'mainz am rhein': 'Mainz' };
const STKEYS = Object.keys(STAEDTE).sort((a, b) => b.length - a.length);
const cap = s => s.replace(/(^|[\s-])(\p{L})/gu, (m, p, c) => p + c.toUpperCase());
function stadt(ort) {
  const plz = (ort.match(/^(\d{4,5})/) || [])[1] || '';
  let name = ort.replace(/^\d{4,5}\s*/, '').replace(/\s*\(.*\)\s*$/, '').split(',')[0].trim().replace(/^(greater|raum|großraum)\s+/i, '').replace(/^frankfurt\s+a\.?\s*m\.?$/i, 'Frankfurt am Main');
  const low = name.toLowerCase();
  const key = STKEYS.find(k => low === k || low.startsWith(k + ' ') || low.startsWith(k + '-')) || low.split(/[ ,\/-]/)[0];
  const ll = STAEDTE[key];
  if (STAEDTE[key]) name = ALIAS[key] || (low === key ? name : cap(key));
  return { name: name || 'unbekannt', plz, ll };
}
function toJobs(rows) {
  const h = rows[0].map(x => x.trim()); const ix = n => h.indexOf(n);
  return rows.slice(1).filter(r => (r[ix('Titel')] || '').trim()).map(r => {
    const g = n => ix(n) < 0 ? '' : (r[ix(n)] ?? '').trim();
    const st = stadt(g('Ort'));
    let ll = null;
    if (st.ll) ll = st.ll;
    const ft = g('Firmentyp');
    return { key: g('Key'), erfasst: g('Erfasst').slice(0, 10), pub: g('Veröffentlicht'), titel: g('Titel'), firma: g('Firma'), ort: g('Ort'), stadt: st.name, ll,
      link: g('Link'), quelle: g('Quelle'), persona: PN[g('Persona')] ? g('Persona') : 'keine', score: +g('Score') || 0, warum: g('Begründung'),
      luecken: g('Lücken'), gehalt: g('Gehalts-Flag'), stretch: g('Stretch'), cv: g('CV'), details: g('Score-Details'), feedback: g('Feedback'),
      ftyp: FTYPEN.includes(ft) ? ft : 'unbekannt' };
  });
}
const pad = n => String(n).padStart(2, '0');
const dstr = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const ddate = s => { const [y, m, t] = s.split('-').map(Number); return new Date(y, m - 1, t) };
const daysAgo = (s, n) => { const d = ddate(s); d.setDate(d.getDate() - n); return dstr(d) };
const fmtDay = s => ddate(s).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const fmtShort = s => s ? s.split('-').reverse().join('.') : '';
const latest = () => JOBS.reduce((a, j) => j.erfasst > a ? j.erfasst : a, '');
const aktiv = j => j.score > 10;
function match(j) {
  if (F.p && j.persona !== F.p) return false;
  if (F.s && j.score < F.s) return false;
  if (F.q && !(j.titel + ' ' + j.firma + ' ' + j.ort + ' ' + j.ftyp).toLowerCase().includes(F.q)) return false;
  return true;
}

// ---------- Feedback (lokal + Sheet) ----------
function store() { try { return JSON.parse(localStorage.getItem('jr_fb') || '{}') } catch (e) { return {} } }
function save(o) { try { localStorage.setItem('jr_fb', JSON.stringify(o)) } catch (e) {} }
function token() { try { return localStorage.getItem('jr_token') || '' } catch (e) { return '' } }
const fbOf = j => (j.key in store()) ? store()[j.key] : j.feedback;
const pv = j => PRIV[j.key] || { status: 'neu', notiz: '', merken: false };
async function post(body) {
  const r = await fetch(CFG.feedbackUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ token: token() }, body)) });
  const d = await r.json(); if (d.ergebnis !== 'ok') throw new Error(d.ergebnis || 'unbekannt'); return d;
}
async function ladePrivat() {
  if (!CFG.feedbackUrl || !token()) return;
  try { const d = await post({ aktion: 'privat' }); PRIV = d.stellen || {}; SUCHEN = d.suchen || []; VERLAUF = d.verlauf || []; kpiRender(); renderView() } catch (e) { note('Privatdaten nicht geladen: ' + e.message) }
}
function setze(key, feld, wert) {
  const alt = Object.assign({}, PRIV[key] || { status: 'neu', notiz: '', merken: false });
  PRIV[key] = Object.assign({}, alt, { [feld]: wert }, feld === 'status' ? { seit: dstr(new Date()) } : {});
  if (feld === 'merken' && wert && PRIV[key].status === 'neu') { PRIV[key].status = 'gemerkt'; post({ aktion: 'setzen', key, feld: 'status', wert: 'gemerkt' }).catch(() => {}) }
  renderView(); if ($('drawer').classList.contains('open')) openJob(key, true);
  post({ aktion: 'setzen', key, feld, wert }).then(() => note('Gespeichert.')).catch(e => { PRIV[key] = alt; renderView(); note('Nicht gespeichert: ' + e.message) });
}
function note(t) { const n = $('note'); n.textContent = t; n.hidden = !t; clearTimeout(note.t); note.t = setTimeout(() => { n.hidden = true }, 3500) }
function sendFeedback(key, v) {
  const o = store(); o[key] = (fbOf(BYKEY[key]) === v) ? '' : v; save(o);
  document.querySelectorAll('.fb').forEach(b => b.classList.toggle('on', b.dataset.k === key && b.dataset.v === o[key]));
  renderAll(false);
  if (!CFG.feedbackUrl || !token()) return;
  fetch(CFG.feedbackUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ key, feedback: o[key], token: token() }) })
    .then(r => r.json()).then(d => note(d.ergebnis === 'ok' ? 'Gespeichert: „' + (o[key] || 'kein Feedback') + '“ steht im Sheet.' : 'Nicht gespeichert: ' + d.ergebnis))
    .catch(() => note('Konnte nicht speichern, keine Verbindung.'));
}

// ---------- Bausteine ----------
const PGS = {
  P1: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z"/></svg>',
  P2: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><path d="M4 10v4h3l7 4V6L7 10z"/><path d="M17.5 9.5a3.5 3.5 0 010 5" stroke-linecap="round"/></svg>',
  P3: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="4" width="7" height="6" rx="1.5"/><rect x="14" y="14" width="7" height="6" rx="1.5"/><path d="M6.5 10v4.5a2.5 2.5 0 002.5 2.5h5M17.5 14V7"/></svg>',
  keine: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="3"/></svg>'
};
const pg = (p, big) => `<span class="pg ${String(p).toLowerCase()}${big ? ' big' : ''}" aria-hidden="true">${PGS[p] || PGS.keine}</span>`;
const ring = (s, cls = '') => `<span class="ring ${cls}" style="--p:${s};--c:${s >= 70 ? 'var(--acc)' : s >= 50 ? 'var(--acc2)' : 'var(--dim)'}"><b>${s}</b></span>`;
const GES = () => { try { return JSON.parse(localStorage.getItem('jr_gesehen') || '{}') } catch (e) { return {} } };
const heute = () => dstr(new Date());
const gesehen = key => Object.values(GES()).some(l => l.includes(key));
function markSeen(key) {
  const g = GES(), d = heute(); g[d] = g[d] || []; if (!g[d].includes(key)) g[d].push(key);
  for (const k of Object.keys(g)) if (k < daysAgo(d, 30)) delete g[k];
  try { localStorage.setItem('jr_gesehen', JSON.stringify(g)) } catch (e) {}
  goal();
}
function chips(j, full) {
  const c = [`<span class="chip ${j.persona.toLowerCase()}">${pg(j.persona)}${esc(j.persona === 'keine' ? 'ohne Persona' : j.persona)}</span>`, `<span class="chip">${esc(j.ftyp)}</span>`];
  if (j.score >= 80) c.unshift('<span class="chip hot">TOP</span>');
  if (full) c.push(`<span class="chip">${esc(j.quelle)}</span>`);
  if (j.stretch) c.push('<span class="chip warn">Stretch</span>');
  if (j.gehalt) c.push('<span class="chip warn">Gehalt niedrig</span>');
  const P = PRIV[j.key];
  if (P && P.merken) c.unshift('<span class="chip star">★</span>');
  if (P && P.status && !['neu', 'gemerkt'].includes(P.status)) c.push(`<span class="chip st st-${esc(P.status.toLowerCase())}">${esc(P.status)}</span>`);
  const fb = fbOf(j);
  if (fb) c.push(`<span class="chip ${fb === 'passt' ? 'fb-ok' : 'fb-no'}">${esc(fb)}</span>`);
  return `<div class="chips">${c.join('')}</div>`;
}
const card = j => `<button class="job${j.score < 60 ? ' lo' : ''}" data-open="${esc(j.key)}">${j.erfasst && !j.verlauf && j.erfasst === latest() && !gesehen(j.key) && j.score >= 60 ? '<i class="seen" title="neu, noch nicht angesehen"></i>' : ''}${ring(j.score)}<h3>${esc(j.titel)}</h3><div class="meta">${esc(j.firma)} · ${esc(j.stadt)}</div>${chips(j)}</button>`;

// ---------- Kopf: Begrüßung, Kennzahlen, Tagesziel, Statusleiste ----------
function greet() { const h = new Date().getHours(); return h < 5 ? 'Noch wach, Florian?' : h < 11 ? 'Guten Morgen, Florian.' : h < 17 ? 'Guten Tag, Florian.' : 'Guten Abend, Florian.' }
function serie(n, f) { const l = latest() || dstr(new Date()); return Array.from({ length: n }, (_, i) => daysAgo(l, n - 1 - i)).map(d => f(JOBS.filter(j => j.erfasst === d), d)) }
function spark(v) {
  const max = Math.max(1, ...v), min = Math.min(0, ...v), w = 100, h = 26, st = w / Math.max(1, v.length - 1);
  const pts = v.map((x, i) => [i * st, h - 2 - (x - min) / (max - min || 1) * (h - 4)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  return `<svg class="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${d}L100 28L0 28Z"/><path class="l" d="${d}"/></svg>`;
}
function head() {
  const l = latest(), neu = JOBS.filter(j => j.erfasst === l), gut = JOBS.filter(j => j.score >= 60);
  const best = JOBS.filter(aktiv).filter(j => j.erfasst >= daysAgo(l || dstr(new Date()), 6)).reduce((a, j) => j.score > a.score ? j : a, { score: 0 });
  $('kicker').innerHTML = `<span class="led"></span><span>Live</span><span>·</span><b>${l ? esc(fmtDay(l)) : 'kein Lauf'}</b>`;
  const s1 = serie(14, l => l.length), s2 = serie(14, l => l.filter(j => j.score >= 60).length);
  let kum = 0; const s3 = serie(14, l => (kum += l.filter(j => j.score >= 60).length)), s4 = serie(14, l => l.reduce((m, j) => Math.max(m, j.score), 0));
  const delta = s => { const a = s[s.length - 1], b = s[s.length - 2] || 0, d = a - b; return d > 0 ? `<span class="d up">+${d} ggü. Vortag</span>` : d < 0 ? `<span class="d">${d} ggü. Vortag</span>` : '<span class="d">wie am Vortag</span>' };
  kpiRender();
  goal(); statusbar();
}
// Drei Kennzahlen (Flo 07.12.): neu passend im letzten Lauf, passend insgesamt, beworben
function kpiRender() {
  if (!JOBS.length) return;
  const l = latest(), neuGut = JOBS.filter(j => j.erfasst === l && j.score >= 60).length, gut = JOBS.filter(j => j.score >= 60).length;
  const bew = Object.values(PRIV).filter(p => p && ['beworben', 'Gespräch', 'Angebot', 'Absage'].includes(p.status)).length, ok = !!token();
  $('kpis').innerHTML = [['Neu passend im letzten Lauf', neuGut, ''], ['Passend insgesamt', gut, 'acc'], ['Beworben', ok ? bew : '–', '']]
    .map(([t, n, c]) => `<div class="kpi"><span class="num ${c}" data-n="${n}">${n}</span><span class="lbl">${t}</span></div>`).join('');
  zaehlen();
}
function zaehlen() {
  if (RUHIG) return;
  document.querySelectorAll('.kpi .num').forEach(el => { const n = +el.dataset.n; if (isNaN(n)) return; const t0 = performance.now();
    const f = t => { const k = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(n * e); if (k < 1) requestAnimationFrame(f) }; requestAnimationFrame(f) });
}
const ZIEL = () => { try { return +localStorage.getItem('jr_ziel') || 3 } catch (e) { return 3 } };
function goal() {
  const n = (GES()[heute()] || []).length, z = ZIEL(), k = Math.min(1, n / z), C = 2 * Math.PI * 18;
  if (!$('goal')) { if ($('sbGoal')) statusbar(); return }
  $('goal').className = 'goal' + (n >= z ? ' done' : '');
  $('goal').innerHTML = `<svg viewBox="0 0 44 44" aria-hidden="true"><circle class="bgc" cx="22" cy="22" r="18"/><circle class="fg" cx="22" cy="22" r="18" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - k)}"/></svg>
    <div class="gt"><b>${n >= z ? 'Tagesziel erreicht' : 'Tagesziel: ' + z + ' Stellen prüfen'}</b><span>${n} von ${z} heute angesehen${n >= z ? '. Alles darüber ist Bonus.' : '. Klick auf das Ziel ändert die Zahl.'}</span></div>
    <div class="keys"><kbd>J</kbd><kbd>K</kbd><kbd>Enter</kbd><kbd>?</kbd></div>`;
  $('goal').onclick = e => { if (e.target.closest('kbd')) return; const z2 = ({ 3: 5, 5: 8, 8: 1, 1: 3 })[ZIEL()] || 3; try { localStorage.setItem('jr_ziel', z2) } catch (err) {} goal() };
  if ($('sbGoal')) statusbar();
}
function statusbar() {
  const l = latest(), neu = JOBS.filter(j => j.erfasst === l), q = {};
  neu.forEach(j => { const k = /linkedin/i.test(j.quelle) ? 'LinkedIn' : /indeed/i.test(j.quelle) ? 'Indeed' : /arbeitsagentur|^ba$/i.test(j.quelle) ? 'Arbeitsagentur' : 'Firmenseiten'; q[k] = (q[k] || 0) + 1 });
  const n = (GES()[heute()] || []).length, z = ZIEL(), C = 2 * Math.PI * 5;
  const src = ['Arbeitsagentur', 'Indeed', 'LinkedIn', 'Firmenseiten'].map(k => `<span class="it hide-s"><span class="led${q[k] ? '' : ' off'}"></span>${k} <b>${q[k] || 0}</b></span>`).join('');
  $('sbin').innerHTML = `<span class="it hide-s">KI-Kosten <b>~2 Cent</b> pro Lauf</span><span class="grow"></span>
    <button class="it" id="sbGoal" title="Tagesziel: Klick ändert die Zahl"><svg class="minigoal" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5" stroke="rgba(255,255,255,.12)"/><circle cx="7" cy="7" r="5" stroke="${n >= z ? 'var(--ok)' : 'var(--acc)'}" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.min(1, n / z))}"/></svg>Ziel <b>${n}/${z}</b><span class="hide-s">&nbsp;geprüft</span></button>
    <span class="sep"></span><span class="it farbwahl" title="Farbschema">${FARBEN.map(([k, nm, c]) => `<i data-farbe="${k}" class="${(document.documentElement.dataset.farbe || '') === k ? 'on' : ''}" style="background:${c}" title="${nm}" role="button" aria-label="Farbe ${nm}"></i>`).join('')}</span>
    <span class="sep hide-s"></span><button class="it hide-s" id="sbHelp"><kbd>?</kbd> Kürzel</button>`;
  $('sbGoal').onclick = () => { const z2 = ({ 3: 5, 5: 8, 8: 1, 1: 3 })[ZIEL()] || 3; try { localStorage.setItem('jr_ziel', z2) } catch (err) {} statusbar(); note('Tagesziel: ' + z2 + ' Stellen am Tag prüfen.') };
  $('sbHelp').onclick = () => hilfe(true);
  document.querySelectorAll('.farbwahl i').forEach(i => i.onclick = () => farbe(i.dataset.farbe));
}

// ---------- Farbschema (A/B) ----------
const FARBEN = [['', 'Zinnober', '#ff5a36'], ['lila', 'Lila', '#a77bff'], ['matrix', 'Matrix', '#2bff88']];
const TC = {};
function farbeLesen() { const cs = getComputedStyle(document.documentElement), g = n => cs.getPropertyValue(n).trim().replace(/\s/g, '');
  Object.assign(TC, { a: g('--a'), a2: g('--a2'), a3: g('--a3'), topo: g('--topo'), ink: g('--inkr') }) }
function farbe(f) {
  if (f) document.documentElement.dataset.farbe = f; else delete document.documentElement.dataset.farbe;
  try { localStorage.setItem('jr_farbe', f) } catch (e) {}
  const u = new URL(location.href); if (f) u.searchParams.set('farbe', f); else u.searchParams.delete('farbe'); history.replaceState(null, '', u);
  farbeLesen(); topo(); if (M.geo) M.geo.setStyle(geoStil); if (M.dots) M.dots.draw(); if (JOBS.length) { statusbar(); renderView(); if (RUHIG) { radarDraw(performance.now()); bgDraw(performance.now()) } }
}
farbeLesen();

// ---------- Radar ----------
const radar = { blips: [], t0: performance.now(), period: 9000, last: 0 };
function radarData() {
  const l = latest() || dstr(new Date()), from = daysAgo(l, 6);
  const list = JOBS.filter(j => aktiv(j) && j.erfasst >= from).sort((a, b) => b.score - a.score).slice(0, 48);
  const rad = s => 0.1 + (92 - Math.max(10, Math.min(92, s))) / 82 * 0.84;
  radar.blips = list.map((j, i) => ({ j, a: hash(j.key + 'w') * Math.PI * 2, r: rad(j.score), top: i < 5, fresh: j.erfasst === l }));
  radar.rad = rad;
}
function radarDraw(now) {
  const cv = $('radar'), box = cv.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.round(box.width * dpr); if (!W) return;
  if (cv.width !== W) { cv.width = W; cv.height = W }
  const x = cv.getContext('2d'), c = W / 2, R = W / 2 - 30 * dpr, TAU = Math.PI * 2;
  x.clearRect(0, 0, W, W);
  const g = x.createRadialGradient(c, c, 0, c, c, R); g.addColorStop(0, `rgba(${TC.a},.07)`); g.addColorStop(.7, 'rgba(255,255,255,.012)'); g.addColorStop(1, 'rgba(255,255,255,.03)');
  x.fillStyle = g; x.beginPath(); x.arc(c, c, R, 0, TAU); x.fill();
  // Ticks am Rand
  for (let i = 0; i < 120; i++) { const a = i / 120 * TAU, long = i % 10 === 0, r1 = R + 2 * dpr, r2 = R + (long ? 9 : 5) * dpr;
    x.strokeStyle = long ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.1)'; x.lineWidth = dpr; x.beginPath(); x.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); x.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2); x.stroke() }
  x.strokeStyle = 'rgba(255,255,255,.16)'; x.lineWidth = dpr; x.beginPath(); x.arc(c, c, R, 0, TAU); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.05)'; x.beginPath(); x.moveTo(c - R, c); x.lineTo(c + R, c); x.moveTo(c, c - R); x.lineTo(c, c + R); x.stroke();
  x.font = `600 ${12 * dpr}px "JetBrains Mono", monospace`; x.textAlign = 'center'; x.textBaseline = 'middle';
  [['N', -Math.PI / 2], ['O', 0], ['S', Math.PI / 2], ['W', Math.PI]].forEach(([t, a]) => { const rr = R + 20 * dpr; x.fillStyle = t === 'N' ? `rgba(${TC.a},.9)` : `rgba(${TC.ink},.5)`; x.fillText(t, c + Math.cos(a) * rr, c + Math.sin(a) * rr) });
  x.textAlign = 'start'; x.textBaseline = 'alphabetic';
  x.font = `500 ${10 * dpr}px "JetBrains Mono", monospace`;
  if (radar.rad) [80, 60, 40, 20].forEach(s => { const rr = R * radar.rad(s); x.strokeStyle = 'rgba(255,255,255,.07)'; x.setLineDash([2 * dpr, 5 * dpr]); x.beginPath(); x.arc(c, c, rr, 0, TAU); x.stroke(); x.setLineDash([]);
    x.fillStyle = 'rgba(255,255,255,.28)'; x.fillText(String(s), c + 5 * dpr, c - rr - 4 * dpr) });
  const ang = RUHIG ? -Math.PI / 2 + 0.9 : (((now - radar.t0) / radar.period) * TAU - Math.PI / 2) % TAU;
  if (!RUHIG) {
    if (ang < radar.last) BG.puls();
    radar.last = ang;
    const span = 1.25;
    if (x.createConicGradient) {
      const cg = x.createConicGradient(ang - span, c, c); cg.addColorStop(0, `rgba(${TC.a},0)`); cg.addColorStop(span / TAU, `rgba(${TC.a},.26)`); cg.addColorStop(span / TAU + .001, `rgba(${TC.a},0)`);
      x.fillStyle = cg; x.beginPath(); x.moveTo(c, c); x.arc(c, c, R, ang - span, ang); x.closePath(); x.fill();
    }
    const lg = x.createLinearGradient(c, c, c + Math.cos(ang) * R, c + Math.sin(ang) * R); lg.addColorStop(0, `rgba(${TC.a2},.2)`); lg.addColorStop(1, `rgba(${TC.a3},.95)`);
    x.save(); x.shadowColor = `rgba(${TC.a},.8)`; x.shadowBlur = 12 * dpr; x.strokeStyle = lg; x.lineWidth = 1.6 * dpr;
    x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.cos(ang) * R, c + Math.sin(ang) * R); x.stroke(); x.restore();
  }
  radar.labs = [];
  for (const b of radar.blips) {
    const px = c + Math.cos(b.a) * b.r * R, py = c + Math.sin(b.a) * b.r * R;
    b.px = px / dpr; b.py = py / dpr;
    const since = (((ang - b.a) % TAU) + TAU) % TAU, ts = since / TAU * radar.period;
    const floor = b.top ? 0.3 : b.fresh ? 0.18 : 0.07, hov = b === radar.hover;
    const al = RUHIG ? (b.top ? .9 : .6) : Math.max(floor, Math.exp(-ts / 1700));
    const col = b.j.score >= 70 ? TC.a : b.j.score >= 50 ? TC.a3 : '190,184,176';
    const size = (b.top ? 4.6 : 3) * dpr * (hov ? 1.5 : 1);
    if (al > .25) { const h = x.createRadialGradient(px, py, 0, px, py, size * 5); h.addColorStop(0, `rgba(${col},${.35 * al})`); h.addColorStop(1, `rgba(${col},0)`); x.fillStyle = h; x.beginPath(); x.arc(px, py, size * 5, 0, TAU); x.fill() }
    x.fillStyle = `rgba(${col},${hov ? 1 : al})`; x.beginPath(); x.arc(px, py, size, 0, TAU); x.fill();
    if (!RUHIG && ts < 1700) { const k = ts / 1700; x.strokeStyle = `rgba(${col},${(1 - k) * .7})`; x.lineWidth = 1.2 * dpr; x.beginPath(); x.arc(px, py, size + k * 24 * dpr, 0, TAU); x.stroke() }
    const lab = (b.top && al > .35 && !radar.labs.some(q => Math.hypot(q[0] - px, q[1] - py) < 26 * dpr)) || hov;
    if (lab) { radar.labs.push([px, py]); x.fillStyle = `rgba(${TC.ink},${hov ? 1 : al})`; x.font = `600 ${11 * dpr}px "JetBrains Mono", monospace`; x.fillText(String(b.j.score), px + size + 5 * dpr, py - size - 2 * dpr) }
  }
  x.fillStyle = `rgb(${TC.a})`; x.beginPath(); x.arc(c, c, 3.5 * dpr, 0, TAU); x.fill();
  x.strokeStyle = `rgba(${TC.a},.4)`; x.lineWidth = dpr; x.beginPath(); x.arc(c, c, 9 * dpr, 0, TAU); x.stroke();
}
function radarLoop(now) { if (!document.hidden) radarDraw(now); requestAnimationFrame(radarLoop) }
function radarHit(e) {
  const r = $('radar').getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  let best = null, bd = 16;
  for (const b of radar.blips) { const d = Math.hypot(b.px - mx, b.py - my); if (d < bd) { bd = d; best = b } }
  return best;
}
function radarTip(b) {
  const t = $('radartip');
  if (!b) { t.classList.remove('on'); return }
  t.innerHTML = `<b>${b.j.score}</b>${esc(b.j.titel)}<small>${esc(b.j.firma)} · ${esc(b.j.stadt)}</small>`;
  t.style.left = b.px + 'px'; t.style.top = b.py + 'px'; t.classList.add('on');
}

// ---------- Hintergrund: Topografie + Pulsringe ----------
const BG = { pulses: [], off: null, t0: performance.now(), mx: 0, my: 0, tx: 0, ty: 0 };
BG.puls = () => { BG.pulses.push(performance.now()); if (BG.pulses.length > 4) BG.pulses.shift() };
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, s = t => t * t * (3 - 2 * t);
  const h = (a, b) => { let n = a * 374761393 + b * 668265263; n = (n ^ (n >>> 13)) * 1274126177; return ((n ^ (n >>> 16)) >>> 0) / 4294967295 };
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1), u = s(xf), v = s(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function topo() {
  const M = 180, w = innerWidth + 2 * M, h = innerHeight + 2 * M, st = 9;
  const off = document.createElement('canvas'); off.width = w; off.height = h; const x = off.getContext('2d');
  const cols = Math.ceil(w / st) + 1, rows = Math.ceil(h / st) + 1, f = new Float32Array(cols * rows);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const X = i * st / 260, Y = j * st / 260; f[j * cols + i] = noise2(X, Y) * .62 + noise2(X * 2.1 + 9, Y * 2.1 + 3) * .28 + noise2(X * 4.3, Y * 4.3) * .1 }
  const L = 16;
  for (let l = 1; l < L; l++) {
    const t = l / L; x.strokeStyle = l % 4 === 0 ? `rgba(${TC.topo},.12)` : `rgba(${TC.topo},.055)`; x.lineWidth = l % 4 === 0 ? 1.3 : 1; x.beginPath();
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
      const a = f[j * cols + i], b = f[j * cols + i + 1], c = f[(j + 1) * cols + i + 1], d = f[(j + 1) * cols + i];
      const k = (a > t) | (b > t) << 1 | (c > t) << 2 | (d > t) << 3; if (k === 0 || k === 15) continue;
      const X = i * st, Y = j * st, lp = (p, q) => (t - p) / (q - p) * st;
      const T = [X + lp(a, b), Y], Rr = [X + st, Y + lp(b, c)], B = [X + lp(d, c), Y + st], Lf = [X, Y + lp(a, d)];
      const seg = ({ 1: [Lf, T], 2: [T, Rr], 3: [Lf, Rr], 4: [Rr, B], 5: [Lf, T, Rr, B], 6: [T, B], 7: [Lf, B], 8: [B, Lf], 9: [T, B], 10: [T, Rr, B, Lf], 11: [Rr, B], 12: [Rr, Lf], 13: [T, Rr], 14: [Lf, T] })[k];
      for (let s = 0; s < seg.length; s += 2) { x.moveTo(seg[s][0], seg[s][1]); x.lineTo(seg[s + 1][0], seg[s + 1][1]) }
    }
    x.stroke();
  }
  BG.off = off; BG.M = M;
}
function bgDraw(now) {
  const cv = $('bg'), dpr = Math.min(1.5, window.devicePixelRatio || 1), W = Math.round(innerWidth * dpr), H = Math.round(innerHeight * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H }
  BG.mx += (BG.tx - BG.mx) * .06; BG.my += (BG.ty - BG.my) * .06;
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight);
  if (BG.off) { const t = (now - BG.t0) / 1000, ox = BG.M + Math.sin(t / 47) * 90 + BG.mx * 50, oy = BG.M + Math.cos(t / 61) * 90 + Math.sin(scrollY / 900) * 30 + BG.my * 40; x.drawImage(BG.off, -ox, -oy) }
  if (RUHIG) return;
  const r = $('radar').getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, maxR = Math.hypot(innerWidth, innerHeight) * 1.1;
  BG.pulses = BG.pulses.filter(t0 => (now - t0) * .17 < maxR);
  for (const t0 of BG.pulses) { const rr = (now - t0) * .17 + r.width * .45, k = rr / maxR, a = .16 * Math.pow(1 - k, 1.6);
    x.strokeStyle = `rgba(${TC.a},${a})`; x.lineWidth = 1.2; x.beginPath(); x.arc(cx, cy, rr, 0, 7); x.stroke();
    x.strokeStyle = `rgba(${TC.a},${a * .45})`; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, rr - 5, 0, 7); x.stroke() }
}
function bgLoop(now) { if (!document.hidden) bgDraw(now); requestAnimationFrame(bgLoop) }

// ---------- Filterleiste ----------
function seg(id, opts, key) {
  $(id).innerHTML = opts.map(([v, l]) => `<button data-v="${v}" class="${String(F[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('');
  $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; F[key] = key === 's' ? +b.dataset.v : b.dataset.v; seg(id, opts, key); renderAll(true) };
}

// ---------- Ansicht: Briefing ----------
function briefing() {
  const from = daysAgo(latest() || dstr(new Date()), 6);
  const top = JOBS.filter(j => match(j) && aktiv(j) && j.erfasst >= from).sort((a, b) => b.score - a.score).slice(0, 7);
  const L = top[0];
  $('lead-job').innerHTML = L ? `<button class="lead-job" data-open="${esc(L.key)}">${ring(L.score)}<div><span class="lbl"><span class="led acc"></span>Stärkstes Signal · ${L.erfasst === latest() ? 'heute neu' : 'erfasst ' + esc(fmtShort(L.erfasst))}</span><h3>${esc(L.titel)}</h3><div class="meta">${esc(L.firma)} · ${esc(L.stadt)} · ${esc(L.quelle)}</div>${L.warum ? `<p class="why">${esc(L.warum.length > 220 ? L.warum.slice(0, 218) + '…' : L.warum)}</p>` : ''}${chips(L)}</div><span class="go">Öffnen <kbd>Enter</kbd></span></button>` : '';
  $('top').innerHTML = top.length > 1 ? top.slice(1).map(card).join('') : top.length ? '' : '<div class="empty">Kein Signal mit diesen Filtern. Score-Grenze senken oder Persona wechseln.</div>';
  const tk = new Set(top.map(j => j.key)), byDay = {};
  JOBS.filter(j => match(j) && !tk.has(j.key)).forEach(j => (byDay[j.erfasst] ??= []).push(j));
  vJobs().filter(match).forEach(j => (byDay[j.erfasst] ??= []).push(j));
  const open = new Set([...document.querySelectorAll('.day[open]')].map(d => d.dataset.d));
  $('days').innerHTML = Object.keys(byDay).sort().reverse().map(d => {
    const all = byDay[d].sort((a, b) => b.score - a.score), keep = all.filter(aktiv), drop = all.filter(j => !aktiv(j)), g = keep.filter(j => j.score >= 60).length, n = all.length || 1;
    const runs = [...new Set(keep.filter(j => j.verlauf).map(j => j.vZeit + '|' + j.verlauf))].sort().reverse(), nSu = new Set(all.filter(j => j.verlauf).map(j => j.vZeit + '|' + j.verlauf)).size;
    const pc = PORDER.map(k => { const l = keep.filter(j => j.persona === k && !j.verlauf); return l.length ? `<div class="cl"><h4>${pg(k)}${esc(k === 'keine' ? 'Ohne Persona' : k + ' · ' + PN[k])} · ${l.length}</h4><div class="list">${l.map(card).join('')}</div></div>` : '' }).join('');
    const cl = runs.map(r => { const [z, n] = r.split('|'), l = keep.filter(j => j.vZeit === z && j.verlauf === n); return `<div class="cl vcl"><h4><span class="vic" aria-hidden="true">⌕</span>Eigene Suche · ${esc(n)} · ${esc(z.slice(11, 16))} Uhr · ${l.length}</h4><div class="list">${l.map(card).join('')}</div></div>` }).join('')
      + (pc ? `<div class="runhead mono">Tageslauf · ${keep.filter(j => !j.verlauf).length} im Rennen</div>` + pc : '');
    return `<details class="day" data-d="${d}"${open.has(d) ? ' open' : ''}><summary><h3>${esc(fmtDay(d))}</h3><span class="dsum"><span class="dbar"><i style="width:${g / n * 100}%;background:var(--acc)"></i><i style="width:${(keep.length - g) / n * 100}%;background:#6b6862"></i></span><span class="mono">${g} passend · ${keep.length - g} im Rennen · ${drop.length} aussortiert${nSu ? ' · ' + nSu + (nSu > 1 ? ' eigene Suchen' : ' eigene Suche') : ''}</span></span></summary><div class="daybody">
      ${cl || '<div class="empty">An diesem Tag nichts im Rennen.</div>'}
      ${drop.length ? `<details class="drop"><summary>Aussortiert (${drop.length})</summary><div class="list">${drop.map(card).join('')}</div></details>` : ''}</div></details>`;
  }).join('') || '<div class="empty">Keine weiteren Stellen.</div>';
}

// ---------- Ansicht: Karte ----------
const M = { map: null, layer: null };
const RM = new Set(['Frankfurt am Main', 'Darmstadt', 'Mainz', 'Wiesbaden', 'Offenbach', 'Hanau', 'Bad Homburg', 'Eschborn', 'Rüsselsheim', 'Langen', 'Neu-Isenburg', 'Ingelheim', 'Kronberg', 'Oberursel', 'Kelsterbach', 'Rodgau', 'Dreieich'].map(s => s));
// Karte (07.12.): Europa als Punktraster, Punkte glühen dort, wo Stellen liegen. Ländergrenzen nur als Hauch.
function geoStil() { return { color: `rgba(${TC.ink},.10)`, weight: .8, fill: false, interactive: false } }
const EUDOTS = (() => { const E = window.EU; if (!E) return []; const d = [];
  E.rows.forEach((r, ri) => { const lat = E.b.n - ri * E.sy; for (let k = 0; k < r.length; k += 2) for (let i = r[k]; i < r[k] + r[k + 1]; i++) d.push([lat, E.b.w + i * E.sx, 0]) }); return d })();
function dotHeat(list) {
  const pts = list.filter(j => j.ll).map(j => [j.ll[0], j.ll[1], j.score >= 70 ? 1 : j.score >= 50 ? .7 : .4]);
  for (const d of EUDOTS) { let h = 0; const c = Math.cos(d[0] * Math.PI / 180);
    for (const p of pts) { const dy = d[0] - p[0], dx = (d[1] - p[1]) * c, q = dx * dx + dy * dy; if (q < 1.2) h += p[2] * Math.exp(-q / .18) }
    d[2] = Math.min(1, h) }
}
const DotLayer = window.L ? L.Layer.extend({
  onAdd(map) { this._m = map; const c = this._c = L.DomUtil.create('canvas', 'dotcanvas'); map.getContainer().insertBefore(c, map.getContainer().firstChild);
    this._f = () => this.draw(); map.on('move zoom resize viewreset', this._f); this.draw() },
  onRemove(map) { map.off('move zoom resize viewreset', this._f); this._c.remove() },
  draw() { const m = this._m, c = this._c, sz = m.getSize(), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (c.width !== sz.x * dpr || c.height !== sz.y * dpr) { c.width = sz.x * dpr; c.height = sz.y * dpr; c.style.width = sz.x + 'px'; c.style.height = sz.y + 'px' }
    const x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, sz.x, sz.y);
    const z = m.getZoom(), r = Math.max(.9, Math.min(3.4, .95 * Math.pow(1.55, z - 5))), b = m.getBounds().pad(.05);
    const s = b.getSouth(), n = b.getNorth(), w = b.getWest(), e = b.getEast(), hot = [];
    x.fillStyle = `rgba(${TC.ink},.09)`; x.beginPath();
    for (const d of EUDOTS) { if (d[0] < s || d[0] > n || d[1] < w || d[1] > e) continue; const p = m.latLngToContainerPoint([d[0], d[1]]);
      if (d[2] > .04) hot.push([p.x, p.y, d[2]]); else { x.moveTo(p.x + r, p.y); x.arc(p.x, p.y, r, 0, 6.283) } }
    x.fill();
    for (const [px, py, h] of hot) { x.fillStyle = `rgba(${TC.a},${.15 + .55 * h})`; x.beginPath(); x.arc(px, py, r * (1 + .7 * h), 0, 6.283); x.fill() }
    x.globalCompositeOperation = 'lighter';
    for (const [px, py, h] of hot) if (h > .35) { const g = x.createRadialGradient(px, py, 0, px, py, r * 7); g.addColorStop(0, `rgba(${TC.a},${.14 * h})`); g.addColorStop(1, `rgba(${TC.a},0)`); x.fillStyle = g; x.fillRect(px - r * 7, py - r * 7, r * 14, r * 14) }
    x.globalCompositeOperation = 'source-over' }
}) : null;
function mapInit() {
  if (M.map || !window.L) return;
  M.map = L.map('map', { zoomControl: true, scrollWheelZoom: true, zoomSnap: .25, zoomAnimation: false, minZoom: 4, maxZoom: 11, attributionControl: true, maxBounds: [[33, -20], [70, 40]] }).setView([50.3, 9.5], 5.5);
  M.map.attributionControl.setPrefix('').addAttribution('Karte: Natural Earth');
  M.dots = new DotLayer().addTo(M.map);
  if (window.EU) M.geo = L.geoJSON(window.EU.grenzen, { style: geoStil, interactive: false }).addTo(M.map);
  const hud = L.DomUtil.create('div', 'maphud br', M.map.getContainer()), top = L.DomUtil.create('div', 'maphud tl', M.map.getContainer());
  top.innerHTML = 'Europa · Raster 0,3°';
  const gr = (v, p, n) => Math.abs(v).toFixed(2).replace('.', ',') + '° ' + (v >= 0 ? p : n);
  const zeig = ll => { hud.innerHTML = `<b>${gr(ll.lat, 'N', 'S')}</b> · ${gr(ll.lng, 'O', 'W')}<br>Zoom ${M.map.getZoom().toFixed(1).replace('.', ',')}` };
  M.map.on('mousemove', e => zeig(e.latlng)); M.map.on('zoomend moveend', () => zeig(M.map.getCenter())); zeig(M.map.getCenter());
}
function mapJobs() { return JOBS.filter(j => match(j) && aktiv(j)).concat(vJobs().filter(j => match(j) && aktiv(j))) }
function panel(title, list, zoomFn) {
  list.sort((a, b) => b.score - a.score);
  const avg = list.length ? Math.round(list.reduce((s, j) => s + j.score, 0) / list.length) : 0;
  $('mappanel').innerHTML = `<h3>${esc(title)}</h3><div class="sub">${list.length} Stellen · Ø Score ${avg}${zoomFn ? ' <button class="btn" id="zoomin">Hineinzoomen</button>' : ''}</div><div class="list">${list.map(card).join('')}</div>`;
  if (zoomFn) $('zoomin').onclick = zoomFn;
}
function mapRender() {
  if (!window.L) { $('mappanel').innerHTML = '<div class="empty">Die Kartenbibliothek konnte nicht geladen werden.</div>'; return }
  mapInit();
  if (M.layer) M.map.removeLayer(M.layer);
  M.layer = L.markerClusterGroup({ zoomToBoundsOnClick: false, showCoverageOnHover: false, spiderfyOnMaxZoom: true, maxClusterRadius: 60,
    iconCreateFunction: cl => { const n = cl.getChildCount(), s = n < 5 ? 40 : n < 15 ? 50 : 62, c = {};
      cl.getAllChildMarkers().forEach(m => { c[m.job.stadt] = (c[m.job.stadt] || 0) + 1 });
      const rm = Object.keys(c).filter(k => RM.has(k)), rest = Object.keys(c).filter(k => !RM.has(k));
      const regs = (rm.length > 1 ? ['Rhein-Main'] : rm).concat(rest).sort((a, b) => (c[b] || rm.reduce((s, k) => s + c[k], 0)) - (c[a] || rm.reduce((s, k) => s + c[k], 0)));
      const lab = regs[0] + (regs.length > 1 ? ' +' + (regs.length - 1) : '');
      return L.divIcon({ html: `<div class="cluster" style="width:${s}px;height:${s}px">${n}</div><span class="clab">${esc(lab)}</span>`, className: 'clwrap', iconSize: [s, s] }) } });
  const list = mapJobs(), ohne = list.filter(j => !j.ll);
  dotHeat(list); if (M.dots) M.dots.draw();
  for (const j of list.filter(j => j.ll)) {
    const col = j.score >= 70 ? `rgb(${TC.a})` : j.score >= 50 ? `rgb(${TC.a3})` : '#6b6862';
    const m = L.marker(j.ll, { icon: L.divIcon({ html: `<div class="mk${j.verlauf ? ' mkv' : ''}" style="color:${col}"></div>`, className: 'mkwrap', iconSize: [10, 10] }) });
    m.bindTooltip(`<b>${esc(j.stadt)}</b><span>${esc(j.titel)} · ${j.score}${j.verlauf ? ' · eigene Suche' : ''}</span>`, { direction: 'top', offset: [0, -8], className: 'maptip' });
    m.job = j; m.on('click', () => openJob(j.key)); M.layer.addLayer(m);
  }
  M.layer.on('clusterclick', e => {
    const kids = e.layer.getAllChildMarkers().map(m => m.job), cities = [...new Set(kids.map(j => j.stadt))];
    panel(cities.length === 1 ? cities[0] : cities.slice(0, 3).join(', ') + (cities.length > 3 ? ' …' : ''), kids, () => e.layer.zoomToBounds({ padding: [40, 40] }));
  });
  M.map.addLayer(M.layer);
  const byCity = {}; list.forEach(j => (byCity[j.stadt] ??= []).push(j));
  $('citychips').innerHTML = Object.entries(byCity).sort((a, b) => b[1].length - a[1].length)
    .map(([c, l]) => `<button data-c="${esc(c)}">${esc(c)}<b>${l.length}</b></button>`).join('') + (ohne.length ? `<button data-c="__ohne">ohne Kartenpunkt<b>${ohne.length}</b></button>` : '');
  $('citychips').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const c = b.dataset.c;
    const l = c === '__ohne' ? ohne : byCity[c]; const pts = l.filter(j => j.ll).map(j => j.ll);
    panel(c === '__ohne' ? 'Ohne Kartenpunkt' : c, l.slice());
    if (pts.length) M.map.flyToBounds(L.latLngBounds(pts).pad(0.4), { maxZoom: 11, duration: RUHIG ? 0 : 0.8 });
  };
  const pts = list.filter(j => j.ll).map(j => j.ll);
  if (pts.length) M.map.fitBounds(L.latLngBounds(pts).pad(0.6), { maxZoom: 4.5 });
  if (!M.panelSet) { const top = Object.entries(byCity).sort((a, b) => b[1].length - a[1].length)[0]; if (top) panel(top[0], top[1].slice()); M.panelSet = true }
  setTimeout(() => M.map.invalidateSize(), 50);
}

// ---------- Ansicht: Firmentypen ----------
function firmen() {
  const list = JOBS.filter(j => match(j) && aktiv(j)), max = Math.max(1, ...FTYPEN.map(t => list.filter(j => j.ftyp === t).length));
  $('lanes').innerHTML = FTYPEN.map(t => {
    const l = list.filter(j => j.ftyp === t).sort((a, b) => b.score - a.score); if (!l.length) return '';
    const gut = l.filter(j => j.score >= 60).length, avg = Math.round(l.reduce((s, j) => s + j.score, 0) / l.length);
    return `<div class="lane"><h3>${esc(t)}<span>${l.length}</span></h3><div class="lanebar"><i style="width:${l.length / max * 100}%"></i></div>
      <div class="stat">${gut} passend · Ø Score ${avg}</div><div class="list">${l.map(card).join('')}</div></div>`;
  }).join('') || '<div class="empty">Keine Stelle passt zu diesen Filtern.</div>';
}

// ---------- Ansicht: Dashboard ----------
function count(list, keyFn, order, limit) {
  const m = {}; list.forEach(j => { const k = keyFn(j); m[k] ??= [0, 0]; m[k][j.score >= 60 ? 0 : 1]++ });
  let ks = order ? order.filter(k => m[k]) : Object.keys(m).sort((a, b) => (m[b][0] + m[b][1]) - (m[a][0] + m[a][1]));
  if (limit && ks.length > limit) { const rest = ks.slice(limit - 1), s = [0, 0]; rest.forEach(k => { s[0] += m[k][0]; s[1] += m[k][1] }); ks = ks.slice(0, limit - 1); m['Andere'] = s; ks.push('Andere') }
  return ks.map(k => [k, m[k][0], m[k][1]]);
}
function bars(rows) {
  const max = Math.max(1, ...rows.map(r => r[1] + r[2]));
  return rows.map(([n, a, b], i) => `<div class="row"><span title="${esc(n)}">${esc(n)}</span><span class="t"><i style="width:${a / max * 100}%;animation-delay:${i * 60}ms"></i><i style="width:${b / max * 100}%;animation-delay:${i * 60 + 80}ms"></i></span><span class="v">${a + b}</span></div>`).join('');
}
function trichter() {
  const A = JOBS, bw = ['beworben', 'Gespräch', 'Angebot', 'Absage'];
  const st = [['Im Radar', A.length], ['Im Rennen (Score > 10)', A.filter(aktiv).length], ['Passend (ab 60)', A.filter(j => j.score >= 60).length],
    ['Gemerkt oder weiter', A.filter(j => pv(j).merken || ab(j, ['gemerkt', ...bw])).length], ['Beworben', A.filter(j => ab(j, bw)).length],
    ['Gespräch', A.filter(j => ab(j, ['Gespräch', 'Angebot'])).length], ['Angebot', A.filter(j => ab(j, ['Angebot'])).length]];
  const max = Math.max(1, st[0][1]), w = n => Math.max(n ? 6 : 0, n / max * 100);
  const rows = st.map(([t, n], i) => { const q = i && st[i - 1][1] ? Math.round(n / st[i - 1][1] * 100) : null;
    return `<div class="tr"><span class="tl">${t}</span><div class="tbar"><i style="width:${w(n)}%;animation-delay:${i * 70}ms"></i><b>${n}</b></div><span class="tq">${q === null ? '' : q + ' %'}</span></div>` }).join('');
  const gut = st[2][1], kein = !token();
  return `<div class="card full trichter"><h3>Vom Fund zur Chance <span class="lbl">${st[0][1]} Stellen im Radar · ${gut} passend${st[4][1] ? ' · ' + st[4][1] + ' beworben' : ''}</span></h3><div class="trs">${rows}</div>
    <p class="hint">Prozent = Anteil der vorigen Stufe. ${kein ? 'Die unteren Stufen (gemerkt, beworben, Gespräch) siehst du nur mit deinem Schlüssel-Link.' : 'Nur ein kleiner Teil der Stellen passt wirklich, genau dafür bewertet das Tool.'}</p></div>`;
}
function heatmap(list) {
  const end = ddate(dstr(new Date())), wd = (end.getDay() + 6) % 7, start = new Date(end); start.setDate(end.getDate() - wd - 7 * 15);
  const by = {}; list.forEach(j => { const o = by[j.erfasst] ??= [0, 0]; o[0]++; if (j.score >= 60) o[1]++ });
  const cells = []; let tot = 0, akt = 0;
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) { const k = dstr(d), [n, g] = by[k] || [0, 0]; tot += g; if (n) akt++;
    const lv = !n ? 0 : g === 0 ? 1 : g < 3 ? 2 : g < 6 ? 3 : 4;
    cells.push(`<i data-l="${lv}"${k === dstr(end) ? ' class="today"' : ''} title="${fmtShort(k)}: ${n} Stellen, ${g} passend"></i>`) }
  return `<div class="card full"><h3>Aktivität der letzten 16 Wochen <span class="lbl">${akt} Lauftage · ${tot} passende Treffer</span></h3><div class="heatwrap"><div class="heatdays"><span>Mo</span><span></span><span>Mi</span><span></span><span>Fr</span><span></span><span>So</span></div><div class="heat">${cells.join('')}</div></div>
    <div class="heatlegend">weniger <i style="background:rgba(255,255,255,.05)"></i><i style="background:rgba(var(--a),.25)"></i><i style="background:rgba(var(--a),.45)"></i><i style="background:rgba(var(--a),.7)"></i><i style="background:var(--acc)"></i> mehr passende Treffer</div></div>`;
}
function dashboard() {
  const L2 = JOBS.filter(match), bins = ['0–19', '20–39', '40–59', '60–79', '80–100'];
  const days = [...new Set(L2.map(j => j.erfasst))].sort().slice(-10);
  const per = days.map(d => [d, L2.filter(j => j.erfasst === d && j.score >= 60).length, L2.filter(j => j.erfasst === d && j.score < 60).length]);
  const pmax = Math.max(1, ...per.map(p => p[1] + p[2]));
  const cards = [
    ['Neue Stellen pro Lauftag', `<div class="cols">${per.map(([d, a, b]) => `<div><div class="stack"><i style="height:${a / pmax * 130}px"></i><i class="g" style="height:${b / pmax * 130}px"></i></div><span>${fmtShort(d).slice(0, 5)}</span></div>`).join('')}</div>`],
    ['Bereiche (Personas)', bars(count(L2, j => j.persona, PORDER).map(([k, a, b]) => [k === 'keine' ? 'ohne Persona' : k + ' ' + PN[k].split(' ')[0], a, b]))],
    ['Firmentypen', bars(count(L2, j => j.ftyp, FTYPEN))],
    ['Geografie', bars(count(L2, j => j.stadt, null, 8))],
    ['Quellen', bars(count(L2, j => j.quelle || 'unbekannt'))],
    ['Score-Verteilung', bars(count(L2, j => bins[Math.min(4, Math.floor(j.score / 20))], bins))]
  ];
  $('dash').innerHTML = trichter() + cards.map(([t, h]) => `<div class="card"><h3>${t}</h3>${h}<div class="legend"><i></i>ab 60<i class="g"></i>unter 60</div></div>`).join('');
  lernRender();
}


// ---------- Ansicht: Eigene Suche ----------
// Schickt die Suche an das Google-Apps-Script (gleiche Adresse wie Feedback). Das Script fragt Arbeitsagentur und Indeed ab,
// sortiert wie der Tageslauf aus, lässt die KI bewerten und schickt die Liste zurück. Nichts davon landet im Sheet.
const SP = {
  P1: ['KI Transformation', 'Transformation Manager', 'AI Transformation', 'Organisationsentwicklung', 'AI Governance', 'KI Manager', 'KI Berater', 'HR Innovation', 'People & Culture', 'Change Manager', 'HR Transformation', 'HR Digital'],
  P2: ['Market Access', 'Customer Engagement', 'Commercial Excellence', 'Sales Excellence', 'Omnichannel Manager', 'Marketing Excellence', 'Launch Excellence'],
  P3: ['Strategy Manager', 'Transformation Lead', 'Business Excellence', 'Process Excellence', 'Corporate Strategy', 'Strategic Projects', 'Chief of Staff', 'Referent Vorstand', 'Business Operations', 'PMO']
};
const REG = [['Frankfurt am Main', 'DE', 30, 'Rhein-Main'], ['Berlin', 'DE', 25], ['München', 'DE', 30], ['Hamburg', 'DE', 25], ['Köln', 'DE', 30], ['Zürich', 'CH', 30], ['Basel', 'CH', 25], ['Wien', 'AT', 25]];
const MAXB = 25;
const S = { pers: ['P1'], terms: [], aus: new Set(), reg: 'Frankfurt am Main', busy: false, res: null };
try { const r = JSON.parse(localStorage.getItem('jr_suche') || 'null'); if (r) S.res = r } catch (e) {}
const sTerms = () => S.terms.filter(t => !S.aus.has(t));
function sPersonas() {
  const pool = [...new Set(S.pers.flatMap(k => SP[k]))];
  const eigene = S.terms.filter(t => !Object.values(SP).flat().includes(t));
  S.terms = [...pool, ...eigene];
}
function suche() {
  $('sPers').innerHTML = ['P1', 'P2', 'P3'].map(k => `<button data-v="${k}" class="${S.pers.includes(k) ? 'on' : ''}">${pg(k)}${k} · ${esc(PN[k])}</button>`).join('');
  if (!S.terms.length) sPersonas();
  const n = sTerms().length;
  $('sTerms').innerHTML = S.terms.map(t => `<button class="term${S.aus.has(t) ? ' off' : ''}" data-t="${esc(t)}" title="Klick schaltet den Begriff an oder aus">${esc(t)}</button>`).join('');
  $('sCount').innerHTML = `${n} von ${S.terms.length} Begriffen aktiv.` + (n > MAXB ? ` <b class="warnt">Es zählen nur die ersten ${MAXB}, schalte unwichtige per Klick ab.</b>` : ' Klick auf einen Begriff schaltet ihn ab.');
  $('sReg').innerHTML = REG.map(([o, l, km, lab]) => `<button data-v="${esc(o)}" class="${S.reg === o ? 'on' : ''}">${esc(lab || o)}${l !== 'DE' ? ' ' + l : ''}</button>`).join('') + `<button data-v="" class="${S.reg === '' ? 'on' : ''}">Eigener Ort</button>`;
  if (!$('sOrt').value && S.reg) sRegion(S.reg);
  sSaved(); sHist(); sResults();
  if ($('sTakeAll')) $('sTakeAll').onclick = () => uebernehmen(S.res.stellen.map(sJob).filter(j => !j.unbewertet && !j.imRadar && j.score >= 60 && !j.uebernommen));
}
function sRegion(o) {
  S.reg = o; const r = REG.find(x => x[0] === o);
  if (r) { $('sOrt').value = r[0]; $('sLand').value = r[1]; $('sKm').value = r[2] } else { $('sOrt').value = ''; $('sOrt').focus() }
  sLand();
}
function sLand() {
  const land = $('sLand').value, de = land === 'DE', eu = land === 'EU';
  $('sBA').disabled = !de; if (!de) $('sBA').checked = false; else if (!$('sBA').dataset.touched) $('sBA').checked = true;
  $('sIN').disabled = eu; $('sLI').disabled = eu; if (eu) { $('sIN').checked = false; $('sLI').checked = true } else if (!$('sIN').dataset.touched) $('sIN').checked = true;
  $('sRemoteL').hidden = !eu; $('sEUhint').hidden = !eu; if (!eu) $('sRemote').checked = false;
  $('sOrt').placeholder = eu ? 'z. B. Amsterdam, Netherlands' : '';
}
function sJob(s) {
  SRAW['S:' + s.key] = s;
  const st = stadt(s.ort);
  const sc = s.score != null ? s.score : (s.imRadar != null ? +s.imRadar || 0 : 0);
  return { key: 'S:' + s.key, erfasst: '', pub: (s.datum || '').slice(0, 10), titel: s.titel, firma: s.firma, ort: s.ort, stadt: st.name || s.ort, ll: null,
    link: s.link, quelle: s.quelle, persona: PN[s.persona] ? s.persona : 'keine', score: sc, warum: s.begruendung || '', luecken: s.luecken || '',
    gehalt: s.gehalt ? 'ja' : '', stretch: s.stretch ? 'ja' : '', cv: s.cv || '', details: s.details || '', feedback: '',
    ftyp: FTYPEN.includes(s.firmentyp) ? s.firmentyp : 'unbekannt', suche: true, uebernommen: !!s.uebernommen, imRadar: s.imRadar, unbewertet: s.score == null && s.imRadar == null };
}
// Suchverlauf (Flo 07.12.): jede Eigene Suche bleibt im privaten Tab „Suchverlauf“ und erscheint im Briefing beim Tag der Suche
function vJob(s) {
  const j = sJob(s); j.key = 'V:' + s.key; SRAW[j.key] = s;
  const st = stadt(s.ort || ''); j.stadt = st.name || j.stadt;
  if (st.ll) j.ll = st.ll;
  j.erfasst = String(s.vZeit || '').slice(0, 10); j.verlauf = s.vSuche || 'Eigene Suche'; j.vZeit = s.vZeit || '';
  BYKEY[j.key] = j; return j;
}
const vJobs = () => VERLAUF.filter(s => s && s.key && !BYKEY[s.key] && s.vZeit).map(vJob);
function sHist() {
  const g = {};
  VERLAUF.forEach(s => { const k = s.vZeit + '|' + s.vSuche; (g[k] ??= []).push(s) });
  const ks = Object.keys(g).sort().reverse().slice(0, 60);
  $('sHist').hidden = !ks.length; $('sHistN').textContent = ks.length ? '· ' + ks.length : '';
  $('sHistList').innerHTML = ks.map(k => { const [z, n] = k.split('|'), l = g[k], gut = l.filter(s => (s.score || 0) >= 60).length;
    return `<button class="sh" data-k="${esc(k)}"><span class="mono">${esc(fmtShort(z.slice(0, 10)).slice(0, 6) + ' ' + z.slice(11, 16))}</span><b>${esc(n)}</b><span class="mono">${l.length} bewertet · ${gut} ab 60</span></button>` }).join('');
  $('sHistList').onclick = e => { const b = e.target.closest('.sh'); if (!b) return; const [z, n] = b.dataset.k.split('|');
    S.res = { titel: n + ' · ' + g[b.dataset.k].length + ' bewertete Treffer', zeit: 'aus dem Verlauf, gesucht am ' + fmtShort(z.slice(0, 10)) + ' ' + z.slice(11, 16), log: [], stellen: g[b.dataset.k].slice().sort((a, b) => (b.score || 0) - (a.score || 0)) };
    sResults(); $('sOut').scrollIntoView({ behavior: RUHIG ? 'auto' : 'smooth', block: 'start' }) };
}
function sResults() {
  const r = S.res; if (!r) { $('sOut').innerHTML = ''; return }
  const all = r.stellen.map(sJob); all.forEach(j => BYKEY[j.key] = j);
  const list = all.filter(match), bew = list.filter(j => !j.unbewertet && !j.imRadar && j.score > 10), radar = list.filter(j => j.imRadar), rest = list.filter(j => j.unbewertet), raus = list.filter(j => !j.unbewertet && !j.imRadar && j.score <= 10);
  const sec = (t, l, open) => l.length ? `<details class="day"${open ? ' open' : ''}><summary><h3>${t}</h3><span>${l.length}</span></summary><div class="daybody"><div class="list">${l.map(sCard).join('')}</div></div></details>` : '';
  const gut = bew.filter(j => j.score >= 60 && !j.uebernommen);
  $('sOut').innerHTML = `<div class="sechead"><h2>${esc(r.titel)}</h2><p>${esc(r.zeit)} · ${esc((r.log || []).join(' · '))}</p></div>` +
    (gut.length ? `<div class="takeall"><button class="btn prim" id="sTakeAll">Alle ${gut.length} ab 60 ins Radar übernehmen</button></div>` : '') +
    (list.length ? sec('Neu und bewertet', bew, true) + sec('Schon in deinem Radar', radar, false) + sec('Nicht bewertet (über dem Limit)', rest, false) + sec('Aussortiert (Score ≤ 10)', raus, false)
      : '<div class="empty">Keine Treffer. Mehr Begriffe, größerer Umkreis oder längerer Zeitraum helfen.</div>');
}
async function uebernehmen(list) {
  try {
    const d = await post({ aktion: 'uebernehmen', stellen: list.map(j => SRAW[j.key]) });
    list.forEach(j => { SRAW[j.key].uebernommen = true; j.uebernommen = true });
    try { localStorage.setItem('jr_suche', JSON.stringify(S.res)) } catch (e) {}
    note(d.neu + ' Stelle(n) im Sheet. Im Briefing erscheinen sie nach dem nächsten Neuladen (Google braucht bis zu 5 Minuten).');
    renderView(); if ($('drawer').classList.contains('open') && list.length === 1) openJob(list[0].key, true);
  } catch (e) { note('Nicht übernommen: ' + e.message) }
}
function sParams() {
  return { begriffe: sTerms().slice(0, MAXB), ort: $('sOrt').value.trim(), land: $('sLand').value, umkreis: +$('sKm').value || 30, tage: +$('sTage').value,
    quellen: [$('sBA').checked && 'ba', $('sIN').checked && 'indeed', $('sLI').checked && 'linkedin'].filter(Boolean), remote: $('sLand').value === 'EU' && $('sRemote').checked, bewerten: $('sKI').checked, maxBewerten: +$('sMax').value, _pers: S.pers.slice(), _terms: S.terms.slice(), _aus: [...S.aus] };
}
function sLaden(x) {
  const p = x.params; S.pers = p._pers || []; S.terms = p._terms || p.begriffe.slice(); S.aus = new Set(p._aus || []);
  S.reg = REG.some(r => r[0] === p.ort) ? p.ort : ''; $('sOrt').value = p.ort; $('sLand').value = p.land || 'DE'; $('sKm').value = p.umkreis || 30;
  $('sTage').value = String(p.tage || 7); $('sBA').checked = (p.quellen || []).includes('ba'); $('sIN').checked = (p.quellen || []).includes('indeed'); $('sLI').checked = (p.quellen || []).includes('linkedin');
  sLand(); $('sBA').checked = (p.quellen || []).includes('ba'); $('sIN').checked = (p.quellen || []).includes('indeed'); $('sLI').checked = (p.quellen || []).includes('linkedin'); $('sRemote').checked = !!p.remote; $('sKI').checked = p.bewerten !== false; $('sMax').value = String(p.maxBewerten || 20); suche(); note('„' + x.name + '“ geladen.');
}
function sSaved() {
  $('sSaved').hidden = !SUCHEN.length;
  $('sSavedList').innerHTML = SUCHEN.map(x => `<div class="sv"><button class="sv-load" data-id="${esc(x.id)}">${esc(x.name)}</button>
    <label class="ck"><input type="checkbox" data-tg="${esc(x.id)}"${x.taeglich ? ' checked' : ''}> täglich</label><button class="sv-del" data-del="${esc(x.id)}" aria-label="löschen">×</button></div>`).join('');
}
async function sSuchen(body) { try { const d = await post(Object.assign({ aktion: 'suchen' }, body)); SUCHEN = d.suchen || []; sSaved() } catch (e) { note('Nicht gespeichert: ' + e.message) } }
const sCard = j => j.unbewertet
  ? `<a class="job lo" href="${esc(j.link)}" target="_blank" rel="noopener"><span class="ring" style="--p:0;--c:#6b6862"><b>–</b></span><h3>${esc(j.titel)}</h3><div class="meta">${esc(j.firma)} · ${esc(j.ort)} · ${esc(j.quelle)}</div><div class="chips"><span class="chip">öffnet die Anzeige</span></div></a>`
  : card(j).replace('<div class="chips">', `<div class="chips">${j.imRadar ? '<span class="chip fb-ok">im Radar</span>' : ''}`);
async function sStart() {
  if (S.busy) return;
  const begriffe = sTerms().slice(0, MAXB), quellen = sParams().quellen;
  if (!begriffe.length) return note('Mindestens einen Begriff aktiv lassen.');
  if (!quellen.length) return note('Mindestens eine Quelle wählen.');
  if (!$('sOrt').value.trim()) return note('Bitte einen Ort eintragen.');
  if (!CFG.feedbackUrl || !token()) return note('Suche geht nur mit deinem Schlüssel-Link.');
  const body = Object.assign(sParams(), { aktion: 'suche', token: token() });
  body._name = body.ort + ' (' + (body.land === 'EU' ? 'Europa' + (body.remote ? ', remote' : '') : body.land) + ')' + (S.pers.length ? ' · ' + S.pers.join('+') : '');
  S.busy = true; $('sGo').disabled = true; $('sform').classList.add('busy');
  const t0 = Date.now(), tick = setInterval(() => { $('sState').textContent = `Läuft seit ${Math.round((Date.now() - t0) / 1000)} s … ${quellen.some(q => q !== 'ba') ? 'Indeed und LinkedIn brauchen meist 1–3 Minuten.' : ''}` }, 1000);
  try {
    const r = await fetch(CFG.feedbackUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    const d = await r.json();
    if (d.ergebnis !== 'ok') throw new Error(d.ergebnis || 'unbekannt');
    S.res = { titel: `${body.ort} (${body.land}, ${body.umkreis} km) · ${d.stellen.length} Treffer`, zeit: new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + ' · ' + Math.round((Date.now() - t0) / 1000) + ' s', log: d.log, stellen: d.stellen };
    try { localStorage.setItem('jr_suche', JSON.stringify(S.res)) } catch (e) {}
    { const z = dstr(new Date()) + ' ' + pad(new Date().getHours()) + ':' + pad(new Date().getMinutes()), da = new Set(VERLAUF.map(s => s.key));
      d.stellen.filter(s => s.score != null && s.imRadar === undefined && !da.has(s.key)).forEach(s => VERLAUF.push(Object.assign({}, s, { vZeit: z, vSuche: body._name }))) }
    $('sState').textContent = 'Fertig. Treffer sind im Verlauf gespeichert.'; suche(); $('sOut').scrollIntoView({ behavior: RUHIG ? 'auto' : 'smooth', block: 'start' });
  } catch (err) { $('sState').textContent = 'Fehlgeschlagen: ' + err.message }
  finally { clearInterval(tick); S.busy = false; $('sGo').disabled = false; $('sform').classList.remove('busy') }
}
$('sPers').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.v; S.pers = S.pers.includes(k) ? S.pers.filter(x => x !== k) : [...S.pers, k]; S.aus.clear(); sPersonas(); suche() };
$('sTerms').onclick = e => { const b = e.target.closest('.term'); if (!b) return; const t = b.dataset.t; S.aus.has(t) ? S.aus.delete(t) : S.aus.add(t); suche() };
$('sAdd').onsubmit = e => { e.preventDefault(); const t = $('sNew').value.trim(); if (t && !S.terms.includes(t)) S.terms.unshift(t); $('sNew').value = ''; suche() };
$('sReg').onclick = e => { const b = e.target.closest('button'); if (!b) return; sRegion(b.dataset.v); suche() };
$('sLand').onchange = sLand; $('sBA').onchange = () => { $('sBA').dataset.touched = 1 }; $('sIN').onchange = () => { $('sIN').dataset.touched = 1 };
$('sOrt').oninput = () => { S.reg = REG.some(x => x[0] === $('sOrt').value) ? $('sOrt').value : ''; };
$('sGo').onclick = sStart;
$('sSave').onclick = () => { const f = $('sName'); if (f.hidden) { f.hidden = false; f.value = ($('sOrt').value || '') + ' ' + S.pers.join('+'); f.focus(); f.select(); $('sSave').textContent = 'Speichern'; return }
  const name = f.value.trim(); if (!name) return f.focus(); sSuchen({ speichern: { name, taeglich: false, params: sParams() } }).then(() => note('„' + name + '“ gespeichert.'));
  f.hidden = true; $('sSave').textContent = 'Suche speichern' };
$('sSavedList').onclick = e => { const l = e.target.closest('.sv-load'), d = e.target.closest('.sv-del');
  if (l) sLaden(SUCHEN.find(x => x.id === l.dataset.id)); if (d) sSuchen({ loeschen: d.dataset.del }) };
$('sSavedList').onchange = e => { const t = e.target.closest('[data-tg]'); if (t) sSuchen({ taeglich: { id: t.dataset.tg, an: t.checked } }) };

// ---------- Firmen-Steckbrief ----------
const FIRMEN = {};
function zeigeFirma(sb) {
  if (!$('dFirma')) return;
  const li = a => (a || []).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
  $('dFirma').innerHTML = `<div class="sb">${sb.kurz ? `<p>${esc(sb.kurz)}</p>` : ''}<div class="chips">${[sb.branche, sb.groesse, sb.eigentuemer].filter(Boolean).map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div>
    ${(sb.news || []).length ? `<h5>Aktuell</h5><ul>${li(sb.news)}</ul>` : ''}${sb.kultur ? `<h5>Kultur</h5><p>${esc(sb.kultur)}</p>` : ''}
    ${sb.fuer_flo ? `<h5>Aufhänger fürs Anschreiben</h5><p>${esc(sb.fuer_flo)}</p>` : ''}
    <p class="hint">Sicherheit: ${esc(sb.sicherheit || 'unklar')}${(sb.quellen || []).length ? ' · Quellen: ' + sb.quellen.slice(0, 3).map((u, i) => /^https?:/.test(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener">${i + 1}</a>` : '').join(' ') : ''} · KI-Zusammenfassung, vor dem Gespräch prüfen</p></div>`;
}
async function steckbrief(j) {
  $('dFirma').innerHTML = '<span class="hint">Suche läuft, etwa 10–20 Sekunden …</span>';
  try { const d = await post({ aktion: 'firma', firma: j.firma, ort: j.ort, titel: j.titel }); FIRMEN[j.firma] = d.steckbrief; zeigeFirma(d.steckbrief) }
  catch (e) { $('dFirma').innerHTML = `<span class="hint">Fehlgeschlagen: ${esc(e.message)}</span>` }
}

// ---------- Ansicht: Bewerbungen (Trichter + Spalten) ----------
const ab = (j, l) => l.includes(pv(j).status);
function bewerbungen() {
  const A = JOBS, L = A.filter(match);
  const stufen = [['Gefunden', A.length], ['Im Rennen (Score > 10)', A.filter(aktiv).length], ['Passend (ab 60)', A.filter(j => j.score >= 60).length],
    ['Gemerkt oder weiter', A.filter(j => pv(j).merken || ab(j, ['gemerkt', 'beworben', 'Gespräch', 'Angebot', 'Absage'])).length],
    ['Beworben', A.filter(j => ab(j, ['beworben', 'Gespräch', 'Angebot', 'Absage'])).length], ['Gespräch', A.filter(j => ab(j, ['Gespräch', 'Angebot'])).length], ['Angebot', A.filter(j => ab(j, ['Angebot'])).length]];
  const max = Math.max(1, stufen[0][1]);
  $('funnel').innerHTML = stufen.map(([t, n], i) => `<div class="fstep"><span class="ft">${t}</span><div class="fbar"><i style="width:${Math.max(2, n / max * 100)}%"></i></div><b>${n}</b>${i ? `<span class="fq">${stufen[i - 1][1] ? Math.round(n / stufen[i - 1][1] * 100) : 0} %</span>` : '<span class="fq"></span>'}</div>`).join('');
  const sp = [['Gemerkt', j => (pv(j).merken && ab(j, ['neu', 'gemerkt'])) || pv(j).status === 'gemerkt'], ['Beworben', j => ab(j, ['beworben'])], ['Gespräch', j => ab(j, ['Gespräch'])], ['Angebot', j => ab(j, ['Angebot'])], ['Absage / verworfen', j => ab(j, ['Absage', 'verworfen'])]];
  $('kanban').innerHTML = sp.map(([t, f]) => { const l = L.filter(f).sort((a, b) => (pv(b).seit || '').localeCompare(pv(a).seit || '') || b.score - a.score);
    return `<div class="lane"><h3>${t} <span>${l.length}</span></h3><div class="list">${l.map(card).join('') || '<div class="empty">leer</div>'}</div></div>` }).join('');
}

// ---------- Lernschleife ----------
function lernKarte(d) {
  const tab = (t, o) => `<div class="card"><h3>${t}</h3>${bars(Object.entries(o).map(([k, v]) => [k + ' · Ø ' + v.score, v.passt, v.nicht]))}<div class="legend"><i></i>passt<i class="g"></i>passt nicht</div></div>`;
  return `<div class="sechead"><h2>Lernschleife</h2><p>${d.anzahl} Stellen mit deinem Feedback. ${d.treffer} Mal lag die KI richtig, ${d.zu_hoch} Mal zu hoch (Score ab 60, du sagst passt nicht), ${d.zu_tief} Mal zu tief (unter 60, du sagst passt).</p></div>
    <div class="dgrid">${tab('Nach Persona', d.persona)}${tab('Nach Firmentyp', d.firmentyp)}${tab('Nach Score-Band', d.band)}</div>
    ${(d.muster || []).length ? `<div class="card wide"><h3>Muster</h3><ul>${d.muster.map(m => `<li>${esc(m)}</li>`).join('')}</ul></div>` : ''}
    ${(d.vorschlaege || []).length ? `<div class="card wide"><h3>Vorschläge für die Bewertungsregeln</h3><ol>${d.vorschlaege.map(v => `<li><b>${esc(v.regel)}</b><br><span class="hint">${esc(v.begruendung)}</span></li>`).join('')}</ol><p class="hint">Nichts davon ist automatisch aktiv. Sag mir, welche ich in den Tageslauf übernehmen soll.</p></div>` : (d.anzahl < 5 ? '<p class="hint">Für belastbare Muster braucht es mehr Feedback, ab etwa 15 Bewertungen wird es aussagekräftig.</p>' : '')}`;
}
function lernRender() {
  if (!token()) { $('lern').innerHTML = ''; return }
  if (!$('lern').innerHTML) $('lern').innerHTML = `<div class="sechead"><h2>Lernschleife</h2><p>Vergleicht dein Feedback mit den Scores und schlägt Regeländerungen vor.</p></div><button class="btn prim" id="lernGo">Auswertung erstellen</button>`;
  if ($('lernGo')) $('lernGo').onclick = async () => { $('lernGo').disabled = true; $('lernGo').textContent = 'Rechnet …';
    try { $('lern').innerHTML = lernKarte(await post({ aktion: 'lernen' })) } catch (e) { $('lernGo').disabled = false; $('lernGo').textContent = 'Auswertung erstellen'; note('Fehlgeschlagen: ' + e.message) } };
}

// ---------- Detail-Schublade ----------
const NAV = { list: [], key: '' };
function navStep(d) { const i = NAV.list.indexOf(NAV.key) + d; if (i >= 0 && i < NAV.list.length) { openJob(NAV.list[i], true); kfSet(i) } }
function openJob(key, still) {
  const j = BYKEY[key]; if (!j) return;
  const P = pv(j), flo = !!token();
  const fb = fbOf(j);
  const dteile = j.details ? j.details.split(' · ') : [], aus = dteile.find(p => /^Ausschluss:/.test(p));
  const parts = dteile.filter(p => p !== aus).map(p => `<span class="chip${/^(klassischer|Director|Inhouse|Deckel|Orts-|Hard req)/.test(p) ? ' rule' : ''}">${esc(p)}</span>`).join('');
  const ausBox = aus ? `<div class="ausbox"><b>Aussortiert</b><p>${esc(aus.replace(/^Ausschluss:\s*/, ''))}</p></div>` : '';
  NAV.key = key; const ix = NAV.list.indexOf(key);
  $('drawer').innerHTML = `<div class="dtop"><span class="lbl">${ix >= 0 ? `Stelle ${ix + 1} von ${NAV.list.length}` : 'Stelle'}</span>${ix >= 0 ? `<button class="nav" id="dPrev" aria-label="Vorige Stelle" title="K">↑</button><button class="nav" id="dNext" aria-label="Nächste Stelle" title="J">↓</button>` : ''}<button class="x" id="dx" aria-label="Schließen" title="Esc">✕</button></div>
    <div class="meta" style="margin-top:18px">${esc(j.firma)} · ${esc(j.ort)}</div><h2>${esc(j.titel)}</h2>${chips(j, true)}
    <div class="dscore">${ring(j.score)}<div class="meta">${j.imRadar ? 'Score aus deinem Radar' : 'Fit-Score'}<br>veröffentlicht ${esc(fmtShort(j.pub))}${j.verlauf ? ' · gefunden ' + esc(fmtShort(j.erfasst)) + ' über „' + esc(j.verlauf) + '“' : j.erfasst ? ' · erfasst ' + esc(fmtShort(j.erfasst)) : ' · aus eigener Suche'}</div></div>
    ${ausBox}
    ${flo && !j.suche ? `<div class="mine"><h4>Mein Stand</h4><div class="seg stseg">${STATI.map(x => `<button data-st="${x}" class="${P.status === x ? 'on' : ''}">${x}</button>`).join('')}</div>
      <div class="minerow"><button class="btn star${P.merken ? ' on' : ''}" id="dStar">${P.merken ? '★ gemerkt' : '☆ merken'}</button>${P.seit ? `<span class="hint">Status seit ${esc(fmtShort(P.seit))}</span>` : ''}</div>
      <textarea id="dNote" rows="2" placeholder="Notiz, z. B. Ansprechpartnerin, nächster Schritt">${esc(P.notiz)}</textarea></div>` : ''}
    ${flo && j.suche ? `<div class="mine"><button class="btn prim" id="dTake"${j.uebernommen ? ' disabled' : ''}>${j.uebernommen ? 'Im Radar ✓' : 'Ins Radar übernehmen'}</button><span class="hint">schreibt die Stelle ins Sheet, dann kannst du sie merken und den Status pflegen</span></div>` : ''}
    <h4>Warum es passt</h4><p>${esc(j.warum)}</p>
    ${j.luecken ? `<h4>Lücken</h4><p>${esc(j.luecken)}</p>` : ''}
    ${parts ? `<h4>So ist der Score gerechnet</h4><div class="chips parts">${parts}</div>` : ''}
    ${flo ? `<h4>Firma</h4><div id="dFirma"><button class="btn" id="dFirmaBtn">Steckbrief zu ${esc(j.firma)} laden</button><span class="hint"> Websuche per KI, ca. 3 Cent, danach gespeichert</span></div>` : ''}
    ${j.cv ? `<h4>Passender Lebenslauf</h4><p>${esc(j.cv.replace(/^CV_/, '').replace(/_/g, ' '))}</p>` : ''}
    <div class="act">${/^https?:\/\//.test(j.link) ? `<a class="btn prim" href="${esc(j.link)}" target="_blank" rel="noopener">Zur Anzeige</a>` : ''}
      ${j.suche ? '' : `<button class="btn fb ok${fb === 'passt' ? ' on' : ''}" data-k="${esc(j.key)}" data-v="passt">passt</button>
      <button class="btn fb no${fb === 'passt nicht' ? ' on' : ''}" data-k="${esc(j.key)}" data-v="passt nicht">passt nicht</button>`}</div>`;
  $('scrim').hidden = false; requestAnimationFrame(() => $('drawer').classList.add('open'));
  $('drawer').setAttribute('aria-hidden', 'false'); if (!still) $('drawer').focus();
  $('dx').onclick = closeJob; if ($('dPrev')) { $('dPrev').onclick = () => navStep(-1); $('dNext').onclick = () => navStep(1) }
  if (!j.suche) { markSeen(key); document.querySelectorAll(`[data-open="${CSS.escape(key)}"] .seen`).forEach(e => e.remove()) }
  if (!flo) return;
  document.querySelectorAll('.stseg button').forEach(b => b.onclick = () => setze(key, 'status', b.dataset.st));
  if ($('dStar')) $('dStar').onclick = () => setze(key, 'merken', !P.merken);
  if ($('dNote')) $('dNote').onchange = e => setze(key, 'notiz', e.target.value);
  if ($('dTake')) $('dTake').onclick = () => uebernehmen([j]);
  $('dFirmaBtn').onclick = () => steckbrief(j);
  if (FIRMEN[j.firma]) zeigeFirma(FIRMEN[j.firma]);
}
function closeJob() { $('drawer').classList.remove('open'); $('drawer').setAttribute('aria-hidden', 'true'); $('scrim').hidden = true }

// ---------- Steuerung ----------
let VIEW = 'briefing';
function show(v) {
  if (!['briefing', 'karte', 'firmen', 'dashboard', 'suche', 'bewerbungen'].includes(v) || (['suche', 'bewerbungen'].includes(v) && !token())) v = 'briefing';
  VIEW = v;
  document.querySelectorAll('.view').forEach(s => s.hidden = s.id !== 'v-' + v);
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  renderView();
}
function renderView() { ({ briefing, karte: mapRender, firmen, dashboard, suche, bewerbungen })[VIEW](); KF.i = -1; scanify() }
function renderAll(scroll) { renderView(); if (scroll) { const t = $('tabs'); if (window.scrollY > t.offsetTop) window.scrollTo({ top: t.offsetTop, behavior: RUHIG ? 'auto' : 'smooth' }) } }

{ const m = location.hash.match(/^#schluessel=([\w-]+)$/);
  if (m) { try { localStorage.setItem('jr_token', m[1]) } catch (e) {} history.replaceState(null, '', location.pathname) } }
if (token()) document.body.classList.add('flo');

document.addEventListener('click', e => {
  const fb = e.target.closest('.fb'); if (fb) { sendFeedback(fb.dataset.k, fb.dataset.v); return }
  const o = e.target.closest('[data-open]'); if (o) { NAV.list = sichtbar().map(b => b.dataset.open); const i = NAV.list.indexOf(o.dataset.open); if (i >= 0) kfSet(i); openJob(o.dataset.open) }
});
$('scrim').onclick = closeJob;

// ---------- Tastatur-Triage ----------
const KF = { i: -1 };
const sichtbar = () => [...document.querySelectorAll('.view:not([hidden]) [data-open]')].filter(b => b.offsetParent !== null && !b.closest('details:not([open])'));
function kfSet(i) { const l = sichtbar(); document.querySelectorAll('.job.kf,.lead-job.kf').forEach(b => b.classList.remove('kf')); if (!l.length) return; KF.i = Math.max(0, Math.min(l.length - 1, i)); const b = l[KF.i]; b.classList.add('kf'); if (!$('drawer').classList.contains('open')) b.scrollIntoView({ block: 'nearest', behavior: RUHIG ? 'auto' : 'smooth' }) }
function kfKey() { const l = sichtbar(); return $('drawer').classList.contains('open') ? NAV.key : (l[KF.i] && l[KF.i].dataset.open) }
function hilfe(an) { $('helpwrap').hidden = !an }
document.addEventListener('keydown', e => {
  const tag = (e.target.tagName || '').toLowerCase(), tippt = ['input', 'textarea', 'select'].includes(tag) || e.target.isContentEditable;
  if (e.key === 'Escape') { if (!$('palwrap').hidden) palette(false); else if (!$('helpwrap').hidden) hilfe(false); else closeJob(); return }
  if (tippt || e.ctrlKey || e.metaKey || e.altKey || !$('palwrap').hidden) return;
  const k = e.key, open = $('drawer').classList.contains('open');
  if (k === '/') { e.preventDefault(); $('q').focus(); $('q').select() }
  else if (k === '?') hilfe($('helpwrap').hidden)
  else if (/^[1-6]$/.test(k)) { const v = ['briefing', 'karte', 'firmen', 'dashboard', 'bewerbungen', 'suche'][+k - 1]; if (!['bewerbungen', 'suche'].includes(v) || token()) location.hash = v }
  else if (k === 'j' || k === 'k') { e.preventDefault(); if (open) navStep(k === 'j' ? 1 : -1); else kfSet(KF.i + (k === 'j' ? 1 : -1)) }
  else if (k === 'Enter' && !open && KF.i >= 0) { e.preventDefault(); const l = sichtbar(); NAV.list = l.map(b => b.dataset.open); openJob(l[KF.i].dataset.open) }
  else if (k === 'o') { const j = BYKEY[kfKey()]; if (j && /^https?:/.test(j.link)) window.open(j.link, '_blank', 'noopener') }
  else if (k === 's' || k === 'x') { const key = kfKey(); if (!key || key.startsWith('S:')) return; if (!token()) return note('Merken und Verwerfen gehen nur mit deinem Schlüssel-Link.');
    if (k === 's') setze(key, 'merken', !pv(BYKEY[key]).merken); else { setze(key, 'status', 'verworfen'); if (open) navStep(1) } }
});
$('helpwrap').onclick = e => { if (e.target === $('helpwrap')) hilfe(false) };

// ---------- Kommandopalette ----------
const PAL = { items: [], i: 0 };
function palItems(q) {
  q = q.trim().toLowerCase(); const out = [], add = (k, t, sub, fn) => { if (!q || (t + ' ' + (sub || '')).toLowerCase().includes(q)) out.push({ k, t, sub, fn }) };
  [['briefing', 'Briefing'], ['karte', 'Karte'], ['firmen', 'Firmentypen'], ['dashboard', 'Dashboard'], ['bewerbungen', 'Bewerbungen'], ['suche', 'Eigene Suche']]
    .filter(([v]) => !['bewerbungen', 'suche'].includes(v) || token()).forEach(([v, t]) => add('Ansicht', t, '', () => { location.hash = v }));
  [['', 'Alle Personas'], ['P1', 'P1 · ' + PN.P1], ['P2', 'P2 · ' + PN.P2], ['P3', 'P3 · ' + PN.P3]].forEach(([v, t]) => add('Persona', t, '', () => { F.p = v; segP(); renderAll(true) }));
  [[60, 'Nur Score ab 60'], [70, 'Nur Score ab 70'], [0, 'Jeder Score']].forEach(([v, t]) => add('Filter', t, '', () => { F.s = v; segS(); renderAll(true) }));
  add('Hilfe', 'Tastenkürzel anzeigen', '?', () => hilfe(true));
  const cnt = (f) => { const m = {}; JOBS.filter(aktiv).forEach(j => { const k = f(j); if (k) m[k] = (m[k] || 0) + 1 }); return Object.entries(m).sort((a, b) => b[1] - a[1]) };
  cnt(j => j.stadt).slice(0, q ? 40 : 4).forEach(([c, n]) => add('Stadt', c, n + ' Stellen', () => { F.q = c.toLowerCase(); $('q').value = c; renderAll(true) }));
  cnt(j => j.firma).slice(0, q ? 80 : 3).forEach(([c, n]) => add('Firma', c, n + ' Stellen', () => { F.q = c.toLowerCase(); $('q').value = c; renderAll(true) }));
  JOBS.filter(aktiv).sort((a, b) => b.score - a.score).filter(j => !q || (j.titel + ' ' + j.firma).toLowerCase().includes(q)).slice(0, q ? 12 : 5)
    .forEach(j => out.push({ k: 'Stelle', t: j.score + ' · ' + j.titel, sub: j.firma, fn: () => { NAV.list = []; openJob(j.key) } }));
  return out.slice(0, 40);
}
function palRender() {
  const l = PAL.items; PAL.i = Math.max(0, Math.min(PAL.i, l.length - 1));
  $('pall').innerHTML = l.length ? l.map((x, i) => `<li role="option" data-i="${i}" class="${i === PAL.i ? 'on' : ''}"><span class="k">${esc(x.k)}</span><span class="t">${esc(x.t)}</span>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</li>`).join('') : '<div class="ph">Nichts gefunden.</div>';
  const on = $('pall').querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
}
function palette(an) {
  $('palwrap').hidden = !an; if (!an) return;
  $('palq').value = ''; PAL.items = palItems(''); PAL.i = 0; palRender(); $('palq').focus();
}
$('palq').oninput = () => { PAL.items = palItems($('palq').value); PAL.i = 0; palRender() };
$('palq').onkeydown = e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); PAL.i++; palRender() } else if (e.key === 'ArrowUp') { e.preventDefault(); PAL.i--; palRender() }
  else if (e.key === 'Enter') { e.preventDefault(); const x = PAL.items[PAL.i]; if (x) { palette(false); x.fn() } }
};
$('pall').onclick = e => { const li = e.target.closest('li'); if (!li) return; const x = PAL.items[+li.dataset.i]; palette(false); x.fn() };
$('pall').onmousemove = e => { const li = e.target.closest('li'); if (li && +li.dataset.i !== PAL.i) { PAL.i = +li.dataset.i; palRender() } };
$('palwrap').onclick = e => { if (e.target === $('palwrap')) palette(false) };

// ---------- Scan beim Einblenden, Maus-Effekte, klebende Marke ----------
const IO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); IO.unobserve(en.target) } }), { rootMargin: '0px 0px -8% 0px' }) : null;
function scanify() {
  if (!IO || RUHIG) return;
  document.querySelectorAll('.view:not([hidden]) :is(.sechead,.lead-job,.top,.day,.card,.lane,.funnel,.mapgrid,.sblock):not(.scan)').forEach(el => { el.classList.add('scan'); IO.observe(el) });
}
if (window.matchMedia('(pointer:fine)').matches && !RUHIG) {
  let raf = 0, mx = 0, my = 0;
  document.addEventListener('mousemove', e => { mx = e.clientX; my = e.clientY; document.body.classList.add('maus');
    const j = e.target.closest && e.target.closest('.job'); if (j) { const r = j.getBoundingClientRect(); j.style.setProperty('--hx', (mx - r.left) + 'px'); j.style.setProperty('--hy', (my - r.top) + 'px') }
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; const b = document.querySelector('.bgfx');
      BG.tx = (mx / innerWidth - .5) * -1; BG.ty = (my / innerHeight - .5) * -1; b.style.setProperty('--mx', ((mx / innerWidth - .5) * -34).toFixed(1) + 'px'); b.style.setProperty('--my', ((my / innerHeight - .5) * -26).toFixed(1) + 'px');
      b.style.setProperty('--cx', mx + 'px'); b.style.setProperty('--cy', my + 'px') }) }, { passive: true });
  document.addEventListener('mouseleave', () => document.body.classList.remove('maus'));
}
if (IO) new IntersectionObserver(([en]) => $('tabs').classList.toggle('stuck', !en.isIntersecting), { rootMargin: '-1px 0px 0px 0px' }).observe(document.querySelector('.hero'));
let rsT = 0; window.addEventListener('resize', () => { clearTimeout(rsT); rsT = setTimeout(() => { topo(); if (RUHIG) bgDraw(performance.now()) }, 250) });
window.addEventListener('hashchange', () => show(location.hash.slice(1)));
$('q').addEventListener('input', e => { F.q = e.target.value.trim().toLowerCase(); renderView() });
$('radar').addEventListener('mousemove', e => { const b = radarHit(e); radar.hover = b; radarTip(b); $('radar').style.cursor = b ? 'pointer' : ''; if (RUHIG) radarDraw(performance.now()) });
$('radar').addEventListener('mouseleave', () => { radar.hover = null; radarTip(null) });
$('radar').addEventListener('click', e => { const b = radarHit(e); if (b) { NAV.list = []; openJob(b.j.key) } });
new ResizeObserver(() => { if (RUHIG) radarDraw(performance.now()) }).observe($('radarbox'));

function segP() { seg('fP', [['', 'Alle'], ['P1', pg('P1') + 'HR / AI'], ['P2', pg('P2') + 'Pharma'], ['P3', pg('P3') + 'Strategy / CoS']], 'p') }
function segS() { seg('fS', [[0, 'Alle'], [50, '50+'], [60, '60+'], [70, '70+']], 's') }
topo(); RUHIG ? bgDraw(performance.now()) : requestAnimationFrame(bgLoop);
async function load() {
  try {
    if (window.JOBRADAR_SNAPSHOT) JOBS = toJobs(window.JOBRADAR_SNAPSHOT);
    else {
      const r = await fetch(CFG.csvUrl, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
      JOBS = toJobs(parseCSV(await r.text()));
    }
  } catch (err) { $('kicker').innerHTML = '<span class="led off"></span><span>Daten nicht erreichbar</span>'; $('kicker').title = 'Das Google Sheet hat nicht geantwortet. Bitte später neu laden.'; return }
  BYKEY = Object.fromEntries(JOBS.map(j => [j.key, j]));
  segP(); segS();
  radarData(); head(); RUHIG ? radarDraw(performance.now()) : requestAnimationFrame(radarLoop);
  show(location.hash.slice(1));
  ladePrivat();
}
load();
}
