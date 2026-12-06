// Job-Radar Website, Version 2 (Beta)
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
let JOBS = [], BYKEY = {};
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
  let name = ort.replace(/^\d{4,5}\s*/, '').replace(/\s*\(.*\)\s*$/, '').trim();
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
const ring = (s, cls = '') => `<span class="ring ${cls}" style="--p:${s};--c:${s >= 70 ? 'var(--acc)' : s >= 50 ? 'var(--acc2)' : '#6b6862'}"><b>${s}</b></span>`;
function chips(j, full) {
  const c = [`<span class="chip ${j.persona.toLowerCase()}">${esc(j.persona === 'keine' ? 'ohne Persona' : j.persona)}</span>`, `<span class="chip">${esc(j.ftyp)}</span>`];
  if (full) c.push(`<span class="chip">${esc(j.quelle)}</span>`);
  if (j.stretch) c.push('<span class="chip warn">Stretch</span>');
  if (j.gehalt) c.push('<span class="chip warn">Gehalt niedrig</span>');
  const fb = fbOf(j);
  if (fb) c.push(`<span class="chip ${fb === 'passt' ? 'fb-ok' : 'fb-no'}">${esc(fb)}</span>`);
  return `<div class="chips">${c.join('')}</div>`;
}
const card = j => `<button class="job${j.score < 60 ? ' lo' : ''}" data-open="${esc(j.key)}">${ring(j.score)}<h3>${esc(j.titel)}</h3><div class="meta">${esc(j.firma)} · ${esc(j.stadt)}</div>${chips(j)}</button>`;

