import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { analyzeSession } from '@/application/runAnalysis';
import { resultStore } from '@/features/analysis/resultStore';
import { Image, View } from 'react-native';
import { getMode } from '@/features/analysis/modes';
import { photoSession, usePhotoSession } from '@/features/capture/photoSession';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { QualityChecklist } from '@/ui/components/QualityChecklist';
import { Screen } from '@/ui/components/Screen';
import { useTheme } from '@/ui/theme/ThemeProvider';

const VERDICT = {
  ok: 'A foto atende aos critérios de qualidade.',
  warn: 'A foto pode ser usada, mas há pontos de atenção que podem afetar a precisão.',
  reject: 'A foto não atende aos critérios mínimos. Tire outra seguindo as orientações.',
} as const;

export default function ReviewScreen() {
  const { mode } = useLocalSearchParams<{ mode: string }>();
  const info = getMode(mode);
  const session = usePhotoSession();
  const t = useTheme();
  const [error, setError] = useState<string | null>(null);

  // Ao sair desta tela (inclusive pelo gesto de voltar), a foto é descartada.
  useEffect(() => () => photoSession.clear(), []);

  if (!info || !session) {
    return (
      <Screen>
        <AppText variant="title">Nenhuma foto selecionada</AppText>
        <Button label="Voltar" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const canAnalyze = session.quality.verdict !== 'reject' && !!session.regions;
  const analyze = () => {
    const out = analyzeSession(session);
    if (!out.ok) return setError(out.message);
    setError(null);
    resultStore.set(out.report);
    router.push({ pathname: '/result/[mode]', params: { mode: info.mode } });
  };

  const discard = () => {
    photoSession.clear();
    router.back();
  };

  return (
    <Screen>
      <Image
        source={{ uri: session.uri }}
        accessibilityLabel="Foto selecionada"
        resizeMode="cover"
        style={{ width: '100%', aspectRatio: 3 / 4, borderRadius: t.radius.lg, backgroundColor: t.colors.surfaceMuted }}
      />
      <View style={{ gap: t.spacing.xs }}>
        <AppText variant="title">{info.title}</AppText>
        <AppText muted testID="verdict">{VERDICT[session.quality.verdict]}</AppText>
      </View>
      <View
        style={{ backgroundColor: t.colors.surface, borderColor: t.colors.border, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.lg }}
      >
        <QualityChecklist report={session.quality} />
      </View>
      <View style={{ gap: t.spacing.sm }}>
        <Button label="Analisar" disabled={!canAnalyze} onPress={analyze} />
        {!canAnalyze && (
          <AppText variant="caption" muted style={{ textAlign: 'center' }} testID="analyze-blocked">
            {session.regions ? 'Corrija os problemas acima para analisar.' : 'A análise precisa de um rosto validado na foto.'}
          </AppText>
        )}
        {error && (
          <AppText accessibilityRole="alert" style={{ color: t.colors.danger, textAlign: 'center' }} testID="analyze-error">
            {error}
          </AppText>
        )}
        <Button label="Usar outra foto" variant="secondary" onPress={discard} />
      </View>
    </Screen>
  );
}
