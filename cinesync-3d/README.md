# CineSync 3D

Production-ready, real-time 3D virtual cinema built with **Next.js (App Router)**, **React Three Fiber / Three.js**, **Socket.io**, **hls.js**, and **WebRTC** screen-sharing.

## Quick Start

```bash
cd cinesync-3d
npm install
npm run dev
```

This runs both services simultaneously:
- **Next.js Frontend:** `http://localhost:3000`
- **Socket.io Sync Server:** `http://localhost:4000` (health check at `http://localhost:4000/health`)

To run them in separate terminals instead:

```bash
# Terminal 1 — Socket.io real-time sync server
npm run dev:server

# Terminal 2 — Next.js frontend
npm run dev:web
```

## Production Build

```bash
npm run typecheck
npm run build
npm run build:server
npm start
```

## Environment Variables

Copy `.env.example` to `.env.local` if running on custom hosts or ports:

```env
NEXT_PUBLIC_SOCKET_URL=http://localhost:4000
PORT=4000
CORS_ORIGIN=http://localhost:3000
```

## Key Features

- **Lobby & Instant Rooms:** Enter display name, pick avatar color, create a 6-character theatre room or join an existing room (direct `/room/[CODE]` links also supported).
- **Interactive 3D Virtual Auditorium:** 32 tiered seats across 4 rows, LED aisle strips, curved constant-image-height cinema screen, motorized masking curtains, dynamic video-mood spotlights, projector light beam, clickable empty seats with smooth camera lerp, free-look mouse/touch rotation, and floating emoji reactions (`😂`, `😱`, `👏`, `❤️`).
- **Host-Authoritative Real-Time Sync:** 3-second heartbeat + immediate action broadcasts, NTP-style RTT/clock-offset calibration, smooth playback-rate drift correction (`0.95×`–`1.05×` for `>0.3s`), and hard seek (`>2.0s`). Automatic host promotion on disconnect.
- **Media Streaming:** HTML5 `<video>` mapped onto `THREE.VideoTexture`, supporting direct `.mp4`/`.webm` URLs, adaptive `.m3u8` HLS via `hls.js`, and host-to-many WebRTC `getDisplayMedia()` screen-sharing.
- **Live Environment Customization:** Host can switch themes (*Classic Red Velvet*, *Cyberpunk Neon*, *Starlight Rooftop*, *Minimalist IMAX*), screen brightness/glow, house lights dimmer (`0%`–`100%`), and aspect ratio (`16:9` ↔ `21:9`) live for every viewer.
