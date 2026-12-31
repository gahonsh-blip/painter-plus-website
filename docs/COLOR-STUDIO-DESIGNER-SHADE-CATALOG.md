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
- A starter dataset of more than 70 named shade references taken from the above public brand resources.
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
