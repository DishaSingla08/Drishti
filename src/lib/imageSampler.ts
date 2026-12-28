/**
 * Dynamic client-side pixel/contrast sampler.
 * Reads the actual rendered image pixels on an offscreen Canvas so ANY uploaded
 * chart or diagram immediately gives meaningful musical feedback as the pointer moves
 * across ink lines, bars, shapes, and empty whitespace.
 */
export interface PixelSample {
  /** Normalized luminance 0 (dark) .. 1 (light) */
  luminance: number;
  /** Local contrast/edge intensity 0 (flat background) .. 1 (strong line/shape edge) */
  intensity: number;
}

export class ImageSampler {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private width = 0;
  private height = 0;
  private pixels: Uint8ClampedArray | null = null;
  private bgLuminance = 1;

  public async load(dataUrl: string): Promise<void> {
    if (typeof window === "undefined") return;
    await new Promise<void>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const maxDim = 420;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height, 1));
        this.width = Math.max(1, Math.round(img.width * scale));
        this.height = Math.max(1, Math.round(img.height * scale));
        this.canvas = document.createElement("canvas");
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
        if (!this.ctx) {
          resolve();
          return;
        }
        this.ctx.drawImage(img, 0, 0, this.width, this.height);
        this.pixels = this.ctx.getImageData(0, 0, this.width, this.height).data;
        this.bgLuminance = this.estimateBackgroundLuminance();
        resolve();
      };
      img.onerror = () => reject(new Error("Could not read image pixels."));
      img.src = dataUrl;
    });
  }

  public clear(): void {
    this.pixels = null;
    this.width = 0;
    this.height = 0;
  }

  private lumAt(px: number, py: number): number {
    if (!this.pixels) return 1;
    const x = Math.max(0, Math.min(this.width - 1, px));
    const y = Math.max(0, Math.min(this.height - 1, py));
    const i = (y * this.width + x) * 4;
    const r = this.pixels[i];
    const g = this.pixels[i + 1];
    const b = this.pixels[i + 2];
    const a = this.pixels[i + 3] / 255;
    // Composite over white for transparent PNGs
    const rc = r * a + 255 * (1 - a);
    const gc = g * a + 255 * (1 - a);
    const bc = b * a + 255 * (1 - a);
    return (0.299 * rc + 0.587 * gc + 0.114 * bc) / 255;
  }

  private estimateBackgroundLuminance(): number {
    if (!this.pixels) return 1;
    const samples: number[] = [];
    const pad = 4;
    const coords = [
      [pad, pad],
      [this.width - 1 - pad, pad],
      [pad, this.height - 1 - pad],
      [this.width - 1 - pad, this.height - 1 - pad],
      [Math.floor(this.width / 2), pad],
      [pad, Math.floor(this.height / 2)],
    ];
    for (const [cx, cy] of coords) {
      samples.push(this.lumAt(cx, cy));
    }
    samples.sort((a, b) => a - b);
    return samples[Math.floor(samples.length / 2)] ?? 1;
  }

  public sampleAt(xNorm: number, yNorm: number): PixelSample {
    if (!this.pixels || this.width === 0 || this.height === 0) {
      return { luminance: 1, intensity: 0.2 };
    }
    const cx = Math.max(0, Math.min(this.width - 1, Math.round(xNorm * (this.width - 1))));
    const cy = Math.max(0, Math.min(this.height - 1, Math.round(yNorm * (this.height - 1))));

    let contrastSum = 0;
    let edgeSum = 0;
    let count = 0;
    const centerLum = this.lumAt(cx, cy);

    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const l = this.lumAt(cx + dx, cy + dy);
        contrastSum += Math.abs(l - this.bgLuminance);
        edgeSum += Math.abs(l - centerLum);
        count++;
      }
    }

    const avgContrast = contrastSum / count;
    const avgEdge = edgeSum / count;
    const intensity = Math.max(0, Math.min(1, avgContrast * 1.9 + avgEdge * 2.4));

    return {
      luminance: centerLum,
      intensity,
    };
  }

  /**
   * Scans a vertical column at xNorm to find the dominant visual feature (ink/bar/line center).
   * Used by the raw pixel Audio Tour when no Gemini sceneGraph is loaded yet.
   */
  public findDominantYInColumn(xNorm: number): {
    yNorm: number;
    intensity: number;
  } {
    if (!this.pixels || this.width === 0 || this.height === 0) {
      return { yNorm: 0.5, intensity: 0 };
    }
    const cx = Math.max(0, Math.min(this.width - 1, Math.round(xNorm * (this.width - 1))));
    // Ignore extreme top title/margin & bottom axis ticks slightly
    const yStart = Math.floor(this.height * 0.14);
    const yEnd = Math.floor(this.height * 0.84);

    let weightedSum = 0;
    let totalWeight = 0;
    let maxWeight = 0;

    for (let y = yStart; y <= yEnd; y += 2) {
      const l = this.lumAt(cx, y);
      const contrast = Math.abs(l - this.bgLuminance);
      if (contrast > 0.14) {
        weightedSum += y * contrast;
        totalWeight += contrast;
        if (contrast > maxWeight) maxWeight = contrast;
      }
    }

    if (totalWeight < 0.25) {
      return { yNorm: 0.85, intensity: 0.05 };
    }
    return {
      yNorm: weightedSum / totalWeight / this.height,
      intensity: Math.min(1, maxWeight * 1.4),
    };
  }
}

export const imageSampler = new ImageSampler();
