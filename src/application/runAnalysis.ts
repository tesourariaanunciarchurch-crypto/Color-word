import { runColorAnalysis, type AnalysisReport } from '@/color-engine/pipeline';
import type { PhotoSession } from '@/features/capture/photoSession';
import { ERROR_PT } from '@/features/analysis/labels';

export type AnalysisOutcome = { ok: true; report: AnalysisReport } | { ok: false; message: string };

/**
 * Caso de uso: executa o motor cromático sobre a foto validada.
 * Recusa explicitamente fotos sem rosto validado ou reprovadas na checagem.
 */
export function analyzeSession(session: PhotoSession): AnalysisOutcome {
  if (session.quality.verdict === 'reject') {
    return { ok: false, message: 'A foto não passou na checagem de qualidade. Use outra foto.' };
  }
  if (!session.regions) {
    return { ok: false, message: 'O rosto não foi validado nesta foto, então a análise não pode ser feita.' };
  }
  const r = runColorAnalysis(session.mode, { image: session.pixels, masks: session.regions });
  return r.ok ? { ok: true, report: r.value } : { ok: false, message: ERROR_PT[r.error.code] };
}
