import { File, Paths } from 'expo-file-system';

/**
 * Apaga uma foto temporária. Por segurança, só remove arquivos dentro do
 * diretório de cache do próprio app — nunca uma foto original da galeria.
 */
export function deleteTempPhoto(uri: string | undefined): boolean {
  if (!uri) return false;
  const cacheUri = Paths.cache.uri;
  if (!uri.startsWith(cacheUri)) return false;
  try {
    const f = new File(uri);
    if (!f.exists) return false;
    f.delete();
    return true;
  } catch {
    return false;
  }
}
