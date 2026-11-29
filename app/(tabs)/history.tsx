import { View } from 'react-native';
import { AppText } from '@/ui/components/AppText';
import { Screen } from '@/ui/components/Screen';
import { useTheme } from '@/ui/theme/ThemeProvider';

export default function HistoryScreen() {
  const t = useTheme();
  return (
    <Screen>
      <View
        style={{
          padding: t.spacing.xl,
          borderRadius: t.radius.lg,
          backgroundColor: t.colors.surfaceMuted,
          gap: t.spacing.sm,
          alignItems: 'center',
        }}
      >
        <AppText variant="title">Nenhuma análise ainda</AppText>
        <AppText muted style={{ textAlign: 'center' }}>
          Suas análises ficarão salvas aqui, somente no seu aparelho.
        </AppText>
      </View>
    </Screen>
  );
}
