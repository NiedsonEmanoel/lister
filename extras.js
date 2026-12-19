/* Questões extras: banco à parte, carregado por disciplina só quando o aluno abre.
   Não entra na nota TRI, no plano do dia, nas estatísticas, nas conquistas nem no ranking.
   Progresso: localStorage (por conta) + Firestore em users/{uid}/extras/{disciplina}. */
const XV = '202612182212';
const XT = { on: false, idx: null, data: {}, f: { d: '', s: '', lv: '', st: '', q: '', ord: 'cod' }, lim: 150, prog: {}, synced: {}, run: null, err: '' };
const XLV = ['Fácil', 'Médio', 'Difícil'];
const XGRP = { c: 'Clínica e especialidades', b: 'Ciclo básico', m: 'Módulos da graduação' };
const xUid = () => (typeof SYNC !== 'undefined' && SYNC.user && SYNC.user.uid) || 'local';
const xCloud = () => typeof SYNC !== 'undefined' && SYNC.user && SYNC.db && SYNC.fb;
const xKey = k => xUid() + ':' + k;

async function xIndex() {
  if (!XT.idx) {
    try { XT.idx = await (await fetch('extras/index.json?v=' + XV)).json(); XT.err = ''; }
    catch (e) { XT.err = location.protocol === 'file:' ? 'As questões extras só abrem pelo site, não pelo arquivo no computador.' : 'Não foi possível carregar as questões extras agora. Verifique a internet e tente de novo.'; throw e; }
  }
  return XT.idx;
}
async function xLoad(k) {
  if (!XT.data[k]) {
    const j = await (await fetch(`extras/${k}.json?v=${XV}`)).json();
    const D = { k, subs: j.subs, q: j.q.map(a => ({ id: a[0], s: a[1], lv: a[2], stem: a[3], alts: a[4], g: a[5], com: a[6], img: a[7] || null })) };
    D.by = Object.fromEntries(D.q.map(x => [x.id, x]));
    XT.data[k] = D;
  }
  await xProgLoad(k);
  return XT.data[k];
}

/* progresso: { id: [alternativa, acertou 1/0, hora, tentativas] } */
function xProg(k) {
  const K = xKey(k);
  if (!XT.prog[K]) { try { XT.prog[K] = JSON.parse(localStorage.getItem('lister-x:' + K) || '{}'); } catch { XT.prog[K] = {}; } }
  return XT.prog[K];
}
function xSaveLocal(k) { try { localStorage.setItem('lister-x:' + xKey(k), JSON.stringify(xProg(k))); } catch (e) { console.warn('[extras]', e); } }
const xRef = k => SYNC.fb.fs.doc(SYNC.db, 'users', SYNC.user.uid, 'extras', k);
async function xProgLoad(k) {
  const K = xKey(k); if (XT.synced[K] || !xCloud()) return;
  const p = xProg(k);
  try {
    const snap = await SYNC.fb.fs.getDoc(xRef(k)); let up = {};
    const r = snap.exists() ? snap.data() : {};
    for (const [id, v] of Object.entries(r)) if (Array.isArray(v) && (!p[id] || v[2] > p[id][2])) p[id] = v;
    for (const [id, v] of Object.entries(p)) if (!r[id] || r[id][2] < v[2]) up[id] = v;   // respostas feitas sem internet
    xSaveLocal(k);
    if (Object.keys(up).length) await SYNC.fb.fs.setDoc(xRef(k), up, { merge: true });
    XT.synced[K] = true;
  } catch (e) { console.warn('[extras]', e); }
}
/* na tela inicial das extras: traz de uma vez o progresso de todas as disciplinas feitas em outros aparelhos */
async function xSyncAll() {
  if (!xCloud() || XT.synced['*' + xUid()]) return false;
  try {
    const { fs } = SYNC.fb, snap = await fs.getDocs(fs.collection(SYNC.db, 'users', SYNC.user.uid, 'extras'));
    let got = false;
    snap.forEach(d => {
      const k = d.id, p = xProg(k), r = d.data();
      for (const [id, v] of Object.entries(r)) if (Array.isArray(v) && (!p[id] || v[2] > p[id][2])) { p[id] = v; got = true; }
      xSaveLocal(k);
    });
    XT.synced['*' + xUid()] = true; return got;
  } catch (e) { console.warn('[extras]', e); return false; }
}
function xRecord(k, id, L, ok) {
  const p = xProg(k), old = p[id];
  const v = p[id] = [L, ok ? 1 : 0, Date.now(), (old ? old[3] || 1 : 0) + 1];
  xSaveLocal(k);
  if (xCloud()) SYNC.fb.fs.setDoc(xRef(k), { [id]: v }, { merge: true }).catch(e => console.warn('[extras]', e));
}

