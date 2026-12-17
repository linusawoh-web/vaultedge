// Client-side coin logo normalization (center-crop square 128x128 PNG/WebP data URL for Firestore storage)

const ALLOWED_IMAGE_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
]);

const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024;
const TARGET_ICON_SIZE = 128;
const MAX_DATA_URL_CHARS = 140000;

export async function processCoinLogoFile(file: File): Promise<string> {
  if (!file) {
    throw new Error('Select a coin logo image file.');
  }
  const type = file.type.toLowerCase();
  if (!ALLOWED_IMAGE_TYPES.has(type) && !type.startsWith('image/')) {
    throw new Error('Please upload a PNG, JPG, WebP, or SVG image for the coin logo.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Image file is too large (max 5 MB).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the uploaded image file.'));
      el.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = TARGET_ICON_SIZE;
    canvas.height = TARGET_ICON_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas image processing is unavailable in this browser.');
    }

    ctx.clearRect(0, 0, TARGET_ICON_SIZE, TARGET_ICON_SIZE);

    const iw = img.naturalWidth || img.width || TARGET_ICON_SIZE;
    const ih = img.naturalHeight || img.height || TARGET_ICON_SIZE;
    const side = Math.min(iw, ih);
    const sx = (iw - side) / 2;
    const sy = (ih - side) / 2;

    ctx.drawImage(img, sx, sy, side, side, 0, 0, TARGET_ICON_SIZE, TARGET_ICON_SIZE);

    let dataUrl = canvas.toDataURL('image/png');
    if (dataUrl.length > MAX_DATA_URL_CHARS) {
      dataUrl = canvas.toDataURL('image/webp', 0.88);
    }
    if (dataUrl.length > MAX_DATA_URL_CHARS) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    }
    if (dataUrl.length > MAX_DATA_URL_CHARS || !dataUrl.startsWith('data:image/')) {
      throw new Error('Processed logo image exceeded size limits. Try a simpler icon.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
