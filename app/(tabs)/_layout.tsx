import { Tabs } from 'expo-router';
import { View, type ColorValue } from 'react-native';
import { useTheme } from '@/ui/theme/ThemeProvider';

function Dot({ color, focused }: { color: ColorValue; focused: boolean }) {
  return <View style={{ width: focused ? 10 : 7, height: focused ? 10 : 7, borderRadius: 5, backgroundColor: color }} />;
}

export default function TabsLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: t.colors.background },
        headerTintColor: t.colors.text,
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: t.colors.surface, borderTopColor: t.colors.border },
        tabBarActiveTintColor: t.colors.primary,
        tabBarInactiveTintColor: t.colors.textMuted,
        tabBarIcon: ({ color, focused }) => <Dot color={color} focused={focused} />,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Análises', headerShown: false }} />
      <Tabs.Screen name="history" options={{ title: 'Histórico' }} />
    </Tabs>
  );
}
