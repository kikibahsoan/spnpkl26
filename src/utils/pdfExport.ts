import { toJpeg } from 'html-to-image';
import { jsPDF } from 'jspdf';

function waitForImages(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  if (imgs.length === 0) return Promise.resolve();
  return Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          const done = () => resolve();
          img.addEventListener('load', done, { once: true });
          img.addEventListener('error', done, { once: true });
        })
    )
  ).then(() => undefined);
}

export function sanitizePdfFilename(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9._\-\s]/g, '')
    .trim()
    .replace(/\s+/g, '_')
    .slice(0, 110);
  const base = cleaned || 'Dokumen_PKL';
  return base.toLowerCase().endsWith('.pdf') ? base : `${base}.pdf`;
}

/**
 * Mengekspor seluruh elemen `.doc-sheet` di dalam `container` menjadi berkas PDF
 * berukuran kertas Legal portrait (215.9mm × 355.6mm / 8.5in × 14in) dan langsung mengunduhnya.
 */
export async function exportSheetsToLegalPdf(
  container: HTMLElement,
  filename: string,
  onProgress?: (current: number, total: number) => void
): Promise<number> {
  const sheets = Array.from(container.querySelectorAll<HTMLElement>('.doc-sheet'));
  if (sheets.length === 0) {
    throw new Error('Tidak ada halaman dokumen yang siap diunduh.');
  }

  await waitForImages(container);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'legal',
    compress: true,
  });

  const pageW = pdf.internal.pageSize.getWidth(); // 215.9 mm
  const pageH = pdf.internal.pageSize.getHeight(); // 355.6 mm

  const pixelRatio = sheets.length > 15 ? 1.65 : 2;

  for (let i = 0; i < sheets.length; i++) {
    onProgress?.(i + 1, sheets.length);
    const sheet = sheets[i];

    // Beri ruang ke browser event loop agar UI progress tetap responsif
    await new Promise((resolve) => setTimeout(resolve, 16));

    const dataUrl = await toJpeg(sheet, {
      quality: 0.95,
      pixelRatio,
      backgroundColor: '#ffffff',
      skipFonts: true,
      cacheBust: false,
      style: {
        boxShadow: 'none',
        border: 'none',
        margin: '0',
      },
      filter: (node) => {
        if (node instanceof HTMLElement && node.classList.contains('no-print')) {
          return false;
        }
        return true;
      },
    });

    if (i > 0) {
      pdf.addPage('legal', 'portrait');
    }

    const rect = sheet.getBoundingClientRect();
    const wPx = rect.width || sheet.offsetWidth || 816;
    const hPx = rect.height || sheet.offsetHeight || 1344;
    const aspect = hPx / wPx;

    let drawW = pageW;
    let drawH = pageW * aspect;

    if (drawH > pageH) {
      drawH = pageH;
      drawW = pageH / aspect;
    }

    const offsetX = Math.max(0, (pageW - drawW) / 2);
    pdf.addImage(dataUrl, 'JPEG', offsetX, 0, drawW, drawH, undefined, 'FAST');
  }

  pdf.save(sanitizePdfFilename(filename));
  return sheets.length;
}
