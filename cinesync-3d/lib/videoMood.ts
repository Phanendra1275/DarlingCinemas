export interface VideoMoodSample {
  left: [number, number, number];
  center: [number, number, number];
  right: [number, number, number];
  brightness: number;
}

/**
 * Lightweight 15x9 offscreen sampler that extracts dominant left/center/right
 * video colors to drive dynamic cinema ambient spotlights.
 * Safely degrades to `null` when a video is cross-origin without CORS headers.
 */
export class VideoMoodSampler {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private tainted = false;
  private lastSrc = "";
  private readonly w = 15;
  private readonly h = 9;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
  }

  sample(video: HTMLVideoElement | null): VideoMoodSample | null {
    if (!video || !this.ctx || video.readyState < 2 || video.videoWidth === 0) {
      return null;
    }

    const activeSrc = video.currentSrc || (video.srcObject ? "stream" : "");
    if (activeSrc !== this.lastSrc) {
      this.lastSrc = activeSrc;
      this.tainted = false;
    }
    if (this.tainted) return null;

    try {
      this.ctx.drawImage(video, 0, 0, this.w, this.h);
      const data = this.ctx.getImageData(0, 0, this.w, this.h).data;

      const acc: [[number, number, number], [number, number, number], [number, number, number]] = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0],
      ];
      const counts = [0, 0, 0];

      for (let y = 0; y < this.h; y++) {
        for (let x = 0; x < this.w; x++) {
          const i = (y * this.w + x) * 4;
          const zone = x < 5 ? 0 : x < 10 ? 1 : 2;
          acc[zone][0] += data[i];
          acc[zone][1] += data[i + 1];
          acc[zone][2] += data[i + 2];
          counts[zone]++;
        }
      }

      const norm = (zone: 0 | 1 | 2): [number, number, number] => {
        const c = Math.max(1, counts[zone]);
        // Boost saturation slightly so mood wash reads cinematically on dark walls
        const r = acc[zone][0] / (c * 255);
        const g = acc[zone][1] / (c * 255);
        const b = acc[zone][2] / (c * 255);
        const avg = (r + g + b) / 3;
        const boost = 1.32;
        return [
          Math.min(1, Math.max(0.03, avg + (r - avg) * boost)),
          Math.min(1, Math.max(0.03, avg + (g - avg) * boost)),
          Math.min(1, Math.max(0.03, avg + (b - avg) * boost)),
        ];
      };

      const left = norm(0);
      const center = norm(1);
      const right = norm(2);
      const brightness =
        (left[0] + left[1] + left[2] +
          center[0] + center[1] + center[2] +
          right[0] + right[1] + right[2]) /
        9;

      return { left, center, right, brightness };
    } catch {
      // Cross-origin video without Access-Control-Allow-Origin taints canvas;
      // stop retrying for this source to avoid per-frame exceptions.
      this.tainted = true;
      return null;
    }
  }
}