// ---------- Kopf + Radar ----------
function head() {
  const l = latest(), neu = JOBS.filter(j => j.erfasst === l), gut = JOBS.filter(j => j.score >= 60);
  $('title').textContent = l ? 'Briefing vom ' + fmtDay(l) : 'Job-Radar';
  $('kicker').textContent = 'Job-Radar · ' + JOBS.length + ' Stellen im Blick';
  const best = JOBS.reduce((a, j) => j.score > a.score ? j : a, { score: 0 });
  $('lead').textContent = best.titel ? `Stärkstes Signal: ${best.titel} bei ${best.firma} mit ${best.score} Punkten.` : '';
  $('kpis').innerHTML = [[neu.length, 'neu im letzten Lauf'], [neu.filter(j => j.score >= 60).length, 'davon passend'], [gut.length, 'passend insgesamt', 'acc'], [best.score, 'bester Score']]
    .map(([n, l, c]) => `<div class="kpi"><span class="num ${c || ''}">${n}</span><span>${l}</span></div>`).join('');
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
  const g = x.createRadialGradient(c, c, 0, c, c, R); g.addColorStop(0, 'rgba(255,90,54,.10)'); g.addColorStop(1, 'rgba(255,255,255,.02)');
  x.fillStyle = g; x.beginPath(); x.arc(c, c, R, 0, 7); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.10)'; x.lineWidth = dpr;
  x.beginPath(); x.arc(c, c, R, 0, 7); x.stroke();
  x.beginPath(); x.moveTo(c - R, c); x.lineTo(c + R, c); x.moveTo(c, c - R); x.lineTo(c, c + R); x.stroke();
  x.fillStyle = 'rgba(255,255,255,.35)'; x.font = `${11 * dpr}px Instrument Sans, sans-serif`;
  if (radar.rad) [80, 60, 40, 20].forEach(s => { x.beginPath(); x.setLineDash([2 * dpr, 4 * dpr]); x.arc(c, c, R * radar.rad(s), 0, 7); x.stroke(); x.setLineDash([]); x.fillText(String(s), c + 4 * dpr, c - R * radar.rad(s) - 3 * dpr) });
  const ang = RUHIG ? -0.6 : ((now - radar.t0) / 4200 * Math.PI * 2) % (Math.PI * 2);
  if (!RUHIG) {
    for (let i = 0; i < 40; i++) {
      const a0 = ang - i * 0.018; x.beginPath(); x.moveTo(c, c); x.arc(c, c, R, a0 - 0.02, a0); x.closePath();
      x.fillStyle = `rgba(255,90,54,${0.22 * (1 - i / 40)})`; x.fill();
    }
    x.strokeStyle = 'rgba(255,138,92,.9)'; x.lineWidth = 1.5 * dpr; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.cos(ang) * R, c + Math.sin(ang) * R); x.stroke();
  }
  for (const b of radar.blips) {
    const px = c + Math.cos(b.a) * b.r * R, py = c + Math.sin(b.a) * b.r * R;
    b.px = px / dpr; b.py = py / dpr;
    let since = ((ang - b.a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const glow = RUHIG ? 0.8 : Math.max(0.25, 1 - since / (Math.PI * 1.6));
    const size = (b.top ? 6 : 3.5) * dpr * (b === radar.hover ? 1.5 : 1);
    x.fillStyle = b.j.score >= 70 ? `rgba(255,120,80,${glow})` : b.j.score >= 50 ? `rgba(255,170,130,${glow * .8})` : `rgba(200,195,190,${glow * .6})`;
    x.beginPath(); x.arc(px, py, size, 0, 7); x.fill();
    if (b.top || b === radar.hover) {
      x.strokeStyle = `rgba(255,255,255,${glow * .7})`; x.lineWidth = dpr; x.beginPath(); x.arc(px, py, size + 4 * dpr * glow, 0, 7); x.stroke();
      x.fillStyle = `rgba(242,239,233,${Math.max(.6, glow)})`; x.font = `600 ${12 * dpr}px Instrument Sans, sans-serif`;
      const label = b === radar.hover ? b.j.score + ' · ' + b.j.titel.slice(0, 28) + (b.j.titel.length > 28 ? '…' : '') : String(b.j.score);
      const tw = x.measureText(label).width, lx = Math.min(Math.max(px + 10 * dpr, 4), W - tw - 4);
      x.fillText(label, lx, py - 8 * dpr);
    }
  }
  x.fillStyle = '#ff5a36'; x.beginPath(); x.arc(c, c, 4 * dpr, 0, 7); x.fill();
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
  $('top').innerHTML = top.length ? top.map(card).join('') : '<div class="empty">Keine Stelle passt zu diesen Filtern.</div>';
  const tk = new Set(top.map(j => j.key)), byDay = {};
  JOBS.filter(j => match(j) && !tk.has(j.key)).forEach(j => (byDay[j.erfasst] ??= []).push(j));
  const open = new Set([...document.querySelectorAll('.day[open]')].map(d => d.dataset.d));
  $('days').innerHTML = Object.keys(byDay).sort().reverse().map(d => {
    const all = byDay[d].sort((a, b) => b.score - a.score), keep = all.filter(aktiv), drop = all.filter(j => !aktiv(j));
    const cl = PORDER.map(k => { const l = keep.filter(j => j.persona === k); return l.length ? `<div class="cl"><h4>${esc(k === 'keine' ? 'Ohne Persona' : k + ' · ' + PN[k])} (${l.length})</h4><div class="list">${l.map(card).join('')}</div></div>` : '' }).join('');
    return `<details class="day" data-d="${d}"${open.has(d) ? ' open' : ''}><summary><h3>${esc(fmtDay(d))}</h3><span>${keep.length} im Rennen · ${drop.length} aussortiert</span></summary><div class="daybody">
      ${cl || '<div class="empty">An diesem Tag nichts im Rennen.</div>'}
      ${drop.length ? `<details class="drop"><summary>Aussortiert (${drop.length})</summary><div class="list">${drop.map(card).join('')}</div></details>` : ''}</div></details>`;
  }).join('') || '<div class="empty">Keine weiteren Stellen.</div>';
}

// ---------- Ansicht: Karte ----------
const M = { map: null, layer: null };
function mapInit() {
  if (M.map || !window.L) return;
  M.map = L.map('map', { zoomControl: true, scrollWheelZoom: true }).setView([50.6, 10.2], 6);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 18, subdomains: 'abcd',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>' }).addTo(M.map);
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
    const col = j.score >= 70 ? '#ff5a36' : j.score >= 50 ? '#ff8a5c' : '#8a8680';
    const m = L.marker(j.ll, { icon: L.divIcon({ html: `<div class="mk" style="background:${col}"></div>`, className: '', iconSize: [14, 14] }), title: j.titel });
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
}

// ---------- Detail-Schublade ----------
function openJob(key) {
  const j = BYKEY[key]; if (!j) return;
  const fb = fbOf(j);
  const parts = j.details ? j.details.split(' · ').map(p => `<span class="chip">${esc(p)}</span>`).join('') : '';
  $('drawer').innerHTML = `<button class="x" id="dx" aria-label="Schließen">×</button>
    <div class="meta">${esc(j.firma)} · ${esc(j.ort)}</div><h2>${esc(j.titel)}</h2>${chips(j, true)}
    <div class="dscore">${ring(j.score)}<div class="meta">Fit-Score<br>veröffentlicht ${esc(fmtShort(j.pub))} · erfasst ${esc(fmtShort(j.erfasst))}</div></div>
    <h4>Warum es passt</h4><p>${esc(j.warum)}</p>
    ${j.luecken ? `<h4>Lücken</h4><p>${esc(j.luecken)}</p>` : ''}
    ${parts ? `<h4>So ist der Score gerechnet</h4><div class="chips parts">${parts}</div>` : ''}
    ${j.cv ? `<h4>Passender Lebenslauf</h4><p>${esc(j.cv.replace(/^CV_/, '').replace(/_/g, ' '))}</p>` : ''}
    <div class="act">${/^https?:\/\//.test(j.link) ? `<a class="btn prim" href="${esc(j.link)}" target="_blank" rel="noopener">Zur Anzeige</a>` : ''}
      <button class="btn fb ok${fb === 'passt' ? ' on' : ''}" data-k="${esc(j.key)}" data-v="passt">passt</button>
      <button class="btn fb no${fb === 'passt nicht' ? ' on' : ''}" data-k="${esc(j.key)}" data-v="passt nicht">passt nicht</button></div>`;
  $('scrim').hidden = false; requestAnimationFrame(() => $('drawer').classList.add('open'));
  $('drawer').setAttribute('aria-hidden', 'false'); $('drawer').focus();
  $('dx').onclick = closeJob;
}
function closeJob() { $('drawer').classList.remove('open'); $('drawer').setAttribute('aria-hidden', 'true'); $('scrim').hidden = true }

// ---------- Steuerung ----------
let VIEW = 'briefing';
function show(v) {
  if (!['briefing', 'karte', 'firmen', 'dashboard'].includes(v)) v = 'briefing';
  VIEW = v;
  document.querySelectorAll('.view').forEach(s => s.hidden = s.id !== 'v-' + v);
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  renderView();
}
function renderView() { ({ briefing, karte: mapRender, firmen, dashboard })[VIEW]() }
function renderAll(scroll) { renderView(); if (scroll) { const t = $('tabs'); if (window.scrollY > t.offsetTop) window.scrollTo({ top: t.offsetTop, behavior: RUHIG ? 'auto' : 'smooth' }) } }

{ const m = location.hash.match(/^#schluessel=([\w-]+)$/);
  if (m) { try { localStorage.setItem('jr_token', m[1]) } catch (e) {} history.replaceState(null, '', location.pathname) } }
if (token()) document.body.classList.add('flo');

document.addEventListener('click', e => {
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
  } catch (err) { $('title').textContent = 'Daten nicht erreichbar'; $('lead').textContent = 'Das Google Sheet hat nicht geantwortet. Bitte später neu laden.'; return }
  BYKEY = Object.fromEntries(JOBS.map(j => [j.key, j]));
  seg('fP', [['', 'Alle Personas'], ['P1', 'P1 HR / AI'], ['P2', 'P2 Pharma'], ['P3', 'P3 Strategy / CoS']], 'p');
  seg('fS', [[0, 'Jeder Score'], [50, 'ab 50'], [60, 'ab 60'], [70, 'ab 70']], 's');
  head(); radarData(); RUHIG ? radarDraw(performance.now()) : requestAnimationFrame(radarLoop);
  show(location.hash.slice(1));
}
load();
}
