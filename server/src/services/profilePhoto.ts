/**
 * Counsellor profile photos. The app shrinks the picture to a small square on the device and
 * sends it as a data URL; here it is checked before it is kept: only JPEG, PNG or WebP, judged
 * by the file's own first bytes (not by what the upload claims), and small.
 */

export const MAX_PHOTO_BYTES = 70 * 1024;

export type PhotoType = 'image/jpeg' | 'image/png' | 'image/webp';

/** The real type of an image from its first bytes, or null when it is not one we accept. */
export function sniffImageType(bytes: Buffer): PhotoType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (bytes.length >= 12 && bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export type PhotoProblem = 'not_image' | 'too_large';

/** Reads "data:image/jpeg;base64,...." and returns the checked image, or why it was refused. */
export function parsePhotoDataUrl(dataUrl: string): { data: Buffer; contentType: PhotoType } | { problem: PhotoProblem } {
  const match = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) return { problem: 'not_image' };
  const data = Buffer.from(match[1], 'base64');
  if (data.length > MAX_PHOTO_BYTES) return { problem: 'too_large' };
  const contentType = sniffImageType(data);
  if (!contentType) return { problem: 'not_image' };
  return { data, contentType };
}

/** Where the app loads a counsellor's photo. The version changes the address, so a new photo shows at once. */
export function photoUrl(counselorId: unknown, photoUpdatedAt: Date | null | undefined): string | null {
  return photoUpdatedAt ? `/api/counseling/counselors/${String(counselorId)}/photo?v=${photoUpdatedAt.getTime()}` : null;
}
