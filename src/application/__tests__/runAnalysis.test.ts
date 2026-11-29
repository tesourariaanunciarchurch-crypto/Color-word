jest.mock('@/security/tempFiles', () => ({ deleteTempPhoto: jest.fn() }));

import { analyzeSession } from '../runAnalysis';
import type { PhotoSession } from '@/features/capture/photoSession';
import { stripedImage } from '@/color-engine/testing/helpers';
import { DEPTH_PT, EYE_FAMILY_PT, REFLECT_PT, confidencePT } from '@/features/analysis/labels';

const { image, masks } = stripedImage([
  { L: 72, a: 10, b: 24 },
  { L: 62, a: 6, b: 24 },
  { L: 55, a: -3, b: -20 },
]);

export const goodSession = (over: Partial<PhotoSession> = {}): PhotoSession => ({
  mode: 'complete',
  uri: 'file:///c/x.jpg',
  width: image.width,
  height: image.height,
  pixels: image,
  quality: { verdict: 'ok', checks: [] },
  regions: { skin: masks[0]!, hair: masks[1]!, eyes: masks[2]! },
  source: 'camera',
  ...over,
});

describe('caso de uso analyzeSession', () => {
  it('analisa uma sessão válida', () => {
    const out = analyzeSession(goodSession());
    expect(out.ok).toBe(true);
    if (out.ok && out.report.result.kind === 'complete') expect(out.report.result.season.season).toBe('true_spring');
  });

  it('recusa foto reprovada', () => {
    const out = analyzeSession(goodSession({ quality: { verdict: 'reject', checks: [] } }));
    expect(out.ok).toBe(false);
  });

  it('recusa sem rosto validado', () => {
    const out = analyzeSession(goodSession({ regions: undefined }));
    expect(!out.ok && out.message).toMatch(/rosto/);
  });

  it('traduz erro do motor em mensagem compreensível', () => {
    const empty = { width: image.width, height: image.height, data: new Uint8Array(image.width * image.height) };
    const out = analyzeSession(goodSession({ mode: 'hair', regions: { skin: masks[0]!, hair: empty, eyes: masks[2]! } }));
    expect(!out.ok && out.message).toMatch(/área visível/);
  });
});

describe('rótulos', () => {
  it('cobrem todos os valores do motor', () => {
    expect(Object.keys(DEPTH_PT)).toHaveLength(6);
    expect(Object.keys(REFLECT_PT)).toHaveLength(4);
    expect(Object.keys(EYE_FAMILY_PT)).toHaveLength(6);
  });
  it('confiança em palavras', () => {
    expect(confidencePT(0.8)).toBe('Alta');
    expect(confidencePT(0.4)).toBe('Moderada');
    expect(confidencePT(0.1)).toBe('Baixa');
  });
});
