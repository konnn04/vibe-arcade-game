# MediaPipe hand tracking

[MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) 1.5.0 and the Hand Landmarker model (float16, version 1), by Google, licensed under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).

- `vision_bundle.mjs`, `vision_wasm_internal.js`, `vision_wasm_internal.wasm`: npm package `@mediapipe/tasks-vision` 1.5.0.
- `hand_landmarker.task`: `storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/`, SHA-256 `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`.

**Changed by us:** in `vision_bundle.mjs` the usage log sender returns at once and its address is removed, as is the default download address. Nothing is sent to Google, and the camera picture never leaves the phone. Repeat this change when upgrading.
