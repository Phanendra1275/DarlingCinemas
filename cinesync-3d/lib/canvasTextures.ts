import type { ReactionEmoji } from "./types";

/**
 * Generates a crisp high-DPI canvas texture for floating emoji reactions.
 */
export function createEmojiTextureDataUrl(emoji: ReactionEmoji): string {
  const size = 192;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  ctx.clearRect(0, 0, size, size);

  // Subtle soft glow behind emoji for readability in dark cinema halls
  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    12,
    size / 2,
    size / 2,
    size * 0.44
  );
  gradient.addColorStop(0, "rgba(255, 255, 255, 0.18)");
  gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.44, 0, Math.PI * 2);
  ctx.fill();

  ctx.font =
    '110px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(emoji, size / 2, size / 2 + 6);

  return canvas.toDataURL("image/png");
}

/**
 * Renders an idle cinema standby canvas frame for the 3D curved screen
 * before the host loads a video URL or starts screen-sharing.
 */
export function drawStandbyScreen(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  timeSec: number,
  roomCode: string,
  accentHex: string
) {
  ctx.save();

  // Deep cinema backdrop
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.46,
    height * 0.05,
    width * 0.5,
    height * 0.5,
    width * 0.65
  );
  bg.addColorStop(0, "#171821");
  bg.addColorStop(0.55, "#0d0e14");
  bg.addColorStop(1, "#050609");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle animated light wash matching active theme
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 0.85);
  ctx.globalAlpha = 0.14 + pulse * 0.09;
  const glow = ctx.createRadialGradient(
    width * (0.35 + 0.3 * Math.sin(timeSec * 0.32)),
    height * 0.5,
    20,
    width * 0.5,
    height * 0.5,
    width * 0.52
  );
  glow.addColorStop(0, accentHex);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;

  // Fine cinema film grain scanlines
  ctx.fillStyle = "rgba(255,255,255,0.018)";
  for (let y = 0; y < height; y += 6) {
    ctx.fillRect(0, y, width, 1);
  }

  // Framing corners
  const pad = 54;
  const len = 36;
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2;
  const corners = [
    [pad, pad, 1, 1],
    [width - pad, pad, -1, 1],
    [pad, height - pad, 1, -1],
    [width - pad, height - pad, -1, -1],
  ] as const;
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * len);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * len, cy);
    ctx.stroke();
  }

  // Top eyebrow
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = accentHex;
  ctx.font = '600 18px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText("CINESYNC 3D  ·  VIRTUAL AUDITORIUM", width / 2, height * 0.33);

  // Main brand headline
  ctx.fillStyle = "#f8fafc";
  ctx.font = '700 84px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText("NOW WAITING FOR FEATURE", width / 2, height * 0.45);

  // Animated minimalist equalizer bar
  const barCount = 24;
  const barWidth = 6;
  const barGap = 12;
  const totalWidth = barCount * (barWidth + barGap) - barGap;
  const startX = (width - totalWidth) / 2;
  ctx.fillStyle = accentHex;
  for (let i = 0; i < barCount; i++) {
    const wave =
      0.28 +
      0.72 *
        Math.abs(Math.sin(timeSec * 1.9 + i * 0.42)) *
        (0.5 + 0.5 * Math.cos((i / (barCount - 1) - 0.5) * Math.PI));
    const h = 8 + wave * 34;
    ctx.globalAlpha = 0.4 + wave * 0.55;
    ctx.fillRect(startX + i * (barWidth + barGap), height * 0.57 - h / 2, barWidth, h);
  }
  ctx.globalAlpha = 1;

  // Room code pill & helper text
  ctx.fillStyle = "rgba(255,255,255,0.68)";
  ctx.font = '500 22px system-ui, -apple-system, "Segoe UI", sans-serif';
  ctx.fillText(
    "Host can load an MP4 / HLS (.m3u8) URL or Share Screen from the playback dock",
    width / 2,
    height * 0.68
  );

  if (roomCode) {
    const pillW = 290;
    const pillH = 54;
    const px = (width - pillW) / 2;
    const py = height * 0.77 - pillH / 2;
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, pillH, 27);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.font = '700 24px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(`ROOM  ${roomCode}`, width / 2, height * 0.77 + 1);
  }

  ctx.restore();
}

/**
 * Generates a crisp floating name tag canvas for remote avatars.
 */
export function drawNameTagCanvas(
  name: string,
  accentColor: string,
  isHost: boolean
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const label = isHost ? `★ ${name}` : name;
  ctx.font = '600 40px system-ui, -apple-system, "Segoe UI", sans-serif';
  const measured = Math.min(420, Math.ceil(ctx.measureText(label).width));
  const pillW = Math.max(180, measured + 76);
  const pillH = 74;
  const x = (canvas.width - pillW) / 2;
  const y = (canvas.height - pillH) / 2;

  ctx.fillStyle = "rgba(9, 10, 16, 0.78)";
  ctx.strokeStyle = isHost ? "#fbbf24" : "rgba(255,255,255,0.24)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, pillW, pillH, 37);
  ctx.fill();
  ctx.stroke();

  // Avatar color indicator dot
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(x + 34, canvas.height / 2, 11, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, x + 58, canvas.height / 2 + 1, measured + 12);

  return canvas;
}
