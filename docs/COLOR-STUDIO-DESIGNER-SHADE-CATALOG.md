# Painter Plus Color Studio — Designer Shade Catalogue

Updated: 31 December 2026

## Research sources

The catalogue and workflow were researched against official Indian paint-brand resources:

- Asian Paints: Colour Finder, 2,200-shade catalogue overview, official shade-card directory and enamel shade-card PDF.
- Berger Paints: Colour Catalogue / Colour Finder, with published shade names and reference codes.
- Kansai Nerolac: official catalogue and individual shade pages, with shade families, code search, visualiser and suggested combinations.
- Indigo Paints: official Fan Deck, with interior/exterior collections and named numeric shade references.
- Dulux India: official interior/exterior shade-card library and Weathershield shade-card PDF.

Official references:
- https://www.asianpaints.com/color-finder.html
- https://www.asianpaints.com/resources/tools/catalogue-directory.html
- https://www.bergerpaints.com/colour/colour-catalogue
- https://www.nerolac.com/colour-catalogue
- https://indigopaints.com/fan-deck/
- https://www.dulux.in/en/colour-books-shade-cards

## What is integrated

- Brand filter for Asian Paints, Berger, Dulux, Indigo and Nerolac.
- Search by shade name, official shade code, brand or HEX.
- Colour-family filtering.
- A starter dataset of 110 named shade references taken from the above public brand resources.
- Eight quick designer combination directions: warm modern, sage calm, blue serenity, earth & clay, classic exterior, soft luxury, kids playful and modern contrast.
- Copyable selected shade details and brand/code in the quote URL.
- Source metadata kept in the client-side shade dataset.
- Service-worker cache version bumped to v48 and the catalogue script added to precache.
- Browser self-tests added for dataset load, brand filtering, source references and designer palette cards.

## Accuracy and brand-use notes

- Shade names and codes are brand references transcribed from public catalogue pages / shade-card PDFs. A code is product- and catalogue-specific; do not assume it is interchangeable across a brand's product ranges.
- HEX values are approximate screen previews for the named shade, not official factory tint formulas or guaranteed colourimetric matches. The digital sample is not a substitute for a physical shade card or a painted sample.
- The current integration is a curated starter catalogue, not every available shade in each brand's full catalogue. Official catalogues contain thousands of entries and are updated by the manufacturers; use the source links to confirm current availability and exact product compatibility before ordering.
- The Asian Paints sample codes in this starter set come from its published enamel shade card and are therefore marked as Asian Paints references, not claimed as a complete interior wall-emulsion range.
- Designer combinations are Painter Plus suggestions, not manufacturer-endorsed formulas or exact machine tint recipes.
- No brand logos or proprietary catalogue PDFs have been copied into the website. The feature stores a limited selection of names/codes and links to official sources.

## Verification checklist

- Confirm catalogue script loads before the photo editor script.
- Confirm brand selector filters the grid.
- Confirm search matches brand, code, name and HEX.
- Confirm clicking a branded shade updates the selected shade and quote metadata.
- Confirm combination cards show three selectable swatches.
- Run existing Color Studio browser self-test and complete GitHub Actions before declaring CI green.
- Verify production page and script after deployment.


## Lighting simulation and Master Match update

- Added room light intensity control (-45% dim to +55% bright) and a warm/cool temperature slider.
- Added paint colour depth / pigment strength control (35–100%).
- Lighting adjustments are applied to the uploaded image preview in-browser; warmth shifts the RGB balance and intensity adjusts exposure. Paint depth adjusts overlay strength.
- Added a Master Match Controller with 14 room/surface choices.
- Added 24 curated four-role palettes covering living rooms, bedrooms, kitchens, bathrooms, kids rooms, study, dining, prayer rooms, balconies, exterior facades, trims, gates, boundary walls, verandahs and woodwork.
- Each palette includes named role swatches (body, feature, trim, ceiling, plinth, gate or woodwork as appropriate). Tapping a swatch selects it for the photo preview.
- The Master Match action chooses a coordinated room palette and applies its main wall/body shade; individual swatches can then be auditioned on the selected photo region.
- Lighting is a visual approximation, not a physically calibrated lighting renderer. Actual appearance depends on the room's window orientation, weather, bulb type/CRI, wall finish and camera exposure. Test real paint samples in the room.

