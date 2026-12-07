// Florian's Job Radar, Website Beta 2 (Poster-Design)
// Aufbau: Daten laden → Kopf + Radar → vier Ansichten (Briefing, Karte, Firmentypen, Dashboard) → Detail-Schublade
{
const CFG = Object.assign({ csvUrl: '', feedbackUrl: '' }, window.JOBRADAR_CONFIG || {});
const STAEDTE = window.STAEDTE || {};
const PN = { P1: 'HR Strategy / AI Implementation', P2: 'Pharma Marketing / Commercial', P3: 'Business Excellence / Ops / CoS', keine: 'ohne Persona' };
const PORDER = ['P1', 'P2', 'P3', 'keine'];
const FTYPEN = ['Start-up', 'Scale-up', 'Mittelstand', 'Konzern', 'Öffentlicher Dienst', 'Beratung', 'unbekannt'];
const INK = '#151515';
const FIG = (shirt, back, front, extra) => `<svg viewBox="0 0 120 140" role="img" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" stroke-linecap="round">
  <rect x="50" y="84" width="20" height="18" fill="#E0A078" stroke="${INK}" stroke-width="3"/>
  <path d="M12 140C12 110 34 98 60 98S108 110 108 140Z" fill="${shirt}" stroke="${INK}" stroke-width="3"/>
  ${back}<circle cx="60" cy="62" r="25" fill="#F2B48C" stroke="${INK}" stroke-width="3"/>${front}
  <circle cx="51" cy="64" r="2.8" fill="${INK}"/><circle cx="69" cy="64" r="2.8" fill="${INK}"/>
  <path d="M51 75Q60 82 69 75" fill="none" stroke="${INK}" stroke-width="3"/>${extra}</svg>`;
const PFIG = {
  // P1: Strategin mit Brille, Laptop und KI-Funken
  P1: FIG('#2456A6', '', `<path d="M35 58C34 38 48 32 62 33S88 40 85 58C80 48 70 46 60 46S42 48 35 58Z" fill="${INK}" stroke="${INK}" stroke-width="2"/>
    <circle cx="51" cy="64" r="9" fill="rgba(255,255,255,.35)" stroke="${INK}" stroke-width="3"/><circle cx="69" cy="64" r="9" fill="rgba(255,255,255,.35)" stroke="${INK}" stroke-width="3"/><path d="M60 64h0" stroke="${INK}" stroke-width="3"/>`,
    `<rect x="32" y="116" width="56" height="24" fill="#C89403" stroke="${INK}" stroke-width="3"/><circle cx="60" cy="128" r="4" fill="#EC2126" stroke="${INK}" stroke-width="2"/>
     <path d="M100 12L104.5 25.5L118 30L104.5 34.5L100 48L95.5 34.5L82 30L95.5 25.5Z" fill="#EC2126" stroke="${INK}" stroke-width="2.5"/>`),
  // P2: Marketerin mit Bob, Megafon und Kapsel
  P2: FIG('#EC2126', '', `<path d="M33 66C28 36 46 28 62 30S94 38 87 66L87 84C80 80 80 70 78 62C70 56 52 54 42 60C40 70 40 80 33 84Z" fill="#7A3B1E" stroke="${INK}" stroke-width="3"/>`,
    `<path d="M84 108L114 92L114 128L84 118Z" fill="#C89403" stroke="${INK}" stroke-width="3"/><rect x="76" y="106" width="10" height="14" fill="${INK}"/>
     <g transform="rotate(-25 20 28)"><rect x="5" y="20" width="30" height="16" rx="8" fill="#F8F6DF" stroke="${INK}" stroke-width="3"/><path d="M20 20h7a8 8 0 010 16h-7z" fill="#EC2126" stroke="${INK}" stroke-width="3"/></g>`),
  // P3: Chief of Staff mit Krawatte, Klemmbrett und Ablaufdiagramm
  P3: FIG('#F8F6DF', '', `<path d="M35 56C36 36 50 30 64 31S86 38 85 56C78 44 62 42 50 46C44 48 38 52 35 56Z" fill="#6B4A2B" stroke="${INK}" stroke-width="2.5"/>`,
    `<path d="M56 98H64L66 122L60 128L54 122Z" fill="#EC2126" stroke="${INK}" stroke-width="2.5"/>
     <g transform="rotate(8 30 118)"><rect x="6" y="98" width="42" height="42" fill="#FFFDF0" stroke="${INK}" stroke-width="3"/><rect x="18" y="93" width="18" height="10" fill="#2456A6" stroke="${INK}" stroke-width="3"/><path d="M14 114h26M14 124h18M14 133h22" stroke="${INK}" stroke-width="3"/></g>
     <path d="M96 23L104 15M96 23L104 35" stroke="${INK}" stroke-width="2.5"/><rect x="84" y="18" width="12" height="10" fill="#2456A6" stroke="${INK}" stroke-width="2.5"/><rect x="104" y="9" width="12" height="10" fill="#C89403" stroke="${INK}" stroke-width="2.5"/><rect x="104" y="30" width="12" height="10" fill="#EC2126" stroke="${INK}" stroke-width="2.5"/>`)
};
const PTAG = { P1: 'Strategie trifft KI', P2: 'Marke, Markt, Megafon', P3: 'Den Laden zusammenhalten' };
const figMini = p => PFIG[p] ? `<span class="fig-mini">${PFIG[p]}</span>` : '';
const RUHIG = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let JOBS = [], BYKEY = {}, PRIV = {}, SUCHEN = [], FPO = [];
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
function stadt(ort) {
  const plz = (ort.match(/^(\d{4,5})/) || [])[1] || '';
  let name = ort.replace(/^\d{4,5}\s*/, '').replace(/\s*\(.*\)\s*$/, '').split(',')[0].trim();
  if (/^frankfurt(\s+a\.?\s*m\.?|\s+am main)?$/i.test(name)) name = 'Frankfurt am Main';
  const key = name.toLowerCase();
  let ll = STAEDTE[key] || STAEDTE[key.replace(/ am rhein$| am main$/, '')] || STAEDTE[key.split(/[ ,\/-]/)[0]];
  name = name.replace(/ am Rhein$/, '') || 'unbekannt';
  return { name, plz, ll };
}
function toJobs(rows) {
  const h = rows[0].map(x => x.trim()); const ix = n => h.indexOf(n);
  return rows.slice(1).filter(r => (r[ix('Titel')] || '').trim()).map(r => {
    const g = n => ix(n) < 0 ? '' : (r[ix(n)] ?? '').trim();
    const st = stadt(g('Ort'));
    let ll = null;
    if (st.ll) { const a = hash(g('Key') + st.plz) * 6.283, d = 0.012 + hash(st.plz || g('Key')) * 0.03; ll = [st.ll[0] + Math.sin(a) * d * 0.65, st.ll[1] + Math.cos(a) * d] }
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
  try { const d = await post({ aktion: 'privat' }); PRIV = d.stellen || {}; SUCHEN = d.suchen || []; renderView() } catch (e) { note('Privatdaten nicht geladen: ' + e.message) }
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
const colOf = s => s >= 70 ? 'var(--acc)' : s >= 50 ? 'var(--blue)' : '#8C876C';
const ring = (s, cls = '') => `<span class="ring ${cls}" style="--p:${s};--c:${colOf(s)}"><b>${s}</b></span>`;
function chips(j, full) {
  const c = [`<span class="chip ${j.persona.toLowerCase()}">${esc(j.persona === 'keine' ? 'ohne Persona' : j.persona)}</span>`, `<span class="chip">${esc(j.ftyp)}</span>`];
  if (j.score >= 80) c.unshift('<span class="chip hit">Volltreffer</span>');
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
const card = j => `<button class="job${j.score < 60 ? ' lo' : ''}" data-open="${esc(j.key)}">${ring(j.score)}<h3>${esc(j.titel)}</h3><div class="meta">${esc(j.firma)} · ${esc(j.stadt)}</div><span class="sbar" style="--c:${colOf(j.score)}"><i style="width:${j.score}%"></i></span>${chips(j)}</button>`;

// ---------- Kopf + Radar ----------
function greet() { const h = new Date().getHours(); return h < 5 ? 'Noch wach, Florian?' : h < 11 ? 'Guten Morgen, Florian.' : h < 17 ? 'Guten Tag, Florian.' : 'Guten Abend, Florian.' }
function head() {
  const l = latest(), neu = JOBS.filter(j => j.erfasst === l), gut = JOBS.filter(j => j.score >= 60);
  const starke = neu.filter(j => j.score >= 60).length;
  $('kicker').textContent = greet() + (l ? ' Briefing vom ' + fmtDay(l) : '');
  const best = JOBS.reduce((a, j) => j.score > a.score ? j : a, { score: 0 });
  $('lead').textContent = best.titel ? `Stärkstes Signal: ${best.titel} bei ${best.firma} mit ${best.score} Punkten.` : '';
  $('stamp').innerHTML = starke ? `<div class="stamp">Heute neu: <b>${starke}</b> starke Treffer</div>` : '<div class="stamp">Ruhiger Tag im Radar</div>';
  $('kpis').innerHTML = [[neu.length, 'neu im letzten Lauf'], [starke, 'davon passend'], [gut.length, 'passend insgesamt', 'acc'], [best.score, 'bester Score']]
    .map(([n, l, c]) => `<div class="kpi"><span class="num ${c || ''}">${n}</span><span>${l}</span></div>`).join('');
  const tk = neu.filter(aktiv).sort((a, b) => b.score - a.score).slice(0, 14);
  const t = $('ticker');
  if (tk.length) { const one = tk.map(j => `<a data-open="${esc(j.key)}"><b>${j.score}</b>${esc(j.titel)}, ${esc(j.firma)}</a>`).join(''); t.innerHTML = `<div class="tk">${one}${one}</div>`; t.hidden = false } else t.hidden = true;
  figs();
}
function figs() {
  const b = $('figbox');
  if (F.p && PFIG[F.p]) b.innerHTML = `<div class="figbig">${PFIG[F.p]}<div class="figcap">${esc(PN[F.p])}<small>${PTAG[F.p]}</small></div></div>`;
  else b.innerHTML = `<div class="trio">${['P1', 'P2', 'P3'].map(p => `<button data-pick="${p}" aria-label="${esc(PN[p])} auswählen">${PFIG[p]}<span>${p}</span></button>`).join('')}</div><div class="figcap">Wähle eine Persona<small>und die passende Figur erscheint</small></div>`;
}
const radar = { blips: [], t0: performance.now() };
function radarData() {
  const from = daysAgo(latest() || dstr(new Date()), 6);
  const list = JOBS.filter(j => aktiv(j) && j.erfasst >= from).sort((a, b) => b.score - a.score).slice(0, 40);
  const rad = s => 0.12 + (90 - Math.max(10, Math.min(90, s))) / 80 * 0.83;
  radar.blips = list.map((j, i) => ({ j, a: i < 5 ? (-Math.PI / 2 + i * Math.PI * 2 / 5 + 0.3) : hash(j.key) * Math.PI * 2, r: rad(j.score), top: i < 5 }));
  radar.rad = rad;
}
function radarDraw(now) {
  const cv = $('radar'), box = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
  const W = Math.round(box.width * dpr); if (!W) return;
  if (cv.width !== W) { cv.width = W; cv.height = W }
  const x = cv.getContext('2d'), c = W / 2, R = W / 2 - 6 * dpr;
  x.clearRect(0, 0, W, W);
  const g = x.createRadialGradient(c, c, 0, c, c, R); g.addColorStop(0, 'rgba(236,33,38,.12)'); g.addColorStop(1, 'rgba(36,86,166,.06)');
  x.fillStyle = g; x.beginPath(); x.arc(c, c, R, 0, 7); x.fill();
  x.strokeStyle = 'rgba(21,21,21,.35)'; x.lineWidth = dpr;
  x.beginPath(); x.arc(c, c, R, 0, 7); x.stroke();
  x.beginPath(); x.moveTo(c - R, c); x.lineTo(c + R, c); x.moveTo(c, c - R); x.lineTo(c, c + R); x.stroke();
  x.fillStyle = 'rgba(21,21,21,.7)'; x.font = `700 ${13 * dpr}px Rokkitt, serif`;
  if (radar.rad) [80, 60, 40, 20].forEach(s => { x.beginPath(); x.setLineDash([2 * dpr, 4 * dpr]); x.arc(c, c, R * radar.rad(s), 0, 7); x.stroke(); x.setLineDash([]); x.fillText(String(s), c + 4 * dpr, c - R * radar.rad(s) - 3 * dpr) });
  const ang = RUHIG ? -0.6 : ((now - radar.t0) / 4200 * Math.PI * 2) % (Math.PI * 2);
  if (!RUHIG) {
    for (let i = 0; i < 40; i++) {
      const a0 = ang - i * 0.018; x.beginPath(); x.moveTo(c, c); x.arc(c, c, R, a0 - 0.02, a0); x.closePath();
      x.fillStyle = `rgba(236,33,38,${0.3 * (1 - i / 40)})`; x.fill();
    }
    x.strokeStyle = 'rgba(236,33,38,.95)'; x.lineWidth = 2 * dpr; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.cos(ang) * R, c + Math.sin(ang) * R); x.stroke();
  }
  for (const b of radar.blips) {
    const px = c + Math.cos(b.a) * b.r * R, py = c + Math.sin(b.a) * b.r * R;
    b.px = px / dpr; b.py = py / dpr;
    let since = ((ang - b.a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const glow = RUHIG ? 0.8 : Math.max(0.25, 1 - since / (Math.PI * 1.6));
    const size = (b.top ? 6 : 3.5) * dpr * (b === radar.hover ? 1.5 : 1);
    x.fillStyle = b.j.score >= 70 ? `rgba(236,33,38,${glow})` : b.j.score >= 50 ? `rgba(36,86,166,${glow * .9})` : `rgba(91,87,68,${glow * .6})`;
    x.beginPath(); x.arc(px, py, size, 0, 7); x.fill();
    if (b.top || b === radar.hover) {
      x.strokeStyle = `rgba(21,21,21,${glow * .85})`; x.lineWidth = 1.5 * dpr; x.beginPath(); x.arc(px, py, size + 4 * dpr * glow, 0, 7); x.stroke();
      x.fillStyle = `rgba(21,21,21,${Math.max(.75, glow)})`; x.font = `700 ${14 * dpr}px Rokkitt, serif`;
      const label = b === radar.hover ? b.j.score + ' · ' + b.j.titel.slice(0, 28) + (b.j.titel.length > 28 ? '…' : '') : String(b.j.score);
      const tw = x.measureText(label).width, lx = Math.min(Math.max(px + 10 * dpr, 4), W - tw - 4);
      x.fillText(label, lx, py - 8 * dpr);
    }
  }
  x.fillStyle = '#151515'; x.beginPath(); x.arc(c, c, 4.5 * dpr, 0, 7); x.fill();
}
function radarLoop(now) { radarDraw(now); if (!RUHIG) requestAnimationFrame(radarLoop) }
function radarHit(e) {
  const r = $('radar').getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  let best = null, bd = 18;
  for (const b of radar.blips) { const d = Math.hypot(b.px - mx, b.py - my); if (d < bd) { bd = d; best = b } }
  return best;
}

// ---------- Filterleiste ----------
function seg(id, opts, key) {
  $(id).innerHTML = opts.map(([v, l]) => `<button data-v="${v}" class="${String(F[key]) === String(v) ? 'on' : ''}">${l}</button>`).join('');
  $(id).onclick = e => { const b = e.target.closest('button'); if (!b) return; F[key] = key === 's' ? +b.dataset.v : b.dataset.v; seg(id, opts, key); renderAll(true) };
}

// ---------- Ansicht: Briefing ----------
function briefing() {
  const from = daysAgo(latest() || dstr(new Date()), 6);
  const top = JOBS.filter(j => match(j) && aktiv(j) && j.erfasst >= from).sort((a, b) => b.score - a.score).slice(0, 5);
  const best = top[0];
  $('tdt').innerHTML = best ? `<button class="tdt" data-open="${esc(best.key)}"><span class="tag">Treffer des Tages</span>${ring(best.score)}<div><h3>${esc(best.titel)}</h3><div class="meta">${esc(best.firma)} · ${esc(best.stadt)}</div>${best.warum ? `<p class="why">${esc(best.warum.length > 180 ? best.warum.slice(0, 178) + '…' : best.warum)}</p>` : ''}</div>${chips(best)}</button>` : '';
  const rest = top.slice(1);
  $('top').innerHTML = top.length ? rest.map(card).join('') : '<div class="empty">Heute nichts im Radar. Filter lockern oder gleich nochmal pingen.</div>';
  const tk = new Set(top.map(j => j.key)), byDay = {};
  JOBS.filter(j => match(j) && !tk.has(j.key)).forEach(j => (byDay[j.erfasst] ??= []).push(j));
  const open = new Set([...document.querySelectorAll('.day[open]')].map(d => d.dataset.d));
  $('days').innerHTML = Object.keys(byDay).sort().reverse().map(d => {
    const all = byDay[d].sort((a, b) => b.score - a.score), keep = all.filter(aktiv), drop = all.filter(j => !aktiv(j));
    const cl = PORDER.map(k => { const l = keep.filter(j => j.persona === k); return l.length ? `<div class="cl"><h4>${figMini(k)}${esc(k === 'keine' ? 'Ohne Persona' : k + ' · ' + PN[k])} (${l.length})</h4><div class="list">${l.map(card).join('')}</div></div>` : '' }).join('');
    return `<details class="day" data-d="${d}"${open.has(d) ? ' open' : ''}><summary><h3>${esc(fmtDay(d))}</h3><span>${keep.length} im Rennen · ${drop.length} aussortiert</span></summary><div class="daybody">
      ${cl || '<div class="empty">An diesem Tag nichts im Rennen.</div>'}
      ${drop.length ? `<details class="drop"><summary>Aussortiert (${drop.length})</summary><div class="list">${drop.map(card).join('')}</div></details>` : ''}</div></details>`;
  }).join('') || '<div class="empty">Nichts weiter im Radar. Morgen früh pingt er wieder.</div>';
}

// ---------- Ansicht: Karte ----------
const M = { map: null, layer: null };
function mapInit() {
  if (M.map || !window.L) return;
  M.map = L.map('map', { zoomControl: true, scrollWheelZoom: true }).setView([50.6, 10.2], 6);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(M.map);
}
function mapJobs() { return JOBS.filter(j => match(j) && aktiv(j)) }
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
    iconCreateFunction: cl => { const n = cl.getChildCount(), s = n < 5 ? 40 : n < 15 ? 50 : 62; return L.divIcon({ html: `<div class="cluster" style="width:${s}px;height:${s}px">${n}</div>`, className: '', iconSize: [s, s] }) } });
  const list = mapJobs(), ohne = list.filter(j => !j.ll);
  for (const j of list.filter(j => j.ll)) {
    const col = j.score >= 70 ? '#EC2126' : j.score >= 50 ? '#2456A6' : '#B9B38C';
    const m = L.marker(j.ll, { icon: L.divIcon({ html: `<div class="mk" style="background:${col}"></div>`, className: '', iconSize: [16, 16] }), title: j.titel });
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
  if (pts.length) M.map.fitBounds(L.latLngBounds(pts).pad(0.3), { maxZoom: 9 });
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
  $('dash').innerHTML = cards.map(([t, h]) => `<div class="card"><h3>${t}</h3>${h}<div class="legend"><i></i>ab 60<i class="g"></i>unter 60</div></div>`).join('');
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
  $('sPers').innerHTML = ['P1', 'P2', 'P3'].map(k => `<button data-v="${k}" class="${S.pers.includes(k) ? 'on' : ''}">${k} · ${esc(PN[k])}</button>`).join('');
  if (!S.terms.length) sPersonas();
  const n = sTerms().length;
  $('sTerms').innerHTML = S.terms.map(t => `<button class="term${S.aus.has(t) ? ' off' : ''}" data-t="${esc(t)}" title="Klick schaltet den Begriff an oder aus">${esc(t)}</button>`).join('');
  $('sCount').innerHTML = `${n} von ${S.terms.length} Begriffen aktiv.` + (n > MAXB ? ` <b class="warnt">Es zählen nur die ersten ${MAXB}, schalte unwichtige per Klick ab.</b>` : ' Klick auf einen Begriff schaltet ihn ab.');
  $('sReg').innerHTML = REG.map(([o, l, km, lab]) => `<button data-v="${esc(o)}" class="${S.reg === o ? 'on' : ''}">${esc(lab || o)}${l !== 'DE' ? ' ' + l : ''}</button>`).join('') + `<button data-v="" class="${S.reg === '' ? 'on' : ''}">Eigener Ort</button>`;
  if (!$('sOrt').value && S.reg) sRegion(S.reg);
  sSaved(); sResults();
  if ($('sTakeAll')) $('sTakeAll').onclick = () => uebernehmen(S.res.stellen.map(sJob).filter(j => !j.unbewertet && !j.imRadar && j.score >= 60 && !j.uebernommen));
}
function sRegion(o) {
  S.reg = o; const r = REG.find(x => x[0] === o);
  if (r) { $('sOrt').value = r[0]; $('sLand').value = r[1]; $('sKm').value = r[2] } else { $('sOrt').value = ''; $('sOrt').focus() }
  sLand();
}
function sLand() { const de = $('sLand').value === 'DE'; $('sBA').disabled = !de; if (!de) $('sBA').checked = false; else if (!$('sBA').dataset.touched) $('sBA').checked = true }
function sJob(s) {
  SRAW['S:' + s.key] = s;
  const st = stadt(s.ort);
  const sc = s.score != null ? s.score : (s.imRadar != null ? +s.imRadar || 0 : 0);
  return { key: 'S:' + s.key, erfasst: '', pub: (s.datum || '').slice(0, 10), titel: s.titel, firma: s.firma, ort: s.ort, stadt: st.name || s.ort, ll: null,
    link: s.link, quelle: s.quelle, persona: PN[s.persona] ? s.persona : 'keine', score: sc, warum: s.begruendung || '', luecken: s.luecken || '',
    gehalt: s.gehalt ? 'ja' : '', stretch: s.stretch ? 'ja' : '', cv: s.cv || '', details: s.details || '', feedback: '',
    ftyp: FTYPEN.includes(s.firmentyp) ? s.firmentyp : 'unbekannt', suche: true, uebernommen: !!s.uebernommen, imRadar: s.imRadar, unbewertet: s.score == null && s.imRadar == null };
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
    quellen: [$('sBA').checked && 'ba', $('sIN').checked && 'indeed', $('sLI').checked && 'linkedin'].filter(Boolean), bewerten: $('sKI').checked, maxBewerten: +$('sMax').value, _pers: S.pers.slice(), _terms: S.terms.slice(), _aus: [...S.aus] };
}
function sLaden(x) {
  const p = x.params; S.pers = p._pers || []; S.terms = p._terms || p.begriffe.slice(); S.aus = new Set(p._aus || []);
  S.reg = REG.some(r => r[0] === p.ort) ? p.ort : ''; $('sOrt').value = p.ort; $('sLand').value = p.land || 'DE'; $('sKm').value = p.umkreis || 30;
  $('sTage').value = String(p.tage || 7); $('sBA').checked = (p.quellen || []).includes('ba'); $('sIN').checked = (p.quellen || []).includes('indeed'); $('sLI').checked = (p.quellen || []).includes('linkedin');
  $('sKI').checked = p.bewerten !== false; $('sMax').value = String(p.maxBewerten || 20); suche(); note('„' + x.name + '“ geladen.');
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
  S.busy = true; $('sGo').disabled = true; $('sform').classList.add('busy');
  const t0 = Date.now(), tick = setInterval(() => { $('sState').textContent = `Läuft seit ${Math.round((Date.now() - t0) / 1000)} s … ${quellen.some(q => q !== 'ba') ? 'Indeed und LinkedIn brauchen meist 1–3 Minuten.' : ''}` }, 1000);
  try {
    const r = await fetch(CFG.feedbackUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) });
    const d = await r.json();
    if (d.ergebnis !== 'ok') throw new Error(d.ergebnis || 'unbekannt');
    S.res = { titel: `${body.ort} (${body.land}, ${body.umkreis} km) · ${d.stellen.length} Treffer`, zeit: new Date().toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) + ' · ' + Math.round((Date.now() - t0) / 1000) + ' s', log: d.log, stellen: d.stellen };
    try { localStorage.setItem('jr_suche', JSON.stringify(S.res)) } catch (e) {}
    $('sState').textContent = 'Fertig.'; suche(); $('sOut').scrollIntoView({ behavior: RUHIG ? 'auto' : 'smooth', block: 'start' });
  } catch (err) { $('sState').textContent = 'Fehlgeschlagen: ' + err.message }
  finally { clearInterval(tick); S.busy = false; $('sGo').disabled = false; $('sform').classList.remove('busy') }
}
$('sPers').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.v; S.pers = S.pers.includes(k) ? S.pers.filter(x => x !== k) : [...S.pers, k]; S.aus.clear(); sPersonas(); suche() };
$('sTerms').onclick = e => { const b = e.target.closest('.term'); if (!b) return; const t = b.dataset.t; S.aus.has(t) ? S.aus.delete(t) : S.aus.add(t); suche() };
$('sAdd').onsubmit = e => { e.preventDefault(); const t = $('sNew').value.trim(); if (t && !S.terms.includes(t)) S.terms.unshift(t); $('sNew').value = ''; suche() };
$('sReg').onclick = e => { const b = e.target.closest('button'); if (!b) return; sRegion(b.dataset.v); suche() };
$('sLand').onchange = sLand; $('sBA').onchange = () => { $('sBA').dataset.touched = 1 };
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
function openJob(key, still) {
  const j = BYKEY[key]; if (!j) return;
  const P = pv(j), flo = !!token();
  const fb = fbOf(j);
  const parts = j.details ? j.details.split(' · ').map(p => `<span class="chip">${esc(p)}</span>`).join('') : '';
  $('drawer').innerHTML = `<button class="x" id="dx" aria-label="Schließen">×</button>
    <div class="meta">${esc(j.firma)} · ${esc(j.ort)}</div><h2>${esc(j.titel)}</h2>${chips(j, true)}
    <div class="dscore">${ring(j.score)}<div class="meta">${j.imRadar ? 'Score aus deinem Radar' : 'Fit-Score'}<br>veröffentlicht ${esc(fmtShort(j.pub))}${j.erfasst ? ' · erfasst ' + esc(fmtShort(j.erfasst)) : ' · aus eigener Suche'}</div></div>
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
  $('dx').onclick = closeJob;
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
function renderView() { ({ briefing, karte: mapRender, firmen, dashboard, suche, bewerbungen })[VIEW]() }
function renderAll(scroll) { figs(); renderView(); if (scroll) { const t = $('tabs'); if (window.scrollY > t.offsetTop) window.scrollTo({ top: t.offsetTop, behavior: RUHIG ? 'auto' : 'smooth' }) } }

{ const m = location.hash.match(/^#schluessel=([\w-]+)$/);
  if (m) { try { localStorage.setItem('jr_token', m[1]) } catch (e) {} history.replaceState(null, '', location.pathname) } }
if (token()) document.body.classList.add('flo');

document.addEventListener('click', e => {
  const pk = e.target.closest('[data-pick]'); if (pk) { F.p = pk.dataset.pick; seg('fP', FPO, 'p'); renderAll(false); return }
  const fb = e.target.closest('.fb'); if (fb) { sendFeedback(fb.dataset.k, fb.dataset.v); return }
  const o = e.target.closest('[data-open]'); if (o) openJob(o.dataset.open);
});
$('scrim').onclick = closeJob;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeJob() });
window.addEventListener('hashchange', () => show(location.hash.slice(1)));
$('q').addEventListener('input', e => { F.q = e.target.value.trim().toLowerCase(); renderView() });
$('radar').addEventListener('mousemove', e => { const b = radarHit(e); radar.hover = b; $('radar').style.cursor = b ? 'pointer' : ''; if (RUHIG) radarDraw(performance.now()) });
$('radar').addEventListener('click', e => { const b = radarHit(e); if (b) openJob(b.j.key) });
new ResizeObserver(() => { if (RUHIG) radarDraw(performance.now()) }).observe($('radarbox'));

async function load() {
  try {
    if (window.JOBRADAR_SNAPSHOT) JOBS = toJobs(window.JOBRADAR_SNAPSHOT);
    else {
      const r = await fetch(CFG.csvUrl, { cache: 'no-store' }); if (!r.ok) throw new Error(r.status);
      JOBS = toJobs(parseCSV(await r.text()));
    }
  } catch (err) { $('kicker').textContent = 'Daten nicht erreichbar'; $('lead').textContent = 'Das Google Sheet hat nicht geantwortet. Bitte später neu laden.'; return }
  BYKEY = Object.fromEntries(JOBS.map(j => [j.key, j]));
  FPO = [['', 'Alle Personas'], ['P1', figMini('P1') + 'P1 HR / AI'], ['P2', figMini('P2') + 'P2 Pharma'], ['P3', figMini('P3') + 'P3 Strategy / CoS']]; seg('fP', FPO, 'p');
  seg('fS', [[0, 'Jeder Score'], [50, 'ab 50'], [60, 'ab 60'], [70, 'ab 70']], 's');
  head(); radarData(); RUHIG ? radarDraw(performance.now()) : requestAnimationFrame(radarLoop);
  show(location.hash.slice(1));
  ladePrivat();
}
load();
}
