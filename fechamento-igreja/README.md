# Fechamento Mensal da Igreja

App web (sem servidor) para a tesouraria fazer o fechamento do mês e calcular os tributos a levar ao contador / Receita.

**Como usar:** abra `index.html` no navegador. Os dados ficam salvos no próprio navegador; use **Exportar backup** com frequência.

## O que faz
- Receitas (dízimos, ofertas, doações…) e despesas por categoria, com saldo inicial/final (o saldo final vira o inicial do mês seguinte).
- Recibos para imprimir em 2 vias (RPA do autônomo, recibo de prebenda e de salário), com valor por extenso.
- Folha, prebenda e autônomos: INSS (progressivo CLT / 11% contribuinte individual), IRRF pela tabela progressiva com a redução de 2026 (isenção até R$ 5.000), encargos patronais, RAT, terceiros e PIS sobre folha (1%).
- Ministro de confissão religiosa sem contribuição patronal (Lei 8.212/91, art. 22 §13), com opção de reter INSS.
- Lista de obrigações com vencimentos: eSocial, EFD-Reinf, DCTFWeb (INSS e IRRF) e DARF PIS (8301).
- Relatório para imprimir/salvar em PDF com campos de assinatura, e exportação em CSV (abre no Excel).

## Atenção
As alíquotas e tabelas ficam em **Configurações** e devem ser conferidas todo ano. O programa é um auxílio e não substitui a orientação do contador.

## Testes
`node calc.test.js`

## Versão online (tesouraria)
A pasta `online/` é a versão publicada como página compartilhada: os lançamentos ficam num banco compartilhado entre as pessoas com acesso ao link, e backup/CSV/relatório são baixados pelo botão da página.

## Versão pessoa física (`pf/`)
Link separado para pessoa física: Carnê-Leão mensal (DARF 0190, com livro-caixa ou desconto simplificado), INSS do contribuinte individual (GPS 1007 a 20% ou 1163 simplificado, respeitando o teto já usado nas fontes PJ), livro-caixa, deduções do ano e prévia do IR anual (completo × simplificado, a pagar ou a restituir).
Testes: `node pf/calc-pf.test.js`

## Escritório (`escritorio/`)
Painel com a carteira de clientes (igrejas e pessoas físicas): total a recolher no mês, vencimentos próximos e clientes sem lançamento. Cada cliente abre a área de trabalho de igreja ou de pessoa física, com dados separados.
Gerado a partir de `online/` e `pf/`: depois de alterar essas versões, rode `python3 fechamento-igreja/escritorio/build.py`.
