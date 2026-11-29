import { Link } from 'expo-router';
import { AppText } from '@/ui/components/AppText';
import { Screen } from '@/ui/components/Screen';

export default function NotFound() {
  return (
    <Screen>
      <AppText variant="title">Página não encontrada</AppText>
      <Link href="/">
        <AppText>Voltar ao início</AppText>
      </Link>
    </Screen>
  );
}
