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
    tudo: ['area', 'st', 'tema', 'q'],
    en: ['ed', 'area', 'tema', 'st', 'sort', 'q'],
    rv: ['ed', 'area', 'tema', 'st', 'q'],
    gr: ['d', ...(BQ.d ? ['s'] : []), 'tema', 'lv', 'st', 'q', 'ord'],
  }[BQ.src];
  const fld = {
    ed: `<select data-f="ed" aria-label="Prova">${edOpts(BQ.src)}</select>`,
    area: `<select data-f="area" aria-label="Área">${areaOpts}</select>`,
    tema: `<select data-f="tema" aria-label="Tema">${temaOpts()}</select>`,
    st: `<select data-f="st" aria-label="Situação">${stOpts}</select>`,
    q: `<input type="text" data-f="q" placeholder="Buscar no enunciado…" aria-label="Buscar no enunciado">`,
    sort: `<select data-f="sort" aria-label="Ordem"><option value="cad">Ordem do caderno</option><option value="b">Nível da questão</option><option value="fit">Sua chance de acerto</option><option value="top">Acerto do top 10%</option><option value="gap">O que mais separa o top 10%</option><option value="pri">Prioridade para você</option></select>`,
    d: `<select data-f="d" aria-label="Disciplina">${disc}</select>`,
    s: `<select data-f="s" aria-label="Assunto"><option value="">Todos os assuntos</option>${BQ.d && idx ? (idx.disc.find(d => d.k === BQ.d) || { subs: [] }).subs.map(([n, c], i) => `<option value="${i}">${esc(n)} (${c})</option>`).join('') : ''}</select>`,
    lv: `<select data-f="lv" aria-label="Nível"><option value="">Qualquer nível</option>${XLV.map((l, i) => `<option value="${i}">${l}</option>`).join('')}</select>`,
    ord: `<select data-f="ord" aria-label="Ordem"><option value="cod">Em ordem</option><option value="rnd">Embaralhadas</option></select>`,
  };
  const FL = { ed: 'Prova', area: 'Área', tema: 'Tema', st: 'Situação', q: 'Buscar', sort: 'Ordem', d: 'Disciplina', s: 'Assunto', lv: 'Nível', ord: 'Ordem' };
  const lab = k => `<label class="bqfl f-${k}"><span>${FL[k]}</span>${fld[k]}</label>`;
  root.innerHTML = `<div class="pill-toggle bqsrc" role="tablist" aria-label="Fonte das questões">${srcBtn('tudo', 'Tudo')}${srcBtn('en', 'Enamed', EN_ITEMS.length)}${srcBtn('rv', 'Revalida', RV_ITEMS.length)}${srcBtn('gr', 'Graduação', nGR)}</div>
  <p class="bqhint small muted">${BQ.src === 'tudo' ? 'Escolha um tema e as três fontes aparecem juntas, nesta ordem: Enamed (o único com TRI, que muda sua nota), Revalida e graduação.' : SRC[BQ.src].d}</p>
  <div class="filters bqf bqf-${BQ.src}">${F.map(lab).join('')}${BQ.tema || BQ.area || BQ.q || BQ.st || BQ.ed || BQ.d || BQ.lv ? '<button class="btn ghost sm" id="bqclear">Limpar filtros</button>' : ''}</div>
  <div class="row bqbar"><span id="bqcnt" class="small muted"></span><span class="spacer"></span><button class="btn primary" id="bqgo" disabled>Praticar</button></div>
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
      root.querySelector('#bqcnt').textContent = total ? `${total.toLocaleString('pt-BR')} ${total === 1 ? 'questão' : 'questões'}` : (grState === 'escolher' && BQ.src === 'gr' ? '' : 'Nenhuma questão');
      const go_ = root.querySelector('#bqgo'); go_.disabled = !n; go_.textContent = !n ? 'Praticar' : queue.off.length && queue.gr.length ? `Praticar ${PQN(queue.off.length)} oficiais + ${PQN(Math.min(20, queue.gr.length))} de graduação` : `Praticar ${PQN(n)}`;
      el.innerHTML = secs.map(s => s === 'gr' ? grSec() : offSec(s, res[s])).join('') || '';
      bindFlags(el);
      el.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = ev => { if (ev.target.closest('.bqflag')) return; const L = res[tr.dataset.s].filter(i => i.gab).map(i => i.id); openPractice(L.length ? L : [tr.dataset.id], tr.dataset.id); });
      el.querySelectorAll('tr[data-x]').forEach(tr => tr.onclick = ev => { if (ev.target.closest('.bqflag')) return; xOpen(queue.gr, +tr.dataset.x); });
      el.querySelectorAll('[data-more]').forEach(b => b.onclick = () => { BQ.lim[b.dataset.more] = (BQ.lim[b.dataset.more] || (BQ.src === 'tudo' ? 20 : 60)) + 120; paint(); });
      el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { BQ.d = b.dataset.d; BQ.s = ''; VIEWS.banco(); });
      el.querySelectorAll('[data-pick-tema]').forEach(b => b.onclick = () => { BQ.tema = b.dataset.pickTema; VIEWS.banco(); });
    };
    const head = (s, n, extra = '', prac = true) => `<div class="bqsec-h"><span class="srctag s-${s}">${SRC[s].n}</span><span class="small muted">${n.toLocaleString('pt-BR')} ${n === 1 ? 'questão' : 'questões'} · ${SRC[s].tag}${extra}</span><span class="spacer"></span></div>`;
    const you = s => s ? `<span class="chip ${s.lastCorrect ? 'good' : 'bad'}">${s.lastCorrect ? '✓' : '✗'} ${s.n}×</span>` : '';
    const more = (s, n, lim) => n > lim ? `<div class="bqmore"><button class="btn ghost" data-more="${s}">Mostrar mais ${Math.min(120, n - lim).toLocaleString('pt-BR')}</button></div>` : '';
    const offSec = (s, rows) => {
      if (BQ.src === 'tudo' && !rows.length) return '';
      const lim = BQ.lim[s] || (BQ.src === 'tudo' ? 20 : 60), sh = rows.slice(0, lim);
      const body = s === 'en'
        ? `<table><thead><tr><th>Questão</th><th>Tema</th><th class="num hide-sm" title="Nota em que a chance de acertar é de 50%">Nível</th><th class="num hide-sm">Top 10%</th><th>Você</th></tr></thead><tbody>${sh.map(i => { const st = MODEL.st[i.id]; return `<tr class="click" data-s="en" data-id="${i.id}"><td><b>${ED_SHORT[i.ed]}</b> · Q${i.pos}${i.status !== 'ok' ? ` <span class="chip ${i.status === 'anulada' ? 'bad' : 'warn'}">${i.status}</span>` : ''}${isKey(i) ? ' <span class="chip acc" title="Questão essencial">★</span>' : ''}</td><td>${esc(i.tema)}<div class="tiny faint xrow-t">${esc(firstText(i))}</div></td><td class="num hide-sm">${i.b != null ? nivelTxt(i.b) : '—'}</td><td class="num hide-sm">${pct(i.p_top10)}</td><td class="bqyou">${you(st)}${flagBtn(i.id)}</td></tr>`; }).join('')}</tbody></table>`
        : `<table><thead><tr><th>Questão</th><th>Tema</th><th>Você</th></tr></thead><tbody>${sh.map(i => { const st = MODEL.st[i.id]; return `<tr class="click" data-s="rv" data-id="${i.id}"><td style="white-space:nowrap"><b>${ED_SHORT[i.ed].replace('Rev ', '')}</b> · Q${i.pos}${!i.gab ? ' <span class="chip bad">anulada</span>' : ''}</td><td>${i.tg ? `${esc(TEMAS[i.tg])}` : `<span class="faint">${esc(AREAS[i.area])}</span>`}<div class="tiny faint xrow-t">${esc(firstText(i))}</div></td><td class="bqyou">${you(st)}${flagBtn(i.id)}</td></tr>`; }).join('')}</tbody></table>`;
      return `<section class="bqsec">${BQ.src === 'tudo' ? head(s, rows.length) : ''}${rows.length ? `<div class="card bqtable">${body}${more(s, rows.length, lim)}</div>` : '<div class="empty">Nenhuma questão com esses filtros.</div>'}</section>`;
    };
    const grSec = () => {
      if (grState === 'erro') return `<section class="bqsec">${BQ.src === 'tudo' ? head('gr', 0) : ''}<div class="notice">${esc(XT.err || 'As questões de graduação não carregaram agora.')}</div></section>`;
      if (grState === 'escolher') {
        if (BQ.src === 'gr') return `<section class="bqsec">${grp.map(([lab, L]) => `<h3 class="xgh">${lab}</h3><div class="xdiscs">${L.map(d => { const n = Object.keys(xProg(d.k)).length; return `<button class="xdisc" data-d="${d.k}"><span>${esc(d.n)}</span><span class="tiny faint">${n ? `${n.toLocaleString('pt-BR')} de ` : ''}${d.c.toLocaleString('pt-BR')}</span></button>`; }).join('')}</div>`).join('')}</section>`;
        const ts = Object.keys(idx.temas).filter(t => temaInArea(t, BQ.area)).sort((a, b) => idx.temas[b].c - idx.temas[a].c);
        const n = ts.reduce((a, t) => a + idx.temas[t].c, 0);
        return `<section class="bqsec">${head('gr', n, '', false)}<div class="card bqpick"><p class="small muted" style="margin:0 0 10px">Escolha um tema para ver as questões de graduação junto com as oficiais.</p><div class="tchips">${ts.slice(0, 14).map(t => `<button class="chip tchip" data-pick-tema="${t}">${esc(TEMAS[t])} <span class="faint">${idx.temas[t].c.toLocaleString('pt-BR')}</span></button>`).join('')}</div></div></section>`;
      }
      if (grState === 'carregando') return `<section class="bqsec">${BQ.src === 'tudo' ? head('gr', 0, ' · carregando') : ''}<div class="rskel"></div><div class="rskel"></div></section>`;
      const rows = res.gr, lim = BQ.lim.gr || (BQ.src === 'tudo' ? 20 : 60), sh = rows.slice(0, lim), dn = k => (idx.disc.find(d => d.k === k) || {}).n || '';
      const done = BQ.src === 'gr' && BQ.d ? (() => { const p = xProg(BQ.d), L = XT.data[BQ.d].q.filter(x => p[x.id]); return L.length ? ` · você fez ${L.length.toLocaleString('pt-BR')} desta disciplina e acertou ${pct(L.filter(x => p[x.id][1]).length / L.length)}` : ''; })() : '';
      return `<section class="bqsec">${BQ.src === 'tudo' ? head('gr', rows.length) : done ? `<p class="small muted" style="margin:0 0 8px">${done.slice(3)}</p>` : ''}${rows.length ? `<div class="card bqtable"><table><thead><tr><th>Questão</th><th class="hide-sm">Disciplina</th><th>Nível</th><th>Você</th></tr></thead><tbody>${sh.map(([k, x], n) => { const p = xProg(k)[x.id]; return `<tr class="click" data-x="${n}"><td><div class="xrow-t">${esc(xFirst(x))}</div>${x.img ? '<span class="tiny faint">com imagem</span>' : ''}</td><td class="small hide-sm">${esc(dn(k))}<div class="tiny faint">${esc(XT.data[k].subs[x.s])}</div></td><td class="small">${x.lv >= 0 ? XLV[x.lv] : '—'}</td><td class="bqyou">${p ? `<span class="chip ${p[1] ? 'good' : 'bad'}">${p[1] ? '✓' : '✗'} ${p[3] || 1}×</span>` : ''}${flagBtn(`x:${k}:${x.id}`)}</td></tr>`; }).join('')}</tbody></table>${more('gr', rows.length, lim)}</div>` : '<div class="empty">Nenhuma questão de graduação com esses filtros.</div>'}</section>`;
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
