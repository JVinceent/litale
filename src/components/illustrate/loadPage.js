import { dilate, lineMaskFrom } from './pageFill.js';

// How far lines are grown before filling, so gaps of a few pixels do not leak.
export const SEAL_RADIUS = 2;

const cache = new Map(); // url -> Promise<page>

/** The image path without the signed-URL query, so a refreshed link reuses the same page. */
const cacheKey = (url) => (url.startsWith('data:') ? url : url.split('?')[0]);

/**
 * Loads a coloring page and prepares it for tap-to-fill:
 * { width, height, lineMask, barrier }. Cached per page.
 * The image is requested with CORS so its pixels can be read.
 */
export function loadPage(url) {
  const key = cacheKey(url);
  if (!cache.has(key)) {
    const loading = new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        try {
          const width = img.naturalWidth || 1024;
          const height = img.naturalHeight || 768;
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const lineMask = lineMaskFrom(ctx.getImageData(0, 0, width, height).data, width, height);
          resolve({ width, height, lineMask, barrier: dilate(lineMask, width, height, SEAL_RADIUS) });
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error('The coloring page could not be loaded.'));
      img.src = url;
    });
    loading.catch(() => cache.delete(key)); // try again next time
    cache.set(key, loading);
  }
  return cache.get(key);
}
