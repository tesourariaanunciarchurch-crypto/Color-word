import { View } from 'react-native';
import type { CheckStatus, QualityReport } from '@/vision/quality/quality';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

const SYMBOL: Record<CheckStatus, string> = { pass: '✓', warn: '!', fail: '✕', pending: '…' };
const LABEL: Record<CheckStatus, string> = { pass: 'OK', warn: 'Atenção', fail: 'Problema', pending: 'Pendente' };

export function QualityChecklist({ report }: { report: QualityReport }) {
  const t = useTheme();
  const color: Record<CheckStatus, string> = {
    pass: t.colors.success,
    warn: t.colors.warning,
    fail: t.colors.danger,
    pending: t.colors.textMuted,
  };
  return (
    <View style={{ gap: t.spacing.sm }}>
      {report.checks.map((c) => (
        <View
          key={c.id}
          testID={`check-${c.id}`}
          accessibilityLabel={`${LABEL[c.status]}: ${c.message}`}
          style={{ flexDirection: 'row', gap: t.spacing.md, alignItems: 'center' }}
        >
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              backgroundColor: color[c.status],
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <AppText variant="label" style={{ color: t.colors.onStatus }}>
              {SYMBOL[c.status]}
            </AppText>
          </View>
          <AppText style={{ flex: 1 }} muted={c.status === 'pending'}>
            {c.message}
          </AppText>
        </View>
      ))}
    </View>
  );
}