## Catalogue scale and limitations

The official brand sources publish very large, changing catalogues. Asian Paints describes a catalogue of about 2,200 wall shades and separates room, exterior body and exterior trim use cases. This project currently integrates a curated starter set of 110 branded shade/code references plus Painter Plus designer palette recipes. It does not yet contain every current shade SKU from all five manufacturers. Do not invent or infer manufacturer codes for generated colour variants. Full-market catalogue coverage requires licensed/official downloadable shade data or brand-approved feeds, product-range mapping and periodic refreshes.


## Save-button state regression — 1 January 2027

- Root cause: the whole-home `Save room` button was synchronized after photo import and initial page load, but not after flood-fill wall selection or brush/erase pointer changes. The mask could contain selected pixels while the button remained disabled.
- Fix: synchronize the button after wall selection, brush/erase pointer updates, undo and clear. Flood-fill now permits a one-pixel image to select its pixel rather than calculating a zero-pixel cap for very small images.
- Regression coverage: the Color Studio browser self-test verifies that Save room starts disabled, enables immediately after a one-pixel wall selection, and disables again after clearing the selection.
- The existing MIME regex on `main` was already correct at the time of this audit; the older PR #34 fix is present in the current source. Its remaining branch conflict is not evidence that the regex is still broken.
- Verification status: awaiting GitHub Actions for this fix branch. Do not mark the issue complete until the browser regression and full-site CI pass.

- Service-worker cache bumped from `painter-plus-v49` to `painter-plus-v50` so deployed clients fetch the corrected Color Studio script rather than retaining the old cached version.


## AI segmentation confidence and perspective-calibrated area — 1 January 2027

- The current browser AI path uses Transformers.js with the SegFormer ADE20K semantic-segmentation model. It runs in the browser; the model is fetched from the public model CDN on first use and then uses the browser model cache. The user's room photo remains local to the page's canvas and is not sent to a Painter Plus application server by this workflow.
- Wall-class model score is displayed separately from measurement confidence. It is not an accuracy percentage and must never be presented as square-foot certainty.
- Mask normalization now distinguishes probability masks (0–1) from byte masks (0–255); the previous mixed threshold could accept weak non-zero byte values as foreground.
- Added an optional four-corner reference calibration in the existing Color Studio. The user taps a known rectangular door in top-left, top-right, bottom-right, bottom-left order and confirms its actual width and height. A projective homography maps the selected wall mask into feet and sums transformed pixel-cell areas.
- The AI section now labels each record with an optional room / wall location and explicitly states that browser photo mode does not claim live phone-depth / ARCore scanning.
- Four-corner calibration is perspective-corrected for one planar wall only. If the photo shows multiple wall planes, erase the other planes and save each wall separately with its own reference. Window opening area is not separately reported in four-corner mode because the current reference belongs to one wall plane and the model may detect openings on other planes. Lens distortion, poor corner placement, occlusion, and segmentation errors can still affect results; verify critical dimensions on site.
- The quick door-pixel-ratio method remains available but is explicitly labelled approximate and assumes the door and selected wall lie on the same plane.
- Paint quantity remains a planning estimate using 110 sq ft/L/coat and 10% allowance. Manufacturer coverage varies by product, substrate, texture and application; confirm the chosen paint data before purchase.

### Research references

