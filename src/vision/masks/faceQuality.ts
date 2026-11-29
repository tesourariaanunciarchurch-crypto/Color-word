import type { SegmentationResult } from '@/application/ports/FaceSegmenter';
import type { QualityCheck } from '@/vision/quality/quality';
import {
  EYE_INNER_A, EYE_INNER_B, EYE_OUTER_A, EYE_OUTER_B, LOWER_LID_A, LOWER_LID_B, NOSE_TIP, UPPER_LID_A, UPPER_LID_B,
} from './landmarks';

export const FACE_THRESHOLDS = {
  /** Altura do rosto / altura da imagem. */
  minFaceHeightFail: 0.18,
  minFaceHeightWarn: 0.3,
  /** Assimetria do nariz entre os olhos: 0 = frontal. */
  maxYawWarn: 0.25,
  /** Abertura do olho (altura/largura). */
  minEyeOpenness: 0.15,
} as const;

/** Checagens que dependem do rosto detectado. Funções puras sobre os pontos. */
export function assessFace(seg: SegmentationResult): QualityCheck[] {
  const T = FACE_THRESHOLDS;
  if (seg.faces.length === 0)
    return [{ id: 'face', status: 'fail', message: 'Nenhum rosto encontrado. Fotografe o rosto de frente.' }];
  if (seg.faces.length > 1)
    return [{ id: 'face', status: 'fail', message: 'Há mais de um rosto na foto. Fotografe apenas uma pessoa.' }];

  const f = seg.faces[0]!;
  const ys = f.map((p) => p.y);
  const faceH = Math.max(...ys) - Math.min(...ys);
  const checks: { id: 'face' | 'faceSize' | 'facePose' | 'eyesOpen'; status: 'pass' | 'warn' | 'fail'; message: string; value?: number }[] = [];

  checks.push({ id: 'face', status: 'pass', message: 'Rosto detectado.' });

  if (faceH < T.minFaceHeightFail)
    checks.push({ id: 'faceSize', status: 'fail', value: faceH, message: 'O rosto está pequeno demais. Aproxime a câmera.' });
  else if (faceH < T.minFaceHeightWarn)
    checks.push({ id: 'faceSize', status: 'warn', value: faceH, message: 'O rosto está um pouco distante.' });
  else checks.push({ id: 'faceSize', status: 'pass', value: faceH, message: 'Rosto bem enquadrado.' });

  // Pose: posição horizontal do nariz entre os cantos externos dos olhos.
  const a = f[EYE_OUTER_A]!;
  const b = f[EYE_OUTER_B]!;
  const n = f[NOSE_TIP]!;
  const dA = Math.abs(n.x - a.x);
  const dB = Math.abs(b.x - n.x);
  const yaw = Math.abs(dA - dB) / Math.max(1e-6, dA + dB);
  checks.push(
    yaw > T.maxYawWarn
      ? { id: 'facePose', status: 'warn', value: yaw, message: 'O rosto está virado para o lado. Olhe para a câmera.' }
      : { id: 'facePose', status: 'pass', value: yaw, message: 'Rosto de frente.' },
  );

  const open = (up: number, low: number, i: number, o: number) =>
    Math.abs(f[low]!.y - f[up]!.y) / Math.max(1e-6, Math.hypot(f[i]!.x - f[o]!.x, f[i]!.y - f[o]!.y));
  const openness = Math.min(open(UPPER_LID_A, LOWER_LID_A, EYE_INNER_A, EYE_OUTER_A), open(UPPER_LID_B, LOWER_LID_B, EYE_INNER_B, EYE_OUTER_B));
  checks.push(
    openness < T.minEyeOpenness
      ? { id: 'eyesOpen', status: 'warn', value: openness, message: 'Os olhos parecem fechados ou semicerrados.' }
      : { id: 'eyesOpen', status: 'pass', value: openness, message: 'Olhos abertos.' },
  );
  return checks;
}
