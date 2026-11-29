# Color word — coloração pessoal (React Native + Expo + TypeScript)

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
npm test          # 138 testes: motor, qualidade, máscaras, captura, análise, tema e navegação
```

## Etapa 3 — Captura, galeria e qualidade ✅

| Módulo | Função |
|---|---|
| `src/features/capture/useCapture.ts` | Permissões → câmera frontal/galeria → normalização → pixels → qualidade → revisão |
| `src/vision/image/normalize.ts` | `expo-image-manipulator`: lado maior ≤ 1024 px, JPEG sem EXIF (remove localização) |
| `src/vision/image/decode.ts` / `.web.ts` | Pixels RGBA: Skia (iOS/Android) ou canvas (web) |
| `src/vision/quality/quality.ts` | Resolução, exposição, áreas estouradas, nitidez (variância do Laplaciano), dominante de cor |
| `src/features/capture/photoSession.ts` | Foto só em memória; arquivo temporário apagado ao sair |
| `src/security/tempFiles.ts` | Apaga apenas arquivos do cache do app — nunca a foto original da galeria |

A checagem de rosto (enquadramento e tamanho) fica pendente até a Etapa 4.

## Próximas etapas

4. MediaPipe (módulo nativo) e máscaras · 5. Telas de resultado · 6. Histórico local · 7. Supabase

## Prévia web

```bash
npm run build:preview   # gera dist-preview/ (renomeia _expo/, modelos em base64 por partes)
```
Usada para publicar uma prévia navegável (ex.: testar no Safari do iPhone sem build nativo).
