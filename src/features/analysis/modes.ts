import type { AnalysisMode } from '@/color-engine/pipeline';

/**
 * Metadados de apresentação de cada modalidade. A metodologia descrita aqui
 * espelha exatamente o que o motor (src/color-engine) calcula.
 */
export interface ModeInfo {
  mode: AnalysisMode;
  title: string;
  summary: string;
  methodology: string[];
  /** Regiões que a camada de visão precisa segmentar. */
  regions: Array<'skin' | 'hair' | 'eyes'>;
  featured?: boolean;
}

export const MODES: ModeInfo[] = [
  {
    mode: 'complete',
    title: 'Análise completa',
    summary: 'Pele, cabelo e olhos combinados para indicar sua estação e sua cartela.',
    methodology: [
      'Analisa pele, cabelo e olhos separadamente.',
      'Calcula três eixos: temperatura, claridade e intensidade (incluindo o contraste entre as regiões).',
      'Classifica em uma das 12 estações, mostrando a confiança e a estação vizinha quando o resultado está na fronteira.',
      'Gera cores recomendadas, neutros e cores a evitar.',
    ],
    regions: ['skin', 'hair', 'eyes'],
    featured: true,
  },
  {
    mode: 'skin',
    title: 'Pele',
    summary: 'Profundidade do tom e subtom (quente, neutro ou frio).',
    methodology: [
      'Amostra bochechas e testa, descartando sombras e reflexos.',
      'Mede a profundidade pelo ângulo ITA°, usado em dermatologia.',
      'Identifica o subtom pelo ângulo de matiz no espaço CIELAB.',
    ],
    regions: ['skin'],
  },
  {
    mode: 'hair',
    title: 'Cabelo',
    summary: 'Nível de claridade (1 a 10) e reflexo predominante.',
    methodology: [
      'Amostra o interior da área do cabelo, evitando bordas e fundo.',
      'Converte a claridade para a escala de níveis 1 a 10.',
      'Identifica o reflexo: acinzentado, neutro, dourado ou acobreado.',
    ],
    regions: ['hair'],
  },
  {
    mode: 'eyes',
    title: 'Olhos',
    summary: 'Cor predominante da íris e sua temperatura.',
    methodology: [
      'Isola o anel da íris, excluindo a pupila, os reflexos e as pálpebras.',
      'Agrupa os tons e usa a cor predominante.',
      'Classifica a família (castanho, avelã, verde, azul, cinza) e a temperatura.',
    ],
    regions: ['eyes'],
  },
];

export const PHOTO_TIPS = [
  'Use luz natural difusa, de frente para uma janela, sem sol direto.',
  'Retire maquiagem, filtros e óculos.',
  'Prenda o cabelo atrás das orelhas só se for analisar a pele; para cabelo, deixe-o visível.',
  'Opcional: segure um papel branco ao lado do rosto para calibrar a cor.',
];

export function getMode(mode: string | undefined): ModeInfo | undefined {
  return MODES.find((m) => m.mode === mode);
}
