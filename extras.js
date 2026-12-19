/* Questões extras: banco à parte, carregado por disciplina só quando o aluno abre.
   Não entra na nota TRI, no plano do dia, nas estatísticas, nas conquistas nem no ranking.
   Progresso: localStorage (por conta) + Firestore em users/{uid}/extras/{disciplina}. */
const XV = '202612191830';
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
    const D = { k, subs: j.subs, q: j.q.map(a => ({ id: a[0], s: a[1], lv: a[2], stem: a[3], alts: a[4], g: a[5], com: a[6], img: a[7] || null, tg: a[8] || null })) };
    D.by = Object.fromEntries(D.q.map(x => [x.id, x]));
    XT.data[k] = D;
  }
  await xProgLoad(k);
  /* respostas antigas sem o tema: completa a partir da questão (conquista Três fontes) */
  const p = xProg(k), D = XT.data[k]; let fix = false;
  for (const [id, v] of Object.entries(p)) if (!v[4] && D.by[id] && D.by[id].tg) { v[4] = D.by[id].tg; fix = true; }
  if (fix) xSaveLocal(k);
  return XT.data[k];
}

/* progresso: { id: [alternativa, acertou 1/0, hora, tentativas] } */
function xProg(k) {
  const K = xKey(k);
  if (!XT.prog[K]) { try { XT.prog[K] = JSON.parse(localStorage.getItem('lister-x:' + K) || '{}'); } catch { XT.prog[K] = {}; } }
  return XT.prog[K];
}
function xSaveLocal(k) { XT.ver = (XT.ver || 0) + 1; try { localStorage.setItem('lister-x:' + xKey(k), JSON.stringify(xProg(k))); } catch (e) { console.warn('[extras]', e); } }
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
  const x = XT.data[k] && XT.data[k].by[id];
  const v = p[id] = [L, ok ? 1 : 0, Date.now(), (old ? old[3] || 1 : 0) + 1, (x && x.tg) || 0];
  xSaveLocal(k);
  if (typeof gameCheck === 'function') { clearTimeout(XT.gcT); XT.gcT = setTimeout(() => gameCheck(), 80); }
  if (xCloud()) SYNC.fb.fs.setDoc(xRef(k), { [id]: v }, { merge: true }).catch(e => console.warn('[extras]', e));
}

/* texto: parágrafos, quebras de linha e **negrito** */
function xText(t) {
  return String(t || '').split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>')}</p>`).join('');
}
/* enunciado em parágrafos de texto puro (o marca-texto conta caracteres sobre este texto) */
const xParas = x => x._p || (x._p = x.stem.replace(/\*\*/g, '').split(/\n{2,}/).map(p => p.trim()).filter(Boolean));
const xFirst = x => x.stem.replace(/\*\*/g, '').replace(/\s+/g, ' ').slice(0, 140);
const xLow = x => x._low || (x._low = (x.stem + ' ' + x.alts.join(' ')).toLowerCase());

