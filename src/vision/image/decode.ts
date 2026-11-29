import { AlphaType, ColorType, Skia } from '@shopify/react-native-skia';
import type { ImageBuffer } from '@/color-engine/types';

/** Decodifica JPEG/PNG (base64) em buffer RGBA 8 bits não pré-multiplicado — iOS/Android. */
export async function decodeToRGBA(base64: string): Promise<ImageBuffer> {
  const img = Skia.Image.MakeImageFromEncoded(Skia.Data.fromBase64(base64));
  if (!img) throw new Error('Não foi possível ler a imagem.');
  const width = img.width();
  const height = img.height();
  const px = img.readPixels(0, 0, { width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul });
  if (!px || !(px instanceof Uint8Array)) throw new Error('Não foi possível ler os pixels da imagem.');
  return { width, height, data: px };
}
