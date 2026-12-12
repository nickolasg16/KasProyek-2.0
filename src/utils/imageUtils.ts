/**
 * Compresses and resizes a receipt/bill image file client-side so multiple
 * high-resolution phone photos render smoothly in A4 preview and stay well within
 * Firestore's 1 MB per-document limit when syncing between phone and desktop.
 */
const MAX_FIRESTORE_DATA_URL_LENGTH = 380000;

export async function compressReceiptImage(
  file: File,
  maxDimension = 960,
  initialQuality = 0.78
): Promise<{ dataUrl: string; fileName: string }> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`File "${file.name}" bukan gambar yang valid (JPG, PNG, WEBP).`);
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Gagal membaca file "${file.name}".`));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Gambar "${file.name}" tidak dapat dimuat.`));
    image.src = rawDataUrl;
  });

  const { width, height } = img;
  let currentMaxDim = maxDimension;
  let quality = initialQuality;

  for (let attempt = 0; attempt < 5; attempt++) {
    let targetW = width;
    let targetH = height;

    if (width > currentMaxDim || height > currentMaxDim) {
      if (width >= height) {
        targetW = currentMaxDim;
        targetH = Math.max(1, Math.round((height / width) * currentMaxDim));
      } else {
        targetH = currentMaxDim;
        targetW = Math.max(1, Math.round((width / height) * currentMaxDim));
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { dataUrl: rawDataUrl.slice(0, MAX_FIRESTORE_DATA_URL_LENGTH), fileName: file.name };
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const compressedUrl = canvas.toDataURL('image/jpeg', quality);
    if (compressedUrl.length <= MAX_FIRESTORE_DATA_URL_LENGTH || attempt === 4) {
      return {
        dataUrl: compressedUrl,
        fileName: file.name,
      };
    }

    quality = Math.max(0.42, quality - 0.12);
    currentMaxDim = Math.max(640, Math.round(currentMaxDim * 0.8));
  }

  return {
    dataUrl: rawDataUrl,
    fileName: file.name,
  };
}
