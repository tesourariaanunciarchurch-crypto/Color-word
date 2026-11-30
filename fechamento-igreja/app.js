const CHAVE = 'fechamento-igreja-v1';
const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBr = (d) => d ? d.split('-').reverse().join('/') : '';
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const $ = (s) => document.querySelector(s);

let estado = carregar();
function carregar() {
  try { const e = JSON.parse(localStorage.getItem(CHAVE)); if (e) return e; } catch {}
  const hoje = new Date();
  return { igreja: {}, tabelas: Calc.TABELAS_PADRAO, meses: {}, atual: `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}` };
}
function salvar() { try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch {} }
function tabelas() {
  const t = estado.tabelas; t.irrf.forEach((f) => { if (f.ate === null) f.ate = Infinity; }); return t;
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
document.querySelectorAll('nav button').forEach((b) => b.onclick = () => {
  document.querySelectorAll('nav button').forEach((x) => x.classList.toggle('ativa', x === b));
  document.querySelectorAll('.aba').forEach((s) => s.hidden = s.id !== 'aba-' + b.dataset.aba);
  render();
});

// Dados da igreja
const camposIg = { igNome: 'nome', igCnpj: 'cnpj', igTes: 'tesoureiro' };
Object.entries(camposIg).forEach(([id, k]) => $('#' + id).oninput = (e) => { estado.igreja[k] = e.target.value; salvar(); });
$('#saldoInicial').oninput = (e) => { mes().saldoInicial = Number(e.target.value) || 0; salvar(); };
$('#competencia').onchange = (e) => { if (e.target.value) { estado.atual = e.target.value; salvar(); render(); } };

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
    itens.map((x) => `<tr>${cols.map((c) => `<td class="${c.n ? 'n' : ''}">${c.f ? c.f(x) : esc(x[c.k])}</td>`).join('')}<td>${lista === 'pagamentos' ? `<button onclick="recibo('${x.id}')">Recibo</button> ` : ''}<button onclick="remover('${lista}','${x.id}')">Excluir</button></td></tr>`).join('') +
    `</tbody><tfoot><tr><th colspan="${cols.length - 1}">Total</th><th class="n">${brl(tot)}</th><th></th></tr></tfoot>`;
}

const TIPOS = { ministro: 'Ministro', clt: 'CLT', autonomo: 'Autônomo' };
function render() {
  const t = tabelas(); const m = mes();
  $('#competencia').value = estado.atual;
  Object.entries(camposIg).forEach(([id, k]) => $('#' + id).value = estado.igreja[k] || '');
  $('#saldoInicial').value = m.saldoInicial;
  tabelaLanc('receitas', [{ t: 'Data', f: (x) => dataBr(x.data) }, { t: 'Categoria', k: 'categoria' }, { t: 'Descrição', k: 'descricao' }, { t: 'Valor', n: 1, f: (x) => brl(x.valor) }]);
  tabelaLanc('despesas', [{ t: 'Data', f: (x) => dataBr(x.data) }, { t: 'Categoria', k: 'categoria' }, { t: 'Descrição', k: 'descricao' }, { t: 'Doc.', k: 'documento' }, { t: 'Valor', n: 1, f: (x) => brl(x.valor) }]);
  const c = (x) => Calc.calcularPagamento(x, t);
  tabelaLanc('pagamentos', [{ t: 'Nome', k: 'nome' }, { t: 'Tipo', f: (x) => TIPOS[x.tipo] }, { t: 'INSS', n: 1, f: (x) => brl(c(x).inss) }, { t: 'IRRF', n: 1, f: (x) => brl(c(x).irrf) }, { t: 'Líquido', n: 1, f: (x) => brl(c(x).liquido) }, { t: 'Bruto', n: 1, f: (x) => brl(x.valor) }]);
  $('#cfgJson').value = JSON.stringify(t, (k, v) => v === Infinity ? null : v, 2);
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
function baixar(nome, conteudo, tipo) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo })); a.download = nome; a.click();
}
$('#btnBackup').onclick = () => baixar(`backup-igreja-${estado.atual}.json`, JSON.stringify(estado, (k, v) => v === Infinity ? null : v, 2), 'application/json');
$('#arqBackup').onchange = async (e) => {
  try { const novo = JSON.parse(await e.target.files[0].text()); if (!novo.meses) throw 0; estado = novo; salvar(); render(); alert('Backup importado.'); }
  catch { alert('Arquivo de backup inválido.'); }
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
  baixar(`fechamento-${estado.atual}.csv`, '﻿' + L.join('\n'), 'text/csv');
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
  try { estado.tabelas = JSON.parse($('#cfgJson').value); salvar(); render(); alert('Tabelas salvas.'); } catch { alert('JSON inválido.'); }
};
$('#btnResetCfg').onclick = () => { if (confirm('Restaurar tabelas padrão?')) { estado.tabelas = JSON.parse(JSON.stringify(Calc.TABELAS_PADRAO, (k, v) => v === Infinity ? null : v)); salvar(); render(); } };

render();
