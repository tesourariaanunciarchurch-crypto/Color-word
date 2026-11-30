function montarIgreja(ctx) {
const CHAVE = 'fechamento-igreja-v1-' + ctx.id;
const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBr = (d) => d ? d.split('-').reverse().join('/') : '';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (s) => document.querySelector(s);

const semInf = (o) => JSON.parse(JSON.stringify(o, (k, v) => v === Infinity ? null : v));
const hoje = new Date();
let estado = { igreja: {}, tabelas: semInf(Calc.TABELAS_PADRAO), meses: {}, atual: `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}` };
let db = null, downloads = null;
const status = (t) => { $('#status').textContent = t; };

// Persistência: banco compartilhado da página (db); se indisponível, só neste navegador.
let pendente = new Set(), timer = null;
function salvar(qual) { setTimeout(() => ctx.resumo(_resumo()), 0);
  if (!db) { try { localStorage.setItem(CHAVE, JSON.stringify(semInf(estado))); } catch {} return; }
  pendente.add(qual || 'mes'); clearTimeout(timer); timer = setTimeout(gravar, 600);
}
async function gravar() {
  const itens = [...pendente]; pendente.clear(); status('Salvando…');
  try {
    for (const q of itens) {
      if (q === 'igreja') await db.doc('config/igreja').set(estado.igreja);
      else if (q === 'tabelas') await db.doc('config/tabelas').set(semInf(estado.tabelas));
      else if (q === 'tudo') { await db.doc('config/igreja').set(estado.igreja); await db.doc('config/tabelas').set(semInf(estado.tabelas)); for (const [k, m] of Object.entries(estado.meses)) await db.doc('meses/' + k).set(m); }
      else await db.doc('meses/' + estado.atual).set(mes());
    }
    status('Salvo — dados compartilhados com a tesouraria.');
  } catch (e) { status(e && e.code === 'permission_denied' ? 'Você só tem acesso de leitura.' : 'Não foi possível salvar. Tente de novo.'); }
}
async function iniciar() {
  render();
  db = ctx.db;
  downloads = ctx.downloads;
  if (!db) {
    try { const e = JSON.parse(localStorage.getItem(CHAVE)); if (e) estado = { ...e, atual: estado.atual }; } catch {}
    status('Modo local: dados salvos só neste navegador.'); render(); return;
  }
  const t = setTimeout(() => status('Demorando para carregar… verifique a conexão.'), 10000);
  db.collection('config').onSnapshot((q) => {
    clearTimeout(t);
    q.docs.forEach((d) => { if (d.id === 'igreja') estado.igreja = { ...d.data() }; if (d.id === 'tabelas') estado.tabelas = JSON.parse(JSON.stringify(d.data())); });
    status('Conectado — dados compartilhados com a tesouraria.'); renderSeLivre();
  }, () => status('Erro ao carregar dados. Recarregue a página.'));
  db.collection('meses').onSnapshot((q) => {
    q.docs.forEach((d) => { if (!(pendente.has('mes') && d.id === estado.atual)) estado.meses[d.id] = JSON.parse(JSON.stringify(d.data())); });
    renderSeLivre();
  });
}
// não redesenhar enquanto alguém digita num campo
function renderSeLivre() { const a = document.activeElement; if (a && a.matches('input:not([type=file]),textarea,select')) return; render(); }
function tabelas() {
  const t = JSON.parse(JSON.stringify(estado.tabelas)); t.irrf.forEach((f) => { if (f.ate === null) f.ate = Infinity; }); return t;
}
function mes() {
  return estado.meses[estado.atual] ||= { competencia: estado.atual, saldoInicial: sugerirSaldo(), receitas: [], despesas: [], pagamentos: [] };
}
function sugerirSaldo() {
  const [a, m] = estado.atual.split('-').map(Number);
  const ant = new Date(a, m - 2, 1); const k = `${ant.getFullYear()}-${String(ant.getMonth() + 1).padStart(2, '0')}`;
  return estado.meses[k] ? Calc.fecharMes(estado.meses[k], tabelas()).totais.saldoFinal : 0;
}

// Abas
function irPara(aba) {
  document.querySelectorAll('nav button[data-aba]').forEach((x) => x.classList.toggle('ativa', x.dataset.aba === aba));
  document.querySelectorAll('section.aba').forEach((s) => s.hidden = s.id !== 'aba-' + aba);
  $('#tituloAba').textContent = document.querySelector(`nav button[data-aba=${aba}] span`).textContent;
  render(); window.scrollTo(0, 0);
  const f = document.querySelector(`#aba-${aba} form input`); if (f && aba !== 'painel') f.focus({ preventScroll: true });
}
document.querySelectorAll('nav button[data-aba]').forEach((b) => b.onclick = () => irPara(b.dataset.aba));
document.querySelectorAll('[data-ir]').forEach((b) => b.onclick = () => irPara(b.dataset.ir));
function mudarMes(d) {
  const [a, m] = estado.atual.split('-').map(Number); const n = new Date(a, m - 1 + d, 1);
  estado.atual = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; render();
}
$('#mesAnt').onclick = () => mudarMes(-1); $('#mesProx').onclick = () => mudarMes(1);

// Dados da igreja
const camposIg = { igNome: 'nome', igCnpj: 'cnpj', igTes: 'tesoureiro' };
Object.entries(camposIg).forEach(([id, k]) => $('#' + id).oninput = (e) => { estado.igreja[k] = e.target.value; salvar('igreja'); });
$('#saldoInicial').oninput = (e) => { mes().saldoInicial = Number(e.target.value) || 0; salvar(); };
$('#competencia').onchange = (e) => { if (e.target.value) { estado.atual = e.target.value; render(); } };

// Formulários de lançamento
document.querySelectorAll('form[data-lista]').forEach((f) => f.onsubmit = (e) => {
  e.preventDefault();
  const item = Object.fromEntries(new FormData(f));
  item.valor = Number(item.valor); item.reterInss = !!item.reterInss; item.id = crypto.randomUUID?.() || String(Date.now());
  mes()[f.dataset.lista].push(item); salvar(); f.reset(); render();
});
window.remover = (lista, id) => { const m = mes(); m[lista] = m[lista].filter((x) => x.id !== id); salvar(); render(); };

function tabelaLanc(lista, cols) {
  const itens = mes()[lista];
  const tot = itens.reduce((s, x) => s + x.valor, 0);
  $('#tab-' + lista).innerHTML = `<thead><tr>${cols.map((c) => `<th class="${c.n ? 'n' : ''}">${c.t}</th>`).join('')}<th></th></tr></thead><tbody>` +
    itens.map((x) => `<tr>${cols.map((c) => `<td class="${c.n ? 'n' : ''}">${c.f ? c.f(x) : esc(x[c.k])}</td>`).join('')}<td>${lista === 'pagamentos' ? `<button class="mini" onclick="recibo('${x.id}')">Recibo</button> ` : ''}<button class="mini perigo" onclick="remover('${lista}','${x.id}')">Excluir</button></td></tr>`).join('') +
    `</tbody><tfoot><tr><th colspan="${cols.length - 1}">Total</th><th class="n">${brl(tot)}</th><th></th></tr></tfoot>`;
}

const TIPOS = { ministro: 'Ministro', clt: 'CLT', autonomo: 'Autônomo' };
function render() {
  const t = tabelas(); const m = mes();
  $('#competencia').value = estado.atual;
  Object.entries(camposIg).forEach(([id, k]) => $('#' + id).value = estado.igreja[k] || '');
  $('#saldoInicial').value = m.saldoInicial;
  $('#nomeIgreja').textContent = estado.igreja.nome || 'Igreja';
  renderPainel();
  tabelaLanc('receitas', [{ t: 'Data', f: (x) => dataBr(x.data) }, { t: 'Categoria', k: 'categoria' }, { t: 'Descrição', k: 'descricao' }, { t: 'Valor', n: 1, f: (x) => brl(x.valor) }]);
  tabelaLanc('despesas', [{ t: 'Data', f: (x) => dataBr(x.data) }, { t: 'Categoria', k: 'categoria' }, { t: 'Descrição', k: 'descricao' }, { t: 'Doc.', k: 'documento' }, { t: 'Valor', n: 1, f: (x) => brl(x.valor) }]);
  const c = (x) => Calc.calcularPagamento(x, t);
  tabelaLanc('pagamentos', [{ t: 'Nome', k: 'nome' }, { t: 'Tipo', f: (x) => TIPOS[x.tipo] }, { t: 'INSS', n: 1, f: (x) => brl(c(x).inss) }, { t: 'IRRF', n: 1, f: (x) => brl(c(x).irrf) }, { t: 'Líquido', n: 1, f: (x) => brl(c(x).liquido) }, { t: 'Bruto', n: 1, f: (x) => brl(x.valor) }]);
  $('#cfgJson').value = JSON.stringify(estado.tabelas, null, 2);
  renderRelatorio();
}

function linhasCat(obj) {
  return Object.entries(obj).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="n">${brl(v)}</td></tr>`).join('') || '<tr><td colspan="2">Sem lançamentos</td></tr>';
}
function renderRelatorio() {
  const f = Calc.fecharMes(mes(), tabelas()); const T = f.totais; const ig = estado.igreja;
  const [a, mm] = estado.atual.split('-');
  $('#relatorio').innerHTML = `
  <h2>Relatório de Fechamento — ${mm}/${a}</h2>
  <p>${esc(ig.nome || 'Igreja')} ${ig.cnpj ? '— CNPJ ' + esc(ig.cnpj) : ''}</p>
  <div class="cards">
    <div class="card">Saldo inicial<b>${brl(T.saldoInicial)}</b></div>
    <div class="card">Receitas<b class="pos">${brl(T.receitas)}</b></div>
    <div class="card">Saídas totais<b class="neg">${brl(T.saidas)}</b></div>
    <div class="card">Resultado do mês<b class="${T.resultado >= 0 ? 'pos' : 'neg'}">${brl(T.resultado)}</b></div>
    <div class="card">Saldo final<b>${brl(T.saldoFinal)}</b></div>
  </div>
  <h3>Receitas por categoria</h3><div class="tabela"><table>${linhasCat(f.receitasPorCategoria)}<tr><th>Total</th><th class="n">${brl(T.receitas)}</th></tr></table></div>
  <h3>Despesas por categoria</h3><div class="tabela"><table>${linhasCat(f.despesasPorCategoria)}<tr><th>Total</th><th class="n">${brl(T.despesas)}</th></tr></table></div>
  <h3>Folha, prebenda e autônomos</h3><div class="tabela"><table>
    <tr><th>Nome</th><th>CPF</th><th>Tipo</th><th class="n">Bruto</th><th class="n">INSS retido</th><th class="n">Base IR</th><th class="n">IRRF</th><th class="n">Líquido</th><th class="n">Encargos igreja</th></tr>
    ${f.pagamentos.map((p) => `<tr><td>${esc(p.nome)}</td><td>${esc(p.cpf)}</td><td>${TIPOS[p.tipo]}</td><td class="n">${brl(p.calc.bruto)}</td><td class="n">${brl(p.calc.inss)}</td><td class="n">${brl(p.calc.baseIr)}</td><td class="n">${brl(p.calc.irrf)}</td><td class="n">${brl(p.calc.liquido)}</td><td class="n">${brl(p.calc.patronal + p.calc.rat + p.calc.terceiros + p.calc.pis)}</td></tr>`).join('')}
    <tr><th colspan="3">Totais</th><th class="n">${brl(T.folhaBruta)}</th><th class="n">${brl(T.inssRetido)}</th><th></th><th class="n">${brl(T.irrf)}</th><th class="n">${brl(T.folhaBruta - T.inssRetido - T.irrf)}</th><th class="n">${brl(T.encargos)}</th></tr>
  </table></div>
  <h3>Tributos, guias e obrigações</h3><div class="tabela"><table>
    <tr><th>Obrigação</th><th class="n">Valor</th><th>Vencimento</th><th>Observação</th></tr>
    ${f.guias.map((g) => `<tr><td>${esc(g.nome)}</td><td class="n">${g.valor == null ? '—' : brl(g.valor)}</td><td>${dataBr(g.venc)}</td><td>${esc(g.obs)}</td></tr>`).join('')}
  </table></div>
  <p class="aviso">Igrejas são imunes a impostos sobre patrimônio, renda e serviços (CF art. 150, VI, "b"), mas não sobre contribuições previdenciárias, PIS sobre folha e retenções na fonte. Ministro de confissão religiosa: a prebenda não gera contribuição patronal (Lei 8.212/91, art. 22 §13). Datas consideram apenas fins de semana — verifique feriados. Confirme com seu contador antes de transmitir.</p>
  <div class="assin"><div>${esc(ig.tesoureiro || 'Tesoureiro(a)')}</div><div>Pastor presidente</div><div>Conselho fiscal</div></div>`;
}

// Exportações
async function baixar(nome, conteudo) {
  if (!downloads) { status('Download indisponível neste visualizador.'); return; }
  try { await downloads.save({ filename: nome, data: conteudo }); status('Arquivo ' + nome + ' gerado.'); }
  catch (e) { status(e && e.code === 'declined' ? 'Download cancelado.' : 'Não foi possível baixar o arquivo.'); }
}
$('#btnRel').onclick = () => {
  const css = document.querySelector('style').textContent;
  baixar(`relatorio-${estado.atual}.html`, `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Fechamento ${estado.atual}</title><style>${css} :root{color-scheme:light} body{background:#fff;color:#000}</style></head><body><main>${$('#relatorio').innerHTML}</main><script>print()<\/script></body></html>`);
};
$('#btnBackup').onclick = () => baixar(`backup-igreja-${estado.atual}.json`, JSON.stringify(semInf(estado), null, 2));
$('#arqBackup').onchange = async (e) => {
  try { const novo = JSON.parse(await e.target.files[0].text()); if (!novo.meses) throw 0; estado = { ...novo, atual: estado.atual }; salvar('tudo'); render(); status('Backup importado.'); }
  catch { status('Arquivo de backup inválido.'); }
};
$('#btnCsv').onclick = () => {
  const m = mes(); const t = tabelas(); const n = (v) => String(v).replace('.', ',');
  const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const L = [['Tipo', 'Data', 'Categoria', 'Descrição', 'Documento', 'Valor'].join(';')];
  m.receitas.forEach((x) => L.push(['Receita', dataBr(x.data), x.categoria, x.descricao, '', n(x.valor)].map(q).join(';')));
  m.despesas.forEach((x) => L.push(['Despesa', dataBr(x.data), x.categoria, x.descricao, x.documento, n(x.valor)].map(q).join(';')));
  L.push(''); L.push(['Nome', 'CPF', 'Tipo', 'Bruto', 'INSS', 'IRRF', 'Líquido', 'Encargos'].join(';'));
  m.pagamentos.forEach((p) => { const c = Calc.calcularPagamento(p, t); L.push([p.nome, p.cpf, TIPOS[p.tipo], n(c.bruto), n(c.inss), n(c.irrf), n(c.liquido), n(Calc.r2(c.patronal + c.rat + c.terceiros + c.pis))].map(q).join(';')); });
  L.push(''); L.push(['Obrigação', 'Valor', 'Vencimento'].join(';'));
  Calc.fecharMes(m, t).guias.forEach((g) => L.push([g.nome, g.valor == null ? '' : n(g.valor), dataBr(g.venc)].map(q).join(';')));
  baixar(`fechamento-${estado.atual}.csv`, '﻿' + L.join('\n'));
};

// Recibos (RPA / prebenda / salário)
function htmlRecibos(lista) {
  const t = tabelas(); const docs = lista.map((p) => Recibo.reciboHtml(p, Calc.calcularPagamento(p, t), estado.igreja, estado.atual));
  if (docs.length === 1) return docs[0];
  const corpo = docs.map((d) => d.split('<body>')[1].split('<script>')[0]).join('');
  return docs[0].split('<body>')[0] + '<body>' + corpo + '<script>print()<\/script></body></html>';
}
const nomeArq = (s) => String(s || 'recibo').normalize('NFD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase();
window.recibo = (id) => { const p = mes().pagamentos.find((x) => x.id === id); if (p) baixar(`recibo-${nomeArq(p.nome)}-${estado.atual}.html`, htmlRecibos([p]), 'text/html'); };
$('#btnRecibos').onclick = () => { const l = mes().pagamentos; if (l.length) baixar(`recibos-${estado.atual}.html`, htmlRecibos(l), 'text/html'); };

// Configurações
$('#btnSalvarCfg').onclick = () => {
  try { estado.tabelas = JSON.parse($('#cfgJson').value); salvar('tabelas'); render(); status('Tabelas salvas.'); } catch { status('Texto das tabelas inválido: corrija e salve de novo.'); }
};
$('#btnResetCfg').onclick = () => { estado.tabelas = semInf(Calc.TABELAS_PADRAO); salvar('tabelas'); render(); status('Tabelas padrão restauradas.'); };

iniciar();

// Painel de visão rápida
function barras(el, obj, cor) {
  const itens = Object.entries(obj).sort((a, b) => b[1] - a[1]);
  if (!itens.length) { el.innerHTML = '<p class="vazio">Nada lançado neste mês ainda.</p>'; return; }
  const max = itens[0][1] || 1, tot = itens.reduce((s, x) => s + x[1], 0) || 1;
  el.innerHTML = itens.map(([k, v]) => `<div class="barra-l"><span>${esc(k)}</span><b>${brl(v)} <small style="color:var(--mut);font-weight:500">${Math.round(v / tot * 100)}%</small></b><span class="trilho"><i style="width:${Math.max(2, v / max * 100)}%;background:${cor}"></i></span></div>`).join('');
}
function renderPainel() {
  const m = mes(); const f = Calc.fecharMes(m, tabelas()); const T = f.totais;
  $('#kSaldo').textContent = brl(T.saldoFinal);
  $('#kSaldoSub').textContent = `Saldo inicial ${brl(T.saldoInicial)} · resultado ${T.resultado >= 0 ? '+' : ''}${brl(T.resultado)}`;
  $('#kRec').textContent = brl(T.receitas); $('#kRecSub').textContent = `${m.receitas.length} lançamento${m.receitas.length === 1 ? '' : 's'}`;
  $('#kSai').textContent = brl(T.saidas);
  const imp = Calc.r2(f.guias.reduce((s, g) => s + (g.valor || 0), 0));
  $('#kImp').textContent = brl(imp); $('#kImpSub').textContent = `${m.pagamentos.length} pagamento${m.pagamentos.length === 1 ? '' : 's'} na folha`;
  const saidas = { ...f.despesasPorCategoria };
  if (T.folhaBruta) saidas['Folha e prebenda'] = T.folhaBruta;
  if (T.encargos) saidas['Encargos (INSS/PIS)'] = T.encargos;
  barras($('#pSaidas'), saidas, 'var(--out)');
  barras($('#pEntradas'), f.receitasPorCategoria, 'var(--in)');
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  $('#pGuias').innerHTML = f.guias.map((g) => {
    const [a, mm, d] = g.venc.split('-').map(Number); const dias = Math.round((new Date(a, mm - 1, d) - hoje) / 864e5);
    const tag = dias < 0 ? `<span class="tag ve">Venceu há ${-dias} d</span>` : dias <= 5 ? `<span class="tag at">${dias === 0 ? 'Vence hoje' : 'Faltam ' + dias + ' d'}</span>` : `<span class="tag ok">Em ${dias} dias</span>`;
    return `<div class="guia"><div class="dia"><b>${d}</b><small>${MESES[mm - 1]}</small></div><div class="nm">${esc(g.nome)}<small>${g.valor == null ? 'Envio de declaração' : brl(g.valor)}</small></div>${tag}</div>`;
  }).join('');
}

function _resumo() {
  const m = estado.meses[ctx.mesHoje]; if (!m) return { k: ctx.mesHoje, aPagar: 0, venc: null, lanc: 0 };
  const f = Calc.fecharMes(m, tabelas()); const gs = f.guias.filter((g) => g.valor > 0).sort((a, b) => a.venc.localeCompare(b.venc));
  return { k: ctx.mesHoje, aPagar: Calc.r2(gs.reduce((s, g) => s + g.valor, 0)), venc: gs[0]?.venc || null, lanc: m.receitas.length + m.despesas.length + m.pagamentos.length, saldo: f.totais.saldoFinal };
}
}
