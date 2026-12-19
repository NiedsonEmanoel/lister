/* Banco único: Enamed (com TRI) > Revalida (sem TRI) > Graduação (extras).
   Língua comum: os 42 temas da matriz do Enamed. Com um tema escolhido, as três fontes aparecem juntas, nessa ordem. */
const SRC = {
  en: { n: 'Enamed', tag: 'com TRI', d: 'Questões oficiais de 2025 e 2026, com parâmetros TRI. São as únicas que mudam a sua nota.' },
  rv: { n: 'Revalida', tag: 'sem TRI', d: 'Provas do Revalida de 2021 a 2025/1, no mesmo estilo do Enamed. Não mudam a nota, mas entram nas revisões.' },
  gr: { n: 'Graduação', tag: 'bônus', d: 'Questões de graduação, de todas as disciplinas. Servem para treinar: não mudam a nota, o plano do dia nem o ranking.' },
};
const BQ = { src: 'tudo', area: '', tema: '', st: '', q: '', ed: '', sort: 'cad', d: '', s: '', lv: '', ord: 'cod', lim: {} };
const TEMA_AREAS = {};
ITEMS.forEach(i => { if (i.tcode) (TEMA_AREAS[i.tcode] = TEMA_AREAS[i.tcode] || new Set()).add(+i.area); });
const temaInArea = (t, a) => !a || (TEMA_AREAS[t] && TEMA_AREAS[t].has(+a));
const EN_ITEMS = ITEMS.filter(i => !i.rv), RV_ITEMS = ITEMS.filter(i => i.rv);
setTimeout(() => xIndex().catch(() => {}), 1500);   // índice das questões de graduação (8 kB) para as contagens

/* ---------- contagens por tema e atalhos entre as fontes ---------- */
function temaCounts(code) {
  return { en: EN_ITEMS.filter(i => temaOf(i) === code).length, rv: RV_ITEMS.filter(i => temaOf(i) === code).length,
    gr: XT.idx && XT.idx.temas && XT.idx.temas[code] ? XT.idx.temas[code].c : null };
}
function temaLinksHTML(code, here) {
  if (!code || !TEMAS[code]) return '';
  const c = temaCounts(code);
  const b = k => c[k] ? `<button class="tlink t-${k}${k === here ? ' here' : ''}" data-bq-src="${k}" data-bq-tema="${code}"><b>${c[k].toLocaleString('pt-BR')}</b> ${SRC[k].n}</button>` : '';
  return `<div class="tlinks"><span class="tiny faint">Mais sobre ${esc(TEMAS[code])} no banco</span><div class="tlinks-r">${b('en')}${b('rv')}${b('gr')}<button class="tlink all" data-bq-src="tudo" data-bq-tema="${code}">Ver tudo junto →</button></div></div>`;
}
function bindTemaLinks(root) {
  root.querySelectorAll('[data-bq-tema]').forEach(el => el.onclick = () => openBank({ src: el.dataset.bqSrc, tema: el.dataset.bqTema }));
}
function openBank(o) {
  Object.assign(BQ, { area: '', tema: '', st: '', q: '', ed: '', d: '', s: '', lv: '', lim: {} }, o);
  go('questoes', 'banco');
}

