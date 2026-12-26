# Contributing to JJK Vision Engine

Thank you for helping expand the Domain! Contributions to both the client-side web app (`web/`) and the desktop Python engine (`desktop-python/`) are welcome.

## Repository Layout

- `web/` — 100% client-side Vite + React + TypeScript AR/VFX web app (Vercel Root Directory: `web`)
- `desktop-python/` — Original OpenCV + MediaPipe + Pygame desktop engine
- `legacy-explorer/` — Archived editorial explorer app from the initial prototype

## Local Development

### Web App (`web/`)

```bash
cd web
npm install
npm run dev
```

Before opening a pull request, verify:

```bash
npm run typecheck
npm run build
```

Test both a desktop viewport (`1280×720`) and a portrait mobile viewport (`390×844`), including **Touch-Only Mode** when the camera is off or denied.

### Desktop Python App (`desktop-python/`)

```bash
cd desktop-python
pip install -r requirements.txt
python main.py
```

See `desktop-python/ONNX_EXPORT.md` if you are exporting a trained `gesture_model.pkl` to `.onnx` for `onnxruntime-web`.

## Coding Guidelines

- Keep all camera/video processing **100% on-device** — never upload frames or audio to external servers.
- Avoid auto-starting the microphone; voice commands must always require an explicit user action.
- Drive animations with clamped `deltaTime` so 60 / 90 / 120 Hz screens remain consistent.
- Respect `env(safe-area-inset-*)` on mobile notched displays.

## Good First Issues

- **Mahoraga Wheel**: Summon a rotating 8-handled Dharma wheel overlay on demand.
- **Boogie Woogie Swap Flash**: Add a clap-triggered invert/flash transition VFX + synthesized clap sound.
- **Malevolent Shrine Slash Trails**: Persistent drifting Cleave/Dismantle slash marks across the screen.
- **ONNX Model Loader**: Wire `onnxruntime-web` into `setOnnxClassifier()` in `web/src/engine/gesture.ts`.

## Pull Requests

1. Fork the repository and create a feature branch (`git checkout -b feat/my-technique`).
2. Keep changes focused and well-typed (`strict: true` in `web/tsconfig.json`).
3. Fill out the PR template and attach screenshots or a short screen recording for visual VFX changes.
