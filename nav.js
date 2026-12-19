/* Telas com abas. Carregado por último: junta subtelas que já existem em VIEWS.
   Questões = Banco · Listas · Por tempo | Estatísticas = Desempenho · Por tema · Top 10% | Ranking = Ranking · Conquistas */
const HUBS = {
  questoes: { t: 'Questões', tabs: [['banco', 'Banco'], ['listas', 'Listas'], ['estudar', 'Por tempo']] },
  estat: { t: 'Estatísticas', tabs: [['painel', 'Desempenho'], ['temas', 'Por tema'], ['top', 'Top 10%']] },
  ranking: { t: 'Ranking', tabs: [['rank', 'Ranking'], ['conquistas', 'Conquistas']] },
};
const SUBV = { rank: VIEWS.ranking };
const HUBTAB = {};
for (const [h, H] of Object.entries(HUBS)) {
  HUBTAB[h] = H.tabs[0][0];
  for (const [k] of H.tabs) {
    if (k !== 'rank') SUBV[k] = VIEWS[k];
    VALIAS[k] = [h, k];
    if (k !== h) VIEWS[k] = () => hubRender(h, k);   // chamadas antigas (VIEWS.temas() etc.) redesenham dentro da tela
  }
  VIEWS[h] = tab => hubRender(h, tab);
}
let HUBROOT = null; // corpo da aba atual (as subtelas assíncronas usam isto depois de um await)
function hubRender(h, tab) {
  const H = HUBS[h];
  if (tab && H.tabs.some(t => t[0] === tab)) HUBTAB[h] = tab;
  const cur = HUBTAB[h];
  const host = VROOT || $('#view');
  host.innerHTML = `<h1>${H.t}</h1>
  <div class="pill-toggle hubtabs" role="tablist" aria-label="${H.t}">${H.tabs.map(([k, l]) => `<button role="tab" data-t="${k}" aria-selected="${k === cur}" class="${k === cur ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div class="hubbody" id="hubBody"></div>`;
  slidePills(host);
  host.querySelectorAll('.hubtabs button').forEach(b => b.onclick = () => { if (b.dataset.t === HUBTAB[h]) return; hubRender(h, b.dataset.t); window.scrollTo(0, 0); setMTitle(h); });
  const body = host.querySelector('#hubBody');
  HUBROOT = body; VROOT = body;
  try { SUBV[cur](); } finally { VROOT = null; }
  const h1 = body.querySelector('h1'); if (h1) h1.remove();
  runCounts(body); slidePills(body);
}
/* o marcador da aba ativa acompanha mudanças de tamanho do menu (celular → computador, fontes, grupos) */
if (window.ResizeObserver) { let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => moveNavInd(), 60); }).observe($('#nav')); }
