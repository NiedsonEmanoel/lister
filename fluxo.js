/* Fluxo de estudo: Hoje com sequência e prévia de amanhã, resumo no fim de cada sessão,
   retomar sessão interrompida e lembrete diário no calendário. */

/* ---------- ícones pequenos ---------- */
const FIC = {
  flame: '<path d="M12 3c.6 3.2 3.6 4.7 3.6 8.6 0 .9-.2 1.7-.6 2.4.9-.4 1.7-1.3 2-2.5 1 1.3 1.5 2.8 1.5 4.3 0 3.6-2.9 6.2-6.5 6.2S5.5 19.4 5.5 15.8c0-4.2 3.3-5.9 4.4-9.2.5 1.3.4 2.6-.2 3.8 1.9-1 2.6-4.3 2.3-7.4z"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  cal: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
};
const fic = (k, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${FIC[k]}</svg>`;
const plural = (n, a, b) => `${n.toLocaleString('pt-BR')} ${n === 1 ? a : b}`;

/* ---------- lembrete diário (.ics) ---------- */
function reminderICS(hhmm) {
  const p = plan(), [h, m] = (hhmm || '19:00').split(':').map(Number);
  const d = new Date(); d.setHours(h, m, 0, 0); if (d < new Date()) d.setDate(d.getDate() + 1);
  const pad = x => String(x).padStart(2, '0');
  const dt = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(h)}${pad(m)}00`;
  const end = new Date(d.getTime() + 30 * 60000), dte = `${end.getFullYear()}${pad(end.getMonth() + 1)}${pad(end.getDate())}T${pad(end.getHours())}${pad(end.getMinutes())}00`;
  const BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const days = p.days.slice().sort().map(x => BY[x]).join(',');
  const url = location.origin + location.pathname;
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Lister//Lembrete//PT', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:lister-lembrete-${Date.now()}@lister`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART:${dt}`, `DTEND:${dte}`, `RRULE:FREQ=WEEKLY;BYDAY=${days}`,
    `SUMMARY:Lister: ${p.perDay} questões de hoje`, `DESCRIPTION:Abra o Lister e clique em Começar. ${url}`, `URL:${url}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Hora de estudar no Lister', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'lister-lembrete.ics'; a.click();
  setMeta('remind', hhmm || '19:00');
  toast('Lembrete baixado. Abra o arquivo para salvar no calendário.', 4000);
}

/* ---------- sessão em andamento: salva para retomar depois ---------- */
const sessKey = () => `lister-sess:${typeof xUid === 'function' ? xUid() : 'local'}`;
function sessSave() {
  if (!PQ || !PQ.queue || PQ.queue.length < 2) return;
  const i = PQ.done ? PQ.i + 1 : PQ.i;
  if (i >= PQ.queue.length) { sessClear(); return; }
  try { localStorage.setItem(sessKey(), JSON.stringify({ q: PQ.queue, i, back: PQ.back, ts: Date.now(), t0: PQ.t0 || Date.now(), kind: PQ.kind || '' })); } catch {}
}
function sessClear() { try { localStorage.removeItem(sessKey()); } catch {} }
function sessGet() {
  try {
    const s = JSON.parse(localStorage.getItem(sessKey()) || 'null');
    if (!s || Date.now() - s.ts > 36 * 3600e3) return null;
    const left = s.q.slice(s.i).filter(id => BYID[id]);
    return left.length ? s : null;
  } catch { return null; }
}
function sessResume() {
  const s = sessGet(); if (!s) return;
  openPractice(s.q, s.q[s.i]);
  PQ.t0 = s.t0; PQ.kind = s.kind; PQ.back = 'hoje';
}

/* ---------- início de sessão: guarda o "antes" para o resumo ---------- */
const _openPracticeF = openPractice;
openPractice = function (queue, id) {
  const r = _openPracticeF.apply(this, arguments);
  const g = typeof gameStats === 'function' ? gameStats() : null;
  PQ.t0 = Date.now(); PQ.pre = { theta: MODEL.theta, n: MODEL.nScored, xp: g ? g.xp : 0, lvl: g ? g.lvl : 0, seq: typeof streak === 'function' ? streak() : 0 };
  return r;
};
const _renderQF = renderQ;
renderQ = function () {
  const r = _renderQF.apply(this, arguments);
  sessSave();
  /* barra de progresso da sessão */
  const host = V().querySelector('.qwrap'); if (host && PQ.queue.length > 1) {
    const f = (PQ.i + (PQ.done ? 1 : 0)) / PQ.queue.length;
    host.insertAdjacentHTML('beforebegin', `<div class="qprog" role="progressbar" aria-label="Progresso da sessão" aria-valuemin="0" aria-valuemax="${PQ.queue.length}" aria-valuenow="${PQ.i + (PQ.done ? 1 : 0)}"><i style="width:${(f * 100).toFixed(1)}%"></i></div>`);
  }
  return r;
};

/* ---------- fim de sessão: resumo ---------- */
let LASTSESS = null;
function sessionSummary(kind) {
  if (kind === 'gr') {
    const R = XT.run, p = {}, ev = [];
    R.queue.forEach(([k, id]) => { const v = xProg(k)[id]; if (v && v[2] >= (R.t0 || 0)) ev.push({ k, id, ok: !!v[1] }); });
    LASTSESS = { kind: 'gr', n: ev.length, ok: ev.filter(e => e.ok).length, wrong: ev.filter(e => !e.ok).map(e => [e.k, e.id]), ms: Date.now() - (R.t0 || Date.now()), back: R.back };
  } else {
    const t0 = PQ.t0 || 0, ids = new Set(PQ.queue);
    const ev = S.events.filter(e => e.ts >= t0 && ids.has(e.itemId) && e.mode === 'pratica');
    const last = {}; ev.forEach(e => last[e.itemId] = e);
    const L = Object.values(last), g = typeof gameStats === 'function' ? (GLAST = null, gameStats()) : null;
    LASTSESS = { kind: 'off', n: L.length, ok: L.filter(e => e.correct).length, wrong: L.filter(e => !e.correct).map(e => e.itemId),
      ms: ev.reduce((a, e) => a + Math.min(e.timeMs || 0, 15 * 60000), 0), pre: PQ.pre || {}, post: { theta: MODEL.theta, n: MODEL.nScored, xp: g ? g.xp : 0, lvl: g ? g.lvl : 0, seq: streak() }, back: PQ.back, tema: PQ.then && PQ.then.tema };
  }
  sessClear();
  go('resumo');
}
MTITLE.resumo = 'Resumo da sessão';
VIEWS.resumo = () => {
  const s = LASTSESS; if (!s) { go('hoje'); return; }
  const t = todayStatus(), due = dueByDay(), tm = new Date(); tm.setDate(tm.getDate() + 1);
  const kTm = dkey(tm), studyTm = isStudyDay(tm), revTm = due[kTm] || 0;
  const acc = s.n ? s.ok / s.n : 0, mins = Math.max(1, Math.round(s.ms / 60000));
  const msg = !s.n ? 'Sessão encerrada.' : acc >= .8 ? 'Mandou muito bem.' : acc >= .6 ? 'Bom trabalho.' : acc >= .4 ? 'Cada erro de hoje é um acerto na prova.' : 'Dia difícil, e é assim que se aprende.';
  const chips = [];
  if (s.kind === 'off') {
    const dxp = (s.post.xp || 0) - (s.pre.xp || 0); if (dxp > 0) chips.push(`<span class="schip acc"><b>+${dxp.toLocaleString('pt-BR')}</b> pontos</span>`);
    if (s.post.lvl > s.pre.lvl) chips.push(`<span class="schip good">Subiu para o nível <b>${s.post.lvl}</b></span>`);
    if (s.post.n && s.pre.n != null && s.post.n !== s.pre.n) { const a = s.pre.n ? nota(s.pre.theta) : null, b = nota(s.post.theta); chips.push(`<span class="schip">Nota ${a == null ? '' : `${fmt(a)} → `}<b>${fmt(b)}</b></span>`); }
    if (s.post.seq > s.pre.seq) chips.push(`<span class="schip flame">${fic('flame', 15)} Sequência de <b>${plural(s.post.seq, 'dia', 'dias')}</b></span>`);
  }
  const metaTxt = !t.study ? 'Hoje é folga: tudo o que fizer é adiantamento.' : t.left ? `Faltam <b>${t.left}</b> para a meta de hoje (${t.done} de ${t.quota}).` : `Meta de hoje cumprida: <b>${t.done}</b> questões.`;
  const tomorrow = studyTm ? `Amanhã: <b>${plural(Math.min(revTm, plan().perDay), 'revisão vence', 'revisões vencem')}</b> e o resto são questões novas, ${plan().perDay} ao todo.` : 'Amanhã é folga no seu plano.';
  const wrongN = s.wrong.length;
  const primary = s.kind === 'off' && t.study && t.left ? `<button class="btn primary big" id="rs-go">${fic('play')} Continuar a meta de hoje</button>`
    : `<button class="btn primary big" id="rs-more">${fic('play')} Mais 10 questões</button>`;
  V().innerHTML = `<div class="sumcard">
    <div class="sum-top">
      <div class="sum-ring">${ringSVG(acc, 118)}<div class="ringlab"><b>${s.ok}</b><span>de ${s.n}</span></div></div>
      <div class="sum-h"><span class="lab">${s.kind === 'gr' ? 'Sessão de graduação concluída' : 'Sessão concluída'}</span><h1>${msg}</h1>
        <p class="muted">${s.n ? `${pct(acc)} de acerto em ${plural(mins, 'minuto', 'minutos')}.` : ''} ${s.kind === 'off' ? metaTxt : ''}</p>
        ${chips.length ? `<div class="schips">${chips.join('')}</div>` : ''}</div>
    </div>
    ${wrongN ? `<div class="sum-sec"><div class="row"><div><b>${plural(wrongN, 'questão errada', 'questões erradas')}</b><div class="small muted">Refazer agora, com o comentário fresco na cabeça, fixa melhor. Elas também voltam sozinhas nas revisões.</div></div><span class="spacer"></span><button class="btn" id="rs-wrong">${fic('undo', 16)} Refazer as erradas</button></div></div>` : ''}
    <div class="sum-sec tomorrow"><span class="sum-ic">${fic('cal')}</span><div><b>${tomorrow}</b><div class="small muted">${s.kind === 'off' && s.post.seq ? `Volte amanhã para chegar a ${plural(s.post.seq + 1, 'dia seguido', 'dias seguidos')}.` : 'Estudar um pouco todo dia rende mais que maratonas.'}${S.meta.remind ? '' : ' <a href="#" id="rs-rem">Criar lembrete diário</a>'}</div></div></div>
    <div class="sum-act">${primary}<button class="btn" id="rs-back">Voltar ao Hoje</button></div>
  </div>`;
  const b = id => document.getElementById(id);
  if (b('rs-go')) b('rs-go').onclick = () => startToday();
  if (b('rs-more')) b('rs-more').onclick = () => startToday(10);
  if (b('rs-back')) b('rs-back').onclick = () => go('hoje');
  if (b('rs-rem')) b('rs-rem').onclick = e => { e.preventDefault(); go('config'); setTimeout(() => { const r = $('#rmt'); if (r) { r.scrollIntoView({ block: 'center' }); r.focus(); } }, 120); };
  if (b('rs-wrong')) b('rs-wrong').onclick = () => s.kind === 'gr' ? xOpen(s.wrong, 0) : openPractice(s.wrong, s.wrong[0]);
  const ring = V().querySelector('.sum-ring'); if (ring && acc >= .7 && typeof spark === 'function') setTimeout(() => spark(ring, 16), 250);
};
/* nextQ já passa por banco.js (continua na graduação); aqui só o fim de verdade */
const _nextQF = nextQ;
nextQ = function () {
  if (PQ && PQ.i + 1 >= PQ.queue.length && !PQ.then && PQ.queue.length >= 3) { sessionSummary('off'); return; }
  return _nextQF.apply(this, arguments);
};
const _xOpenF = xOpen;
xOpen = function (queue, start, back) { const r = _xOpenF.apply(this, arguments); if (XT.run) XT.run.t0 = Date.now(); return r; };
const _xNextF = xNext;
xNext = function () {
  const R = XT.run;
  if (R && R.i + 1 >= R.queue.length && R.queue.length > 1) { sessionSummary('gr'); return; }
  return _xNextF.apply(this, arguments);
};

/* ---------- Hoje ---------- */
VIEWS.hoje = () => {
  const t = todayStatus(), p = t.p, done = doneByDay(), m = MODEL;
  const first = !Object.keys(m.st).length;
  const dueToday = Object.values(m.st).filter(s => s.isDue).length;
  const unseen = unseenCount();
  const nRev = Math.min(dueToday, Math.ceil(t.left * REV_MAX)), nNew = Math.max(0, t.left - nRev);
  const now = new Date(), sd = streak(done, p), g = typeof gameStats === 'function' ? (GLAST || gameStats()) : null;
  const best = typeof bestStreak === 'function' ? Math.max(bestStreak(done, p), sd) : sd;
  const daysLeft = studyDaysUntil(p.exam, p);
  const rec = daysLeft ? Math.max(10, Math.ceil(unseen * 1.35 / daysLeft)) : null;
  const tm = new Date(); tm.setDate(tm.getDate() + 1); const revTm = dueByDay()[dkey(tm)] || 0;
  const sess = !first && sessGet();
  const mpq = typeof minPerQ === 'function' ? minPerQ() : 2.5;
  let hero;
  if (first) hero = `<div class="hero-t"><div class="lab">Primeiro dia</div><h2>20 questões para o app conhecer você</h2><p class="muted">Questões de todas as áreas, da mais fácil à mais difícil. Depois disso, é só voltar todo dia e clicar em Começar: o app escolhe o que você precisa.</p><button class="btn primary big" id="go">${fic('play')} Começar agora</button></div>${ringSVG(0)}<div class="ringlab"><b>0</b><span>de 20</span></div>`;
  else if (!t.study && !t.done) hero = `<div class="hero-t"><div class="lab">Hoje é folga</div><h2>Descanse. Amanhã tem ${p.perDay} questões.</h2><p class="muted">Sua sequência não quebra em dia de folga. Quer adiantar? Faça uma sessão curta.</p><button class="btn big" id="extra">Fazer 10 questões mesmo assim</button></div>${ringSVG(0)}`;
  else if (t.left > 0) hero = `<div class="hero-t"><div class="lab">${t.done ? 'Continue de onde parou' : 'Questões de hoje'}</div><h2>${t.done ? `Faltam ${t.left} de ${t.quota}` : `${t.quota} questões, ${typeof minTxt === 'function' ? minTxt(t.quota * mpq).replace('≈ ', 'cerca de ') : `cerca de ${Math.round(t.quota * 3)} min`}`}</h2>
      <p class="muted">${nRev ? `${plural(nRev, 'revisão que vence', 'revisões que vencem')} hoje e ` : ''}${plural(nNew, 'questão nova', 'questões novas')}, na ordem que mais rende para a sua nota.</p>
      <div class="row hero-act"><button class="btn primary big" id="go">${fic('play')} ${t.done ? 'Continuar' : 'Começar'}</button><a href="#" class="small" data-go2="questoes">ou escolha o que estudar</a></div></div>${ringSVG(t.done / t.quota)}<div class="ringlab"><b>${t.done}</b><span>de ${t.quota}</span></div>`;
  else hero = `<div class="hero-t"><div class="lab done">${fic('check', 14)} Meta de hoje cumprida</div><h2>Pronto por hoje. Volte amanhã.</h2><p class="muted">${t.done} questões hoje. ${isStudyDay(tm, p) ? `Amanhã: ${plural(Math.min(revTm, p.perDay), 'revisão vence', 'revisões vencem')} e o resto são novas.` : 'Amanhã é folga.'}</p>
      <div class="row hero-act"><button class="btn big" id="extra">Fazer mais 10</button>${S.meta.remind ? '' : `<button class="btn ghost" id="rem">${fic('bell', 16)} Lembrete diário</button>`}</div></div>${ringSVG(1)}<div class="ringlab"><b>${t.done}</b><span>feitas</span></div>`;
  /* sequência: o gancho para voltar */
  const okToday = t.study && !t.left;
  const stTxt = first ? 'Cumpra a meta do dia para começar uma sequência.'
    : !t.study ? (sd ? `Folga hoje. Sua sequência de ${plural(sd, 'dia', 'dias')} continua amanhã.` : 'Folga hoje.')
    : okToday ? `Garantida hoje. Volte amanhã para chegar a ${plural(sd + 1, 'dia', 'dias')}.`
    : sd ? `Faltam <b>${t.left}</b> questões para manter os ${plural(sd, 'dia', 'dias')} e chegar a ${sd + 1}.` : `Faça as ${t.left} de hoje para começar uma sequência.`;
  const lvl = g ? `<span class="hchip">Nível <b>${g.lvl}</b>${typeof tituloOf === 'function' ? ` · ${tituloOf(g.lvl)}` : ''}</span>` : '';
  V().innerHTML = `<div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>
  <h1>Hoje</h1>
  <p class="sub">${WD_LONG[now.getDay()].replace(/^./, c => c.toUpperCase())}, ${now.getDate()} de ${MES[now.getMonth()]}.${p.exam && daysLeft != null ? ` Faltam ${plural(daysLeft, 'dia de estudo', 'dias de estudo')} até a prova.` : ''}</p>
  ${sess ? `<div class="resume"><span>${fic('play', 16)} Você parou na questão <b>${sess.i + 1} de ${sess.q.length}</b> de uma sessão.</span><span class="spacer"></span><button class="btn primary sm" id="rsm">Continuar</button><button class="btn ghost sm" id="rsx">Descartar</button></div>` : ''}
  <div class="card hero">${hero}</div>
  <div class="grid g2 hgrid" style="margin-top:14px">
    <div class="card streakcard${okToday ? ' ok' : sd && t.study ? ' risk' : ''}">
      <div class="row"><span class="flame">${fic('flame', 26)}</span><div class="stk-n"><b>${sd}</b><span>${sd === 1 ? 'dia seguido' : 'dias seguidos'}</span></div><span class="spacer"></span><button class="btn ghost sm" data-go2="calendario">Calendário</button></div>
      <p class="small stk-t">${stTxt}</p>
      ${weekStrip(done, p)}
      <div class="hchips">${best > sd ? `<span class="hchip">Recorde <b>${best}</b></span>` : ''}${lvl}${m.nScored ? `<span class="hchip">Nota hoje <b>${fmt(nota(m.theta))}</b></span>` : ''}<span class="hchip">Meta <b>${p.perDay}</b>/dia</span></div>
      ${p.exam ? (rec && rec > p.perDay ? `<div class="tiny warnline">Para ver as ${unseen} questões que faltam até a prova, suba a meta para ${rec} por dia. <a href="#" data-go2="config">Ajustar</a></div>` : '') : `<div class="tiny faint" style="margin-top:8px"><a href="#" data-go2="config">Informe a data da prova</a> para o app calcular o ritmo.</div>`}
    </div>
    ${goalCard()}
  </div>
  ${first ? `<div class="card howto" style="margin-top:14px"><h2>Como o Lister funciona</h2><ol>
      <li><b>Nivelamento.</b> As 20 primeiras questões medem o seu nível em todas as áreas.</li>
      <li><b>Todo dia, um botão.</b> O app junta revisões que vencem e questões novas no seu nível. Você só clica em Começar.</li>
      <li><b>Nota e meta.</b> A cada resposta sua nota TRI é recalculada e comparada com o corte da residência que você quer.</li></ol></div>`
    : `<div class="grid g2 hgrid" style="margin-top:14px">${evoCard()}${nextCard(topTemas(1)[0])}</div>`}
  <p class="tiny faint hfoot">Prefere escolher? <a href="#" data-go2="questoes">Questões</a> tem o banco completo, listas prontas e sessões por tempo. Para a prova inteira, <a href="#" data-go2="simulado">Simulados</a>.</p>`;
  const go_ = $('#go'); if (go_) go_.onclick = () => startToday();
  const ex = $('#extra'); if (ex) ex.onclick = () => startToday(10);
  const rm = $('#rem'); if (rm) rm.onclick = () => reminderICS(S.meta.remind || '19:00');
  const rs = $('#rsm'); if (rs) rs.onclick = () => sessResume();
  const rx = $('#rsx'); if (rx) rx.onclick = () => { sessClear(); VIEWS.hoje(); };
  if (!first) { drawEvo(); V().querySelectorAll('.hgrid .btn.primary').forEach(b => b.classList.remove('primary')); }
  V().querySelectorAll('[data-tema]').forEach(b => b.onclick = () => studyTema(b.dataset.tema));
  bindGo2();
};

/* ---------- Por tempo: escolha o tempo e a sessão sai pronta ---------- */
VIEWS.estudar = () => {
  const m = MODEL, mpq = Math.max(1.5, typeof minPerQ === 'function' ? minPerQ() : 3);
  const top = Object.values(m.temas).filter(t => t.mastery != null).sort((a, b) => b.gain - a.gain).slice(0, 6);
  const cur = S.meta.mins || 30;
  const opts = [15, 30, 45, 60, 90, 120];
  V().innerHTML = `<h1>Estudar por tempo</h1><p class="sub">Quanto tempo você tem agora? O app monta a sessão que mais rende nesse tempo, no seu ritmo (cerca de ${fmt(mpq, 1)} min por questão).</p>
  <div class="card tcard">
    <div class="tpick" role="group" aria-label="Tempo disponível">${opts.map(o => `<button data-min="${o}" class="${cur === o ? 'on' : ''}">${o < 60 ? `${o} min` : o % 60 ? `${Math.floor(o / 60)}h${o % 60}` : `${o / 60} h`}</button>`).join('')}
      <label class="tcustom">ou <input type="number" id="mins" value="${cur}" min="6" max="300" step="5" aria-label="Minutos"> min</label></div>
    <div id="plan" class="tplan"></div>
  </div>
  ${top.length ? `<div class="card" style="margin-top:14px"><div class="row"><h2 style="margin:0">Temas que mais rendem agora</h2><span class="spacer"></span><a href="#" class="small" data-go2="temas">Ver os ${Object.keys(m.temas).length} temas</a></div>
    <p class="small muted" style="margin:4px 0 12px">Onde você está mais longe do top 10%, há mais tempo sem revisar ou o tema pesa mais na prova.</p>
    <div class="tgrid">${top.map(t => `<div class="ttile"><div class="tt-h"><b>${esc(t.name)}</b><span class="tiny faint">${t.areas.map(a => AREA_SH[a]).join(' · ')}</span></div>
      <div class="bar"><i style="width:${(t.mastery || 0) * 100}%"></i><b style="left:${(t.top10 || 0) * 100}%"></b></div>
      <div class="tiny faint">${t.confidence < 0.35 ? 'Poucos dados ainda' : `Você ${pct(t.mastery)} · top 10% ${pct(t.top10)}`}</div>
      <button class="btn sm" data-tema="${t.code}">Estudar este tema</button></div>`).join('')}</div>
    <div class="legend" style="margin-top:10px"><span><i style="background:var(--s1)"></i>Seu domínio</span><span><i style="background:var(--s2);width:3px"></i>Acerto do top 10%</span></div></div>` : ''}`;
  const mk = mins => {
    mins = clamp(+mins || 30, 6, 300); setMeta('mins', mins);
    V().querySelectorAll('[data-min]').forEach(b => b.classList.toggle('on', +b.dataset.min === mins));
    $('#mins').value = mins;
    const n = Math.max(2, Math.round(mins / mpq));
    const tops = topTemas(4).map(t => t.code);
    const B = { left: triBudget(n) };
    const due = buildQueue(ITEMS.filter(i => MODEL.st[i.id] && MODEL.st[i.id].isDue), Math.round(n * 0.3), false, { B });
    const pri = buildQueue(ITEMS.filter(i => tops.includes(temaOf(i)) && !due.includes(i.id)), Math.round(n * 0.5), false, { B, fallback: false });
    const rest = buildQueue(ITEMS.filter(i => !due.includes(i.id) && !pri.includes(i.id)), n - due.length - pri.length, true, { B });
    const q = interleave([pri, due, rest]).slice(0, n);
    const parts = [['rev', 'revisões', due.length], ['pri', 'dos temas prioritários', pri.length], ['novo', 'novas no seu nível', rest.length]].filter(p => p[2]);
    $('#plan').innerHTML = q.length ? `<div class="tsum"><div><b class="tn">${q.length}</b> questões <span class="muted">· ${minTxt(q.length * mpq)}</span>
        <div class="lh-leg">${parts.map(p => `<span><i class="p-${p[0]}"></i>${p[2]} ${p[1]}</span>`).join('')}</div></div>
        <button class="btn primary big" id="start">${fic('play')} Começar</button></div>
      <details class="tprev"><summary>Ver as questões</summary>${q.map(id => itemRow(BYID[id])).join('')}</details>`
      : `<div class="empty">Nada para montar agora: você viu todas as questões e as revisões estão em dia.</div>`;
    const st = $('#start'); if (st) st.onclick = () => openPractice(q, q[0]);
    bindItemRows(q);
  };
  V().querySelectorAll('[data-min]').forEach(b => b.onclick = () => mk(+b.dataset.min));
  $('#mins').onchange = e => mk(+e.target.value);
  V().querySelectorAll('[data-tema]').forEach(b => b.onclick = () => studyTema(b.dataset.tema));
  bindGo2();
  mk(cur);
};
