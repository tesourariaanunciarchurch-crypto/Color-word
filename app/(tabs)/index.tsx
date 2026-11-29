import { router } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MODES } from '@/features/analysis/modes';
import { AppText } from '@/ui/components/AppText';
import { ModeCard } from '@/ui/components/ModeCard';
import { Screen } from '@/ui/components/Screen';
import { useTheme } from '@/ui/theme/ThemeProvider';

export default function HomeScreen() {
  const t = useTheme();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: t.colors.background }}>
      <Screen>
        <View style={{ gap: t.spacing.sm, marginTop: t.spacing.md }}>
          <AppText variant="label" style={{ color: t.colors.accent }}>Color word</AppText>
          <AppText variant="display">Descubra suas cores</AppText>
          <AppText muted>
            Escolha o que deseja analisar. A foto é processada no seu aparelho e não é enviada a nenhum servidor.
          </AppText>
        </View>
        <View style={{ gap: t.spacing.md }}>
          {MODES.map((m) => (
            <ModeCard
              key={m.mode}
              info={m}
              onPress={() => router.push({ pathname: '/analysis/[mode]', params: { mode: m.mode } })}
            />
          ))}
        </View>
      </Screen>
    </SafeAreaView>
  );
}
