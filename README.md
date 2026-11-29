# Coloração Pessoal — App (React Native + Expo + TypeScript)

## Etapa 1 — Motor de análise cromática ✅

`src/color-engine/` é TypeScript puro, **sem dependência de React, Expo ou MediaPipe**.
Recebe pixels RGBA + máscaras (pele, cabelo, olhos) e devolve resultados determinísticos.

| Módulo | Função |
|---|---|
| `color/` | sRGB ↔ linear ↔ XYZ (D65) ↔ CIELAB/LCh, hex, ΔE76 e **CIEDE2000** |
| `whiteBalance/` | Correção von Kries a partir de referência neutra (cartão branco/cinza) |
| `sampling/` | Extração por máscara, estatística robusta (percentis + MAD), k-means determinístico |
| `analyzers/` | Pele (ITA° + subtom), cabelo (nível 1–10 + reflexo), olhos (família + temperatura) |
| `classification/` | 12 estações por 3 eixos (temperatura, valor, croma) com confiança e alternativa de fronteira |
| `palette/` | Paletas em LCh ajustadas ao gamut sRGB: recomendadas, neutros, a evitar |
| `pipeline.ts` | `runColorAnalysis(modo, entrada)` — ponto de entrada único |
| `thresholds.ts` | **Todos os limiares**, centralizados para calibração |

### Princípios
- Nunca inventa resultado: amostra pequena, heterogênea ou sem máscara → erro explícito (`Result`).
- O ITA° segue Chardon et al. (1991). Os limiares de subtom, cabelo, olhos e paletas são
  **heurísticos iniciais** e devem ser calibrados com fotos rotuladas antes do lançamento.

### Comandos
```bash
npm install
npm test          # 75 testes (inclui conjunto de referência CIEDE2000 de Sharma et al.)
npm run typecheck
```

## Próximas etapas
2. Projeto Expo + navegação + tema + tela inicial · 3. Captura/galeria/qualidade ·
4. MediaPipe (módulo nativo) e máscaras · 5. Telas de resultado · 6. Histórico local · 7. Supabase
