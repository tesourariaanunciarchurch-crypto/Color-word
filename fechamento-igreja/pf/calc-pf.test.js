const assert = require('node:assert'); const P = require('./calc-pf.js'); const C = require('../calc.js');
let n = 0; const t = (nome, fn) => { fn(); n++; console.log('ok -', nome); };
t('Carnê-Leão isento até 5000', () => assert.strictEqual(P.carneLeao({ rendimentosPF: [{ valor: 4800 }] }).imposto, 0));
t('Carnê-Leão usa livro-caixa quando maior', () => {
  const r = P.carneLeao({ rendimentosPF: [{ valor: 10000, trabalho: true }], despesas: [{ valor: 3000, dedutivel: true }, { valor: 500 }] });
  assert.strictEqual(r.usaSimplificado, false); assert.strictEqual(r.base, 7000);
  assert.strictEqual(r.imposto, C.r2(7000 * 0.275 - 908.73));
});
t('Carnê-Leão usa simplificado quando maior', () => {
  const r = P.carneLeao({ rendimentosPF: [{ valor: 9000 }] }); assert.ok(r.usaSimplificado); assert.strictEqual(r.base, C.r2(9000 - 607.20));
});
t('INSS normal respeita teto já usado na PJ', () => {
  const r = P.inssIndividual({ rendimentosPF: [{ valor: 5000, trabalho: true }], rendimentosPJ: [{ valor: 6000, inss: 660 }] });
  assert.strictEqual(r.base, C.r2(8475.55 - 6000)); assert.strictEqual(r.valor, C.r2((8475.55 - 6000) * 0.2));
});
t('INSS complementa até o salário mínimo', () => {
  assert.strictEqual(P.inssIndividual({ rendimentosPF: [{ valor: 800, trabalho: true }] }).base, 1621);
});
t('INSS não cobra aluguel', () => assert.strictEqual(P.inssIndividual({ rendimentosPF: [{ valor: 3000, trabalho: false }] }).valor, 0));
t('INSS simplificado', () => assert.strictEqual(P.inssIndividual({ planoInss: 'simplificado' }).valor, C.r2(1621 * 0.11)));
t('Prévia anual: restituição quando IRRF retido alto', () => {
  const meses = {}; for (let i = 1; i <= 12; i++) meses['2026-' + String(i).padStart(2, '0')] = { rendimentosPJ: [{ valor: 8000, inss: 880, irrf: 900 }] };
  const r = P.previaAnual({ meses, deducoesAnuais: [{ tipo: 'saude', valor: 12000 }], dependentes: 1 });
  assert.strictEqual(r.tributavel, 96000); assert.strictEqual(r.melhor, 'completo'); assert.ok(r.saldo < 0);
});
t('Prévia anual: isento até 60 mil', () => {
  const r = P.previaAnual({ meses: { a: { rendimentosPF: [{ valor: 4900 }] } } }); assert.strictEqual(r.devido, 0);
});
t('Educação limitada por pessoa', () => {
  const r = P.previaAnual({ meses: {}, deducoesAnuais: [{ tipo: 'educacao', valor: 9000, beneficiario: 'A' }, { tipo: 'educacao', valor: 1000, beneficiario: 'B' }] });
  assert.strictEqual(r.deducoes.educacao, 4561.5);
});
t('Vencimentos PF', () => {
  const l = P.vencimentosPF('2026-11', { darf: 100, imposto: 100 }, { valor: 50, codigo: '1007' });
  assert.strictEqual(l[1].venc, '2026-12-31'); assert.strictEqual(l[0].venc, '2026-12-15');
});
console.log(`\n${n} testes passaram`);