/* texto: parágrafos, quebras de linha e **negrito** */
function xText(t) {
  return String(t || '').split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</p>`).join('');
}
const xFirst = x => x.stem.replace(/\*\*/g, '').replace(/\s+/g, ' ').slice(0, 140);
const xLow = x => x._low || (x._low = (x.stem + ' ' + x.alts.join(' ')).toLowerCase());

/* ---------- seletor no topo do Banco de questões ---------- */
function xToggleHTML() {
  return `<div class="pill-toggle xsrc" id="xsrc" role="tablist" aria-label="Qual banco"><button role="tab" data-x="0" class="${XT.on ? '' : 'on'}" aria-selected="${!XT.on}">Enamed e Revalida</button><button role="tab" data-x="1" class="${XT.on ? 'on' : ''}" aria-selected="${XT.on}">Extras</button></div>`;
}
function xBindToggle() {
  V().querySelectorAll('#xsrc button').forEach(b => b.onclick = () => { const on = b.dataset.x === '1'; if (on === XT.on) return; XT.on = on; VIEWS.banco(); });
  slidePills(V());
}
const _bancoX = VIEWS.banco;
VIEWS.banco = function () {
  if (XT.on) return xBanco();
  const r = _bancoX.apply(this, arguments);
  const h = V().querySelector('h1'); if (h) h.insertAdjacentHTML('afterend', xToggleHTML());
  xBindToggle();
  return r;
};

async function xBanco() {
  const F = XT.f;
  V().innerHTML = `<h1>Banco de questões</h1>${xToggleHTML()}
  <p class="sub" id="xsub">Questões de outras fontes, da graduação inteira, para treinar. Não mudam sua nota, o plano do dia nem o ranking.</p>
  <div id="xbody"><div class="rskel"></div><div class="rskel"></div></div>`;
  xBindToggle();
  let idx;
  try { idx = await xIndex(); } catch { if (CUR === 'banco' && XT.on) $('#xbody').innerHTML = `<div class="notice">${esc(XT.err)}</div>`; return; }
  if (CUR !== 'banco' || !XT.on) return;
  $('#xsub').textContent = `${idx.n.toLocaleString('pt-BR')} questões de outras fontes, da graduação inteira, para treinar. Não mudam sua nota, o plano do dia nem o ranking.`;
  const groups = Object.entries(XGRP).map(([g, lab]) => [lab, idx.disc.filter(d => d.g === g)]).filter(x => x[1].length);
  $('#xbody').innerHTML = `<div id="xfil"><div class="filters">
    <select id="xD" aria-label="Disciplina"><option value="">← Todas as disciplinas</option>${groups.map(([lab, L]) => `<optgroup label="${lab}">${L.map(d => `<option value="${d.k}">${esc(d.n)} (${d.c.toLocaleString('pt-BR')})</option>`).join('')}</optgroup>`).join('')}</select>
    <select id="xS" aria-label="Assunto"><option value="">Todos os assuntos</option></select>
    <select id="xL" aria-label="Nível"><option value="">Qualquer nível</option>${XLV.map((l, i) => `<option value="${i}">${l}</option>`).join('')}</select>
    <select id="xSt" aria-label="Situação"><option value="">Qualquer situação</option><option value="new">Não respondidas</option><option value="wrong">Erradas na última vez</option><option value="right">Certas na última vez</option></select>
    <input type="text" id="xQ" placeholder="Buscar no enunciado…" style="flex:1;min-width:180px">
    <select id="xO" aria-label="Ordem"><option value="cod">Em ordem</option><option value="rnd">Embaralhadas</option></select>
  </div>
  <div class="row" style="margin-bottom:8px"><span id="xcnt" class="small muted"></span><span class="spacer"></span><button class="btn primary" id="xpr" disabled>Praticar estas questões</button></div></div>
  <div id="xlist"></div>`;
  const disc = k => idx.disc.find(d => d.k === k);
  const fill = () => {
    const d = disc(F.d); const s = $('#xS');
    s.innerHTML = `<option value="">Todos os assuntos</option>` + (d ? d.subs.map(([n, c], i) => `<option value="${i}">${esc(n)} (${c})</option>`).join('') : '');
    s.disabled = !d; s.value = F.s;
  };
  const bind = (id, k, ev = 'onchange') => { const el = $(id); el.value = F[k]; el[ev] = async () => { F[k] = el.value; if (k === 'd') { F.s = ''; XT.lim = 150; fill(); } if (k !== 'ord') XT.lim = 150; await draw(); }; };
  bind('#xD', 'd'); bind('#xS', 's'); bind('#xL', 'lv'); bind('#xSt', 'st'); bind('#xQ', 'q', 'oninput'); bind('#xO', 'ord');
  fill();
  let rows = [];
  async function draw() {
    const el = $('#xlist');
    $('#xfil').hidden = !F.d;
    if (!F.d) {
      rows = []; $('#xcnt').textContent = ''; $('#xpr').disabled = true;
      el.innerHTML = groups.map(([lab, L]) => `<h3 class="xgh">${lab}</h3><div class="xdiscs">${L.map(d => { const p = xProg(d.k), n = Object.keys(p).length; return `<button class="xdisc" data-d="${d.k}"><span>${esc(d.n)}</span><span class="tiny faint">${n ? `${n.toLocaleString('pt-BR')} de ` : ''}${d.c.toLocaleString('pt-BR')}</span></button>`; }).join('')}</div>`).join('');
      el.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { F.d = b.dataset.d; F.s = ''; $('#xD').value = F.d; fill(); await draw(); });
      if (await xSyncAll() && !F.d && CUR === 'banco' && XT.on) draw();
      return;
    }
    el.innerHTML = '<div class="rskel"></div><div class="rskel"></div><div class="rskel"></div>';
    let D; try { D = await xLoad(F.d); } catch (e) { el.innerHTML = `<div class="notice">Não foi possível abrir esta disciplina agora. Tente de novo.</div>`; return; }
    if (F.d !== D.k || CUR !== 'banco' || !XT.on) return;
    const p = xProg(F.d), q = F.q.trim().toLowerCase();
    rows = D.q.filter(x => (F.s === '' || x.s === +F.s) && (F.lv === '' || x.lv === +F.lv) &&
      (!F.st || (F.st === 'new' ? !p[x.id] : F.st === 'wrong' ? p[x.id] && !p[x.id][1] : p[x.id] && p[x.id][1])) && (!q || xLow(x).includes(q)));
    if (F.ord === 'rnd') { rows = rows.slice(); for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; } }
    const done = D.q.filter(x => p[x.id]), ok = done.filter(x => p[x.id][1]).length;
    $('#xcnt').innerHTML = `${rows.length.toLocaleString('pt-BR')} questões${done.length ? ` · você fez ${done.length.toLocaleString('pt-BR')} desta disciplina e acertou ${pct(ok / done.length)}` : ''}`;
    $('#xpr').disabled = !rows.length;
    const shown = rows.slice(0, XT.lim);
    el.innerHTML = rows.length ? `<div class="card" style="padding:0;max-height:70vh;overflow:auto"><table><thead><tr><th>Questão</th><th class="hide-sm">Assunto</th><th>Nível</th><th>Você</th></tr></thead><tbody>${shown.map(x => { const s = p[x.id]; return `<tr class="click" data-id="${x.id}">
      <td><div class="xrow-t">${esc(xFirst(x))}</div>${x.img ? '<span class="tiny faint">com imagem</span>' : ''}</td><td class="small hide-sm">${esc(D.subs[x.s])}</td>
      <td class="small">${x.lv >= 0 ? XLV[x.lv] : '—'}</td><td style="white-space:nowrap">${s ? `<span class="chip ${s[1] ? 'good' : 'bad'}">${s[1] ? '✓' : '✗'} ${s[3] || 1}×</span>` : ''}</td></tr>`; }).join('')}</tbody></table>
      ${rows.length > shown.length ? `<div style="padding:10px;text-align:center"><button class="btn ghost" id="xmore">Mostrar mais ${Math.min(150, rows.length - shown.length)}</button></div>` : ''}</div>`
      : `<div class="empty">Nenhuma questão com esses filtros.</div>`;
    el.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = () => xOpen(F.d, rows.map(r => r.id), tr.dataset.id));
    const mo = $('#xmore'); if (mo) mo.onclick = () => { XT.lim += 150; draw(); };
  }
  $('#xpr').onclick = () => { if (rows.length) xOpen(F.d, rows.map(r => r.id), rows[0].id); };
  await draw();
}

/* ---------- resolver ---------- */
function xOpen(k, queue, id) {
  XT.run = { k, queue, i: Math.max(0, queue.indexOf(id)), sel: null, cut: [], done: false };
  go('xq');
}
MTITLE.xq = 'Questão extra';
VIEWS.xq = () => {
  const R = XT.run; if (!R || !XT.data[R.k]) { go('banco'); return; }
  document.querySelectorAll('[data-go="banco"]').forEach(b => b.classList.add('on'));
  xRender();
};
function xRender() {
  const R = XT.run, D = XT.data[R.k], x = D.by[R.queue[R.i]], s = xProg(R.k)[x.id];
  const dn = (XT.idx.disc.find(d => d.k === R.k) || {}).n || '';
  const LL = 'ABCDE'.slice(0, x.alts.length), G = LL[x.g];
  V().innerHTML = `
  <div class="row qbar" style="margin-bottom:10px"><button class="btn ghost" id="xback">← Banco</button><span class="faint small">Questão ${(R.i + 1).toLocaleString('pt-BR')} de ${R.queue.length.toLocaleString('pt-BR')}</span><span class="spacer"></span><span class="tiny faint">Extra · não conta para a nota</span></div>
  <div class="card xq" style="padding:18px 26px 22px">
    <div class="qhead"><span class="chip acc">${esc(dn)}</span><span class="chip">${esc(D.subs[x.s])}</span>${x.lv >= 0 ? `<span class="chip">${XLV[x.lv]}</span>` : ''}${s ? `<span class="chip">${s[3] || 1}× respondida</span>` : ''}</div>
    <div class="stem">${xText(x.stem)}${x.img ? `<a href="img/extras/${x.img}" target="_blank" rel="noopener" title="Abrir a imagem em tamanho real"><img src="img/extras/${x.img}" alt="Imagem da questão"></a>` : ''}</div>
    <div class="alts">${[...LL].map((L, i) => {
      const cut = R.cut.includes(L) && !(R.done && L === G); let cls = cut ? 'cut' : '';
      if (R.done) { if (L === G) cls += ' right'; else if (L === R.sel) cls += ' wrong'; } else if (L === R.sel) cls += ' sel';
      const scis = R.done ? '' : `<button class="scis" data-cut="${L}" title="${cut ? 'Desfazer corte' : 'Cortar alternativa'} (Shift + ${L})">${cut ? '↺' : '✂'}</button>`;
      return `<div class="alt ${cls}" data-l="${L}" role="button" tabindex="0"><span class="L">${L}</span><span class="at">${esc(x.alts[i])}</span>${scis}</div>`;
    }).join('')}</div>
    ${R.done ? `<section class="coment" aria-label="Comentário"><div class="coment-h"><span class="coment-lab">Comentário</span><span class="coment-tag">${R.sel && R.sel !== G ? `Gabarito ${G} · você marcou ${R.sel}` : `Gabarito ${G}`}</span></div>${x.com ? xText(x.com) : '<p class="faint">Esta questão não tem comentário.</p>'}</section>` : ''}
    <div class="row" style="margin-top:14px">${!R.done ? `<button class="btn primary" id="xok" ${R.sel ? '' : 'disabled'}>Confirmar resposta</button><button class="btn ghost" id="xskip">Pular</button>`
      : `<button class="btn primary" id="xnext">${R.i + 1 < R.queue.length ? 'Próxima questão →' : 'Voltar ao banco'}</button>`}</div>
    <div class="tiny faint xkeys" style="margin-top:10px">Atalhos: <kbd>A</kbd>–<kbd>${LL.slice(-1)}</kbd> escolhe · <kbd>Shift</kbd>+letra corta · <kbd>Enter</kbd> confirma e avança</div>
  </div>`;
  $('#xback').onclick = () => go('banco');
  V().querySelectorAll('.alt').forEach(b => b.onclick = ev => { if (R.done) return; if (ev.target.closest('.scis')) return; xPick(b.dataset.l); });
  V().querySelectorAll('.scis').forEach(b => b.onclick = ev => { ev.stopPropagation(); xCut(b.dataset.cut); });
  if ($('#xok')) $('#xok').onclick = xConfirm;
  if ($('#xskip')) $('#xskip').onclick = xNext;
  if ($('#xnext')) $('#xnext').onclick = xNext;
  if (R.fx) { R.fx = false; const r = V().querySelector('.alt.right'), w = V().querySelector('.alt.wrong'); if (r) r.classList.add('fx'); if (w) w.classList.add('fx'); if (R.ok && typeof spark === 'function') spark(r, 12); }
}
function xPick(L) { const R = XT.run; R.cut = R.cut.filter(c => c !== L); R.sel = L; xRender(); }
function xCut(L) { const R = XT.run; R.cut = R.cut.includes(L) ? R.cut.filter(c => c !== L) : [...R.cut, L]; if (R.sel === L && R.cut.includes(L)) R.sel = null; xRender(); }
function xConfirm() {
  const R = XT.run; if (!R.sel || R.done) return;
  const x = XT.data[R.k].by[R.queue[R.i]], ok = R.sel === 'ABCDE'[x.g];
  xRecord(R.k, x.id, R.sel, ok); R.done = true; R.ok = ok; R.fx = true; xRender();
  const c = V().querySelector('.coment'); if (c && innerWidth < 980) setTimeout(() => c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }), 120);
}
function xNext() {
  const R = XT.run;
  if (R.i + 1 >= R.queue.length) { go('banco'); return; }
  transitionView(() => { R.i++; R.sel = null; R.cut = []; R.done = false; xRender(); window.scrollTo(0, 0); });
}
document.addEventListener('keydown', e => {
  if (CUR !== 'xq' || !XT.run || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
  const R = XT.run, x = XT.data[R.k] && XT.data[R.k].by[R.queue[R.i]]; if (!x) return;
  const k = e.key.toUpperCase(), LL = 'ABCDE'.slice(0, x.alts.length);
  if (!R.done && k.length === 1 && LL.includes(k)) { e.preventDefault(); e.shiftKey ? xCut(k) : xPick(k); }
  else if (e.key === 'Enter') { e.preventDefault(); R.done ? xNext() : xConfirm(); }
});
