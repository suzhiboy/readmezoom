# ReadmeZoom AI focus suggestions

[Try the feature](https://suzhiboy.github.io/readmezoom/?example=ai&lang=en) · [Watch the walkthrough](https://suzhiboy.github.io/readmezoom/launch/ai-focus-walkthrough.mp4) · [AI OpenBuild](https://ai-openbuild.devpost.com/)

ReadmeZoom helps open-source maintainers show readers where to look in a screenshot. The AI feature creates a first draft of the tour by reading the screenshot and proposing editable zoom targets with captions. It saves the manual work of finding and labeling each region.

## Try it

1. Open the AI example or drop in your own screenshot. Choose the screenshot language and select **Suggest focus points**.
2. Review the recognized lines and exclude any text you would rather leave out. Select **Add selected focus points** to create the markers.
3. Adjust their captions, zoom levels, or hold times. Select **Preview**, then export the tour as SVG for a README.

The example starts with zero markers and uses ReadmeZoom's own synthetic terminal illustration. The recognition model reads the rendered pixels. The recorded Chromium run proposed “trail - project workspace”, “Scanning Markdown links”, and “Report saved to”. On a second synthetic image used for testing, it identifies “Install dependencies”, “Run the preview”, and “Open the README”. Choosing two creates two points centered over the corresponding text.

![The focus suggestions panel shows three recognized terminal lines before they are added to the canvas.](assets/ai-focus-suggestions.png)

## Model and implementation

- Tesseract.js 7.0.0 runs Tesseract's LSTM OCR engine in a local WebAssembly worker. The pinned English and Simplified Chinese language data are the integerized `4.0.0_best_int` models from [naptha/tessdata](https://github.com/naptha/tessdata). The original [Tessdata Best models](https://github.com/tesseract-ocr/tessdata_best) and [Tesseract.js](https://github.com/naptha/tesseract.js) use Apache-2.0. Refer to the [bundled notices](../public/third-party-notices.txt).
- The model returns text, bounding boxes, and confidence. ReadmeZoom ranks lines using confidence and text height, filters weak and nearby duplicates, and uses each selected line's center and text as the zoom target and draft caption.
- React, TypeScript, and Vite provide the editor. The web build serves the model and worker from the same origin. The desktop build bundles them. The feature reads screenshot pixels on the device and does not require credentials or a model API.
- The existing editor, camera animation, import/export formats, and terminal illustration were present at the [baseline commit](https://github.com/suzhiboy/readmezoom/commit/ed641f99ee3ee6b6a30705d596d5695d0384d389). The event entry adds the OCR integration, focus ranking and review flow, model asset bundling, AI example, and tests. Codex assisted with implementation, tests, and documentation. The language models were reused as distributed.

## Testing and limitations

`npm test` checks ranking, reading order, the point limit, and rejection of low-confidence lines and duplicate locations. The Playwright integration test runs the bundled neural model on a synthetic PNG, checks the recognized lines, applies a subset, edits a caption, and verifies normalized coordinates in the saved project. The test also checks that the UI makes no third-party HTTP requests during recognition.

The engine reads text. It may skip tiny, low-contrast, stylized, or icon-only targets and can misread punctuation in terminal commands. Users can review the output and place points manually for details the model misses. The automated integration fixture covers English; a local Chromium run also recognized three lines on a Simplified Chinese fixture. No production accuracy percentage has been measured.
