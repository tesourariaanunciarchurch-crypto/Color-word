// Cálculos de pessoa física: Carnê-Leão mensal, INSS do contribuinte individual e prévia do IR anual.
// Valores de referência 2026 — conferir todo ano (editáveis em Ajustes).
(function (root) {
  const C = typeof module !== 'undefined' ? require('../calc.js') : root.Calc;
  const r2 = C.r2;
  const TABELAS_PF = {
    salarioMinimo: 1621.00,
    tetoInss: 8475.55,
    aliqInssNormal: 0.20,       // GPS código 1007
    aliqInssSimplificado: 0.11, // GPS código 1163 (sobre o salário mínimo)
    anual: {
      faixas: [
        { ate: 29145.60, aliq: 0, ded: 0 },
        { ate: 33919.80, aliq: 0.075, ded: 2185.92 },
        { ate: 45012.60, aliq: 0.15, ded: 4729.92 },
        { ate: 55976.16, aliq: 0.225, ded: 8105.88 },
        { ate: null, aliq: 0.275, ded: 10904.76 },
      ],
      dependente: 2275.08,
      limiteEducacao: 3561.50,
      limitePgbl: 0.12,
      descontoSimplificadoLimite: 16754.34,
      reducao: { isentoAte: 60000, limite: 88200, a: 8429.73, b: 0.095575 },
    },
  };
  const soma = (arr, k = 'valor') => r2((arr || []).reduce((s, x) => s + (Number(x[k]) || 0), 0));

  // mes: { rendimentosPF:[{categoria, valor, trabalho:bool}], rendimentosPJ:[{valor, inss, irrf}],
  //        despesas:[{valor, dedutivel:bool}], pagamentosDedutiveis:{inssPago, pensao}, dependentes, planoInss }
  function carneLeao(mes, t = C.TABELAS_PADRAO) {
    const rend = soma(mes.rendimentosPF);
    const livroCaixa = Math.min(soma((mes.despesas || []).filter((d) => d.dedutivel)), rend);
    const inss = Number(mes.inssPago) || 0;
    const pensao = Number(mes.pensaoPaga) || 0;
    const dep = (Number(mes.dependentes) || 0) * t.deducaoDependente;
    const legais = r2(livroCaixa + inss + pensao + dep);
    const usaSimpl = rend > 0 && t.descontoSimplificado > legais;
    const deducao = usaSimpl ? Math.min(t.descontoSimplificado, rend) : legais;
    const base = r2(Math.max(0, rend - deducao));
    const faixa = t.irrf.find((f) => base <= (f.ate ?? Infinity));
    let imposto = Math.max(0, base * faixa.aliq - faixa.ded);
    const red = t.reducaoIr;
    if (red) { if (rend <= red.isentoAte) imposto = 0; else if (rend <= red.limite) imposto = Math.max(0, imposto - (red.a - red.b * rend)); }
    imposto = r2(imposto);
    return { rendimentos: rend, livroCaixa: r2(livroCaixa), deducoesLegais: legais, usaSimplificado: usaSimpl, deducao: r2(deducao), base, imposto, darf: imposto >= 10 ? imposto : 0, acumula: imposto > 0 && imposto < 10 };
  }

  function inssIndividual(mes, tp = TABELAS_PF) {
    const trabPF = soma((mes.rendimentosPF || []).filter((r) => r.trabalho));
    const basePJ = soma(mes.rendimentosPJ);
    const retidoPJ = soma(mes.rendimentosPJ, 'inss');
    if (mes.planoInss === 'simplificado') {
      return { plano: 'simplificado', codigo: '1163', base: tp.salarioMinimo, valor: r2(tp.salarioMinimo * tp.aliqInssSimplificado), retidoPJ };
    }
    const espaco = Math.max(0, tp.tetoInss - basePJ);
    let base = Math.min(trabPF, espaco);
    // se o total do mês não chega ao salário mínimo, complementa até o mínimo
    if (basePJ + base < tp.salarioMinimo && (trabPF > 0 || basePJ > 0)) base = r2(tp.salarioMinimo - basePJ);
    if (trabPF === 0 && basePJ === 0) base = 0;
    return { plano: 'normal', codigo: '1007', base: r2(base), valor: r2(base * tp.aliqInssNormal), retidoPJ };
  }

  // ano: { meses: {...}, deducoesAnuais: [{tipo, valor, beneficiario}], dependentes, pgbl }
  function previaAnual(ano, t = C.TABELAS_PADRAO, tp = TABELAS_PF) {
    const A = tp.anual; let rendPF = 0, rendPJ = 0, inssPJ = 0, irrfPJ = 0, carne = 0, inssPago = 0, livro = 0, pensaoMes = 0;
    for (const m of Object.values(ano.meses || {})) {
      const cl = carneLeao(m, t);
      rendPF += cl.rendimentos; livro += cl.livroCaixa; carne += cl.imposto;
      rendPJ += soma(m.rendimentosPJ); inssPJ += soma(m.rendimentosPJ, 'inss'); irrfPJ += soma(m.rendimentosPJ, 'irrf');
      inssPago += Number(m.inssPago) || 0; pensaoMes += Number(m.pensaoPaga) || 0;
    }
    const tributavel = r2(rendPF + rendPJ);
    const ded = ano.deducoesAnuais || [];
    const saude = soma(ded.filter((d) => d.tipo === 'saude'));
    const eduPorPessoa = {};
    ded.filter((d) => d.tipo === 'educacao').forEach((d) => { const k = d.beneficiario || 'titular'; eduPorPessoa[k] = (eduPorPessoa[k] || 0) + Number(d.valor); });
    const educacao = r2(Object.values(eduPorPessoa).reduce((s, v) => s + Math.min(v, A.limiteEducacao), 0));
    const pgbl = Math.min(soma(ded.filter((d) => d.tipo === 'pgbl')), r2(tributavel * A.limitePgbl));
    const pensao = r2(soma(ded.filter((d) => d.tipo === 'pensao')) + pensaoMes);
    const dependentes = r2((Number(ano.dependentes) || 0) * A.dependente);
    const previdencia = r2(inssPJ + inssPago);
    const completo = r2(saude + educacao + pgbl + pensao + dependentes + previdencia + livro);
    const simplificado = r2(Math.min(tributavel * 0.2, A.descontoSimplificadoLimite));
    const calc = (deducao) => {
      const base = Math.max(0, tributavel - deducao);
      const f = A.faixas.find((x) => base <= (x.ate ?? Infinity));
      let imp = Math.max(0, base * f.aliq - f.ded);
      const red = A.reducao;
      if (red) { if (tributavel <= red.isentoAte) imp = 0; else if (tributavel <= red.limite) imp = Math.max(0, imp - (red.a - red.b * tributavel)); }
      return { base: r2(base), imposto: r2(imp) };
    };
    const c = calc(completo), s = calc(simplificado);
    const melhor = c.imposto <= s.imposto ? 'completo' : 'simplificado';
    const devido = melhor === 'completo' ? c.imposto : s.imposto;
    const pago = r2(irrfPJ + carne);
    return {
      tributavel, rendPF: r2(rendPF), rendPJ: r2(rendPJ),
      deducoes: { saude, educacao, pgbl: r2(pgbl), pensao, dependentes, previdencia, livroCaixa: r2(livro), total: completo },
      completo: c, simplificado: { ...s, deducao: simplificado }, melhor, devido, pago,
      saldo: r2(devido - pago), // >0 pagar, <0 restituir
    };
  }

  function vencimentosPF(competencia, cl, inss) {
    const [a, m] = competencia.split('-').map(Number);
    const ultimoUtil = () => { const d = new Date(Date.UTC(a, m + 1, 0)); while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
    const lista = [];
    if (inss.valor > 0) lista.push({ nome: `GPS INSS contribuinte individual (cód. ${inss.codigo})`, valor: inss.valor, venc: C.vencimento(competencia, 15), obs: 'Se cair em dia sem expediente, pague no dia útil seguinte' });
    if (cl.darf > 0) lista.push({ nome: 'DARF Carnê-Leão (cód. 0190)', valor: cl.darf, venc: ultimoUtil(), obs: 'Gere o DARF no Carnê-Leão Web (e-CAC)' });
    if (cl.acumula) lista.push({ nome: 'Carnê-Leão abaixo de R$ 10,00', valor: cl.imposto, venc: null, obs: 'Some ao imposto do mês seguinte' });
    return lista;
  }

  const api = { TABELAS_PF, carneLeao, inssIndividual, previaAnual, vencimentosPF };
  if (typeof module !== 'undefined') module.exports = api; else root.CalcPF = api;
})(this);
