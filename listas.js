/* Listas: uma sessão em destaque no topo e as listas agrupadas pelo objetivo
   (corrigir erros, revisar, avançar, marcações, graduação). Lista vazia fica recolhida. */
const LIC = {
  play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  x: '<circle cx="12" cy="12" r="8.5"/><path d="M9 9l6 6M15 9l-6 6"/>',
  bolt: '<path d="M13 3L5.5 13.5H12L11 21l7.5-10.5H12z"/>',
  trap: '<path d="M12 3l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>',
  rep: '<path d="M4 12a8 8 0 0 1 14-5.3L20 9"/><path d="M20 4v5h-5"/><path d="M20 12a8 8 0 0 1-14 5.3L4 15"/><path d="M4 20v-5h5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  ask: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.4c-.6.3-1 .8-1 1.5v.4M12 16.6v.1"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>',
  up: '<path d="M4 17l5.5-5.5 3.5 3.5L20 8"/><path d="M15 8h5v5"/>',
  mount: '<path d="M3 19l6-10 4 6 2.5-3.5L21 19z"/>',
  stack: '<rect x="4" y="5" width="16" height="4" rx="1.2"/><rect x="4" y="11" width="16" height="4" rx="1.2"/><path d="M6 19h12"/>',
  flag: '<path d="M6 21V4"/><path d="M6 5h11l-2.5 3.5L17 12H6"/>',
  pen: '<path d="M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10z"/><path d="M14 7l3 3"/>',
  cap: '<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5V16c3 2.3 8 2.3 11 0v-4.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};
const licon = k => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LIC[k]}</svg>`;
/* textos em linguagem simples; grupo e ícone de cada lista */
const LMETA = {
  erradas: { g: 'erro', i: 'x', d: 'Sua última resposta foi errada. Acertou, a questão sai da lista.' },
  certezaerrada: { g: 'erro', i: 'bolt', d: 'Você tinha certeza e errou. Costuma ser um conceito aprendido errado.' },
  armadilhas: { g: 'erro', i: 'trap', d: 'Você caiu na alternativa errada que mais gente marcou no Brasil.' },
  semelhantes: { g: 'erro', i: 'rep', d: 'Questões novas dos temas em que você errou.' },
  esquecer: { g: 'rev', i: 'clock', d: 'Você acertou há um tempo e a lembrança está enfraquecendo. Revise agora para não perder.' },
  semcerteza: { g: 'rev', i: 'ask', d: 'Você acertou, mas marcou dúvida ou chute. Revise antes que vire erro.' },
  chave: { g: 'novo', i: 'star', d: 'Quase todo o top 10% acerta estas. Errar aqui custa caro.' },
  impacto: { g: 'novo', i: 'up', d: 'Os 3 temas que mais podem subir sua nota agora.' },
  zona: { g: 'novo', i: 'target', d: 'Novas, com chance de acerto entre 45% e 70%: o ponto em que mais se aprende.' },
  dificeis: { g: 'novo', i: 'mount', d: 'Novas e difíceis para o seu nível (chance de acerto abaixo de 40%).' },
  naofeitas: { g: 'novo', i: 'stack', d: 'Todo o resto do banco, na ordem da prova.' },
  revisao: { g: 'marc', i: 'flag', d: 'As questões em que você clicou em Marcar.' },
  destaques: { g: 'marc', i: 'pen', d: 'Questões com trechos destacados ou anotações suas.' },
};
const LGROUPS = [
  { k: 'erro', t: 'Corrigir erros', d: 'O jeito mais rápido de ganhar pontos: não repetir o mesmo erro.' },
  { k: 'rev', t: 'Revisar para não esquecer', d: 'Acertos que ainda não estão firmes.' },
  { k: 'novo', t: 'Avançar com questões novas', d: 'Escolha pelo que você quer agora: as essenciais, as que mais rendem ou um desafio.' },
  { k: 'marc', t: 'Suas marcações', d: 'O que você separou para ver de novo.' },
  { k: 'grad', t: 'Graduação', d: 'Bônus para treinar mais. Não muda a nota nem o plano do dia.' },
];
const LBLK = 20;     // listas grandes abrem em blocos de 20, começando pelas mais importantes
let LSRC = 'all';   // all | en
let LOPEN = {};     // grupos com as listas vazias abertas
const minPerQ = () => {
  const L = S.events.filter(e => e.mode === 'pratica' && e.timeMs > 15000 && e.timeMs < 15 * 60000).slice(-60).map(e => e.timeMs).sort((a, b) => a - b);
  return L.length >= 8 ? L[Math.floor(L.length / 2)] / 60000 : 2.5;
};
const minTxt = m => m < 1 ? 'menos de 1 min' : m < 60 ? `≈ ${Math.round(m)} min` : `≈ ${Math.floor(m / 60)} h${Math.round(m % 60) ? ' ' + Math.round(m % 60) + ' min' : ''}`;
/* graduação: erradas na última resposta (todas as disciplinas) */
function grWrong() {
  const uid = typeof xUid === 'function' ? xUid() : 'local', pre = `lister-x:${uid}:`, out = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i); if (!key || !key.startsWith(pre)) continue;
    let p; try { p = JSON.parse(localStorage.getItem(key) || '{}'); } catch { continue; }
    for (const [id, v] of Object.entries(p)) if (!v[1]) out.push([key.slice(pre.length), id, v[2]]);
  }
  return out.sort((a, b) => b[2] - a[2]).map(([k, id]) => [k, id]);
}
async function openGrad(pairs) {
  const ks = [...new Set(pairs.map(p => p[0]))];
  toast('Abrindo as questões de graduação…');
  try { await xIndex(); for (const k of ks) await xLoad(k); } catch { toast('As questões de graduação não carregaram agora.'); return; }
  const ok = pairs.filter(([k, id]) => XT.data[k] && XT.data[k].by[id]);
  if (ok.length) xOpen(ok, 0);
}

VIEWS.listas = () => {
  const root = V(), mpq = minPerQ();
  const pick = L => L.filter(i => i.gab && (LSRC === 'all' || !i.rv));
  const lists = LISTS.filter(L => L.k !== 'proxima').map(L => { const q = pick(L.q()); return { ...L, ...LMETA[L.k], q, n: q.length, nr: q.filter(i => i.rv).length }; });
  /* sessão do dia: mesma fila do piloto automático, com a composição à mostra */
  const sess = LSRC === 'en' ? buildQueue(ITEMS.filter(i => !i.rv), 30).map(id => BYID[id]) : pick(LISTS.find(L => L.k === 'proxima').q());
  const comp = { rev: 0, err: 0, novo: 0 };
  sess.forEach(i => { const s = MODEL.st[i.id]; if (!s) comp.novo++; else if (!s.lastCorrect) comp.err++; else comp.rev++; });
  const top = topTemas(1)[0];
  const gw = grWrong();
  const gflag = Object.keys(S.marks).filter(k => k.startsWith('x:') && S.marks[k].flag).map(k => { const [, d, ...r] = k.split(':'); return [d, r.join(':')]; });
  const grad = [
    { k: 'g-flag', i: 'flag', t: 'Marcadas na graduação', d: 'As questões de graduação que você guardou para ver de novo.', n: gflag.length, run: () => openGrad(gflag) },
    { k: 'g-err', i: 'x', t: 'Erradas na graduação', d: 'Sua última resposta foi errada, em qualquer disciplina.', n: gw.length, run: () => openGrad(gw.slice(0, LBLK)) },
    ...(top ? [{ k: 'g-tema', i: 'cap', t: `Graduação de ${TEMAS[top.code]}`, d: 'Questões novas de graduação do tema que mais pode subir sua nota.', n: XT.idx && XT.idx.temas[top.code] ? Math.min(20, XT.idx.temas[top.code].c) : null, run: async () => { const q = await thenQueue({ tema: top.code }); if (q.length) xOpen(q, 0); else toast('Você já fez todas as deste tema.'); } }] : []),
  ];
  const tile = L => {
    const empty = L.n === 0, grp = L.g || 'grad';
    const meta = empty ? `<span class="lt-done">${licon('check')} Nada pendente</span>`
      : `<span class="lt-n">${L.n == null ? '' : L.n.toLocaleString('pt-BR')}</span><span class="lt-u">${L.n == null ? 'até 20 questões' : L.n === 1 ? 'questão' : 'questões'}${L.n ? (L.n > LBLK ? ` · bloco de ${LBLK}, ${minTxt(LBLK * mpq)}` : ` · ${minTxt(L.n * mpq)}`) : ''}</span>${L.nr && LSRC === 'all' ? `<span class="lt-src">${(L.n - L.nr).toLocaleString('pt-BR')} Enamed · ${L.nr.toLocaleString('pt-BR')} Revalida</span>` : ''}`;
    return `<button class="ltile g-${grp}${empty ? ' empty' : ''}" data-l="${L.k}" ${empty ? 'disabled aria-disabled="true"' : ''}>
      <span class="lt-ic">${licon(L.i)}</span>
      <span class="lt-body"><b>${esc(L.t)}</b><span class="lt-d">${L.d}</span><span class="lt-meta">${meta}</span></span>
      ${empty ? '' : `<span class="lt-go" aria-hidden="true">${L.n > LBLK ? `Praticar ${LBLK}` : 'Praticar'} →</span>`}</button>`;
  };
  const group = G => {
    const L = G.k === 'grad' ? grad : lists.filter(x => x.g === G.k);
    const full = L.filter(x => x.n !== 0), empty = L.filter(x => x.n === 0), open = LOPEN[G.k];
    return `<section class="lgroup">
      <div class="lg-h"><span class="lg-dot g-${G.k}"></span><h2>${G.t}</h2><span class="lg-d small muted">${G.d}</span></div>
      <div class="ltiles">${full.map(tile).join('')}${open ? empty.map(tile).join('') : ''}</div>
      ${empty.length ? `<button class="lg-more" data-more="${G.k}">${open ? 'Esconder as vazias' : `${empty.length === 1 ? '1 lista sem pendências' : `${empty.length} listas sem pendências`} · mostrar`}</button>` : ''}
      ${!full.length && !open ? `<div class="lg-empty">${licon('check')} Nada pendente aqui. Bom sinal.</div>` : ''}
    </section>`;
  };
  const tot = sess.length, parts = [['rev', 'revisões', comp.rev], ['err', 'para corrigir', comp.err], ['novo', 'novas', comp.novo]].filter(p => p[2]);
  root.innerHTML = `<h1>Listas de estudo</h1>
  <div class="lhero${tot ? '' : ' done'}">
    <div class="lh-main">
      <span class="lh-lab">Sessão recomendada</span>
      <h2>${tot ? `${tot} questões escolhidas para você` : 'Tudo em dia por agora'}</h2>
      <p class="small muted">${tot ? 'Revisões que venceram, erros para corrigir e questões novas no seu nível, na ordem que mais rende.' : 'Sem revisões vencidas nem erros pendentes. Escolha uma lista abaixo para avançar.'}</p>
      ${tot ? `<div class="lh-bar" role="img" aria-label="${parts.map(p => `${p[2]} ${p[1]}`).join(', ')}">${parts.map(p => `<i class="p-${p[0]}" style="flex:${p[2]}"></i>`).join('')}</div>
      <div class="lh-leg">${parts.map(p => `<span><i class="p-${p[0]}"></i>${p[2]} ${p[1]}</span>`).join('')}</div>` : ''}
    </div>
    ${tot ? `<div class="lh-side"><span class="lh-time">${minTxt(tot * mpq)}</span><button class="btn primary lh-go" id="lhgo">${licon('play')} Começar</button></div>` : ''}
  </div>
  <div class="row lbar"><span class="small muted">As listas se refazem a cada resposta.</span><span class="spacer"></span>
    <div class="pill-toggle lsrc" role="tablist" aria-label="Quais questões"><button data-s="all" class="${LSRC === 'all' ? 'on' : ''}">Enamed e Revalida</button><button data-s="en" class="${LSRC === 'en' ? 'on' : ''}">Só Enamed</button></div></div>
  ${LGROUPS.map(group).join('')}`;
  slidePills(root);
  const all = [...lists, ...grad];
  root.querySelectorAll('.ltile:not(.empty)').forEach(b => b.onclick = () => {
    const L = all.find(x => x.k === b.dataset.l); if (!L) return;
    if (L.run) return L.run();
    const ids = L.q.slice(0, LBLK).map(i => i.id); if (ids.length) openPractice(ids, ids[0]);
  });
  const go = root.querySelector('#lhgo'); if (go) go.onclick = () => { const ids = sess.map(i => i.id); openPractice(ids, ids[0]); };
  root.querySelectorAll('[data-more]').forEach(b => b.onclick = () => { LOPEN[b.dataset.more] = !LOPEN[b.dataset.more]; VIEWS.listas(); });
  root.querySelectorAll('.lsrc button').forEach(b => b.onclick = () => { if (LSRC === b.dataset.s) return; LSRC = b.dataset.s; VIEWS.listas(); });
  if (!XT.idx) xIndex().then(() => { if (CUR === 'questoes' && HUBTAB.questoes === 'listas') VIEWS.listas(); }).catch(() => {});
};
