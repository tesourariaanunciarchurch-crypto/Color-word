# Monta o "Escritório" a partir das versões igreja (online/) e pessoa física (pf/).
import re, shutil, os
B = os.path.dirname(os.path.abspath(__file__)); R = os.path.dirname(B)
def ler(p): return open(os.path.join(R, p), encoding='utf-8').read()

def embrulhar(src, nome, chave, salvo, resumo):
    def rep(a, b):
        nonlocal src
        assert a in src, (nome, a[:50]); src = src.replace(a, b, 1)
    rep(chave, chave[:-2] + "-' + ctx.id;")
    rep("(await window.claude?.use?.('db')) ?? null", "ctx.db")
    rep("(await window.claude?.use?.('downloads')) ?? null", "ctx.downloads")
    src = src.replace("document.querySelectorAll('nav button')", "document.querySelectorAll('nav button[data-aba]')")
    src = re.sub(r"function salvar\(([^)]*)\) \{", lambda m: "function salvar(" + m.group(1) + ") { setTimeout(() => ctx.resumo(_resumo()), 0);", src, count=1)
    return f"function {nome}(ctx) {{\n{src}\n{resumo}\n}}\n"

RES_IGREJA = """function _resumo() {
  const m = estado.meses[ctx.mesHoje]; if (!m) return { k: ctx.mesHoje, aPagar: 0, venc: null, lanc: 0 };
  const f = Calc.fecharMes(m, tabelas()); const gs = f.guias.filter((g) => g.valor > 0).sort((a, b) => a.venc.localeCompare(b.venc));
  return { k: ctx.mesHoje, aPagar: Calc.r2(gs.reduce((s, g) => s + g.valor, 0)), venc: gs[0]?.venc || null, lanc: m.receitas.length + m.despesas.length + m.pagamentos.length, saldo: f.totais.saldoFinal };
}"""
RES_PF = """function _resumo() {
  if (!estado.meses[ctx.mesHoje]) return { k: ctx.mesHoje, aPagar: 0, venc: null, lanc: 0 };
  const r = mesCalc(ctx.mesHoje); const gs = r.guias.filter((g) => g.venc && g.valor > 0).sort((a, b) => a.venc.localeCompare(b.venc));
  const m = estado.meses[ctx.mesHoje];
  return { k: ctx.mesHoje, aPagar: Calc.r2(gs.reduce((s, g) => s + g.valor, 0)), venc: gs[0]?.venc || null, lanc: m.rendimentosPF.length + m.rendimentosPJ.length + m.despesas.length };
}"""
open(os.path.join(B, 'app-igreja.js'), 'w').write(embrulhar(ler('online/app-online.js'), 'montarIgreja', "const CHAVE = 'fechamento-igreja-v1';", None, RES_IGREJA))
open(os.path.join(B, 'app-pf.js'), 'w').write(embrulhar(ler('pf/app-pf.js'), 'montarPF', "const CHAVE = 'imposto-pf-v1';", None, RES_PF))
for f in ['calc.js', 'recibo.js', 'pf/calc-pf.js']: shutil.copy(os.path.join(R, f), B)

def app_markup(p):
    s = ler(p); s = s[s.index('<div class="app">'):s.index('<script')]
    return s.replace('<h1 id="tituloAba">', '<button class="voltar" type="button">‹ Clientes</button>\n      <h1 id="tituloAba">', 1)
estilo = ler('online/index.html'); estilo = estilo[estilo.index('<style>') + 7:estilo.index('</style>')]
estilo = estilo.replace('#relatorio{display:flex', '#relatorio,#anualRes{display:flex')
casca = open(os.path.join(B, 'casca.html'), encoding='utf-8').read()
html = (casca.replace('/*ESTILO_APPS*/', estilo)
        .replace('<!--TPL_IGREJA-->', app_markup('online/index.html'))
        .replace('<!--TPL_PF-->', app_markup('pf/index.html')))
open(os.path.join(B, 'index.html'), 'w').write(html)
print('ok')
