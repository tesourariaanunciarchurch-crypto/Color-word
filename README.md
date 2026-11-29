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

## Etapa 2 — App Expo, navegação e tela inicial ✅

- **Expo SDK 58**, React Native 0.88, **Expo Router** (rotas por arquivo em `app/`).
- `app/(tabs)/index.tsx` — tela inicial com as 4 modalidades · `app/(tabs)/history.tsx` — histórico (vazio por ora)
- `app/analysis/[mode].tsx` — metodologia da modalidade + orientações para a foto
- `src/ui/theme/` — tokens claro/escuro (contraste WCAG AA testado) · `src/ui/components/` — componentes reutilizáveis
- `src/features/analysis/modes.ts` — metadados das modalidades (espelham o motor)

```bash
npm start         # Expo (web/simulador); MediaPipe exigirá development build a partir da Etapa 4
npm test          # 88 testes: motor, tema e navegação
```

## Próximas etapas
3. Captura/galeria/qualidade ·
4. MediaPipe (módulo nativo) e máscaras · 5. Telas de resultado · 6. Histórico local · 7. Supabase
