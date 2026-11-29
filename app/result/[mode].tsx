import { router } from 'expo-router';
import { useLastResult } from '@/features/analysis/resultStore';
import { CompleteResult, EyesResult, HairResult, SkinResult } from '@/features/analysis/ResultViews';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { Screen } from '@/ui/components/Screen';

export default function ResultScreen() {
  const report = useLastResult();
  if (!report) {
    return (
      <Screen>
        <AppText variant="title">Nenhum resultado</AppText>
        <Button label="Início" variant="secondary" onPress={() => router.replace('/')} />
      </Screen>
    );
  }
  const r = report.result;
  return (
    <Screen>
      {r.kind === 'complete' && <CompleteResult r={r} />}
      {r.kind === 'skin' && <SkinResult r={r} />}
      {r.kind === 'hair' && <HairResult r={r} />}
      {r.kind === 'eyes' && <EyesResult r={r} />}
      <AppText variant="caption" muted testID="disclaimer">
        Análise colorimétrica feita no seu aparelho a partir desta foto. Iluminação, câmera e maquiagem
        influenciam as cores medidas; para mais precisão, repita com luz natural.
        {report.whiteBalanced ? ' Cores corrigidas pela referência branca.' : ''}
      </AppText>
      <Button label="Nova análise" onPress={() => router.dismissAll()} />
    </Screen>
  );
}
