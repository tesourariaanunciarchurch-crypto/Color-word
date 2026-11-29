import { act, renderHook } from '@testing-library/react-native';

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
  CameraType: { front: 'front', back: 'back' },
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/vision/image/normalize', () => ({ normalizePhoto: jest.fn() }));
jest.mock('@/vision/image/decode', () => ({ decodeToRGBA: jest.fn() }));
jest.mock('@/security/tempFiles', () => ({ deleteTempPhoto: jest.fn() }));
jest.mock('@/vision/mediapipe/segmenter', () => ({ faceSegmenter: { available: false, unavailableReason: 'indisponível' } }));

import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { normalizePhoto } from '@/vision/image/normalize';
import { decodeToRGBA } from '@/vision/image/decode';
import { deleteTempPhoto } from '@/security/tempFiles';
import { useCapture } from '../useCapture';
import { photoSession } from '../photoSession';

const m = <T extends (...a: never[]) => unknown>(f: T) => f as unknown as jest.Mock;

const pixels = { width: 2, height: 2, data: new Uint8ClampedArray(16).fill(128) };

beforeEach(() => {
  jest.clearAllMocks();
  photoSession.clear();
  m(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue({ granted: true });
  m(ImagePicker.requestMediaLibraryPermissionsAsync).mockResolvedValue({ granted: true });
  m(ImagePicker.launchCameraAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///orig.jpg', width: 3000, height: 4000 }] });
  m(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///g.jpg', width: 800, height: 600 }] });
  m(normalizePhoto).mockResolvedValue({ uri: 'file:///cache/n.jpg', width: 768, height: 1024, base64: 'AAA' });
  m(decodeToRGBA).mockResolvedValue(pixels);
});

describe('fluxo de captura', () => {
  it('câmera: normaliza, decodifica, avalia a qualidade e abre a revisão', async () => {
    const { result } = await renderHook(() => useCapture('skin'));
    await act(() => result.current.capture('camera'));
    expect(ImagePicker.launchCameraAsync).toHaveBeenCalledWith(expect.objectContaining({ exif: false, cameraType: 'front' }));
    expect(normalizePhoto).toHaveBeenCalledWith('file:///orig.jpg', 3000, 4000);
    const s = photoSession.get();
    expect(s?.mode).toBe('skin');
    expect(s?.source).toBe('camera');
    expect(s?.quality.checks.length).toBeGreaterThan(0);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/review/[mode]', params: { mode: 'skin' } });
    expect(result.current.error).toBeNull();
  });

  it('galeria usa a biblioteca de fotos', async () => {
    const { result } = await renderHook(() => useCapture('hair'));
    await act(() => result.current.capture('gallery'));
    expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalled();
    expect(photoSession.get()?.source).toBe('gallery');
  });

  it('permissão negada → mensagem clara, nada é aberto', async () => {
    m(ImagePicker.requestCameraPermissionsAsync).mockResolvedValue({ granted: false });
    const { result } = await renderHook(() => useCapture('skin'));
    await act(() => result.current.capture('camera'));
    expect(ImagePicker.launchCameraAsync).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/câmera/);
  });

  it('usuário cancela → nada acontece', async () => {
    m(ImagePicker.launchCameraAsync).mockResolvedValue({ canceled: true, assets: null });
    const { result } = await renderHook(() => useCapture('skin'));
    await act(() => result.current.capture('camera'));
    expect(normalizePhoto).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
  });

  it('erro ao processar → mensagem, sem navegar', async () => {
    m(decodeToRGBA).mockRejectedValue(new Error('x'));
    const { result } = await renderHook(() => useCapture('eyes'));
    await act(() => result.current.capture('gallery'));
    expect(router.push).not.toHaveBeenCalled();
    expect(result.current.error).toMatch(/Não foi possível/);
    expect(result.current.busy).toBe(false);
  });

  it('trocar de foto e limpar a sessão apaga os temporários', async () => {
    const { result } = await renderHook(() => useCapture('skin'));
    await act(() => result.current.capture('camera'));
    m(normalizePhoto).mockResolvedValue({ uri: 'file:///cache/n2.jpg', width: 768, height: 1024, base64: 'BBB' });
    await act(() => result.current.capture('camera'));
    expect(deleteTempPhoto).toHaveBeenCalledWith('file:///cache/n.jpg');
    photoSession.clear();
    expect(deleteTempPhoto).toHaveBeenCalledWith('file:///cache/n2.jpg');
    expect(photoSession.get()).toBeNull();
  });
});
