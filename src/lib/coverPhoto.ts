/**
 * A trip's own cover photo: made small enough to keep, then shared with the
 * other phone when syncing is on, or kept inside the trip otherwise.
 */
import { deleteSharedFile, isCloudSyncOn, isSharedFilePath, uploadSharedFile } from './cloudSync';

/** Plenty for a full-width cover on a phone, and on the trip list. */
const LONGEST_SIDE = 1600;
const QUALITY = 0.82;

/** Whether a saved value is a cover this app made: a shared file or an image kept inside the trip. */
export const isCoverAddress = (value: unknown): value is string =>
  typeof value === 'string' && (/^\/api\/files\/[A-Za-z0-9_-]{1,100}$/.test(value) || /^data:image\/(jpeg|png|webp);base64,/.test(value));

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('That photo could not be opened.'));
    image.src = src;
  });

/** A copy of the photo at cover size, as a JPEG. */
async function shrink(source: Blob | string): Promise<Blob> {
  const src = typeof source === 'string' ? source : URL.createObjectURL(source);
  try {
    const image = await loadImage(src);
    const scale = Math.min(1, LONGEST_SIDE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('That photo could not be opened.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('That photo could not be opened.'))), 'image/jpeg', QUALITY),
    );
  } finally {
    if (typeof source !== 'string') URL.revokeObjectURL(src);
  }
}

const toDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/**
 * Turns a chosen photo (a file, or a photo already in the app) into a cover
 * and returns where it is kept.
 */
export async function makeCover(source: Blob | string): Promise<string> {
  const blob = await shrink(source);
  if (isCloudSyncOn()) {
    const path = await uploadSharedFile(blob);
    if (path) return path;
    // No signal: keep it in the trip for now; syncing moves it to the server later.
  }
  return toDataUrl(blob);
}

/** Lets go of a cover that is no longer used. */
export function forgetCover(address: string | undefined) {
  if (address && isSharedFilePath(address)) void deleteSharedFile(address);
}
