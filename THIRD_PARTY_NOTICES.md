# Third-party voice model

The feature tour can synthesize narration in the browser with the public Supertonic 3 ONNX model.

- Source code: [supertone-oss-archive/supertonic](https://github.com/supertone-oss-archive/supertonic) (archived)
- Browser model: [open-world-group/Supertonic-3-ONNX](https://huggingface.co/open-world-group/Supertonic-3-ONNX)
- Model license: OpenRAIL-M; its use-based restrictions apply to the model weights.
- Runtime: [Hugging Face Transformers.js](https://github.com/huggingface/transformers.js), Apache-2.0

The application downloads model files from Hugging Face when voice narration is first used. The model is cached by the browser for later visits. Ten bundled speaker styles are available (M1–M5 and F1–F5); the opening chorus layers these styles into thirteen audio tracks.