/* ---------- resolver ---------- */
/* queue: [[disciplina, id], ...] — pode misturar disciplinas */
function xOpen(queue, start = 0, back = 'questoes') {
  if (!queue.length) return;
  XT.run = { queue, i: Math.max(0, start), sel: null, cut: [], done: false, back };
  go('xq');
}
MTITLE.xq = 'Questão de graduação';
VIEWS.xq = () => {
  const R = XT.run; if (!R || !R.queue.length || !XT.data[R.queue[R.i][0]]) { go('questoes'); return; }
  document.querySelectorAll('[data-go="questoes"]').forEach(b => b.classList.add('on'));
  xRender();
};
function xRender() {
  const R = XT.run, [k, xid] = R.queue[R.i], D = XT.data[k], x = D.by[xid], s = xProg(k)[x.id];
  const dn = (XT.idx.disc.find(d => d.k === k) || {}).n || '';
  const LL = 'ABCDE'.slice(0, x.alts.length), G = LL[x.g];
  const mid = `x:${k}:${x.id}`, hl = getMark(mid).hl || {}, paras = xParas(x);
  V().innerHTML = `
  <div class="row qbar" style="margin-bottom:10px"><button class="btn ghost" id="xback">← Voltar</button><span class="faint small">Questão ${(R.i + 1).toLocaleString('pt-BR')} de ${R.queue.length.toLocaleString('pt-BR')}</span><span class="spacer"></span><span class="tiny faint xnote">Graduação · não conta para a nota</span><button class="btn ghost" id="xflag" title="Guardar em Suas marcações" aria-pressed="${!!getMark(mid).flag}">${getMark(mid).flag ? '⚑<span class="fl-t"> Marcada para revisar</span>' : '⚐<span class="fl-t"> Marcar para revisar</span>'}</button></div>
  <div class="card xq" style="padding:18px 26px 22px">
    <div class="qhead"><span class="chip srcgr">Graduação</span><span class="chip">${esc(dn)} · ${esc(D.subs[x.s])}</span>${x.tg ? `<span class="chip">${esc(TEMAS[x.tg])}</span>` : ''}${x.lv >= 0 ? `<span class="chip">${XLV[x.lv]}</span>` : ''}${s ? `<span class="chip">${s[3] || 1}× respondida</span>` : ''}</div>
    ${toolsBarHTML(false, mid)}
    <div class="stem">${paras.map((p, i) => `<p class="hlz" data-w="p${i}">${hlRender(p, hl['p' + i])}</p>`).join('')}${x.img ? `<a href="img/extras/${x.img}" target="_blank" rel="noopener" title="Abrir a imagem em tamanho real"><img src="img/extras/${x.img}" alt="Imagem da questão"></a>` : ''}</div>
    <div class="alts">${[...LL].map((L, i) => {
      const cut = R.cut.includes(L) && !(R.done && L === G); let cls = cut ? 'cut' : '';
      if (R.done) { if (L === G) cls += ' right'; else if (L === R.sel) cls += ' wrong'; } else if (L === R.sel) cls += ' sel';
      const scis = R.done ? '' : `<button class="scis" data-cut="${L}" title="${cut ? 'Desfazer corte' : 'Cortar alternativa'} (Shift + ${L})">${cut ? '↺' : '✂'}</button>`;
      return `<div class="alt ${cls}" data-l="${L}" role="button" tabindex="0"><span class="L">${L}</span><span class="at hlz" data-w="a${L}">${hlRender(x.alts[i], hl['a' + L])}</span>${scis}</div>`;
    }).join('')}</div>
    ${R.done ? `<section class="coment" aria-label="Comentário"><div class="coment-h"><span class="coment-lab">Comentário</span><span class="coment-tag">${R.sel && R.sel !== G ? `Gabarito ${G} · você marcou ${R.sel}` : `Gabarito ${G}`}</span></div>${x.com ? xText(x.com) : '<p class="faint">Esta questão não tem comentário.</p>'}</section>` : ''}
    <div class="row" style="margin-top:14px">${!R.done ? `<button class="btn primary" id="xok" ${R.sel ? '' : 'disabled'}>Confirmar resposta</button><button class="btn ghost" id="xskip">Pular</button>`
      : `<button class="btn primary" id="xnext">${R.i + 1 < R.queue.length ? 'Próxima questão →' : 'Fim da sessão'}</button>`}</div>
    ${R.done && x.tg && typeof temaLinksHTML === 'function' ? temaLinksHTML(x.tg, 'gr') : ''}
    <div class="tiny faint xkeys" style="margin-top:10px">Atalhos: <kbd>A</kbd>–<kbd>${LL.slice(-1)}</kbd> escolhe · <kbd>Shift</kbd>+letra corta · <kbd>Enter</kbd> confirma e avança · <kbd>H</kbd> marca o trecho selecionado</div>
  </div>`;
  $('#xback').onclick = () => go(R.back || 'questoes');
  $('#xflag').onclick = async () => { const on = !getMark(mid).flag; await saveMark(mid, { flag: on }); toast(on ? 'Guardada em Suas marcações' : 'Tirada de Suas marcações'); xRender(); };
  if (typeof bindTemaLinks === 'function') bindTemaLinks(V());
  V().querySelectorAll('.alt').forEach(b => b.onclick = ev => { if (R.done || ev.target.closest('.scis') || !getSelection().isCollapsed || hlJust()) return; xPick(b.dataset.l); });
  bindQuestionTools(mid, xRender, null, true, w => w[0] === 'p' ? paras[+w.slice(1)] : x.alts['ABCDE'.indexOf(w.slice(1))]);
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
  const [k, xid] = R.queue[R.i], x = XT.data[k].by[xid], ok = R.sel === 'ABCDE'[x.g];
  xRecord(k, x.id, R.sel, ok); R.done = true; R.ok = ok; R.fx = true; xRender();
  const c = V().querySelector('.coment'); if (c && innerWidth < 980) setTimeout(() => c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'nearest' }), 120);
}
function xNext() {
  const R = XT.run;
  if (R.i + 1 >= R.queue.length) { go(R.back || 'questoes'); return; }
  transitionView(() => { R.i++; R.sel = null; R.cut = []; R.done = false; xRender(); window.scrollTo(0, 0); });
}
document.addEventListener('keydown', e => {
  if (CUR !== 'xq' || !XT.run || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
  const R = XT.run, q = R.queue[R.i], x = q && XT.data[q[0]] && XT.data[q[0]].by[q[1]]; if (!x) return;
  const k = e.key.toUpperCase(), LL = 'ABCDE'.slice(0, x.alts.length);
  if (!R.done && k.length === 1 && LL.includes(k)) { e.preventDefault(); e.shiftKey ? xCut(k) : xPick(k); }
  else if (e.key === 'Enter') { e.preventDefault(); R.done ? xNext() : xConfirm(); }
});
