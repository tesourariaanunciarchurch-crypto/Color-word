#!/usr/bin/env node
/**
 * Gera a prévia web em dist-preview/: exporta o app (expo export) e divide
 * arquivos acima de 14 MB em partes (`.part0`, `.part1`…), que o app junta ao carregar.
 * Uso: node scripts/build-web-preview.js
 */
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'dist-preview');
const LIMIT = 14 * 1024 * 1024;

fs.rmSync(OUT, { recursive: true, force: true });
execSync(`npx expo export --platform web --output-dir ${OUT}`, {
  cwd: ROOT,
  stdio: 'inherit',
  env: { ...process.env, CI: '1', EXPO_OFFLINE: '1' },
});

// Hospedagens que reservam nomes iniciados por "_": renomeia _expo/ → app-static/.
fs.renameSync(path.join(OUT, '_expo'), path.join(OUT, 'app-static'));

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
// Modelos (.task/.tflite) viram texto base64 em partes, para hospedagens que só servem tipos web.
const B64_CHUNK = 12 * 1024 * 1024; // múltiplo de 4
for (const file of walk(OUT).filter((f) => /\.(task|tflite)$/.test(f))) {
  const b64 = fs.readFileSync(file).toString('base64');
  for (let i = 0, o = 0; o < b64.length; i++, o += B64_CHUNK) fs.writeFileSync(`${file}.b64.part${i}.txt`, b64.slice(o, o + B64_CHUNK));
  fs.unlinkSync(file);
  console.log(`base64: ${path.relative(OUT, file)}`);
}

for (const file of walk(OUT)) {
  if (/\.(js|html)$/.test(file)) {
    const txt = fs.readFileSync(file, 'utf8');
    if (txt.includes('/_expo/')) fs.writeFileSync(file, txt.split('/_expo/').join('/app-static/'));
  }
  const buf = fs.readFileSync(file);
  if (buf.length <= LIMIT) continue;
  for (let i = 0, o = 0; o < buf.length; i++, o += LIMIT) fs.writeFileSync(`${file}.part${i}`, buf.subarray(o, o + LIMIT));
  fs.unlinkSync(file);
  console.log(`dividido: ${path.relative(OUT, file)}`);
}
console.log(`✓ Prévia em ${path.relative(ROOT, OUT)}/`);
