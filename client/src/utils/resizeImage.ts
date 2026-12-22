/** Largest photo we send: the server accepts up to 70 KB, so stay well below it. */
const MAX_BYTES = 60 * 1024;
const SIZE = 256;

/** Bytes in a base64 data URL, without decoding it. */
function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return Math.floor((base64.length * 3) / 4);
}

/**
 * Turns a chosen picture into a small square JPEG (256 x 256, cut from the middle) on the device,
 * so a large phone photo uploads in a moment and the counsellor list stays light. Re-drawing it
 * also drops the photo's hidden details, such as where it was taken.
 */
export async function resizeToSquareJpeg(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) throw new Error('not_image');
  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('not_image'));
      element.src = url;
    });
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error('not_image');
    const canvas = document.createElement('canvas');
    canvas.width = SIZE;
    canvas.height = SIZE;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('not_image');
    // White behind see-through PNGs, since JPEG has no transparency.
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, SIZE, SIZE);
    context.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2, side, side, 0, 0, SIZE, SIZE);
    for (const quality of [0.86, 0.76, 0.66, 0.56, 0.46]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (dataUrlBytes(dataUrl) <= MAX_BYTES) return dataUrl;
    }
    throw new Error('too_large');
  } finally {
    URL.revokeObjectURL(url);
  }
}
