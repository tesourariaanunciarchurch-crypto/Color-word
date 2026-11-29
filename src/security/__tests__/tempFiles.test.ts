const deleted: string[] = [];
jest.mock('expo-file-system', () => ({
  Paths: { cache: { uri: 'file:///app/cache/' } },
  File: jest.fn().mockImplementation((uri: string) => ({
    exists: !uri.includes('missing'),
    delete: () => deleted.push(uri),
  })),
}));

import { deleteTempPhoto } from '../tempFiles';

beforeEach(() => (deleted.length = 0));

describe('limpeza de fotos temporárias', () => {
  it('apaga arquivos no cache do app', () => {
    expect(deleteTempPhoto('file:///app/cache/ImageManipulator/a.jpg')).toBe(true);
    expect(deleted).toEqual(['file:///app/cache/ImageManipulator/a.jpg']);
  });

  it('NUNCA apaga arquivos fora do cache (ex.: foto original da galeria)', () => {
    expect(deleteTempPhoto('file:///storage/DCIM/Camera/foto.jpg')).toBe(false);
    expect(deleteTempPhoto('ph://ABC-123')).toBe(false);
    expect(deleted).toEqual([]);
  });

  it('ignora arquivo inexistente ou uri vazia', () => {
    expect(deleteTempPhoto('file:///app/cache/missing.jpg')).toBe(false);
    expect(deleteTempPhoto(undefined)).toBe(false);
  });
});
