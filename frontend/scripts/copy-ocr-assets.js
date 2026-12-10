import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDir = path.resolve(__dirname, '..');
const nm = path.join(frontendDir, 'node_modules');
const tessPublic = path.join(frontendDir, 'public', 'tesseract');
const pdfPublic = path.join(frontendDir, 'public', 'pdfjs');

fs.mkdirSync(tessPublic, { recursive: true });
fs.mkdirSync(pdfPublic, { recursive: true });

const copies = [
  [path.join(nm, 'tesseract.js', 'dist', 'worker.min.js'), path.join(tessPublic, 'worker.min.js')],
  [path.join(nm, 'tesseract.js-core', 'tesseract-core-lstm.wasm'), path.join(tessPublic, 'tesseract-core-lstm.wasm')],
  [path.join(nm, 'tesseract.js-core', 'tesseract-core-lstm.wasm.js'), path.join(tessPublic, 'tesseract-core-lstm.wasm.js')],
  [path.join(nm, 'tesseract.js-core', 'tesseract-core-simd-lstm.wasm'), path.join(tessPublic, 'tesseract-core-simd-lstm.wasm')],
  [path.join(nm, 'tesseract.js-core', 'tesseract-core-simd-lstm.wasm.js'), path.join(tessPublic, 'tesseract-core-simd-lstm.wasm.js')],
  [path.join(nm, 'tesseract.js-core', 'tesseract-core-relaxedsimd-lstm.wasm'), path.join(tessPublic, 'tesseract-core-relaxedsimd-lstm.wasm')],
  [path.join(nm, 'tesseract.js-core', 'tesseract-core-relaxedsimd-lstm.wasm.js'), path.join(tessPublic, 'tesseract-core-relaxedsimd-lstm.wasm.js')],
  [path.join(nm, '@tesseract.js-data', 'eng', '4.0.0_best_int', 'eng.traineddata.gz'), path.join(tessPublic, 'eng.traineddata.gz')],
  [path.join(nm, 'pdfjs-dist', 'build', 'pdf.worker.min.mjs'), path.join(pdfPublic, 'pdf.worker.min.mjs')],
];

let copied = 0;
for (const [src, dst] of copies) {
  if (fs.existsSync(src)) {
    fs.copyFileSync(src, dst);
    copied++;
  }
}
console.log(`[OCR-ASSETS] Copied ${copied}/${copies.length} local Tesseract & PDF.js assets to public/`);
