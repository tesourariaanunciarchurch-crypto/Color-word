import { fireEvent, renderRouter, screen } from 'expo-router/testing-library';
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

  it('botões de captura ficam desativados até a Etapa 3', async () => {
    await renderRouter(routes, { initialUrl: '/analysis/skin' });
    const btn = screen.getByRole('button', { name: 'Tirar foto' });
    expect(btn.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('modalidade inválida mostra aviso em vez de quebrar', async () => {
    await renderRouter(routes, { initialUrl: '/analysis/qualquer' });
    expect(screen.getByText('Modalidade não encontrada')).toBeTruthy();
  });
});
