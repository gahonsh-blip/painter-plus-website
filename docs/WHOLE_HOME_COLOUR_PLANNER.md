# Painter Plus Whole-Home Colour Planner

## Scope
A browser-local project planner for multiple rooms and exterior areas. Clients can keep one photo per room, record wall width and height, select a coordinated four-part palette, choose a paint company, and print or export a room-by-room schedule.

## Colour combinations
The planner offers ten coordinated starting schemes. Each has four roles: main wall, feature wall, trim/doors and ceiling. HEX values are screen references only. The client can override each role for each room.

## Measurement and estimate model
Area = entered width × entered height. Paint litres = area × coats ÷ entered coverage × (1 + wastage percentage / 100). The default planning coverage is 110 ft²/L/coat and 10% wastage; these are editable assumptions, not a product guarantee. The current version does not perform perspective measurement from an uploaded photograph and does not subtract doors/windows. Do not treat image pixels as a real-world scale without calibration.

## Brand selection
The planner records the selected paint company per room but does not claim that a shade HEX is a manufacturer's official tint formula, does not invent product pack sizes, and does not auto-select a purchasable SKU. Verify shade name/code and coverage against the current physical shade card and product technical data sheet before ordering.

## Project storage and privacy
Project data and uploaded room photos are stored in the current browser's localStorage. They are not uploaded to a server or synced between devices. Export the JSON backup before clearing browser data. Avoid storing sensitive client information on shared devices.

## QA checklist
- Create a project and add multiple rooms.
- Enter dimensions, coats and per-room paint company.
- Select a palette, then override an individual room colour.
- Upload a small photo and confirm it reappears after reload.
- Check aggregate litres and room-by-room report.
- Export, clear browser state, import and verify restored project.
- Print / Save PDF and inspect the page breaks.
- Confirm estimates are labelled as planning estimates, not guaranteed quantities.

## Known limitations
- Manual dimensions only in this version; image-based perspective calibration is not implemented in this planner.
- One photo per room; browser storage limits apply.
- Brand selector is a record field, not a validated live catalogue integration.
- No cloud account, multi-device sync, painter dispatch, quote approval or server-side project archive.


## Saved room records
Each room has a Save this room action. It appends a snapshot of the room name, type, uploaded original photo, selected four colour values, paint company, dimensions, coats and estimate to the project record. Saved snapshots are included in the print/PDF report and JSON backup so a client can review the selections later. Editing the live room afterwards does not rewrite an earlier saved snapshot.

Important: the saved photo in this iteration is the uploaded original photo, accompanied by the saved colour swatches and HEX values. It is not yet a pixel-recoloured photograph. To avoid misleading clients, do not label it as a completed photo colour simulation. Integrating the existing Color Studio assisted wall-selection canvas and storing its rendered before/after output is a separate next implementation step; a user must mark the wall region and inspect the mask because automatic wall segmentation can be imperfect.
