import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

/** Barra de −1 a +1 com marcador; centro = neutro. */
export function AxisBar({ name, low, high, value }: { name: string; low: string; high: string; value: number }) {
  const t = useTheme();
  const pos = Math.max(0, Math.min(1, (value + 1) / 2));
  return (
    <View style={{ gap: 6 }} accessibilityLabel={`${name}: ${Math.round(value * 100)} em escala de menos 100 (${low}) a 100 (${high})`}>
      <AppText variant="label">{name}</AppText>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: t.colors.surfaceMuted, justifyContent: 'center' }}>
        <View style={{ position: 'absolute', left: '50%', width: 1, height: 12, backgroundColor: t.colors.border }} />
        <View
          style={{
            position: 'absolute',
            left: `${pos * 100}%`,
            marginLeft: -8,
            width: 16,
            height: 16,
            borderRadius: 8,
            backgroundColor: t.colors.primary,
            borderWidth: 2,
            borderColor: t.colors.surface,
          }}
        />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <AppText variant="caption" muted>{low}</AppText>
        <AppText variant="caption" muted>{high}</AppText>
      </View>
    </View>
  );
}
