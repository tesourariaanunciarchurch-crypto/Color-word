import { View } from 'react-native';
import type { Lab } from '@/color-engine/types';
import { labToRgb, rgbToHex } from '@/color-engine/color/conversions';
import { useTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

export const labHex = (lab: Lab) => rgbToHex(labToRgb(lab).rgb);

export function Swatch({ hex, size = 44, label }: { hex: string; size?: number; label?: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: 'center', gap: 4, width: size + 8 }} accessibilityLabel={label ? `${label} ${hex}` : hex}>
      <View
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: hex, borderWidth: 1, borderColor: t.colors.border }}
      />
      {label && (
        <AppText variant="caption" muted numberOfLines={1}>
          {label}
        </AppText>
      )}
    </View>
  );
}

export function SwatchGrid({ colors, size = 40, testID }: { colors: string[]; size?: number; testID?: string }) {
  const t = useTheme();
  return (
    <View testID={testID} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm }}>
      {colors.map((hex, i) => (
        <Swatch key={`${hex}-${i}`} hex={hex} size={size} />
      ))}
    </View>
  );
}
