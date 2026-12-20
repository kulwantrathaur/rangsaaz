// Paints fabric thumbnails and motif stamps off the main thread so they never cost a frame.
import { fabricCanvas, motifCanvas } from './patterns.js';

self.onmessage = async (e) => {
  const d = e.data;
  try {
    let blob;
    if (d.kind === 'motif') {
      const c = motifCanvas(d.style, d.colour, d.size, d.ink);
      blob = await c.convertToBlob({ type: 'image/png' });
    } else {
      const c = fabricCanvas(d.style, d.colour, d.size * 2, 2);
      blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
    }
    self.postMessage({ ...d, blob });
  } catch (err) {
    self.postMessage({ ...d, error: String(err) });
  }
};
