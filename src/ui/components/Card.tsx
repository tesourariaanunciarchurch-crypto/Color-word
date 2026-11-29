import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

export function Card({ title, children, testID }: { title?: string; children: ReactNode; testID?: string }) {
  const t = useTheme();
  return (
    <View
      testID={testID}
      style={{
        backgroundColor: t.colors.surface,
        borderColor: t.colors.border,
        borderWidth: 1,
        borderRadius: t.radius.lg,
        padding: t.spacing.lg,
        gap: t.spacing.md,
      }}
    >
      {title && <AppText variant="label">{title}</AppText>}
      {children}
    </View>
  );
}

/** Linha "rótulo: valor". */
export function Row({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: t.spacing.md }}>
      <AppText muted>{label}</AppText>
      <AppText style={{ fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>{value}</AppText>
    </View>
  );
}
