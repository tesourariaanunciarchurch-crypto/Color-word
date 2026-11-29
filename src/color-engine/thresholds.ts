/**
 * Limiares do motor cromático — centralizados para calibração.
 *
 * ORIGEM:
 * - ITA° (Individual Typology Angle): classes de Chardon et al. (1991), usadas
 *   em dermatologia/cosmetologia. Valores consolidados na literatura.
 * - Subtom, cabelo e olhos: limiares HEURÍSTICOS iniciais, derivados de faixas
 *   típicas de matiz/croma em CIELAB. DEVEM ser recalibrados com um conjunto de
 *   fotos rotuladas por profissionais antes do lançamento comercial.
 */
export const THRESHOLDS = {
  /** Fronteiras ITA° (graus), da mais clara para a mais escura. */
  ita: {
    veryLight: 55,
    light: 41,
    intermediate: 28,
    tan: 10,
    brown: -30,
  },
  skinUndertone: {
    /** Matiz h° (Lab) da pele: acima → mais amarelado (quente); abaixo → mais rosado (frio). */
    warmHueMin: 60,
    coolHueMax: 50,
  },
  hair: {
    /** Croma abaixo disto = reflexo acinzentado/cinza. */
    ashChromaMax: 8,
    /** Matiz abaixo disto (com croma suficiente) = acobreado/ruivo. */
    copperHueMax: 55,
    copperChromaMin: 18,
    /** Matiz acima disto = dourado. */
    goldenHueMin: 70,
  },
  eyes: {
    grayChromaMax: 6,
    /** Faixas de matiz (h°). */
    blueHueMin: 180,
    blueHueMax: 300,
    greenHueMin: 95,
    greenHueMax: 180,
    darkBrownLMax: 32,
    /** Pixels de esclera (branco do olho) que vazam na borda do anel: claros e quase sem cor.
     *  Corte conservador para não remover íris cinza/azul-clara (validado em foto real). */
    scleraLMin: 65,
    scleraChromaMax: 10,
  },
  /** Normalização dos eixos sazonais. */
  axes: {
    /** L* típico de referência para o eixo de valor. */
    valueMidL: 55,
    valueRangeL: 25,
    /** Croma de referência para "suave ↔ brilhante". */
    chromaMid: 20,
    chromaRange: 12,
    /** Contraste ΔL* pele↔cabelo de referência. */
    contrastMid: 35,
    contrastRange: 25,
    /** Diferença mínima entre os dois eixos mais fortes para considerar o resultado inequívoco. */
    ambiguityMargin: 0.12,
  },
} as const;
