# JJK Vision Engine — Domain Expansion

A real-time **Jujutsu Kaisen** hand-tracking & AR VFX engine that runs **100% client-side in the browser** on phones, tablets, and laptops—with zero backend servers, zero installs, and complete privacy. The original Python desktop engine is preserved in [`desktop-python/`](./desktop-python/).

> **Live App:** [https://cvprojectjjk-lxp3.vercel.app/](https://cvprojectjjk-lxp3.vercel.app/)

[![Live Demo](https://img.shields.io/badge/Live%20Demo-cvprojectjjk--lxp3.vercel.app-000000?style=for-the-badge&logo=vercel)](https://cvprojectjjk-lxp3.vercel.app/)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8?style=for-the-badge)](./LICENSE)
[![Client-Side Only](https://img.shields.io/badge/Privacy-100%25%20On--Device-10b981?style=for-the-badge)](#privacy--local-processing)

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRajy777%2Fcvprojectjjk&root-directory=web)

> **Vercel Root Directory:** Set **Root Directory** to `web` when deploying. `web/vercel.json` already configures SPA fallback rewrites and `Permissions-Policy: camera=(self), microphone=(self)`.

---

## Features

- **Real-Time Hand Tracking (`@mediapipe/tasks-vision`)**: Runs locally via WebAssembly/WebGL (up to 2 hands, detection/tracking confidence `0.75`) with optional `--debug` landmark overlay.
- **78-Feature Gesture Pipeline**: Exact port of the Python feature extractor (63 normalized 3D wrist-relative landmarks, 5 MCP angles, 5 extension ratios, 3 palm normal components, openness, and fingertip x-spread) with 5-frame majority-vote smoothing (`≥ 4` votes) and an ONNX loader hook (`setOnnxClassifier`) for future `onnxruntime-web` models.
- **Motion & Automatic Black Flash**: Per-hand velocity/acceleration tracking normalized against a `1280×720` baseline so flicks on portrait phones trigger Black Flash (`speed > 900 px/s`, `accel > 4000 px/s²`, `≥ 110°` reversal, `1.2s` cooldown) as reliably as desktop webcams.
- **Cinematic VFX Sequencers**:
  - **Gojo Mode** & **Infinite Void** (`4.0s` sequence with 55 glass shards, 14 rotating chunks, expanding cyan rings, 120-star field, and typewriter title card)
  - **Sukuna Mode** & **Malevolent Shrine** (`4.0s` sequence with blood-red sky, 20 drifting clouds, layered shrine silhouette, slash streaks, and 30 rising embers)
  - **Black Flash** (`0.35s` flash, twin shockwave rings, jagged crimson/black lightning, sparks, and micro-shake)
  - **Hollow Purple** (`2.5s` Red × Blue convergence into void detonation)
- **Procedural Web Audio**: Zero binary audio downloads—all 4 SFX (`domain_expansion`, `black_flash`, `sukuna_activate`, `hollow_purple`) are synthesized in-memory behind a dynamics compressor limiter and unlocked strictly on user tap for iOS Safari compatibility.
- **Touch-Only Fallback Mode**: Full animations, particles, and audio on a dark cosmic backdrop when camera access is skipped, denied, or unavailable.
- **Mobile-First Controls Dock**: Translucent bottom dock respecting `safe-area-inset-*` on notched phones with camera flip, landmarks toggle, optional voice toggle, mute, and help modal.

---

## Privacy & Local Processing

**Your camera and microphone never leave your device.**

- All video frames and MediaPipe hand landmarks are processed **100% locally inside your browser**.
- Nothing is recorded, stored, or uploaded to any server.
- The microphone **never auto-starts**—voice recognition only activates when you explicitly tap the mic button (and gracefully displays a `Voice N/A` badge on browsers without Web Speech API support).

---

## Unified Controls

| Action | Hand Gesture (Camera) | Touch Dock | Voice Command (Optional) | Keyboard (Desktop) |
| --- | --- | --- | --- | --- |
| **Reversal: Red (赫)** | Left index finger (`INDEX_ONLY`) | — | — | — |
| **Lapse: Blue (蒼)** | Right index finger (`INDEX_ONLY`) | — | — | — |
| **Hollow Purple (虚式「茈」)** | Combine left + right index fingertips | **Purple** | “Hollow” / “Convergence” | `P` |
| **Black Flash Fist (黒閃)** | Closed fist (black-blue neon fist of fire) | — | — | — |
| **Black Flash Impact** | Fast fist punch / flick (≥110° reversal) | **Flash** | “Black Flash” | `B` |
| **Infinite Void (無量空処)** | Index + middle crossed (`GOJO_CROSS`, hold `0.4s`) | **Domain** | “Domain Expansion” / “Infinite Void” | `D` |
| **Malevolent Shrine (伏魔御廚子)** | Middle + ring up (`SUKUNA_SIGN`) or double fist together (`0.4s`) | **Domain** | “Malevolent Shrine” | `D` |
| **Mahoraga Wheel (魔虚羅)** | Full open palm (all 5 fingers straight) | **Wheel** | — | `W` |
| **Gojo Mode** | — | **Gojo** | “Gojo” / “Satoru” | `G` |
| **Sukuna Mode** | Curved claw (`SUKUNA_CLAW`) | **Sukuna** | “Sukuna” / “Ryomen” | `S` |
| **Toggle Landmarks** | — | Eye icon | — | `L` |
| **Flip Camera** | — | Flip icon | — | — |
| **Mute / Unmute** | — | Volume icon | — | `M` |
| **Stop Effect / Close Modal** | — | — | — | `ESC` |

> In **Touch-Only Mode**, tap or drag anywhere on the canvas to emit cursed energy particles.

---

## Local Development

### Web App (`web/`)

```bash
cd web
npm install
npm run dev
```

Type-check and build for production:

```bash
npm run typecheck
npm run build
npm run preview
```

### Desktop Python App (`desktop-python/`)

The original OpenCV + MediaPipe + Pygame version is intact in [`desktop-python/`](./desktop-python/):

```bash
cd desktop-python
pip install -r requirements.txt
python main.py
```

For optional `.pkl` → `.onnx` model export instructions, see [`desktop-python/ONNX_EXPORT.md`](./desktop-python/ONNX_EXPORT.md).

### Archived Prototype

The previous editorial explorer prototype has been preserved in [`legacy-explorer/`](./legacy-explorer/).

---

## Repository Structure

```text
├── web/                  # Standalone Vite + React + TypeScript app (Vercel Root Directory)
│   ├── src/
│   │   ├── engine/       # camera, handTracker, gesture, motion, particles, effects, sequencer, audio, voice, renderer
│   │   ├── components/   # StartOverlay, HudOverlay, ControlsBar, HelpModal
│   │   └── types/jjk.ts  # Shared types
│   └── vercel.json       # SPA rewrites + camera/mic Permissions-Policy
├── desktop-python/       # Original Python engine + optional ONNX export guide
├── legacy-explorer/      # Archived JJK editorial explorer prototype
├── .github/              # Issue & PR templates
├── CONTRIBUTING.md
├── LICENSE               # MIT License
└── README.md
```

---

## Roadmap & Good First Issues

- [ ] **Mahoraga Wheel** — Rotating 8-handled Dharma wheel summoning animation + SFX
- [ ] **Boogie Woogie Swap Flash** — Clap-triggered frame invert & swap distortion flash
- [ ] **Malevolent Shrine Slash Trails** — Persistent Cleave/Dismantle slash marks
- [ ] **ONNX Model Loader** — Load exported `gesture_model.onnx` in-browser via `onnxruntime-web`

Contributions are welcome! Check out [`CONTRIBUTING.md`](./CONTRIBUTING.md) and open an issue or pull request.

---

## License

Released under the [MIT License](./LICENSE).
