/**
 * Tokens visuais. Paleta neutra e quente (marfim, ameixa, terracota) para não
 * competir com as cores analisadas — as cartelas do usuário são o destaque.
 */
export interface ColorTokens {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  focus: string;
  success: string;
  warning: string;
  danger: string;
  /** Texto sobre os selos de status. */
  onStatus: string;
}

export const lightColors: ColorTokens = {
  background: '#FAF6F1',
  surface: '#FFFFFF',
  surfaceMuted: '#F1EAE2',
  border: '#E4D9CE',
  text: '#2B1E2A',
  textMuted: '#6E5F69',
  primary: '#5B2A4E',
  onPrimary: '#FFFFFF',
  accent: '#C0674A',
  focus: '#8A4F7D',
  success: '#2F6B4F',
  warning: '#8A5A00',
  danger: '#A3302A',
  onStatus: '#FFFFFF',
};

export const darkColors: ColorTokens = {
  background: '#17121A',
  surface: '#221B25',
  surfaceMuted: '#2C2430',
  border: '#3A3040',
  text: '#F4EDF2',
  textMuted: '#B6A8B3',
  primary: '#D9A9CB',
  onPrimary: '#2B1E2A',
  accent: '#E89A7E',
  focus: '#E7C3DC',
  success: '#7FC8A2',
  warning: '#E9B95A',
  danger: '#F08A80',
  onStatus: '#17121A',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;

export const typography = {
  display: { fontSize: 30, lineHeight: 36, fontWeight: '700' as const, letterSpacing: -0.5 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '600' as const },
  body: { fontSize: 16, lineHeight: 23, fontWeight: '400' as const },
  label: { fontSize: 14, lineHeight: 19, fontWeight: '600' as const },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' as const },
} as const;

export interface Theme {
  dark: boolean;
  colors: ColorTokens;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
}

export const makeTheme = (dark: boolean): Theme => ({
  dark,
  colors: dark ? darkColors : lightColors,
  spacing,
  radius,
  typography,
});
