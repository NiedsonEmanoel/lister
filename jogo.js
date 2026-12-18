/* Lister · pontos, níveis, conquistas e ranking (Niedson Emanoel)
   Pontos e conquistas são calculados no aparelho a partir das respostas.
   O ranking é opcional: quem entra publica só apelido, pontos, nível, sequência, conquistas e nota estimada em ranking/{uid}. */

/* ---------------- pontos e níveis ---------------- */
const XP = { resp: 10, acerto: 5, meta: 25, sim: 100 };
const LVL_T = n => 50 * n * (n - 1);                 // pontos para chegar ao nível n (1 = 0, 2 = 100, 3 = 300, 5 = 1.000…)
const lvlOf = xp => { let n = 1; while (LVL_T(n + 1) <= xp) n++; return n; };
const TITULOS = [[1, 'Calouro'], [3, 'Ciclo básico'], [5, 'Ciclo clínico'], [8, 'Interno'], [12, 'R1'], [16, 'R2'], [21, 'R3'], [27, 'Preceptor'], [35, 'Chefe de serviço']];
const tituloOf = n => TITULOS.filter(t => n >= t[0]).pop()[1];
const weekStart = (t = Date.now()) => { const d = dayStart(t); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }; // segunda-feira
const weekKey = (t = Date.now()) => { const d = weekStart(t); return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}`; };

function bestStreak(done = doneByDay(), p = plan()) {
  let best = 0, cur = 0; const d = kdate(startKey()), end = dayStart(Date.now());
  for (let g = 0; d <= end && g < 2000; g++, d.setDate(d.getDate() + 1)) {
    if (!isStudyDay(d, p)) continue;
    if ((done[dkey(d)]?.n || 0) >= p.perDay) { cur++; best = Math.max(best, cur); }
    else if (dkey(d) !== dkey(end)) cur = 0; // hoje ainda pode ser cumprido
  }
  return best;
}

function gameStats() {
  const done = doneByDay(), p = plan(), ws = +weekStart();
  let xp = 0, wxp = 0, run = 0, bestRun = 0, certN = 0, certOk = 0, revN = 0, early = 0, night = 0;
  const seen = {}, areas = new Set(), enSeen = new Set(), rvSeen = new Set();
  for (const e of S.events) {
    const it = BYID[e.itemId]; if (!it) continue;
    const g = XP.resp + (e.correct ? XP.acerto : 0); xp += g; if (e.ts >= ws) wxp += g;
    run = e.correct ? run + 1 : 0; bestRun = Math.max(bestRun, run);
    if ((e.conf || 'certeza') === 'certeza') { certN++; certOk += e.correct ? 1 : 0; }
    if (seen[e.itemId] && e.ts - seen[e.itemId] >= DAY) revN++;
    seen[e.itemId] = e.ts;
    if (it.area) areas.add(it.area);
    (it.rv ? rvSeen : enSeen).add(it.id);
    const h = new Date(e.ts).getHours(); if (h >= 4 && h < 7) early++; if (h < 4) night++;
  }
  for (const [k, v] of Object.entries(done)) if (v.n >= p.perDay && isStudyDay(kdate(k), p)) { xp += XP.meta; if (+kdate(k) >= ws) wxp += XP.meta; }
  const sims = S.sims.filter(s => s.finishedAt);
  for (const s of sims) { xp += XP.sim; if (s.finishedAt >= ws) wxp += XP.sim; }
  const lvl = lvlOf(xp);
  const m = MODEL, scored = m && m.nScored >= 20, nt = scored ? nota(m.theta) : null;
  return {
    xp, wxp, lvl, titulo: tituloOf(lvl), lo: LVL_T(lvl), hi: LVL_T(lvl + 1),
    n: S.events.length, bestRun, certN, certOk, revN, early, night, areas: areas.size,
    en: enSeen.size, rv: rvSeen.size, sims: sims.length, streak: streak(done, p), best: bestStreak(done, p), nota: nt, nScored: m ? m.nScored : 0,
  };
}

/* ---------------- conquistas ---------------- */
// tier: 1 bronze, 2 prata, 3 ouro. prog devolve [atual, alvo].
const GLYPH = {
  check: '<path d="M7 12.5l3.2 3.2L17 9"/>',
  stack: '<path d="M5 9h14M5 13h14M5 17h9"/><path d="M5 5h14"/>',
  flame: '<path d="M12 4c.8 3 3.8 4.6 3.8 8.4A3.8 3.8 0 0 1 12 16.2a3.8 3.8 0 0 1-3.8-3.8c0-1.7.8-2.7 1.6-3.6.2 1.3.8 2.1 1.6 2.4C11.6 9.3 11 6.6 12 4z"/>',
  target: '<circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="3"/><path d="M12 12l6.5-6.5"/>',
  bolt: '<path d="M13 4L7 13h4.5L10.5 20 17 11h-4.5z"/>',
  chart: '<path d="M5 18V6M5 18h14"/><path d="M8 15l3-4 3 2 4-6"/>',
  clock: '<circle cx="12" cy="12" r="7"/><path d="M12 8.5V12l2.5 2"/>',
  map: '<path d="M4 7l5-2 6 2 5-2v12l-5 2-6-2-5 2z"/><path d="M9 5v12M15 7v12"/>',
  scale: '<path d="M12 5v14M7 19h10M5 9h14"/><path d="M5 9l-2 5h4zM19 9l-2 5h4z"/>',
  repeat: '<path d="M6 10a6 6 0 0 1 10.5-3.5L18 8M18 14a6 6 0 0 1-10.5 3.5L6 16"/><path d="M18 4.5V8h-3.5M6 19.5V16h3.5"/>',
  sun: '<circle cx="12" cy="13" r="3.5"/><path d="M12 5.5v2M5.5 13h2M16.5 13h2M7.4 8.4l1.4 1.4M16.6 8.4l-1.4 1.4M5 18h14"/>',
  moon: '<path d="M15.5 15.8A6.5 6.5 0 0 1 9.2 5a6.5 6.5 0 1 0 6.3 10.8z"/>',
  crown: '<path d="M5 17h14M5.5 15L4.5 8l4.5 3.5L12 6l3 5.5L19.5 8l-1 7z"/>',
  book: '<path d="M5 6.5C7.5 5.5 10 5.5 12 7c2-1.5 4.5-1.5 7-.5V18c-2.5-1-5-1-7 .5-2-1.5-4.5-1.5-7-.5z"/><path d="M12 7v11.5"/>',
};
const BADGES = [
  { id: 'q1', g: 'check', t: 1, n: 'Primeira questão', d: 'Responda a primeira questão.', p: s => [s.n, 1] },
  { id: 'q100', g: 'stack', t: 1, n: 'Cem questões', d: 'Responda 100 questões.', p: s => [s.n, 100] },
  { id: 'q500', g: 'stack', t: 2, n: 'Quinhentas questões', d: 'Responda 500 questões.', p: s => [s.n, 500] },
  { id: 'q1000', g: 'stack', t: 3, n: 'Mil questões', d: 'Responda 1.000 questões.', p: s => [s.n, 1000] },
  { id: 's3', g: 'flame', t: 1, n: 'Três dias seguidos', d: 'Cumpra a meta diária em 3 dias de estudo seguidos.', p: s => [s.best, 3] },
  { id: 's7', g: 'flame', t: 2, n: 'Uma semana inteira', d: 'Cumpra a meta diária em 7 dias de estudo seguidos.', p: s => [s.best, 7] },
  { id: 's30', g: 'flame', t: 3, n: 'Trinta dias seguidos', d: 'Cumpra a meta diária em 30 dias de estudo seguidos.', p: s => [s.best, 30] },
  { id: 'run10', g: 'bolt', t: 2, n: 'Dez em sequência', d: 'Acerte 10 questões seguidas.', p: s => [s.bestRun, 10] },
  { id: 'prof', g: 'target', t: 2, n: 'Proficiente', d: 'Chegue a nota estimada 60, com pelo menos 20 questões pontuadas.', p: s => [s.nota == null ? 0 : Math.min(60, s.nota), 60] },
  { id: 'n70', g: 'chart', t: 2, n: 'Nota 70', d: 'Chegue a nota estimada 70.', p: s => [s.nota == null ? 0 : Math.min(70, s.nota), 70] },
  { id: 'top10', g: 'crown', t: 3, n: 'Entre os 10% melhores', d: 'Chegue à nota do corte dos 10% melhores na prova de referência.', p: s => { const c = NT_TOP10(S.meta.ref || 'e26'); return [s.nota == null ? 0 : Math.min(c, s.nota), c]; } },
  { id: 'areas', g: 'map', t: 1, n: 'Clínico geral', d: 'Responda questões das 7 grandes áreas.', p: s => [s.areas, 7] },
  { id: 'en300', g: 'book', t: 3, n: 'Enamed inteiro', d: 'Responda as 300 questões oficiais do Enamed.', p: s => [s.en, 300] },
  { id: 'rv800', g: 'book', t: 3, n: 'Revalida inteiro', d: 'Responda as 800 questões do Revalida.', p: s => [s.rv, 800] },
  { id: 'sim1', g: 'clock', t: 1, n: 'Primeiro simulado', d: 'Termine um simulado.', p: s => [s.sims, 1] },
  { id: 'sim3', g: 'clock', t: 2, n: 'Três simulados', d: 'Termine três simulados.', p: s => [s.sims, 3] },
  { id: 'calib', g: 'scale', t: 2, n: 'Certeza calibrada', d: 'Marque "tenho certeza" em 50 respostas e acerte pelo menos 85% delas.', p: s => s.certN < 50 ? [s.certN, 50] : [Math.min(85, Math.floor(100 * s.certOk / s.certN)), 85] },
  { id: 'rev50', g: 'repeat', t: 2, n: 'Revisor', d: 'Refaça 50 questões pelo menos um dia depois de ter respondido.', p: s => [s.revN, 50] },
  { id: 'early', g: 'sun', t: 1, n: 'Madrugador', d: 'Responda 10 questões entre 4h e 7h da manhã.', p: s => [s.early, 10] },
  { id: 'night', g: 'moon', t: 1, n: 'Plantão noturno', d: 'Responda 10 questões entre meia-noite e 4h.', p: s => [s.night, 10] },
];
const TIER = { 1: 'Bronze', 2: 'Prata', 3: 'Ouro' };
const badgeOk = (b, s) => { const [a, z] = b.p(s); return a >= z; };
function medalSVG(b, ok, size = 56) {
  return `<svg class="medal t${b.t}${ok ? '' : ' off'}" width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="21" class="mo"/><circle cx="24" cy="24" r="16.5" class="mi"/>
    <g transform="translate(12 12)" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" class="mg">${GLYPH[b.g]}</g>
    ${ok ? '' : '<g class="ml" transform="translate(31 31)"><circle r="7"/><path d="M-2.6 -0.6v-1.6a2.6 2.6 0 0 1 5.2 0v1.6M-3.6 -0.6h7.2v4.6h-7.2z" fill="none" stroke="currentColor" stroke-width="1.3"/></g>'}
  </svg>`;
}

/* avisa conquistas e subida de nível depois de cada resposta */
let GSTATE = null, GLAST = null;
async function gameCheck() {
  if (!BOOTED || !MODEL) return;
  const s = gameStats(); GLAST = s;
  const got = Object.assign({}, S.meta.badges || {});
  const first = !S.meta.badges, quiet = first || (typeof SYNC !== 'undefined' && SYNC.merging);
  const novas = BADGES.filter(b => !got[b.id] && badgeOk(b, s));
  if (novas.length) {
    novas.forEach(b => got[b.id] = Date.now());
    await setMeta('badges', got);
    if (!quiet) novas.slice(0, 3).forEach((b, i) => setTimeout(() => toast(`Conquista: ${b.n}`), 300 + i * 900));
  } else if (first) await setMeta('badges', got);
  if (GSTATE && s.lvl > GSTATE.lvl && !quiet) toast(`Nível ${s.lvl}: ${s.titulo}`);
  GSTATE = s;
  if (typeof updateSide === 'function') updateSide();
  rankSchedule();
}
const _rebuildG = rebuild;
rebuild = function () { const r = _rebuildG.apply(this, arguments); clearTimeout(gameCheck._t); gameCheck._t = setTimeout(gameCheck, 60); return r; };
const _updateSideG = updateSide;
updateSide = function () {
  _updateSideG();
  const s = GLAST, el = $('#sideMini'); if (!s || !el || el.querySelector('.lvlmini')) return;
  el.insertAdjacentHTML('beforeend', `<div class="lvlmini"><span>Nível ${s.lvl} · ${s.titulo}</span><i style="--w:${Math.round(100 * (s.xp - s.lo) / (s.hi - s.lo))}%"></i></div>`);
};

/* ---------------- ranking (Firestore: ranking/{uid}) ---------------- */
const RANK_CATS = {
  semana: { n: 'Semana', f: () => 'w' + weekKey(), v: s => s.wxp, u: 'pontos', h: 'Pontos ganhos desde segunda-feira' },
  geral: { n: 'Geral', f: () => 'xp', v: s => s.xp, u: 'pontos', h: 'Pontos desde o início' },
  nota: { n: 'Nota', f: () => 'nota', v: s => s.nota, u: '', h: 'Nota estimada, com pelo menos 20 questões pontuadas', dec: 1 },
  seq: { n: 'Sequência', f: () => 'seq', v: s => s.streak, u: 'dias', h: 'Dias de estudo seguidos com a meta cumprida' },
};
let RCAT = 'semana';
const RK = { cache: {}, me: null, err: '' };
const cleanNick = s => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 24);
/* todo aluno com conta entra no ranking; o apelido padrão é primeiro nome + inicial do último sobrenome */
function defaultNick() {
  const u = typeof SYNC !== 'undefined' && SYNC.user;
  const w = cleanNick(u && u.displayName).split(' ').filter(Boolean);
  if (w.length > 1) return cleanNick(`${w[0]} ${w[w.length - 1].charAt(0).toUpperCase()}.`);
  if (w.length && w[0].length >= 2) return w[0];
  return 'Estudante ' + ((u && u.uid) || 'xxxx').slice(0, 4).toUpperCase();
}
const rankNick = () => { const n = cleanNick(S.meta.rank && S.meta.rank.nick); return n.length >= 2 ? n : defaultNick(); };
const rankOn = () => rankReady();
function rankDoc(s) {
  const o = { nick: rankNick(), xp: s.xp, lvl: s.lvl, seq: s.streak, best: s.best, nb: Object.keys(S.meta.badges || {}).length, wk: weekKey(), v: 1 };
  o['w' + weekKey()] = s.wxp;
  if (s.nota != null) o.nota = s.nota;
  o.u = SYNC.fb.fs.serverTimestamp();
  return o;
}
const rankReady = () => typeof SYNC !== 'undefined' && SYNC.user && SYNC.db && SYNC.fb;
const rankRef = uid => SYNC.fb.fs.doc(SYNC.db, 'ranking', uid || SYNC.user.uid);
let rankT = null, rankBusy = false;
function rankSchedule(ms = 8000) { if (!rankOn() || !rankReady()) return; clearTimeout(rankT); rankT = setTimeout(rankPush, ms); }
async function rankPush() {
  if (!rankOn() || !rankReady() || rankBusy) return;
  rankBusy = true;
  try { await SYNC.fb.fs.setDoc(rankRef(), rankDoc(GLAST || gameStats())); RK.err = ''; RK.cache = {}; }
  catch (e) { RK.err = rankErr(e); console.warn('[ranking]', e); }
  finally { rankBusy = false; }
}
function rankErr(e) {
  if (e && e.code === 'permission-denied') return 'O servidor ainda não liberou o ranking. As regras do banco precisam ser atualizadas.';
  if (isOffline && isOffline(e)) return 'Sem conexão. O ranking aparece quando a internet voltar.';
  return 'Não foi possível carregar o ranking agora.';
}
async function rankLoad(cat) {
  const c = RANK_CATS[cat], f = c.f(), hit = RK.cache[f];
  if (hit && Date.now() - hit.t < 60000) return hit;
  const { fs } = SYNC.fb, col = fs.collection(SYNC.db, 'ranking');
  const snap = await fs.getDocs(fs.query(col, fs.orderBy(f, 'desc'), fs.limit(50)));
  const rows = snap.docs.map(d => Object.assign({ uid: d.id }, d.data())).filter(r => r[f] != null && (cat !== 'semana' || r[f] > 0));
  let pos = null, total = null;
  const mine = rankOn() && GLAST ? c.v(GLAST) : null;
  try {
    total = (await fs.getCountFromServer(fs.query(col, fs.where(f, '>', cat === 'semana' ? 0 : -1)))).data().count;
    if (mine != null) pos = (await fs.getCountFromServer(fs.query(col, fs.where(f, '>', mine)))).data().count + 1;
  } catch (e) { console.warn('[ranking count]', e); }
  return RK.cache[f] = { rows, pos, total, t: Date.now() };
}
const hue = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
const avatar = (nick, sz = 34) => `<span class="ravatar" style="--h:${hue(nick)};width:${sz}px;height:${sz}px">${esc((nick || '?').trim().charAt(0).toUpperCase())}</span>`;

/* ---------------- telas ---------------- */
function levelCard(s) {
  const k = Math.round(100 * (s.xp - s.lo) / (s.hi - s.lo));
  return `<div class="card lvlcard">
    <div class="lvlring" style="--k:${k}"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" class="tr"/><circle cx="32" cy="32" r="27" class="fg" pathLength="100" style="stroke-dasharray:${k} 100"/></svg><b>${s.lvl}</b></div>
    <div class="lvlinfo"><div class="lab">Nível ${s.lvl}</div><h2>${s.titulo}</h2>
      <div class="small muted"><b data-count="${s.xp}">${fmt(s.xp, 0)}</b> pontos · faltam ${fmt(s.hi - s.xp, 0)} para o nível ${s.lvl + 1}</div>
      <div class="xpbar"><i style="width:${k}%"></i></div></div>
    <div class="lvlstats"><div><b>${fmt(s.wxp, 0)}</b><span>esta semana</span></div><div><b>${s.streak}</b><span>dia${s.streak === 1 ? '' : 's'} seguido${s.streak === 1 ? '' : 's'}</span></div><div><b>${Object.keys(S.meta.badges || {}).length}</b><span>de ${BADGES.length} conquistas</span></div></div>
  </div>`;
}

VIEWS.ranking = async () => {
  const s = GLAST || gameStats(); GLAST = s;
  const on = rankOn();
  V().innerHTML = `<h1>Ranking</h1><p class="sub">Pontos por questão respondida, acerto, meta do dia cumprida e simulado terminado. Os outros alunos veem só o seu apelido.</p>
  ${levelCard(s)}
  <div class="card" style="margin-top:14px" id="rjoin">${on ? `<div class="row rjoin-me"><span class="small" style="flex:1 1 220px">Você aparece como <b>${esc(rankNick())}</b>${/\.$/.test(rankNick()) ? '' : '.'}</span><span class="spacer"></span><button class="btn ghost sm" id="rcfg">Trocar apelido em Configurações</button></div>`
    : `<p class="small muted" style="margin:0">Entre na sua conta para aparecer no ranking.</p>`}
  </div>
  <div class="card" style="margin-top:14px">
    <div class="row rhead"><div class="pill-toggle" id="rcat">${Object.entries(RANK_CATS).map(([k, c]) => `<button data-c="${k}" class="${k === RCAT ? 'on' : ''}">${c.n}</button>`).join('')}</div><span class="spacer"></span><span class="tiny faint" id="rhint">${RANK_CATS[RCAT].h}</span></div>
    <div id="rlist" class="rlist"><div class="rskel"></div><div class="rskel"></div><div class="rskel"></div></div>
  </div>`;
  runCounts(V()); slidePills(V());
  const rc = $('#rcfg'); if (rc) rc.onclick = () => { go('config'); setTimeout(() => { const i = $('#cfgNick'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 80); };
  V().querySelectorAll('#rcat button').forEach(b => b.onclick = () => { RCAT = b.dataset.c; V().querySelectorAll('#rcat button').forEach(x => x.classList.toggle('on', x === b)); slidePills(V()); $('#rhint').textContent = RANK_CATS[RCAT].h; drawRank(); });
  if (on) await rankPush();
  drawRank();
};
/* apelido: só em Configurações */
function nickCard() {
  return `<div class="card" style="margin-bottom:12px"><h2>Apelido no ranking</h2>
    <p class="small muted" style="margin-top:-4px">É o nome que os outros alunos veem no ranking, ao lado do seu nível, pontos, sequência, conquistas e nota estimada. E-mail e respostas não aparecem.</p>
    <div class="row rjoinrow"><input id="cfgNick" maxlength="24" placeholder="Apelido" value="${esc(rankNick())}" autocomplete="nickname"><button class="btn primary" id="cfgNickOk">Salvar apelido</button></div>
    <div class="tiny" id="cfgNickMsg" style="margin-top:6px"></div></div>`;
}
async function saveNick() {
  const inp = $('#cfgNick'), msg = $('#cfgNickMsg'); if (!inp) return;
  const v = cleanNick(inp.value);
  if (v.length < 2) { msg.style.color = 'var(--bad)'; msg.textContent = 'Use um apelido com pelo menos 2 caracteres.'; return; }
  await setMeta('rank', { on: true, nick: v }); inp.value = v;
  if (rankReady()) await rankPush();
  if (RK.err) { msg.style.color = 'var(--bad)'; msg.textContent = RK.err; }
  else { msg.style.color = ''; msg.textContent = ''; toast('Apelido salvo'); }
}
const _cfgView = VIEWS.config;
VIEWS.config = function () {
  const r = _cfgView.apply(this, arguments);
  const acct = $('#acctCfg'); if (acct) acct.closest('.card').insertAdjacentHTML('afterend', nickCard());
  $('#cfgNickOk').onclick = saveNick; $('#cfgNick').onkeydown = e => { if (e.key === 'Enter') saveNick(); };
  return r;
};
/* entra no ranking logo depois do login, mesmo sem resposta nova */
if (typeof syncMerge === 'function') { const _sm = syncMerge; syncMerge = async function () { const r = await _sm.apply(this, arguments); rankSchedule(2500); return r; }; }
async function drawRank() {
  const el = $('#rlist'); if (!el) return;
  const cat = RCAT, c = RANK_CATS[cat];
  if (!rankReady()) { el.innerHTML = '<p class="small muted">Entre na sua conta para ver o ranking.</p>'; return; }
  let r;
  try { r = await rankLoad(cat); } catch (e) { el.innerHTML = `<p class="small muted">${esc(rankErr(e))}</p>`; console.warn('[ranking]', e); return; }
  if (cat !== RCAT || !$('#rlist')) return;
  const f = c.f(), me = SYNC.user.uid, val = x => c.dec ? fmt(x, 1) : fmt(x, 0);
  if (!r.rows.length) { el.innerHTML = `<p class="small muted">${cat === 'semana' ? 'Ninguém pontuou esta semana ainda.' : 'Ninguém entrou nesta lista ainda.'}</p>`; return; }
  const pod = r.rows.slice(0, 3), rest = r.rows.slice(3);
  const order = pod.length === 3 ? [1, 0, 2] : pod.map((_, i) => i);
  let html = `<div class="podium n${pod.length}">${order.map(i => { const p = pod[i]; return `<div class="pod p${i + 1}${p.uid === me ? ' me' : ''}">${avatar(p.nick, i === 0 ? 52 : 42)}<div class="pnick">${esc(p.nick)}</div><div class="pval"><b>${val(p[f])}</b> ${c.u}</div><div class="pbase"><span>${i + 1}</span></div></div>`; }).join('')}</div>`;
  html += rest.map((p, k) => `<div class="rrow${p.uid === me ? ' me' : ''}"><span class="rpos">${k + 4}</span>${avatar(p.nick)}<span class="rnick">${esc(p.nick)}<span class="tiny faint">nível ${p.lvl || 1} · ${p.nb || 0} conquista${p.nb === 1 ? '' : 's'}</span></span><span class="rval"><b>${val(p[f])}</b> <span class="tiny faint">${c.u}</span></span></div>`).join('');
  const inList = r.rows.some(p => p.uid === me);
  if (rankOn() && !inList && GLAST && c.v(GLAST) != null) html += `<div class="rrow me sep"><span class="rpos">${r.pos || '—'}</span>${avatar(rankNick())}<span class="rnick">${esc(rankNick())}<span class="tiny faint">você</span></span><span class="rval"><b>${val(c.v(GLAST))}</b> <span class="tiny faint">${c.u}</span></span></div>`;
  if (r.total != null) html += `<p class="tiny faint" style="margin:10px 2px 0">${r.total} participante${r.total === 1 ? '' : 's'} nesta lista${rankOn() && r.pos ? ` · você está em ${r.pos}º` : ''}.</p>`;
  el.innerHTML = html;
}

VIEWS.conquistas = () => {
  const s = GLAST || gameStats(); GLAST = s;
  const got = S.meta.badges || {};
  const ok = BADGES.filter(b => got[b.id] || badgeOk(b, s)), todo = BADGES.filter(b => !ok.includes(b));
  const card = (b, isOk) => { const [a, z] = b.p(s), k = Math.round(100 * clamp(a / z, 0, 1)); return `<div class="badge${isOk ? ' ok' : ''}">${medalSVG(b, isOk)}<div class="bt"><b>${b.n}</b><span class="tiny faint">${TIER[b.t]}</span><p class="small muted">${b.d}</p>${isOk ? `<span class="tiny faint">${got[b.id] ? 'Conquistada em ' + new Date(got[b.id]).toLocaleDateString('pt-BR') : 'Conquistada'}</span>` : `<div class="xpbar sm"><i style="width:${k}%"></i></div><span class="tiny faint">${fmt(Math.min(a, z), 0)} de ${fmt(z, 0)}</span>`}</div></div>`; };
  V().innerHTML = `<h1>Conquistas</h1><p class="sub">${ok.length} de ${BADGES.length} conquistadas. Elas saem das suas respostas, sem precisar fazer nada além de estudar.</p>
  ${levelCard(s)}
  ${ok.length ? `<h2 style="margin:20px 0 10px">Conquistadas</h2><div class="badges">${ok.map(b => card(b, true)).join('')}</div>` : ''}
  ${todo.length ? `<h2 style="margin:20px 0 10px">Ainda faltam</h2><div class="badges">${todo.sort((a, b) => { const pa = a.p(s), pb = b.p(s); return pb[0] / pb[1] - pa[0] / pa[1]; }).map(b => card(b, false)).join('')}</div>` : ''}
  <p class="tiny faint" style="margin-top:16px">Pontos: ${XP.resp} por questão respondida, mais ${XP.acerto} se acertar; ${XP.meta} por dia de estudo com a meta cumprida; ${XP.sim} por simulado terminado.</p>`;
  runCounts(V());
};
