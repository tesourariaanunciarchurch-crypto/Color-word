#!/usr/bin/env node
/**
 * Baixa os modelos oficiais do MediaPipe (licença Apache 2.0) e verifica a
 * integridade (SHA-256). Os binários NÃO ficam no git.
 *   - modules/mediapipe-vision/models/  → empacotados no app Android/iOS
 *   - public/mediapipe/                 → modelos + WASM para a versão web
 * Uso: node scripts/setup-mediapipe.js   (roda automaticamente no postinstall)
 */
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const MODELS = [
  {
    file: 'face_landmarker.task',
    url: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
    sha256: '64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff',
  },
  {
    file: 'selfie_multiclass_256x256.tflite',
    url: 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_multiclass_256x256/float32/1/selfie_multiclass_256x256.tflite',
    sha256: 'c6748b1253a99067ef71f7e26ca71096cd449baefa8f101900ea23016507e0e0',
  },
];
const NATIVE_DIR = path.join(ROOT, 'modules/mediapipe-vision/models');
const WEB_DIR = path.join(ROOT, 'public/mediapipe');

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

function download(url, dest) {
  return new Promise((resolve, reject) => {
    https
      .get(url, (res) => {
        if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode} em ${url}`));
        const out = fs.createWriteStream(dest);
        res.pipe(out);
        out.on('finish', () => out.close(resolve));
      })
      .on('error', reject);
  });
}

async function main() {
  fs.mkdirSync(NATIVE_DIR, { recursive: true });
  fs.mkdirSync(path.join(WEB_DIR, 'models'), { recursive: true });
  for (const m of MODELS) {
    const dest = path.join(NATIVE_DIR, m.file);
    if (!fs.existsSync(dest) || sha256(dest) !== m.sha256) {
      console.log(`↓ ${m.file}`);
      await download(m.url, dest + '.part');
      const got = sha256(dest + '.part');
      if (got !== m.sha256) {
        fs.unlinkSync(dest + '.part');
        throw new Error(`Checksum inválido para ${m.file}: ${got}`);
      }
      fs.renameSync(dest + '.part', dest);
    }
    fs.copyFileSync(dest, path.join(WEB_DIR, 'models', m.file));
  }
  const wasmSrc = path.join(ROOT, 'node_modules/@mediapipe/tasks-vision/wasm');
  if (fs.existsSync(wasmSrc)) fs.cpSync(wasmSrc, path.join(WEB_DIR, 'wasm'), { recursive: true });
  console.log('✓ Modelos do MediaPipe prontos.');
}

main().catch((e) => {
  console.error('✗ setup-mediapipe:', e.message);
  process.exit(1);
});
