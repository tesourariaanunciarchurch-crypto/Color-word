import type { ReactNode } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';

export function Screen({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <SafeAreaView edges={['left', 'right']} style={[styles.flex, { backgroundColor: t.colors.background }]}>
      <ScrollView contentContainerStyle={{ padding: t.spacing.lg, paddingBottom: t.spacing.xxl, gap: t.spacing.lg }}>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 } });