- Google ARCore Raw Depth API: https://developers.google.com/ar/develop/java/depth/raw-depth — raw depth can support measurement and shape detection, but has missing pixels and confidence values; textureless surfaces can have low confidence.
- ARCore supported devices: https://developers.google.com/ar/devices — Depth API availability is device-specific.
- MediaPipe Image Segmenter: https://developers.google.com/edge/mediapipe/solutions/vision/image_segmenter — on-device/browser image segmentation options; the generic DeepLab model is not a dedicated wall model.
- Transformers.js: https://huggingface.co/docs/transformers.js — browser-side inference architecture used by the current SegFormer integration.


## Unified photo + room-template experience and 2026 trend palettes — 2 January 2027

- Added one shared entry panel with two clear starts: upload a real room photo or open the classic room-template studio. This keeps both tools available while making the choice obvious.
- Added five Painter Plus designer palettes inspired by published 2026 directions: warm ivory / Moonlit Silk mood, indigo blues, olive-mineral neutrals, terracotta with ivory, and sage-stone exterior.
- Trend inspiration is deliberately labelled as designer interpretation. These HEX values are not official brand shade codes, tint recipes or claims that a manufacturer sells an identical shade.
- The five brand selectors remain Asian Paints, Berger, Dulux, Indigo and Nerolac. The current curated 110 shade references remain a starter catalogue, not every SKU from those manufacturers.
- Research grounding: Asian Paints ColourNext 2026 identifies Moonlit Silk and the IRL, Pastoral, Solar Punk and Day Dream directions; Dulux India names Free Groove, Mellow Flow and Slow Swing as its 2026 indigo family; Nerolac's catalogue highlights muted olive, warm neutrals, terracotta and soft grey combinations.
- User-facing guidance should continue to recommend viewing shortlisted shades in the actual room at different times and checking a physical shade card/sample before purchase. Screen HEX previews vary by display, lighting and paint product.
- Verification required: run full unit/browser QA, inspect both entry paths at desktop and mobile widths, check all 5 brand filters and search, confirm the new palette cards render and apply a swatch, then verify the deployed Pages page. No full catalogue import is claimed.


## Birla Opus added as the sixth brand — 2 January 2027

- Added Birla Opus as the sixth brand selector and linked its official colour catalogue.
- Added eight verified starter references with manufacturer shade names, codes and RGB values transcribed from official Birla Opus shade pages. HEX values are exact RGB-to-HEX conversions for screen preview only.
- Initial references: A moonlit pond (NN 9241), Moonlit walks (YG 8144), Moonlit castle (NN 9383), Moonlit rose (RR 3089), Taj in the moonlight (WW 0037), Chandni (WW 0142), A water moon (PP 4204), Kerala moon (WW 0044).
- Added an explicit sixth-brand coverage check to the browser self-test.
- Official source: https://www.birlaopus.com/colour-catalogue. Individual shade references: https://www.birlaopus.com/colour-catalogue/brown-grey-wall-paint-colours/a-moonlit-pond ; https://www.birlaopus.com/colour-catalogue/yellow-green-wall-paint-colours/moonlit-walks ; https://www.birlaopus.com/colour-catalogue/brown-grey-wall-paint-colours/moonlit-castle ; https://www.birlaopus.com/colour-catalogue/red-wall-paint-colours/moonlit-rose ; https://www.birlaopus.com/colour-catalogue/whites-and-off-whites-wall-paint-colours/taj-in-the-moonlight ; https://www.birlaopus.com/colour-catalogue/whites-and-off-whites-wall-paint-colours/chandni ; https://www.birlaopus.com/colour-catalogue/purple-wall-paint-colours/a-water-moon ; https://www.birlaopus.com/colour-catalogue/whites-and-off-whites-wall-paint-colours/kerala-moon .
- Retail-use palette groups are designer recommendations, not claims of official cross-brand tint compatibility. Brand shade codes remain product/range-specific. The official catalogues are changing and the website is a curated starter, not a complete catalogue import.
- Do not claim all six brands' full catalogues are imported. Use each manufacturer's official source and physical dealer shade card to confirm the exact product range, finish, availability and tint code before purchase.
