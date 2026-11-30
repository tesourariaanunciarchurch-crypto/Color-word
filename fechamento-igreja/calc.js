// Motor de cálculo do fechamento mensal — funções puras (testáveis em Node).
// ATENÇÃO: valores de tabelas são configuráveis em "Configurações" e devem ser
// conferidos todo ano com a legislação vigente / contador.
(function (root) {
  const TABELAS_PADRAO = {
    ano: 2026,
    // INSS empregado (progressiva) — faixas mensais
    inssEmpregado: [
      { ate: 1621.00, aliq: 0.075 },
      { ate: 2902.84, aliq: 0.09 },
      { ate: 4354.27, aliq: 0.12 },
      { ate: 8475.55, aliq: 0.14 },
    ],
    tetoInss: 8475.55,
    aliqContribuinteIndividual: 0.11, // retenção de autônomos
    aliqPatronal: 0.20,
    aliqRat: 0.01,        // RAT x FAP (ajustar)
    aliqTerceiros: 0.058, // ajustar conforme FPAS
    aliqPisFolha: 0.01,   // PIS sobre folha (entidades imunes/isentas)
    // IRRF — tabela progressiva mensal
    irrf: [
      { ate: 2428.80, aliq: 0, ded: 0 },
      { ate: 2826.65, aliq: 0.075, ded: 182.16 },
      { ate: 3751.05, aliq: 0.15, ded: 394.16 },
      { ate: 4664.68, aliq: 0.225, ded: 675.49 },
      { ate: Infinity, aliq: 0.275, ded: 908.73 },
    ],
    deducaoDependente: 189.59,
    descontoSimplificado: 607.20,
    // Redução do IR (Lei 15.270/2025): isenção até 5.000 e redução parcial até 7.350
    reducaoIr: { isentoAte: 5000, limite: 7350, a: 978.62, b: 0.133145 },
  };

  const r2 = (v) => Math.round(Number((v * 100).toFixed(6))) / 100;

  function inssEmpregado(bruto, t = TABELAS_PADRAO) {
    let total = 0, anterior = 0;
    for (const f of t.inssEmpregado) {
      const base = Math.min(bruto, f.ate) - anterior;
      if (base <= 0) break;
      total += base * f.aliq;
      anterior = f.ate;
    }
    return r2(total);
  }

  function inssContribuinteIndividual(bruto, t = TABELAS_PADRAO) {
    return r2(Math.min(bruto, t.tetoInss) * t.aliqContribuinteIndividual);
  }

  function irrf(bruto, inss, dependentes = 0, t = TABELAS_PADRAO) {
    const deducoesLegais = inss + dependentes * t.deducaoDependente;
    const deducao = Math.max(deducoesLegais, t.descontoSimplificado);
    const base = Math.max(0, bruto - deducao);
    const faixa = t.irrf.find((f) => base <= f.ate);
    let imposto = Math.max(0, base * faixa.aliq - faixa.ded);
    const red = t.reducaoIr;
    if (red) {
      if (bruto <= red.isentoAte) imposto = 0;
      else if (bruto <= red.limite) imposto = Math.max(0, imposto - (red.a - red.b * bruto));
    }
    return { base: r2(base), imposto: r2(imposto) };
  }

  // tipo: 'clt' | 'autonomo' | 'ministro'
  // ministro: prebenda/côngrua — sem contribuição patronal (Lei 8.212, art. 22 §13);
  // o próprio ministro recolhe o INSS (contribuinte individual) se a igreja não reter.
  function calcularPagamento(p, t = TABELAS_PADRAO) {
    const bruto = Number(p.valor) || 0;
    const dep = Number(p.dependentes) || 0;
    let inss = 0, patronal = 0, rat = 0, terceiros = 0, pis = 0;
    if (p.tipo === 'clt') {
      inss = inssEmpregado(bruto, t);
      patronal = r2(bruto * t.aliqPatronal);
      rat = r2(bruto * t.aliqRat);
      terceiros = r2(bruto * t.aliqTerceiros);
      pis = r2(bruto * t.aliqPisFolha);
    } else if (p.tipo === 'autonomo') {
      inss = inssContribuinteIndividual(bruto, t);
      patronal = r2(bruto * t.aliqPatronal);
    } else if (p.tipo === 'ministro') {
      inss = p.reterInss ? inssContribuinteIndividual(bruto, t) : 0;
    }
    const ir = irrf(bruto, inss, dep, t);
    return {
      bruto: r2(bruto), inss, patronal, rat, terceiros, pis,
      irrf: ir.imposto, baseIr: ir.base,
      liquido: r2(bruto - inss - ir.imposto),
    };
  }

  function fecharMes(mes, t = TABELAS_PADRAO) {
    const soma = (arr, k = 'valor') => r2(arr.reduce((s, x) => s + (Number(x[k]) || 0), 0));
    const receitas = mes.receitas || [];
    const despesas = mes.despesas || [];
    const pagamentos = (mes.pagamentos || []).map((p) => ({ ...p, calc: calcularPagamento(p, t) }));
    const porCategoria = (arr) => arr.reduce((acc, x) => {
      acc[x.categoria] = r2((acc[x.categoria] || 0) + (Number(x.valor) || 0)); return acc;
    }, {});
    const tot = (k) => r2(pagamentos.reduce((s, p) => s + p.calc[k], 0));
    const totalReceitas = soma(receitas);
    const totalDespesas = soma(despesas);
    const totalFolhaBruta = tot('bruto');
    const encargos = r2(tot('patronal') + tot('rat') + tot('terceiros') + tot('pis'));
    const saldoInicial = Number(mes.saldoInicial) || 0;
    const saidas = r2(totalDespesas + totalFolhaBruta + encargos);
    return {
      receitasPorCategoria: porCategoria(receitas),
      despesasPorCategoria: porCategoria(despesas),
      pagamentos,
      totais: {
        receitas: totalReceitas, despesas: totalDespesas, folhaBruta: totalFolhaBruta,
        inssRetido: tot('inss'), inssPatronal: tot('patronal'), rat: tot('rat'),
        terceiros: tot('terceiros'), pis: tot('pis'), irrf: tot('irrf'), encargos,
        saldoInicial, saidas, resultado: r2(totalReceitas - saidas),
        saldoFinal: r2(saldoInicial + totalReceitas - saidas),
      },
      guias: guias(mes.competencia, pagamentos, t),
    };
  }

  function vencimento(competencia, dia) {
    const [a, m] = competencia.split('-').map(Number);
    let d = new Date(Date.UTC(a, m, dia)); // mês seguinte
    // se cair em fim de semana, antecipa para o dia útil anterior
    while ([0, 6].includes(d.getUTCDay())) d.setUTCDate(d.getUTCDate() - 1);
    return d.toISOString().slice(0, 10);
  }

  function guias(competencia, pagamentos, t) {
    if (!competencia) return [];
    const s = (f) => r2(pagamentos.filter(f.filtro).reduce((acc, p) => acc + f.valor(p.calc), 0));
    const previd = s({ filtro: () => true, valor: (c) => c.inss + c.patronal + c.rat + c.terceiros });
    const irTrab = s({ filtro: (p) => p.tipo !== 'autonomo', valor: (c) => c.irrf });
    const irAut = s({ filtro: (p) => p.tipo === 'autonomo', valor: (c) => c.irrf });
    const pis = s({ filtro: () => true, valor: (c) => c.pis });
    const lista = [
      { nome: 'eSocial — eventos da folha (S-1200/S-1210/S-1299)', obrigacao: true, valor: null, venc: vencimento(competencia, 15), obs: 'Enviar até o dia 15 do mês seguinte' },
      { nome: 'EFD-Reinf (se houver retenções/serviços tomados)', obrigacao: true, valor: null, venc: vencimento(competencia, 15), obs: 'Enviar até o dia 15' },
      { nome: 'DCTFWeb — INSS (retido + patronal + RAT + terceiros)', valor: previd, venc: vencimento(competencia, 20), obs: 'DARF gerado pela DCTFWeb' },
      { nome: 'DCTFWeb — IRRF trabalho assalariado/prebenda (cód. 0561)', valor: irTrab, venc: vencimento(competencia, 20), obs: 'Desde 2025 o IRRF é declarado via DCTFWeb' },
      { nome: 'DCTFWeb — IRRF trabalho sem vínculo (cód. 0588)', valor: irAut, venc: vencimento(competencia, 20), obs: '' },
      { nome: 'DARF PIS sobre folha (cód. 8301)', valor: pis, venc: vencimento(competencia, 25), obs: 'Entidades imunes: 1% da folha CLT' },
    ];
    return lista.filter((g) => g.obrigacao || g.valor > 0);
  }

  const api = { TABELAS_PADRAO, inssEmpregado, inssContribuinteIndividual, irrf, calcularPagamento, fecharMes, vencimento, r2 };
  if (typeof module !== 'undefined') module.exports = api; else root.Calc = api;
})(this);