/* ---------- filtros ---------- */
function bqStateEN(i) {
  const s = MODEL.st[i.id];
  switch (BQ.st) {
    case 'new': return !s && i.gab; case 'wrong': return s && !s.lastCorrect; case 'right': return s && s.lastCorrect;
    case 'key': return isKey(i); case 'flag': return !!S.marks[i.id]?.flag;
    case 'duv': return s && s.lastCorrect && s.lastConf && s.lastConf !== 'certeza';
    case 'certerr': return s && !s.lastCorrect && (s.lastConf || 'certeza') === 'certeza';
  }
  return true;
}
function bqStateGR(k, x) {
  const p = xProg(k)[x.id];
  switch (BQ.st) { case 'new': return !p; case 'wrong': return p && !p[1]; case 'right': return p && p[1]; case '': return true; }
  return false;   // filtros só do Enamed (essenciais, marcadas...) não se aplicam
}
const bqText = i => (i._low || (i._low = (i.stem.join(' ') + ' ' + Object.values(i.alts).join(' ')).toLowerCase()));
function bqOfficial(rv) {
  const q = BQ.q.trim().toLowerCase();
  let rows = (rv ? RV_ITEMS : EN_ITEMS).filter(i => (!BQ.ed || i.ed === BQ.ed) && (!BQ.area || i.area == BQ.area) && (!BQ.tema || temaOf(i) === BQ.tema) && (!q || bqText(i).includes(q)) && bqStateEN(i));
  const key = { cad: i => ED_ORDER.indexOf(i.ed) * 1000 + i.pos, b: i => i.b ?? 99, fit: i => -(i.b != null ? pr(MODEL.theta, i.b) : -1), top: i => -(i.p_top10 ?? -1), gap: i => -((i.p_top10 ?? 0) - (i.p_all ?? 0)), pri: i => -itemPriority(i) }[rv ? 'cad' : BQ.sort] || (i => 0);
  return rows.sort((a, b) => key(a) - key(b));
}
/* quais arquivos de graduação abrir para os filtros atuais (null = ainda falta escolher) */
function grFiles() {
  if (!XT.idx) return null;
  if (BQ.src === 'gr' && BQ.d) return [BQ.d];
  if (BQ.tema && XT.idx.temas[BQ.tema]) return Object.keys(XT.idx.temas[BQ.tema].d);
  if (BQ.tema) return [];
  return null;
}
async function grRows(files) {
  const q = BQ.q.trim().toLowerCase(), out = [];
  for (const k of files) {
    const D = await xLoad(k);
    for (const x of D.q) if ((!BQ.tema || x.tg === BQ.tema) && (BQ.src !== 'gr' || BQ.s === '' || x.s === +BQ.s) && (BQ.src !== 'gr' || BQ.lv === '' || x.lv === +BQ.lv) && (!q || xLow(x).includes(q)) && bqStateGR(k, x)) out.push([k, x]);
  }
  if (BQ.src === 'gr' && BQ.ord === 'rnd') for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/* ---------- marcar na linha (escolher a dedo = marcar e praticar em Listas › Suas marcações) ---------- */
const flagBtn = mid => { const on = !!S.marks[mid]?.flag; return `<button class="bqflag${on ? ' on' : ''}" data-flag="${mid}" title="${on ? 'Tirar de Suas marcações' : 'Guardar em Suas marcações'}" aria-label="${on ? 'Desmarcar' : 'Marcar para revisar'}" aria-pressed="${on}">${on ? '⚑' : '⚐'}</button>`; };
function bindFlags(el) {
  el.querySelectorAll('.bqflag').forEach(b => b.onclick = async e => {
    e.stopPropagation(); const mid = b.dataset.flag, on = !S.marks[mid]?.flag;
    await saveMark(mid, { flag: on });
    b.outerHTML = flagBtn(mid); bindFlags(el);
    toast(on ? 'Guardada em Suas marcações (Questões › Listas)' : 'Tirada de Suas marcações');
  });
}

/* ---------- tela ---------- */
let BQTOK = 0;
VIEWS.banco = async () => {
  const root = V(), tok = ++BQTOK;
  let idx = XT.idx; if (!idx) { try { idx = await xIndex(); } catch { idx = null; } if (tok !== BQTOK) return; }
  const nGR = idx ? idx.n : null;
  const srcBtn = (k, n, c) => `<button role="tab" data-src="${k}" class="${BQ.src === k ? 'on' : ''}" aria-selected="${BQ.src === k}">${n}${c != null ? ` <span class="cnt">${c >= 10000 ? Math.round(c / 1000) + ' mil' : c.toLocaleString('pt-BR')}</span>` : ''}</button>`;
  const areaOpts = `<option value="">Todas as áreas</option>${Object.entries(AREAS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}`;
  const temaOpts = () => `<option value="">Todos os temas</option>${Object.entries(AREAS).filter(([a]) => !BQ.area || a == BQ.area).map(([a, an]) => `<optgroup label="${an}">${Object.keys(TEMAS).filter(t => TEMA_AREAS[t] && [...TEMA_AREAS[t]][0] == a).sort((x, y) => TEMAS[x].localeCompare(TEMAS[y])).map(t => `<option value="${t}">${esc(TEMAS[t])}</option>`).join('')}</optgroup>`).join('')}`;
  const stOpts = BQ.src === 'en' || BQ.src === 'rv'
    ? `<option value="">Qualquer situação</option><option value="new">Não respondidas</option><option value="wrong">Erradas na última vez</option><option value="right">Certas na última vez</option><option value="flag">Marcadas para revisar</option><option value="duv">Acertos sem certeza</option><option value="certerr">Erros com certeza</option>${BQ.src === 'en' ? '<option value="key">Questões essenciais</option>' : ''}`
    : `<option value="">Qualquer situação</option><option value="new">Não respondidas</option><option value="wrong">Erradas na última vez</option><option value="right">Certas na última vez</option>`;
  if (!/^(|new|wrong|right)$/.test(BQ.st) && !(BQ.src === 'en' || BQ.src === 'rv')) BQ.st = '';
  const edOpts = src => `<option value="">${src === 'en' ? 'As três provas' : 'Todas as edições'}</option>${Object.entries(ED_NAME).filter(([k]) => src === 'en' ? !k.startsWith('v') : k.startsWith('v')).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}`;
  const grp = idx ? Object.entries(XGRP).map(([g, lab]) => [lab, idx.disc.filter(d => d.g === g)]).filter(x => x[1].length) : [];
  const disc = grp.length ? `<option value="">Todas as disciplinas</option>${grp.map(([lab, L]) => `<optgroup label="${lab}">${L.map(d => `<option value="${d.k}">${esc(d.n)}</option>`).join('')}</optgroup>`).join('')}` : '';
  const F = {
    tudo: ['tema', 'area', 'st', 'q'],
    en: ['tema', 'ed', 'area', 'st', 'sort', 'q'],
    rv: ['tema', 'ed', 'area', 'st', 'q'],
    gr: ['d', ...(BQ.d ? ['s'] : []), 'tema', 'lv', 'st', 'q', 'ord'],
  }[BQ.src];
  const fld = {
    ed: `<select data-f="ed" aria-label="Prova">${edOpts(BQ.src)}</select>`,
    area: `<select data-f="area" aria-label="Área">${areaOpts}</select>`,
    tema: `<select data-f="tema" aria-label="Tema">${temaOpts()}</select>`,
    st: `<select data-f="st" aria-label="Situação">${stOpts}</select>`,
    q: `<input type="text" data-f="q" placeholder="Palavra do enunciado" aria-label="Buscar no enunciado">`,
    sort: `<select data-f="sort" aria-label="Ordem"><option value="cad">Ordem do caderno</option><option value="b">Nível da questão</option><option value="fit">Sua chance de acerto</option><option value="top">Acerto do top 10%</option><option value="gap">O que mais separa o top 10%</option><option value="pri">Prioridade para você</option></select>`,
    d: `<select data-f="d" aria-label="Disciplina">${disc}</select>`,
    s: `<select data-f="s" aria-label="Assunto"><option value="">Todos os assuntos</option>${BQ.d && idx ? (idx.disc.find(d => d.k === BQ.d) || { subs: [] }).subs.map(([n, c], i) => `<option value="${i}">${esc(n)} (${c})</option>`).join('') : ''}</select>`,
    lv: `<select data-f="lv" aria-label="Nível"><option value="">Qualquer nível</option>${XLV.map((l, i) => `<option value="${i}">${l}</option>`).join('')}</select>`,
    ord: `<select data-f="ord" aria-label="Ordem"><option value="cod">Em ordem</option><option value="rnd">Embaralhadas</option></select>`,
  };
  const FL = { ed: 'Prova', area: 'Área', tema: 'Tema', st: 'Situação', q: 'Buscar', sort: 'Ordem', d: 'Disciplina', s: 'Assunto', lv: 'Nível', ord: 'Ordem' };
  const lab = k => `<label class="bqfl f-${k}"><span>${FL[k]}</span>${fld[k]}</label>`;
  root.innerHTML = `<div class="pill-toggle bqsrc" role="tablist" aria-label="Fonte das questões">${srcBtn('tudo', 'Tudo')}${srcBtn('en', 'Enamed', EN_ITEMS.length)}${srcBtn('rv', 'Revalida', RV_ITEMS.length)}${srcBtn('gr', 'Graduação', nGR)}</div>
${BQ.src !== 'tudo' ? `<p class="bqhint small muted">${SRC[BQ.src].d}</p>` : ''}
  <div class="filters bqf bqf-${BQ.src}">${F.map(lab).join('')}${BQ.tema || BQ.area || BQ.q || BQ.st || BQ.ed || BQ.d || BQ.lv ? '<button class="btn ghost sm" id="bqclear">Limpar</button>' : ''}</div>
  <div class="bqbar"><div class="bqbar-t"><span id="bqcnt" class="small"></span><span id="bqgo-d" class="tiny faint"></span></div><button class="btn primary" id="bqgo" disabled>Praticar</button></div>
  <div id="bqres"><div class="rskel"></div><div class="rskel"></div></div>`;
  slidePills(root);
  root.querySelectorAll('.bqsrc button').forEach(b => b.onclick = () => { if (b.dataset.src === BQ.src) return; BQ.src = b.dataset.src; BQ.ed = ''; BQ.lim = {}; if (BQ.src !== 'gr') { BQ.d = ''; BQ.s = ''; BQ.lv = ''; } VIEWS.banco(); });
  root.querySelectorAll('[data-f]').forEach(el => {
    const k = el.dataset.f; el.value = BQ[k];
    const on = () => {
      BQ[k] = el.value; BQ.lim = {};
      if (k === 'area' && BQ.tema && !temaInArea(BQ.tema, BQ.area)) BQ.tema = '';
      if (k === 'd') BQ.s = '';
      if (['area', 'd', 'src'].includes(k) || (k === 'tema' && BQ.tema && BQ.area && !temaInArea(BQ.tema, BQ.area))) VIEWS.banco(); else drawRes();
      if (k !== 'q') syncClear();
    };
    if (k === 'q') { let t; el.oninput = () => { clearTimeout(t); t = setTimeout(on, 180); }; } else el.onchange = on;
  });
  const syncClear = () => { const has = BQ.tema || BQ.area || BQ.q || BQ.st || BQ.ed || BQ.d || BQ.lv; const c = root.querySelector('#bqclear'); if (!!c !== !!has) VIEWS.banco(); };
  const cl = root.querySelector('#bqclear'); if (cl) cl.onclick = () => { Object.assign(BQ, { area: '', tema: '', st: '', q: '', ed: '', d: '', s: '', lv: '', lim: {} }); VIEWS.banco(); };
  let queue = { off: [], gr: [] };
  async function drawRes() {
    const t = ++BQTOK, el = root.querySelector('#bqres'); if (!el) return;
    const secs = BQ.src === 'tudo' ? ['en', 'rv', 'gr'] : [BQ.src];
    const res = {};
    for (const s of secs) if (s !== 'gr') res[s] = bqOfficial(s === 'rv');
    let grState = 'off', files = null;
    if (secs.includes('gr')) {
      files = grFiles();
      if (!idx) grState = 'erro';
      else if (files === null) grState = 'escolher';
      else { grState = 'carregando'; }
    }
    const paint = () => {
      const total = Object.values(res).reduce((a, r) => a + r.length, 0);
      queue = { off: [...(res.en || []), ...(res.rv || [])].filter(i => i.gab).map(i => i.id), gr: (res.gr || []).map(([k, x]) => [k, x.id]) };
      const n = queue.off.length + queue.gr.length;
      const parts = BQ.src === 'tudo' ? ['en', 'rv', 'gr'].filter(k => res[k] && res[k].length).map(k => `${res[k].length.toLocaleString('pt-BR')} ${SRC[k].n === 'Graduação' ? 'de graduação' : SRC[k].n}`) : [];
      root.querySelector('#bqcnt').innerHTML = total ? `<b>${total.toLocaleString('pt-BR')} ${total === 1 ? 'questão' : 'questões'}</b>${parts.length > 1 ? `<span class="muted bqcnt-x"> · ${parts.join(', ')}</span>` : ''}` : (grState === 'escolher' && BQ.src === 'gr' ? '<span class="muted">Escolha uma disciplina</span>' : '<span class="muted">Nenhuma questão</span>');
      const go_ = root.querySelector('#bqgo'); go_.disabled = !n; const ng = Math.min(20, queue.gr.length);
      go_.textContent = !n ? 'Praticar' : queue.off.length ? `Praticar ${PQN(queue.off.length + (queue.gr.length ? ng : 0))}` : `Praticar ${PQN(n)}`;
      root.querySelector('#bqgo-d').textContent = n && queue.off.length && queue.gr.length ? `${PQN(queue.off.length)} oficiais, depois ${PQN(ng)} de graduação` : '';
      el.innerHTML = secs.map(s => s === 'gr' ? grSec() : offSec(s, res[s])).join('') || '';
      bindFlags(el);
      el.querySelectorAll('.bqrow[data-id]').forEach(tr => tr.onclick = ev => { if (ev.target.closest('.bqflag')) return; const L = res[tr.dataset.s].filter(i => i.gab).map(i => i.id); openPractice(L.length ? L : [tr.dataset.id], tr.dataset.id); });
      el.querySelectorAll('.bqrow[data-x]').forEach(tr => tr.onclick = ev => { if (ev.target.closest('.bqflag')) return; xOpen(queue.gr, +tr.dataset.x); });
      el.querySelectorAll('.bqrow').forEach(r => r.onkeydown = e => { if ((e.key === 'Enter' || e.key === ' ') && e.target === r) { e.preventDefault(); r.click(); } });
      el.querySelectorAll('[data-more]').forEach(b => b.onclick = () => { BQ.lim[b.dataset.more] = (BQ.lim[b.dataset.more] || (BQ.src === 'tudo' ? 10 : 40)) + 120; paint(); });
      el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { BQ.d = b.dataset.d; BQ.s = ''; VIEWS.banco(); });
      el.querySelectorAll('[data-pick-tema]').forEach(b => b.onclick = () => { BQ.tema = b.dataset.pickTema; VIEWS.banco(); });
    };
    const TAGS = { en: 'muda sua nota', rv: 'não muda a nota', gr: 'treino extra' };
    const head = (s, n, extra = '') => `<div class="bqsec-h"><span class="srctag s-${s}">${SRC[s].n}</span><b class="bqsec-n">${n.toLocaleString('pt-BR')}</b><span class="small muted">${TAGS[s]}${extra}</span></div>`;
    const you = (ok, n) => ok == null ? '' : `<span class="bqyou-s ${ok ? 'good' : 'bad'}" title="${ok ? 'Acertou' : 'Errou'} na última vez · respondida ${n}×">${ok ? '✓' : '✗'}<span>${n}×</span></span>`;
    const more = (s, n, lim) => n > lim ? `<button class="bqmore" data-more="${s}">Mostrar mais ${Math.min(120, n - lim).toLocaleString('pt-BR')} <span class="faint">de ${(n - lim).toLocaleString('pt-BR')}</span></button>` : '';
    const dif = (lv, tip = '') => lv == null || lv < 0 ? '' : `<span class="bqdif d${lv}"${tip ? ` title="${tip}"` : ''}><i></i><i></i><i></i>${XLV[lv]}</span>`;
    const enLv = i => i.p_all == null ? null : i.p_all >= .74 ? 0 : i.p_all >= .54 ? 1 : 2;
    const showTema = !BQ.tema;
    const row = (attrs, src, ed, pos, stem, meta, end) => `<div class="bqrow" role="button" tabindex="0" ${attrs}><div class="bqr-src"><b>${ed}</b>${pos ? `<span>${pos}</span>` : ''}</div><div class="bqr-main"><p class="bqr-stem">${stem}</p>${meta ? `<div class="bqr-meta">${meta}</div>` : ''}</div><div class="bqr-end">${end}</div></div>`;
    const edLab = i => i.rv ? 'Revalida ' + ED_SHORT[i.ed].replace('Rev ', '') : i.ed === 'r26' ? 'Enamed 2026' : 'Enamed ' + ED_SHORT[i.ed];
    const offRow = (s, i) => {
      const st = MODEL.st[i.id], m = [];
      if (i.ed === 'r26') m.push('<span class="faint">reaplicação</span>');
      if (showTema) m.push(esc(i.rv ? (i.tg ? TEMAS[i.tg] : AREAS[i.area]) : i.tema));
      if (s === 'en' && i.b != null) m.push(dif(enLv(i), `${pct(i.p_all)} dos participantes acertaram · nível ${nivelTxt(i.b)} na escala da nota`));
      if (s === 'en' && i.p_top10 != null) m.push(`<span title="Acerto entre os 10% com as maiores notas">top 10% acerta ${pct(i.p_top10)}</span>`);
      if (isKey(i)) m.push('<span class="bqkey">★ Essencial</span>');
      if (i.status === 'anulada' || !i.gab) m.push('<span class="chip bad">anulada</span>'); else if (i.status !== 'ok') m.push(`<span class="chip warn">${i.status}</span>`);
      return row(`data-s="${s}" data-id="${i.id}"`, s, edLab(i), 'Q' + i.pos, esc(firstText(i)), m.join('<span class="sep">·</span>'), you(st ? st.lastCorrect : null, st?.n) + flagBtn(i.id));
    };
    const list = (s, rows, lim, fn) => `<div class="card bqlist">${rows.slice(0, lim).map(fn).join('')}${more(s, rows.length, lim)}</div>`;
    const offSec = (s, rows) => {
      if (BQ.src === 'tudo' && !rows.length) return '';
      const lim = BQ.lim[s] || (BQ.src === 'tudo' ? 10 : 40);
      return `<section class="bqsec">${head(s, rows.length)}${rows.length ? list(s, rows, lim, i => offRow(s, i)) : '<div class="empty">Nenhuma questão com esses filtros.</div>'}</section>`;
    };
    const grSec = () => {
      if (grState === 'erro') return `<section class="bqsec">${head('gr', 0)}<div class="notice">${esc(XT.err || 'As questões de graduação não carregaram agora.')}</div></section>`;
      if (grState === 'escolher') {
        if (BQ.src === 'gr') return `<section class="bqsec">${grp.map(([lab, L]) => `<h3 class="xgh">${lab}</h3><div class="xdiscs">${L.map(d => { const n = Object.keys(xProg(d.k)).length; return `<button class="xdisc" data-d="${d.k}"><span>${esc(d.n)}</span><span class="tiny faint">${n ? `${n.toLocaleString('pt-BR')} de ` : ''}${d.c.toLocaleString('pt-BR')}</span></button>`; }).join('')}</div>`).join('')}</section>`;
        const ts = Object.keys(idx.temas).filter(t => temaInArea(t, BQ.area)).sort((a, b) => idx.temas[b].c - idx.temas[a].c);
        const n = ts.reduce((a, t) => a + idx.temas[t].c, 0);
        return `<section class="bqsec">${head('gr', n)}<div class="card bqpick"><p class="small muted" style="margin:0 0 10px">Escolha um tema para ver as de graduação junto com as oficiais.</p><div class="tchips">${ts.slice(0, 14).map(t => `<button class="chip tchip" data-pick-tema="${t}">${esc(TEMAS[t])} <span class="faint">${idx.temas[t].c.toLocaleString('pt-BR')}</span></button>`).join('')}</div></div></section>`;
      }
      if (grState === 'carregando') return `<section class="bqsec">${head('gr', 0, ' · carregando')}<div class="rskel"></div><div class="rskel"></div></section>`;
      const rows = res.gr, lim = BQ.lim.gr || (BQ.src === 'tudo' ? 10 : 40), dn = k => (idx.disc.find(d => d.k === k) || {}).n || '';
      const done = BQ.src === 'gr' && BQ.d ? (() => { const p = xProg(BQ.d), L = XT.data[BQ.d].q.filter(x => p[x.id]); return L.length ? ` · você fez ${L.length.toLocaleString('pt-BR')} e acertou ${pct(L.filter(x => p[x.id][1]).length / L.length)}` : ''; })() : '';
      const grRow = ([k, x], n) => { const pg = xProg(k)[x.id], m = [];
        if (XT.data[k].subs[x.s]) m.push(`<span class="faint">${esc(XT.data[k].subs[x.s])}</span>`);
        m.push(dif(x.lv)); if (x.img) m.push('<span class="faint">com imagem</span>');
        return row(`data-x="${n}"`, 'gr', esc(dn(k)), '', esc(xFirst(x)), m.filter(Boolean).join('<span class="sep">·</span>'), you(pg ? !!pg[1] : null, pg ? (pg[3] || 1) : 0) + flagBtn(`x:${k}:${x.id}`)); };
      return `<section class="bqsec bqsec-gr">${head('gr', rows.length, done)}${rows.length ? list('gr', rows, lim, grRow) : '<div class="empty">Nenhuma questão de graduação com esses filtros.</div>'}</section>`;
    };
    paint();
    if (grState === 'carregando') {
      try { res.gr = await grRows(files); grState = 'ok'; } catch (e) { console.warn('[banco]', e); grState = 'erro'; }
      if (t !== BQTOK || !root.isConnected) return;
      paint();
    }
  }
  function practice(which) {
    const off = which === 'gr' ? [] : which === 'en' || which === 'rv' ? queue.off.filter(id => (BYID[id].rv ? 'rv' : 'en') === which) : queue.off;
    const gr = which === 'en' || which === 'rv' ? [] : queue.gr;
    if (off.length) { openPractice(off, off[0]); if (gr.length) PQ.then = { q: gr.slice(0, 20) }; }   // depois das oficiais, um bloco de 20 de graduação
    else if (gr.length) xOpen(gr, 0);
  }
  root.querySelector('#bqgo').onclick = () => practice('all');

  await drawRes();
};

