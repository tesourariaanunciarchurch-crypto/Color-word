jest.mock('@/security/tempFiles', () => ({ deleteTempPhoto: jest.fn() }));
jest.mock('@/vision/image/decode', () => ({ decodeToRGBA: jest.fn() }));
jest.mock('@/vision/image/normalize', () => ({ normalizePhoto: jest.fn() }));

import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
import { photoSession } from '@/features/capture/photoSession';
import { assessQuality } from '@/vision/quality/quality';
import Review from '../review/[mode]';
import RootLayout from '../_layout';
import TabsLayout from '../(tabs)/_layout';
import Home from '../(tabs)/index';
import History from '../(tabs)/history';
import AnalysisMode from '../analysis/[mode]';

const routes = {
  _layout: RootLayout,
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': Home,
  '(tabs)/history': History,
  'analysis/[mode]': AnalysisMode,
  'review/[mode]': Review,
};

describe('navegação', () => {
  it('a tela inicial mostra as 4 modalidades', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    expect(screen.getByText('Descubra suas cores')).toBeTruthy();
    for (const m of ['complete', 'skin', 'hair', 'eyes']) expect(screen.getByTestId(`mode-card-${m}`)).toBeTruthy();
  });

  it('tocar numa modalidade abre sua metodologia', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await fireEvent.press(screen.getByTestId('mode-card-eyes'));
    expect(screen).toHavePathname('/analysis/eyes');
    expect(screen.getByText('Como analisamos')).toBeTruthy();
    expect(screen.getByText(/anel da íris/)).toBeTruthy();
  });

  it('botões de captura estão ativos', async () => {
    await renderRouter(routes, { initialUrl: '/analysis/skin' });
    for (const name of ['Tirar foto', 'Escolher da galeria'])
      expect(screen.getByRole('button', { name }).props.accessibilityState).toMatchObject({ disabled: false });
  });

  it('revisão mostra o veredito e a checklist; foto ruim é sinalizada', async () => {
    const dark = { width: 600, height: 800, data: new Uint8ClampedArray(600 * 800 * 4).fill(20) };
    photoSession.set({ mode: 'skin', uri: 'file:///c/x.jpg', width: 600, height: 800, pixels: dark, quality: assessQuality(dark), source: 'camera' });
    await renderRouter(routes, { initialUrl: '/review/skin' });
    expect(screen.getByTestId('verdict').props.children).toMatch(/não atende/);
    expect(screen.getByTestId('check-exposure')).toBeTruthy();
    expect(screen.getByTestId('check-sharpness')).toBeTruthy();
  });

  it('revisão sem foto não quebra', async () => {
    photoSession.clear();
    await renderRouter(routes, { initialUrl: '/review/skin' });
    expect(screen.getByText('Nenhuma foto selecionada')).toBeTruthy();
  });

  it('modalidade inválida mostra aviso em vez de quebrar', async () => {
    await renderRouter(routes, { initialUrl: '/analysis/qualquer' });
    expect(screen.getByText('Modalidade não encontrada')).toBeTruthy();
  });
});
