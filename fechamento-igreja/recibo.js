// Gera o HTML do recibo (RPA para autônomo, recibo de prebenda para ministro, recibo para CLT).
(function (root) {
  const U = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
  const D = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
  const C = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
  function ate999(n) {
    if (n === 100) return 'cem';
    const c = Math.floor(n / 100), r = n % 100, p = [];
    if (c) p.push(C[c]);
    if (r < 20) { if (r) p.push(U[r]); } else { p.push(D[Math.floor(r / 10)] + (r % 10 ? ' e ' + U[r % 10] : '')); }
    return p.join(' e ');
  }
  function inteiro(n) {
    if (n === 0) return 'zero';
    const mi = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), r = n % 1000, p = [];
    if (mi) p.push(mi === 1 ? 'um milhão' : ate999(mi) + ' milhões');
    if (mil) p.push(mil === 1 ? 'mil' : ate999(mil) + ' mil');
    if (r) p.push(ate999(r));
    if (p.length > 1 && r && (r < 100 || r % 100 === 0)) { const u = p.pop(); return p.join(' ') + ' e ' + u; }
    return p.join(' ');
  }
  function extenso(v) {
    const cent = Math.round(v * 100), re = Math.floor(cent / 100), ce = cent % 100, p = [];
    if (re) p.push(inteiro(re) + (re === 1 ? ' real' : (re % 1e6 === 0 ? ' de reais' : ' reais')));
    if (ce) p.push(inteiro(ce) + (ce === 1 ? ' centavo' : ' centavos'));
    return p.join(' e ') || 'zero reais';
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (v) => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const TITULO = { autonomo: 'RPA — Recibo de Pagamento a Autônomo', ministro: 'Recibo de Prebenda / Côngrua Pastoral', clt: 'Recibo de Pagamento de Salário' };
  const REF = { autonomo: 'à prestação de serviços', ministro: 'à prebenda (côngrua) pelo exercício do ministério religioso', clt: 'ao salário' };

  function reciboHtml(p, c, igreja, competencia) {
    const [a, m] = competencia.split('-');
    const hoje = new Date().toLocaleDateString('pt-BR');
    const linhas = [['Valor bruto', c.bruto], ['(−) INSS retido', c.inss], ['(−) IRRF retido', c.irrf]];
    const via = (n) => `
<section class="via">
  <h1>${TITULO[p.tipo]}</h1>
  <p class="sub">Competência ${m}/${a} · ${n}ª via</p>
  <div class="grid">
    <div><b>Fonte pagadora</b>${esc(igreja.nome || '')}<br>CNPJ ${esc(igreja.cnpj || '')}</div>
    <div><b>Beneficiário</b>${esc(p.nome)}<br>CPF ${esc(p.cpf || '')}</div>
  </div>
  ${p.descricao ? `<p><b>Serviço:</b> ${esc(p.descricao)}</p>` : ''}
  <table>${linhas.map(([k, v]) => `<tr><td>${k}</td><td class="n">${brl(v)}</td></tr>`).join('')}
    <tr class="tot"><td>Valor líquido recebido</td><td class="n">${brl(c.liquido)}</td></tr></table>
  ${p.tipo !== 'ministro' || c.inss ? `<p class="mini">Base de cálculo INSS: ${brl(c.bruto)} · Base de cálculo IRRF: ${brl(c.baseIr)}${p.dependentes ? ' · Dependentes: ' + esc(p.dependentes) : ''}</p>` : `<p class="mini">Base de cálculo IRRF: ${brl(c.baseIr)}. Prebenda não sujeita à contribuição patronal (Lei 8.212/91, art. 22 §13).</p>`}
  <p class="decl">Recebi de <b>${esc(igreja.nome || 'a igreja')}</b> a importância líquida de <b>${brl(c.liquido)}</b> (${extenso(c.liquido)}), referente ${REF[p.tipo]}, competência ${m}/${a}, já descontados os tributos acima, dando plena quitação.</p>
  <p>Local e data: ____________________, ${hoje}</p>
  <div class="ass"><div>${esc(p.nome)}<br><small>Beneficiário</small></div><div>${esc(igreja.tesoureiro || 'Tesoureiro(a)')}<br><small>Pela fonte pagadora</small></div></div>
</section>`;
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Recibo ${esc(p.nome)} ${m}-${a}</title><style>
body{font:13px/1.45 system-ui,sans-serif;color:#000;background:#fff;margin:0;padding:24px}
.via{border:1px solid #000;padding:18px 22px;margin-bottom:24px;page-break-inside:avoid}
h1{font-size:16px;margin:0}.sub{margin:2px 0 12px;color:#444}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:8px}.grid b{display:block}
table{width:100%;border-collapse:collapse;margin:8px 0}td{border-bottom:1px solid #ccc;padding:4px}.n{text-align:right}
.tot td{font-weight:700;border-top:2px solid #000}.mini{font-size:11px;color:#444}.decl{margin:12px 0}
.ass{display:flex;gap:40px;margin-top:40px}.ass div{flex:1;border-top:1px solid #000;text-align:center;padding-top:4px}
</style></head><body>${via(1)}${via(2)}<script>print()<\/script></body></html>`;
  }
  const api = { extenso, reciboHtml };
  if (typeof module !== 'undefined') module.exports = api; else root.Recibo = api;
})(this);