/* ---------- sessão oficial que continua na graduação ---------- */
const PQN = n => n.toLocaleString('pt-BR');
async function thenQueue(T) {
  if (T.q) return T.q;
  if (!T.tema) return [];
  await xIndex(); const files = XT.idx.temas[T.tema] ? Object.keys(XT.idx.temas[T.tema].d) : [];
  const out = [];
  for (const k of files) { const D = await xLoad(k), p = xProg(k); for (const x of D.q) if (x.tg === T.tema && !p[x.id]) out.push([k, x.id]); }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out.slice(0, 20);
}
const _nextQ = nextQ;
nextQ = async function () {
  if (PQ && PQ.then && PQ.i + 1 >= PQ.queue.length) {
    const T = PQ.then, back = PQ.back; PQ.then = null;
    const b = $('#next'); if (b) { b.disabled = true; b.textContent = 'Abrindo a graduação…'; }
    let q = []; try { q = await thenQueue(T); } catch (e) { console.warn(e); }
    if (q.length) { xOpen(q, 0, back); return; }
  }
  return _nextQ.apply(this, arguments);
};
const _renderQ = renderQ;
renderQ = function () {
  const r = _renderQ.apply(this, arguments);
  if (PQ && PQ.then && PQ.i + 1 >= PQ.queue.length) {
    const b = $('#next'); if (b) b.textContent = 'Continuar com questões de graduação →';
    const c = V().querySelector('.qbar .faint.small'); if (c && PQ.then.q) c.textContent += ` · depois, ${PQN(PQ.then.q.length)} de graduação`;
  }
  return r;
};
const _renderSide = renderSide;
renderSide = function (it) {
  const r = _renderSide.apply(this, arguments);
  const el = $('#side'), code = temaOf(it);
  if (el && PQ && PQ.done && code) { el.insertAdjacentHTML('beforeend', temaLinksHTML(code, it.rv ? 'rv' : 'en')); bindTemaLinks(el); }
  return r;
};
/* estudar um tema: oficiais primeiro; quando acabarem, segue para a graduação do mesmo tema */
const _studyTema = studyTema;
studyTema = async function (code) {
  const pool = ITEMS.filter(i => temaOf(i) === code);
  const q = buildQueue(pool, 10, false);
  if (!q.length) {
    let g = []; try { g = await thenQueue({ tema: code }); } catch {}
    if (g.length) { toast('As oficiais deste tema estão em dia. Seguem questões de graduação.'); xOpen(g, 0, CUR); }
    else alert('Este tema está em dia: não há questão nova nem revisão pendente.');
    return;
  }
  _studyTema(code);
  if (PQ) PQ.then = { tema: code };
};
