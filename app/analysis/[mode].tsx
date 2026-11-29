import { Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { getMode, PHOTO_TIPS } from '@/features/analysis/modes';
import { AppText } from '@/ui/components/AppText';
import { Button } from '@/ui/components/Button';
import { ModeGlyph } from '@/ui/components/ModeGlyph';
import { Screen } from '@/ui/components/Screen';
import { useTheme } from '@/ui/theme/ThemeProvider';

function Section({ title, items }: { title: string; items: string[] }) {
  const t = useTheme();
  return (
    <View style={{ backgroundColor: t.colors.surface, borderColor: t.colors.border, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.lg, gap: t.spacing.sm }}>
      <AppText variant="label">{title}</AppText>
      {items.map((it, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: t.spacing.sm }}>
          <AppText muted>{i + 1}.</AppText>
          <AppText muted style={{ flex: 1 }}>{it}</AppText>
        </View>
      ))}
    </View>
  );
}

export default function AnalysisModeScreen() {
  const { mode } = useLocalSearchParams<{ mode: string }>();
  const info = getMode(mode);
  const t = useTheme();

  if (!info) {
    return (
      <Screen>
        <AppText variant="title">Modalidade não encontrada</AppText>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: info.title }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: t.spacing.lg }}>
        <ModeGlyph mode={info.mode} size={64} />
        <AppText muted style={{ flex: 1 }}>{info.summary}</AppText>
      </View>
      <Section title="Como analisamos" items={info.methodology} />
      <Section title="Para uma foto confiável" items={PHOTO_TIPS} />
      <View style={{ gap: t.spacing.sm }}>
        {/* A captura e a galeria são implementadas na Etapa 3. */}
        <Button label="Tirar foto" disabled />
        <Button label="Escolher da galeria" variant="secondary" disabled />
        <AppText variant="caption" muted style={{ textAlign: 'center' }}>
          A captura de fotos será liberada na próxima etapa do desenvolvimento.
        </AppText>
      </View>
    </Screen>
  );
}
