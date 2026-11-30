const assert = require('node:assert');
const C = require('./calc.js');
let n = 0; const t = (nome, fn) => { fn(); n++; console.log('ok -', nome); };

t('INSS empregado progressivo', () => {
  assert.strictEqual(C.inssEmpregado(1621), 121.58);
  // 1621*0.075 + (3000-1621)*... faixas
  const esperado = C.r2(1621*0.075 + (2902.84-1621)*0.09 + (3000-2902.84)*0.12);
  assert.strictEqual(C.inssEmpregado(3000), esperado);
  assert.strictEqual(C.inssEmpregado(20000), C.inssEmpregado(8475.55));
});
t('INSS contribuinte individual com teto', () => {
  assert.strictEqual(C.inssContribuinteIndividual(1000), 110);
  assert.strictEqual(C.inssContribuinteIndividual(10000), C.r2(8475.55*0.11));
});
t('IRRF isento até 5000', () => {
  assert.strictEqual(C.irrf(5000, 0).imposto, 0);
});
t('IRRF com redução parcial entre 5000 e 7350', () => {
  const sem = C.irrf(6000, 0, 0, { ...C.TABELAS_PADRAO, reducaoIr: null }).imposto;
  const com = C.irrf(6000, 0).imposto;
  assert.ok(com < sem && com > 0);
});
t('IRRF acima de 7350 sem redução', () => {
  const r = C.irrf(10000, 0);
  assert.strictEqual(r.imposto, C.r2((10000-607.20)*0.275 - 908.73));
});
t('Ministro: sem patronal', () => {
  const c = C.calcularPagamento({ tipo: 'ministro', valor: 4000 });
  assert.strictEqual(c.patronal, 0); assert.strictEqual(c.inss, 0);
});
t('Fechamento do mês', () => {
  const f = C.fecharMes({
    competencia: '2026-11', saldoInicial: 1000,
    receitas: [{ categoria: 'Dízimos', valor: 8000 }, { categoria: 'Ofertas', valor: 2000 }],
    despesas: [{ categoria: 'Energia', valor: 500 }],
    pagamentos: [{ tipo: 'clt', valor: 2000 }],
  });
  assert.strictEqual(f.totais.receitas, 10000);
  assert.strictEqual(f.totais.saldoFinal, C.r2(1000 + 10000 - f.totais.saidas));
  assert.ok(f.guias.some((g) => g.nome.includes('PIS')));
});
t('Vencimento antecipa fim de semana', () => {
  // 20/12/2026 é domingo -> 18/12
  assert.strictEqual(C.vencimento('2026-11', 20), '2026-12-18');
});

const R = require('./recibo.js');
t('Valor por extenso', () => {
  assert.strictEqual(R.extenso(1), 'um real');
  assert.strictEqual(R.extenso(1250.5), 'mil duzentos e cinquenta reais e cinquenta centavos');
  assert.strictEqual(R.extenso(2100), 'dois mil e cem reais');
  assert.strictEqual(R.extenso(5605.46), 'cinco mil seiscentos e cinco reais e quarenta e seis centavos');
});
t('Recibo RPA contém dados', () => {
  const h = R.reciboHtml({ tipo: 'autonomo', nome: 'José <x>', cpf: '1' }, { bruto: 1000, inss: 110, irrf: 0, liquido: 890, baseIr: 393 }, { nome: 'Igreja' }, '2026-11');
  assert.ok(h.includes('RPA') && h.includes('José &lt;x&gt;') && h.includes('oitocentos e noventa reais'));
});
console.log(`\n${n} testes passaram`);
