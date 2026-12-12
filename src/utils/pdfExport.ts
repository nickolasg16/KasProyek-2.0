import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

export function buildKbsFileName(projectCode: string, periodCode: string, latestExpenseDate: string): string {
  const safePart = (value: string, fallback: string) =>
    value.trim().replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').replace(/^-+|-+$/g, '') || fallback;
  const date = /^\d{4}-\d{2}-\d{2}$/.test(latestExpenseDate)
    ? latestExpenseDate.split('-').reverse().join('.')
    : safePart(latestExpenseDate, 'TANPA-TANGGAL');
  return `LAP KBS - ${safePart(projectCode.toUpperCase(), 'PROYEK')} - (${safePart(periodCode, 'PERIODE')}) - ${date}.pdf`;
}

export function buildPdfFileName(title: string): string {
  const clean = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${clean || 'laporan-pengeluaran-kas'}.pdf`;
}

export interface PdfExportProgressCallback {
  (stepText: string): void;
}

/**
 * Converts modern CSS colors (oklch, oklab, color-mix) to standard rgba()
 * so that html2canvas can parse them without throwing unsupported color function errors.
 */
export function createColorConverter() {
  let ctx: CanvasRenderingContext2D | null = null;
  const cache = new Map<string, string>();

  return function toRgba(str: string): string {
    if (!str || (!str.includes('okl') && !str.includes('color-mix'))) {
      return str;
    }
    const cached = cache.get(str);
    if (cached) return cached;

    if (!ctx && typeof document !== 'undefined') {
      try {
        const helperCanvas = document.createElement('canvas');
        helperCanvas.width = 1;
        helperCanvas.height = 1;
        ctx = helperCanvas.getContext('2d', { willReadFrequently: true });
      } catch {
        ctx = null;
      }
    }

    if (!ctx) return str;

    try {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = str;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      const res = `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`;
      cache.set(str, res);
      return res;
    } catch {
      return str;
    }
  };
}

/**
 * Downloads a high-resolution, multi-page A4 PDF directly in the browser.
 * Each `.a4-sheet` element is rendered as an exact individual A4 page,
 * ensuring the PDF format matches what is displayed in "Pratinjau A4" 1-to-1.
 */
export async function downloadA4Pdf(
  containerEl: HTMLElement,
  title: string,
  onProgress?: PdfExportProgressCallback,
  fileNameOverride?: string
): Promise<string> {
  const sheets = Array.from(containerEl.querySelectorAll<HTMLElement>('.a4-sheet'));
  if (sheets.length === 0) {
    throw new Error('Tidak ada lembar halaman A4 yang ditemukan untuk diunduh.');
  }

  const fileName = fileNameOverride || buildPdfFileName(title);
  onProgress?.(`Mempersiapkan ${sheets.length} halaman A4...`);

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const a4WidthMm = 210;
  const a4HeightMm = 297;

  // Intercept window.getComputedStyle to normalize modern Tailwind CSS v4 colors
  // (such as oklch, oklab, and color-mix) that html2canvas cannot parse natively.
  const toRgba = createColorConverter();
  const origGCS = typeof window !== 'undefined' ? window.getComputedStyle : null;

  if (typeof window !== 'undefined' && origGCS) {
    window.getComputedStyle = function (
      el: Element,
      pseudo?: string | null
    ): CSSStyleDeclaration {
      const style = origGCS.call(window, el, pseudo);
      return new Proxy(style, {
        get(target, prop: string | symbol) {
          if (prop === 'getPropertyValue') {
            return function (propertyName: string) {
              const val = target.getPropertyValue(propertyName);
              if (typeof val === 'string' && (val.includes('okl') || val.includes('color-mix'))) {
                return toRgba(val);
              }
              return val;
            };
          }
          if (prop === 'item') {
            return function (index: number) {
              return target.item(index);
            };
          }
          const record = target as unknown as Record<string | symbol, unknown>;
          const raw = record[prop];
          const val =
            typeof raw === 'function'
              ? (raw as (...args: unknown[]) => unknown).bind(target)
              : raw;
          if (typeof val === 'string' && (val.includes('okl') || val.includes('color-mix'))) {
            return toRgba(val);
          }
          return val;
        },
      });
    };
  }

  try {
    for (let i = 0; i < sheets.length; i++) {
      const sheet = sheets[i];
      onProgress?.(`Memproses halaman ${i + 1} dari ${sheets.length}...`);

      // Temporarily hide interactive overlay buttons (e.g. Perbesar, Hapus, upload buttons)
      const noPrintElements = Array.from(sheet.querySelectorAll<HTMLElement>('.no-print'));
      const previousDisplays = noPrintElements.map((el) => el.style.display);
      noPrintElements.forEach((el) => {
        el.style.display = 'none';
      });

      try {
        const canvas = await html2canvas(sheet, {
          scale: 2, // 300 DPI high-definition print quality
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          logging: false,
          windowWidth: 1200, // Consistent desktop-grade font layout
        });

        const imgData = canvas.toDataURL('image/jpeg', 0.95);

        if (i > 0) {
          pdf.addPage('a4', 'portrait');
        }

        const canvasWidth = canvas.width;
        const canvasHeight = canvas.height;
        const aspect = canvasHeight / canvasWidth;

        // Fit within A4 margins (5mm on sides)
        const marginSideMm = 5;
        const printableWidthMm = a4WidthMm - marginSideMm * 2;
        let targetWidthMm = printableWidthMm;
        let targetHeightMm = printableWidthMm * aspect;

        // If content is taller than A4, scale down proportionally
        const maxAvailableHeightMm = a4HeightMm - 10;
        if (targetHeightMm > maxAvailableHeightMm) {
          const scaleFactor = maxAvailableHeightMm / targetHeightMm;
          targetWidthMm *= scaleFactor;
          targetHeightMm = maxAvailableHeightMm;
        }

        const xPos = (a4WidthMm - targetWidthMm) / 2;
        const yPos = 5; // Clean top margin

        pdf.addImage(
          imgData,
          'JPEG',
          xPos,
          yPos,
          targetWidthMm,
          targetHeightMm,
          undefined,
          'FAST'
        );
      } finally {
        noPrintElements.forEach((el, idx) => {
          el.style.display = previousDisplays[idx];
        });
      }
    }

    onProgress?.('Menyimpan file PDF ke perangkat Anda...');
    pdf.save(fileName);
    return fileName;
  } finally {
    if (typeof window !== 'undefined' && origGCS) {
      window.getComputedStyle = origGCS;
    }
  }
}

