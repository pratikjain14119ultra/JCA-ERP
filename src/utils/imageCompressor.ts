/**
 * Image Compression Utility for Receipt Scans and Document Attachments
 * Efficiently resizes and compresses captured or uploaded receipt images
 * before saving them to localStorage or application state.
 */

export interface CompressionOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number; // 0.1 to 1.0
  mimeType?: 'image/jpeg' | 'image/webp' | 'image/png';
  targetMaxKb?: number; // Adaptive compression to hit target size in KB
}

export interface CompressedImageResult {
  dataUrl: string;
  sizeBytes: number;
  originalSizeBytes?: number;
  width: number;
  height: number;
  compressionRatio?: number;
}

/**
 * Calculates accurate byte size from a base64 Data URL
 */
export function getDataUrlSizeBytes(dataUrl: string): number {
  if (!dataUrl) return 0;
  const base64String = dataUrl.split(',')[1] || '';
  const padding = (base64String.match(/=/g) || []).length;
  return Math.round((base64String.length * 3) / 4) - padding;
}

/**
 * Main compression function that accepts a data URL, File, or Blob
 */
export async function compressImage(
  source: string | File | Blob,
  options: CompressionOptions = {}
): Promise<CompressedImageResult> {
  const {
    maxWidth = 1200,
    maxHeight = 1200,
    quality = 0.75,
    mimeType = 'image/jpeg',
    targetMaxKb = 250,
  } = options;

  let sourceDataUrl = '';
  let originalSizeBytes = 0;

  if (typeof source === 'string') {
    sourceDataUrl = source;
    originalSizeBytes = getDataUrlSizeBytes(sourceDataUrl);
  } else {
    originalSizeBytes = source.size;
    sourceDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(source);
    });
  }

  // If source is non-image (e.g. PDF), return as is
  if (!sourceDataUrl.startsWith('data:image/')) {
    return {
      dataUrl: sourceDataUrl,
      sizeBytes: originalSizeBytes,
      originalSizeBytes,
      width: 0,
      height: 0,
      compressionRatio: 1,
    };
  }

  return new Promise<CompressedImageResult>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      let width = img.width;
      let height = img.height;

      // Calculate aspect ratio fit inside maxWidth x maxHeight
      if (width > maxWidth || height > maxHeight) {
        const widthRatio = maxWidth / width;
        const heightRatio = maxHeight / height;
        const bestRatio = Math.min(widthRatio, heightRatio);

        width = Math.round(width * bestRatio);
        height = Math.round(height * bestRatio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          dataUrl: sourceDataUrl,
          sizeBytes: originalSizeBytes,
          originalSizeBytes,
          width: img.width,
          height: img.height,
        });
        return;
      }

      // Smooth scaling settings
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      // Adaptive compression pass to hit targetMaxKb if required
      let currentQuality = quality;
      let compressedDataUrl = canvas.toDataURL(mimeType, currentQuality);
      let currentSizeBytes = getDataUrlSizeBytes(compressedDataUrl);

      const targetMaxBytes = targetMaxKb * 1024;
      let pass = 0;

      while (currentSizeBytes > targetMaxBytes && currentQuality > 0.3 && pass < 3) {
        pass++;
        currentQuality -= 0.12;
        compressedDataUrl = canvas.toDataURL(mimeType, currentQuality);
        currentSizeBytes = getDataUrlSizeBytes(compressedDataUrl);
      }

      const compressionRatio =
        originalSizeBytes > 0 ? Number((currentSizeBytes / originalSizeBytes).toFixed(2)) : 1;

      resolve({
        dataUrl: compressedDataUrl,
        sizeBytes: currentSizeBytes,
        originalSizeBytes,
        width,
        height,
        compressionRatio,
      });
    };

    img.onerror = (err) => {
      console.warn('Failed to load image for compression, returning original:', err);
      resolve({
        dataUrl: sourceDataUrl,
        sizeBytes: originalSizeBytes,
        originalSizeBytes,
        width: 0,
        height: 0,
        compressionRatio: 1,
      });
    };

    img.src = sourceDataUrl;
  });
}

/**
 * Optimized shorthand helper specifically for receipt attachments
 * Uses balanced parameters for legibility vs size (1200px max, 0.75 quality, 200KB target)
 */
export async function compressReceiptImage(
  source: string | File | Blob
): Promise<CompressedImageResult> {
  return compressImage(source, {
    maxWidth: 1200,
    maxHeight: 1200,
    quality: 0.75,
    mimeType: 'image/jpeg',
    targetMaxKb: 200,
  });
}

/**
 * Estimate total localStorage usage and capacity
 */
export function getLocalStorageUsage(): {
  usedBytes: number;
  usedKb: number;
  usedMb: number;
  estimatedLimitMb: number;
  percentageUsed: number;
  isNearQuota: boolean;
} {
  let usedBytes = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key) {
        const val = localStorage.getItem(key) || '';
        usedBytes += key.length + val.length;
      }
    }
  } catch (e) {
    console.warn('Could not calculate localStorage size', e);
  }

  // Storage limit across modern browsers is approx 5MB UTF-16 (~5,242,880 chars)
  const estimatedLimitBytes = 5 * 1024 * 1024;
  const usedKb = Number((usedBytes / 1024).toFixed(1));
  const usedMb = Number((usedBytes / (1024 * 1024)).toFixed(2));
  const percentageUsed = Math.min(100, Number(((usedBytes / estimatedLimitBytes) * 100).toFixed(1)));
  const isNearQuota = percentageUsed > 80;

  return {
    usedBytes,
    usedKb,
    usedMb,
    estimatedLimitMb: 5,
    percentageUsed,
    isNearQuota,
  };
}
