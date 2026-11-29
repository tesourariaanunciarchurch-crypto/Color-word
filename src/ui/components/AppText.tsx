import { Text, type TextProps } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { typography } from '../theme/tokens';

type Variant = keyof typeof typography;

export function AppText({
  variant = 'body',
  muted,
  style,
  ...rest
}: TextProps & { variant?: Variant; muted?: boolean }) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      accessibilityRole={variant === 'display' || variant === 'title' ? 'header' : rest.accessibilityRole}
      style={[t.typography[variant], { color: muted ? t.colors.textMuted : t.colors.text }, style]}
    />
  );
}
