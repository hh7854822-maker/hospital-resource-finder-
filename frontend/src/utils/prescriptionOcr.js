export const MAX_PRESCRIPTION_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const ALLOWED_EXT_RE = /\.(jpe?g|png|webp|pdf)$/i;

/**
 * Validates file type and size before running local OCR.
 * @param {File} file
 * @returns {{ valid: boolean, error?: string, isPdf?: boolean }}
 */
export function validatePrescriptionFile(file) {
  if (!file) {
    return { valid: false, error: 'Please select an image or PDF file.' };
  }
  const typeOk = ALLOWED_TYPES.has(file.type) || ALLOWED_EXT_RE.test(file.name || '');
  if (!typeOk) {
    return {
      valid: false,
      error: 'Unsupported file type. Upload a JPG, PNG, WEBP image or PDF document.',
    };
  }
  if (file.size > MAX_PRESCRIPTION_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 10 MB limit. Please choose a smaller image or PDF.',
    };
  }
  const isPdf =
    file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  return { valid: true, isPdf };
}

async function renderPdfPagesToCanvases(file, onProgress) {
  const pdfjsLib = await import('pdfjs-dist');
  pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.mjs';
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buffer) }).promise;
  const pageCount = Math.min(pdf.numPages, 3);
  const canvases = [];

  for (let pageNum = 1; pageNum <= pageCount; pageNum++) {
    onProgress?.(Math.round((pageNum / (pageCount + 1)) * 30), `Rendering PDF page ${pageNum} of ${pageCount}...`);
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    await page.render({ canvasContext: ctx, viewport }).promise;
    canvases.push(canvas);
  }

  return canvases;
}

/**
 * Extracts text locally inside the browser using bundled Tesseract.js English model
 * and pdfjs-dist (for PDFs). Never sends files over the network.
 *
 * @param {File} file
 * @param {(pct: number, statusText: string) => void} [onProgress]
 * @returns {Promise<string>}
 */
export async function extractTextLocally(file, onProgress) {
  const check = validatePrescriptionFile(file);
  if (!check.valid) {
    throw new Error(check.error);
  }

  onProgress?.(5, 'Initializing offline OCR engine...');
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath: `${origin}/tesseract/worker.min.js`,
    corePath: `${origin}/tesseract`,
    langPath: `${origin}/tesseract`,
    workerBlobURL: false,
    gzip: true,
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        const pct = Math.min(95, 35 + Math.round(m.progress * 60));
        onProgress?.(pct, `Reading text locally (${Math.round(m.progress * 100)}%)...`);
      }
    },
  });

  const tempCanvases = [];
  let objectUrl = null;
  try {
    if (check.isPdf) {
      const canvases = await renderPdfPagesToCanvases(file, onProgress);
      tempCanvases.push(...canvases);
      const chunks = [];
      for (let i = 0; i < canvases.length; i++) {
        onProgress?.(35 + Math.round((i / canvases.length) * 55), `Scanning PDF page ${i + 1} of ${canvases.length}...`);
        const { data } = await worker.recognize(canvases[i]);
        if (data?.text) chunks.push(data.text.trim());
      }
      onProgress?.(100, 'Text extraction complete.');
      return chunks.join('\n\n').trim();
    }

    objectUrl = URL.createObjectURL(file);
    onProgress?.(30, 'Scanning image locally...');
    const { data } = await worker.recognize(objectUrl);
    onProgress?.(100, 'Text extraction complete.');
    return (data?.text || '').trim();
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
    for (const c of tempCanvases) {
      c.width = 0;
      c.height = 0;
    }
    await worker.terminate();
  }
}
