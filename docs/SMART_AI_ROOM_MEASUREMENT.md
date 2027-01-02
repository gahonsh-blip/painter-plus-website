# Smart AI Room Measurement & Paint Planner
Date: 2027-01-01

## User flow
1. Upload a JPG/PNG/WebP room photo in the existing Color Studio.
2. Transformers.js runs the quantized SegFormer ADE20K semantic-segmentation model in the browser. It labels wall, door, window, floor and ceiling pixels where the model exposes those classes.
3. The app automatically paints only the wall segmentation mask. Existing colour palette, finish, lighting and brush/erase tools remain available for review/refinement.
4. Save appends a numbered immutable room snapshot with the rendered preview, selected shade, finish, reference method, paint quantity estimate and timestamp. New Photo starts another analysis without deleting prior records. Export JSON and print A4 report are available.
5. Records remain in localStorage on the current browser. Export before clearing browser data or switching devices.

## Measurement honesty
A monocular room photo does not contain a guaranteed real-world scale. This implementation estimates visible wall area only when a door segmentation is detected, using a configurable code default assumption of 3 ft × 7 ft (21 sq ft) as a reference. The current UI clearly labels this as approximate and includes a warning to confirm the actual door dimensions and on-site measurements. Window pixel area is reported as a same-plane estimate; it is not subtracted from the wall paint mask because segmentation normally excludes the opening from wall pixels. If no door reference is found, the preview can be shown but the app does not fabricate square feet or enable a measured record.

## Important limitations
- SegFormer ADE20K is semantic segmentation, not a purpose-trained architectural measurement model. It can miss, merge or misclassify surfaces; user review and existing brush/erase tools remain important.
- The 3×7 ft reference is an assumption, not a fact. Different door dimensions, perspective, lens distortion, depth and different wall planes affect area error. A single-door pixel ratio is not survey-grade. Confirm dimensions on site before purchasing paint or issuing a final quote.
- No automatic reliable 3D reconstruction, multi-view scale fusion, calibrated camera model, depth sensor or server-side AI is included.
- Model weights download from Hugging Face CDN on first use. Inference runs locally in the browser; no photo is sent to an app backend by this code. Device memory/CPU may affect speed.
- Project data and compressed preview images remain in browser localStorage and are not synced across devices.

## QA
Pure tests: `node tests/room-intelligence.test.js`.
Browser integration needs a live browser with network access for the model download. Check wall mask, opening exclusion, colour render, save serial, reload persistence, new-photo flow, export and print on desktop + Android. Never claim survey accuracy from a single uncalibrated photo.


## Accuracy and lighting calibration clarification (2027-01-02)

- The door pixel-ratio method is a provisional same-plane estimate. It does not have a certified percentage accuracy; model segmentation scores are not measurement accuracy.
- Four-corner calibration applies a projective transform to the selected wall mask. It is still dependent on correctly tapping the real reference corners, the entered physical door dimensions, a single planar wall, camera lens distortion and wall-mask quality. Verify results against a tape measure before quoting or purchasing materials.
- Lighting controls are a relative screen preview. Exposure is adjusted in EV using a linear-light sRGB transform; warmth is a relative red/blue tint shift. Neither control measures physical lux or correlated colour temperature. Monitor calibration, camera auto-exposure/white balance, daylight and actual bulbs affect the displayed result.
- A defensible accuracy percentage requires a labelled benchmark set of real room photos with tape-measured dimensions and reference lighting measurements, then error statistics such as MAE, median absolute percentage error and 95th-percentile error. Until that study is completed, the UI must not claim a numeric accuracy percentage.
