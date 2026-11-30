function montarPF(ctx) {
const CHAVE = 'imposto-pf-v1-' + ctx.id;
const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBr = (d) => d ? d.split('-').reverse().join('/') : '';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (s) => document.querySelector(s);
const semInf = (o) => JSON.parse(JSON.stringify(o, (k, v) => v === Infinity ? null : v));
const clone = (o) => JSON.parse(JSON.stringify(o));
const hoje = new Date();

let estado = {
  perfil: {}, tabelas: { ir: semInf(Calc.TABELAS_PADRAO), pf: clone(CalcPF.TABELAS_PF) },
  meses: {}, anos: {}, atual: `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`,
};
let db = null, downloads = null;
const status = (t) => { $('#status').textContent = t; };
const ano = () => estado.atual.slice(0, 4);

function tabIR() { const t = clone(estado.tabelas.ir); t.irrf.forEach((f) => { if (f.ate === null) f.ate = Infinity; }); return t; }
function tabPF() { return estado.tabelas.pf; }
function mes(k = estado.atual) {
  return estado.meses[k] ||= { competencia: k, rendimentosPF: [], rendimentosPJ: [], despesas: [], planoInss: 'normal', pensaoPaga: 0 };
}
function anoDoc() { return estado.anos[ano()] ||= { deducoesAnuais: [] }; }

// Mês com INSS pago e dependentes preenchidos para o cálculo
function mesCalc(k) {
  const m = mes(k); const inss = m.planoInss === 'nenhum' ? { valor: 0, base: 0, codigo: '-', retidoPJ: 0 } : CalcPF.inssIndividual(m, tabPF());
  const dados = { ...m, inssPago: inss.valor, dependentes: Number(estado.perfil.dependentes) || 0 };
  const cl = CalcPF.carneLeao(dados, tabIR());
  return { m: dados, inss, cl, guias: CalcPF.vencimentosPF(k, cl, inss) };
}
function previa() {
  const meses = {};
  Object.keys(estado.meses).filter((k) => k.startsWith(ano())).forEach((k) => meses[k] = mesCalc(k).m);
  const t = clone(tabPF()); return CalcPF.previaAnual({ meses, deducoesAnuais: anoDoc().deducoesAnuais, dependentes: estado.perfil.dependentes }, tabIR(), t);
}

// Persistência
let pendente = new Set(), timer = null;
function salvar(qual = 'mes') { setTimeout(() => ctx.resumo(_resumo()), 0);
  if (!db) { try { localStorage.setItem(CHAVE, JSON.stringify(semInf(estado))); } catch {} return; }
  pendente.add(qual === 'mes' ? 'mes:' + estado.atual : qual === 'ano' ? 'ano:' + ano() : qual);
  clearTimeout(timer); timer = setTimeout(gravar, 600);
}
async function gravar() {
  const itens = [...pendente]; pendente.clear(); status('Salvando…');
  try {
    for (const q of itens) {
      if (q === 'perfil') await db.doc('config/perfil').set(estado.perfil);
      else if (q === 'tabelas') await db.doc('config/tabelas').set(semInf(estado.tabelas));
      else if (q.startsWith('mes:')) await db.doc('meses/' + q.slice(4)).set(mes(q.slice(4)));
      else if (q.startsWith('ano:')) await db.doc('anos/' + q.slice(4)).set(estado.anos[q.slice(4)]);
      else if (q === 'tudo') {
        await db.doc('config/perfil').set(estado.perfil); await db.doc('config/tabelas').set(semInf(estado.tabelas));
        for (const [k, m] of Object.entries(estado.meses)) await db.doc('meses/' + k).set(m);
        for (const [k, a] of Object.entries(estado.anos)) await db.doc('anos/' + k).set(a);
      }
    }
    status('Salvo');
  } catch (e) { status(e && e.code === 'permission_denied' ? 'Somente leitura' : 'Erro ao salvar — tente de novo'); }
}
async function iniciar() {
  render();
  db = ctx.db;
  downloads = ctx.downloads;
  if (!db) {
    try { const e = JSON.parse(localStorage.getItem(CHAVE)); if (e) estado = { ...estado, ...e, atual: estado.atual }; } catch {}
    status('Modo local: salvo só neste navegador'); render(); return;
  }
  const t = setTimeout(() => status('Demorando para carregar…'), 10000);
  db.collection('config').onSnapshot((q) => {
    clearTimeout(t);
    q.docs.forEach((d) => { if (d.id === 'perfil') estado.perfil = clone(d.data()); if (d.id === 'tabelas') estado.tabelas = clone(d.data()); });
    status('Salvo na nuvem'); renderSeLivre();
  }, () => status('Erro ao carregar — recarregue'));
  db.collection('meses').onSnapshot((q) => { q.docs.forEach((d) => { if (!pendente.has('mes:' + d.id)) estado.meses[d.id] = clone(d.data()); }); renderSeLivre(); });
  db.collection('anos').onSnapshot((q) => { q.docs.forEach((d) => { if (!pendente.has('ano:' + d.id)) estado.anos[d.id] = clone(d.data()); }); renderSeLivre(); });
}
function renderSeLivre() { const a = document.activeElement; if (a && a.matches('input:not([type=file]),textarea,select')) return; render(); }

// Navegação
function irPara(aba) {
  document.querySelectorAll('nav button[data-aba]').forEach((x) => x.classList.toggle('ativa', x.dataset.aba === aba));
  document.querySelectorAll('section.aba').forEach((s) => s.hidden = s.id !== 'aba-' + aba);
  $('#tituloAba').textContent = document.querySelector(`nav button[data-aba=${aba}] span`).textContent;
  render(); window.scrollTo(0, 0);
  const f = document.querySelector(`#aba-${aba} form input`); if (f && aba !== 'painel') f.focus({ preventScroll: true });
}
document.querySelectorAll('nav button[data-aba]').forEach((b) => b.onclick = () => irPara(b.dataset.aba));
document.querySelectorAll('[data-ir]').forEach((b) => b.onclick = () => irPara(b.dataset.ir));
function mudarMes(d) { const [a, m] = estado.atual.split('-').map(Number); const n = new Date(a, m - 1 + d, 1); estado.atual = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; render(); }
$('#mesAnt').onclick = () => mudarMes(-1); $('#mesProx').onclick = () => mudarMes(1);
$('#competencia').onchange = (e) => { if (e.target.value) { estado.atual = e.target.value; render(); } };

// Campos
const camposPerfil = { pfNome: 'nome', pfCpf: 'cpf', pfDep: 'dependentes' };
Object.entries(camposPerfil).forEach(([id, k]) => $('#' + id).oninput = (e) => { estado.perfil[k] = k === 'dependentes' ? Number(e.target.value) || 0 : e.target.value; salvar('perfil'); });
$('#planoInss').onchange = (e) => { mes().planoInss = e.target.value; salvar(); render(); };
$('#pensaoPaga').oninput = (e) => { mes().pensaoPaga = Number(e.target.value) || 0; salvar(); };
$('#pensaoPaga').onchange = () => render();

// Lançamentos
document.querySelectorAll('form[data-lista]').forEach((f) => f.onsubmit = (e) => {
  e.preventDefault();
  const item = Object.fromEntries(new FormData(f));
  ['valor', 'inss', 'irrf'].forEach((k) => { if (k in item) item[k] = Number(item[k]) || 0; });
  if (f.querySelector('[name=trabalho]')) item.trabalho = !!item.trabalho;
  if (f.querySelector('[name=dedutivel]')) item.dedutivel = !!item.dedutivel;
  item.id = crypto.randomUUID?.() || String(Date.now());
  const anual = f.dataset.lista === 'deducoesAnuais';
  (anual ? anoDoc() : mes())[f.dataset.lista].push(item); salvar(anual ? 'ano' : 'mes');
  f.reset(); render(); f.querySelector('input').focus();
});
window.remover = (lista, id) => {
  const anual = lista === 'deducoesAnuais'; const alvo = anual ? anoDoc() : mes();
  alvo[lista] = alvo[lista].filter((x) => x.id !== id); salvar(anual ? 'ano' : 'mes'); render();
};

function tabela(lista, cols, alvo) {
  const itens = alvo[lista] || []; const tot = itens.reduce((s, x) => s + (Number(x.valor) || 0), 0);
  $('#tab-' + lista).innerHTML = `<thead><tr>${cols.map((c) => `<th class="${c.n ? 'n' : ''}">${c.t}</th>`).join('')}<th></th></tr></thead><tbody>` +
    (itens.length ? itens.map((x) => `<tr>${cols.map((c) => `<td class="${c.n ? 'n' : ''}">${c.f ? c.f(x) : esc(x[c.k])}</td>`).join('')}<td><button class="mini perigo" onclick="remover('${lista}','${x.id}')">Excluir</button></td></tr>`).join('')
      : `<tr><td colspan="${cols.length + 1}" class="vazio">Nenhum lançamento ainda.</td></tr>`) +
    `</tbody><tfoot><tr><th colspan="${cols.length - 1}">Total</th><th class="n">${brl(tot)}</th><th></th></tr></tfoot>`;
}
const TIPOS_DED = { saude: 'Saúde', educacao: 'Educação', pgbl: 'PGBL', pensao: 'Pensão judicial' };
const sim = (b) => b ? 'Sim' : 'Não';

function render() {
  const m = mes();
  $('#competencia').value = estado.atual;
  Object.entries(camposPerfil).forEach(([id, k]) => $('#' + id).value = estado.perfil[k] ?? '');
  $('#nomePessoa').textContent = estado.perfil.nome || 'Pessoa física';
  $('#planoInss').value = m.planoInss || 'normal'; $('#pensaoPaga').value = m.pensaoPaga || '';
  tabela('rendimentosPF', [{ t: 'Data', f: (x) => dataBr(x.data) }, { t: 'Tipo', k: 'categoria' }, { t: 'Pagador', k: 'descricao' }, { t: 'Trabalho', f: (x) => sim(x.trabalho) }, { t: 'Valor', n: 1, f: (x) => brl(x.valor) }], m);
  tabela('rendimentosPJ', [{ t: 'Fonte', k: 'descricao' }, { t: 'CNPJ', k: 'cnpj' }, { t: 'INSS retido', n: 1, f: (x) => brl(x.inss) }, { t: 'IRRF retido', n: 1, f: (x) => brl(x.irrf) }, { t: 'Bruto', n: 1, f: (x) => brl(x.valor) }], m);
  tabela('despesas', [{ t: 'Data', f: (x) => dataBr(x.data) }, { t: 'Categoria', k: 'categoria' }, { t: 'Descrição', k: 'descricao' }, { t: 'Dedutível', f: (x) => sim(x.dedutivel) }, { t: 'Valor', n: 1, f: (x) => brl(x.valor) }], m);
  tabela('deducoesAnuais', [{ t: 'Tipo', f: (x) => TIPOS_DED[x.tipo] }, { t: 'Beneficiário', k: 'beneficiario' }, { t: 'Descrição', k: 'descricao' }, { t: 'Valor', n: 1, f: (x) => brl(x.valor) }], anoDoc());
  $('#cfgJson').value = JSON.stringify(estado.tabelas, null, 2);
  renderPainel(); renderMensal(); renderAnual();
}

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function guiasHtml(guias) {
  if (!guias.length) return '<p class="vazio">Nenhuma guia a pagar neste mês.</p>';
  const h = new Date(); h.setHours(0, 0, 0, 0);
  return guias.map((g) => {
    if (!g.venc) return `<div class="guia"><div class="dia"><b>—</b><small>prox.</small></div><div class="nm">${esc(g.nome)}<small>${brl(g.valor)} · ${esc(g.obs)}</small></div><span class="tag at">Acumula</span></div>`;
    const [a, mm, d] = g.venc.split('-').map(Number); const dias = Math.round((new Date(a, mm - 1, d) - h) / 864e5);
    const tag = dias < 0 ? `<span class="tag ve">Venceu há ${-dias} d</span>` : dias <= 5 ? `<span class="tag at">${dias === 0 ? 'Vence hoje' : 'Faltam ' + dias + ' d'}</span>` : `<span class="tag ok">Em ${dias} dias</span>`;
    return `<div class="guia"><div class="dia"><b>${d}</b><small>${MESES[mm - 1]}</small></div><div class="nm">${esc(g.nome)}<small>${brl(g.valor)}</small></div>${tag}</div>`;
  }).join('');
}

function renderPainel() {
  const r = mesCalc(estado.atual); const p = previa();
  const pagar = Calc.r2(r.guias.filter((g) => g.venc).reduce((s, g) => s + g.valor, 0));
  const rendPJ = (r.m.rendimentosPJ || []).reduce((s, x) => s + x.valor, 0);
  $('#kPagar').textContent = brl(pagar);
  $('#kPagarSub').textContent = `Carnê-Leão ${brl(r.cl.darf)} · INSS ${brl(r.inss.valor)}`;
  $('#kRend').textContent = brl(r.cl.rendimentos + rendPJ);
  $('#kRendSub').textContent = `PF ${brl(r.cl.rendimentos)} · PJ ${brl(rendPJ)}`;
  $('#kCarne').textContent = brl(r.cl.imposto);
  $('#kCarneSub').textContent = r.cl.rendimentos ? `Base ${brl(r.cl.base)} · ${r.cl.usaSimplificado ? 'desconto simplificado' : 'deduções legais'}` : 'Sem rendimentos de PF';
  $('#kAnoRot').textContent = p.saldo > 0 ? `IR ${ano()}: a pagar` : `IR ${ano()}: a restituir`;
  $('#kAno').textContent = brl(Math.abs(p.saldo));
  $('#kAno').className = 'val ' + (p.saldo > 0 ? 'neg' : 'pos');
  $('#kAnoSub').textContent = `Estimativa no modelo ${p.melhor}`;
  $('#pGuias').innerHTML = guiasHtml(r.guias);
  const porMes = {};
  for (let i = 1; i <= 12; i++) {
    const k = `${ano()}-${String(i).padStart(2, '0')}`; if (!estado.meses[k]) continue;
    const x = mesCalc(k); const v = x.cl.rendimentos + (x.m.rendimentosPJ || []).reduce((s, y) => s + y.valor, 0);
    if (v) porMes[MESES[i - 1] + '/' + ano()] = v;
  }
  const it = Object.entries(porMes); const max = Math.max(1, ...it.map((x) => x[1]));
  $('#pAno').innerHTML = it.length ? it.map(([k, v]) => `<div class="barra-l"><span>${k}</span><b>${brl(v)}</b><span class="trilho"><i style="width:${Math.max(2, v / max * 100)}%;background:var(--in)"></i></span></div>`).join('') : '<p class="vazio">Nenhum rendimento lançado neste ano.</p>';
}

function linhas(pares) { return pares.map(([k, v, cls]) => `<tr${cls ? ` class="${cls}"` : ''}><td>${k}</td><td class="n">${v}</td></tr>`).join(''); }
function renderMensal() {
  const r = mesCalc(estado.atual); const cl = r.cl; const [a, mm] = estado.atual.split('-');
  const t = tabIR();
  $('#relatorio').innerHTML = `
  <h2>Resumo ${mm}/${a}${estado.perfil.nome ? ' — ' + esc(estado.perfil.nome) : ''}</h2>
  <div class="duas">
    <div class="card"><h3>Carnê-Leão</h3><div class="tabela"><table>${linhas([
      ['Rendimentos de PF / exterior', brl(cl.rendimentos)],
      ['Livro-caixa dedutível', brl(cl.livroCaixa)],
      ['INSS pago (GPS)', brl(r.inss.valor)],
      ['Pensão alimentícia paga', brl(r.m.pensaoPaga)],
      [`Dependentes (${r.m.dependentes} × ${brl(t.deducaoDependente)})`, brl(r.m.dependentes * t.deducaoDependente)],
      ['Total de deduções legais', brl(cl.deducoesLegais)],
      [`Dedução usada (${cl.usaSimplificado ? 'desconto simplificado' : 'deduções legais'})`, brl(cl.deducao)],
      ['Base de cálculo', brl(cl.base)],
      ['Imposto do mês', `<b>${brl(cl.imposto)}</b>`],
    ])}</table></div></div>
    <div class="card"><h3>INSS contribuinte individual</h3><div class="tabela"><table>${linhas(mesCalc(estado.atual).m.planoInss === 'nenhum' ? [['Plano', 'Não contribui']] : [
      ['Plano', r.inss.plano === 'simplificado' ? 'Simplificado 11%' : 'Normal 20%'],
      ['Código da GPS', r.inss.codigo],
      ['Já recolhido por empresas (retido)', brl(r.inss.retidoPJ)],
      ['Salário de contribuição na GPS', brl(r.inss.base)],
      ['Valor da GPS', `<b>${brl(r.inss.valor)}</b>`],
    ])}</table></div></div>
  </div>
  <div class="card"><h3>Guias</h3><div class="guias">${guiasHtml(r.guias)}</div></div>
  <p class="aviso">Carnê-Leão: tabela progressiva mensal com a redução de 2026 (isenção até R$ 5.000). O INSS considera só rendimentos marcados como trabalho e respeita o teto já usado pelas fontes PJ. Confira com seu contador.</p>`;
}

function renderAnual() {
  const p = previa(); const d = p.deducoes;
  $('#anoRef').textContent = `Ano-calendário ${ano()} · declaração em ${Number(ano()) + 1}. Soma todos os meses lançados.`;
  const res = p.saldo > 0 ? `<span class="neg">A pagar ${brl(p.saldo)}</span>` : p.saldo < 0 ? `<span class="pos">A restituir ${brl(-p.saldo)}</span>` : 'Sem saldo';
  $('#anualRes').innerHTML = `
  <div class="kpis">
    <div class="card kpi destaque"><span class="rot">Resultado estimado</span><span class="val">${p.saldo > 0 ? 'Pagar ' : p.saldo < 0 ? 'Restituir ' : ''}${brl(Math.abs(p.saldo))}</span><span class="sub">Melhor opção: modelo ${p.melhor}</span></div>
    <div class="card kpi"><span class="rot">Rendimentos tributáveis</span><span class="val">${brl(p.tributavel)}</span><span class="sub">PF ${brl(p.rendPF)} · PJ ${brl(p.rendPJ)}</span></div>
    <div class="card kpi"><span class="rot">Imposto devido</span><span class="val">${brl(p.devido)}</span><span class="sub">Completo ${brl(p.completo.imposto)} · Simplif. ${brl(p.simplificado.imposto)}</span></div>
    <div class="card kpi"><span class="rot">Já pago no ano</span><span class="val">${brl(p.pago)}</span><span class="sub">IRRF retido + Carnê-Leão</span></div>
  </div>
  <div class="duas">
    <div class="card"><h3>Deduções (modelo completo)</h3><div class="tabela"><table>${linhas([
      ['Previdência oficial (INSS)', brl(d.previdencia)], ['Dependentes', brl(d.dependentes)], ['Saúde', brl(d.saude)],
      ['Educação (com limite)', brl(d.educacao)], ['PGBL (até 12%)', brl(d.pgbl)], ['Pensão alimentícia', brl(d.pensao)],
      ['Livro-caixa', brl(d.livroCaixa)], ['<b>Total</b>', `<b>${brl(d.total)}</b>`]])}</table></div></div>
    <div class="card"><h3>Comparação</h3><div class="tabela"><table>${linhas([
      ['Completo: base', brl(p.completo.base)], ['Completo: imposto', brl(p.completo.imposto)],
      ['Simplificado: desconto', brl(p.simplificado.deducao)], ['Simplificado: base', brl(p.simplificado.base)], ['Simplificado: imposto', brl(p.simplificado.imposto)],
      ['<b>Resultado</b>', `<b>${res}</b>`]])}</table></div>
      <p class="aviso" style="margin-top:10px">Estimativa com a tabela anual e a redução de 2026 (isenção até R$ 60 mil/ano). Não inclui ganho de capital, rendimentos isentos ou de tributação exclusiva.</p></div>
  </div>`;
}

// Exportações
async function baixar(nome, conteudo) {
  if (!downloads) { status('Download indisponível aqui'); return; }
  try { await downloads.save({ filename: nome, data: conteudo }); status('Arquivo gerado'); }
  catch (e) { status(e && e.code === 'declined' ? 'Download cancelado' : 'Não foi possível baixar'); }
}
$('#btnRel').onclick = () => {
  const css = document.querySelector('style').textContent;
  baixar(`resumo-pf-${estado.atual}.html`, `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Resumo ${estado.atual}</title><style>${css} :root{color-scheme:light} body{background:#fff;color:#000}</style></head><body><main>${$('#relatorio').innerHTML}<h2 style="margin-top:20px">Prévia do IR anual</h2>${$('#anualRes').innerHTML}</main><script>print()<\/script></body></html>`);
};
$('#btnCsv').onclick = () => {
  const m = mes(); const n = (v) => String(v ?? 0).replace('.', ','); const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const L = [['Tipo', 'Data', 'Categoria', 'Descrição', 'Valor', 'INSS retido', 'IRRF retido'].join(';')];
  m.rendimentosPF.forEach((x) => L.push(['Rendimento PF', dataBr(x.data), x.categoria, x.descricao, n(x.valor), '', ''].map(q).join(';')));
  m.rendimentosPJ.forEach((x) => L.push(['Rendimento PJ', '', x.cnpj, x.descricao, n(x.valor), n(x.inss), n(x.irrf)].map(q).join(';')));
  m.despesas.forEach((x) => L.push([x.dedutivel ? 'Livro-caixa dedutível' : 'Despesa não dedutível', dataBr(x.data), x.categoria, x.descricao, n(x.valor), '', ''].map(q).join(';')));
  const r = mesCalc(estado.atual);
  L.push(''); L.push(['Carnê-Leão', n(r.cl.imposto)].map(q).join(';')); L.push(['GPS INSS', n(r.inss.valor)].map(q).join(';'));
  baixar(`imposto-pf-${estado.atual}.csv`, '﻿' + L.join('\n'));
};
$('#btnBackup').onclick = () => baixar(`backup-pf-${estado.atual}.json`, JSON.stringify(semInf(estado), null, 2));
$('#arqBackup').onchange = async (e) => {
  try { const novo = JSON.parse(await e.target.files[0].text()); if (!novo.meses || !novo.tabelas?.pf) throw 0; estado = { ...novo, atual: estado.atual }; salvar('tudo'); render(); status('Backup importado'); }
  catch { status('Backup inválido'); }
};
$('#btnSalvarCfg').onclick = () => { try { const t = JSON.parse($('#cfgJson').value); if (!t.ir || !t.pf) throw 0; estado.tabelas = t; salvar('tabelas'); render(); status('Tabelas salvas'); } catch { status('Tabelas inválidas'); } };
$('#btnResetCfg').onclick = () => { estado.tabelas = { ir: semInf(Calc.TABELAS_PADRAO), pf: clone(CalcPF.TABELAS_PF) }; salvar('tabelas'); render(); status('Padrão restaurado'); };

iniciar();

function _resumo() {
  if (!estado.meses[ctx.mesHoje]) return { k: ctx.mesHoje, aPagar: 0, venc: null, lanc: 0 };
  const r = mesCalc(ctx.mesHoje); const gs = r.guias.filter((g) => g.venc && g.valor > 0).sort((a, b) => a.venc.localeCompare(b.venc));
  const m = estado.meses[ctx.mesHoje];
  return { k: ctx.mesHoje, aPagar: Calc.r2(gs.reduce((s, g) => s + g.valor, 0)), venc: gs[0]?.venc || null, lanc: m.rendimentosPF.length + m.rendimentosPJ.length + m.despesas.length };
}
}
