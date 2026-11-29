import { Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { ModeGlyph } from './ModeGlyph';
import type { ModeInfo } from '@/features/analysis/modes';

export function ModeCard({ info, onPress }: { info: ModeInfo; onPress: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${info.title}. ${info.summary}`}
      testID={`mode-card-${info.mode}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: t.colors.surface,
          borderColor: info.featured ? t.colors.primary : t.colors.border,
          borderRadius: t.radius.lg,
          padding: t.spacing.lg,
          gap: t.spacing.lg,
          transform: [{ scale: pressed ? 0.985 : 1 }],
        },
      ]}
    >
      <ModeGlyph mode={info.mode} />
      <View style={styles.body}>
        {info.featured && (
          <AppText variant="caption" style={{ color: t.colors.accent, fontWeight: '600' }}>
            Recomendada
          </AppText>
        )}
        <AppText variant="title">{info.title}</AppText>
        <AppText variant="caption" muted>
          {info.summary}
        </AppText>
      </View>
      <AppText variant="title" muted accessibilityElementsHidden>
        ›
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  body: { flex: 1, gap: 2 },
});
