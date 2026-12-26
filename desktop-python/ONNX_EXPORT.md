# Exporting `gesture_model.pkl` to ONNX (Optional)

The web application (`web/`) uses fast, zero-dependency geometric rules by default and includes a clean hook in `web/src/engine/gesture.ts` (`setOnnxClassifier`) for future [`onnxruntime-web`](https://onnxruntime.ai/) inference when confidence exceeds `0.82`.

You do **not** need to install `skl2onnx` or modify `requirements.txt` to run the desktop Python app or the web app.

## 1. Install optional export tools (in a separate venv if preferred)

```bash
pip install skl2onnx onnxruntime
```

## 2. Export your trained Random Forest pipeline

Run this from inside `desktop-python/` after running `collect_data.py` and `train_model.py` (which produces `gesture_model.pkl`):

```python
import pickle
from skl2onnx import convert_sklearn
from skl2onnx.common.data_types import FloatTensorType

with open("gesture_model.pkl", "rb") as f:
    pipeline = pickle.load(f)

# Exact feature vector length produced by modules/gesture.py:
# 63 normalized 3D landmarks + 5 MCP angles + 5 extension ratios
# + 3 palm normal components + 1 openness + 1 tip x-spread = 78 floats
initial_type = [("float_input", FloatTensorType([None, 78]))]

onnx_model = convert_sklearn(
    pipeline,
    initial_types=initial_type,
    options={id(pipeline.named_steps["clf"]): {"zipmap": False}},
)

with open("gesture_model.onnx", "wb") as f:
    f.write(onnx_model.SerializeToString())

print("Saved gesture_model.onnx (input shape [None, 78], zipmap=False)")
```

## 3. Load in the web app

Copy `gesture_model.onnx` into `web/public/models/gesture_model.onnx`, install `onnxruntime-web` in `web/`, and register a classifier via `setOnnxClassifier(fn)` inside `web/src/engine/gesture.ts`.
When the ONNX classifier returns confidence `> 0.82`, it overrides the geometric fallback; otherwise the geometric rules remain active.

## Feature vector contract (78 floats)

| Slice | Count | Description |
| --- | ---: | --- |
| `0..62` | 63 | Wrist-relative `(x, y, z)` for all 21 landmarks, divided by `‖lm[9].xy - lm[0].xy‖ + 1e-6` |
| `63..67` | 5 | Finger MCP angles (radians) for pairs `(2,4), (5,8), (9,12), (13,16), (17,20)` |
| `68..72` | 5 | Finger extension ratios `‖tip.xy - wrist.xy‖ / (‖mcp.xy - wrist.xy‖ + 1e-6)` |
| `73..75` | 3 | Palm normal `cross(lm[5] - wrist, lm[17] - wrist)` |
| `76` | 1 | `hand_openness = mean(finger_extensions)` |
| `77` | 1 | `spread = std([lm[t].x for t in [4, 8, 12, 16, 20]])` |

Class label order matches `pipeline.classes_`:
`["GOJO_CROSS", "GOJO_OPEN", "NEUTRAL", "SUKUNA_CLAW", "SUKUNA_FIST"]`.
