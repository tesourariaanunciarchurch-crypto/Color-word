import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { makeTheme, type Theme } from './tokens';

const ThemeContext = createContext<Theme>(makeTheme(false));

export function ThemeProvider({ children, forceDark }: { children: ReactNode; forceDark?: boolean }) {
  const scheme = useColorScheme();
  const dark = forceDark ?? scheme === 'dark';
  const theme = useMemo(() => makeTheme(dark), [dark]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
