# Color Studio upload bug — investigation and fix

Date: 31 December 2026  
Repository: gahonsh-blip/painter-plus-website  
Affected page: /color-studio.html

## User-visible symptom

Windows File Explorer repeatedly displayed: **The cloud file provider is not running. [Error 0x8007016A]** while selecting a JPG from a phone-linked / cloud-backed WhatsApp Pictures location. The image did not reach the browser file input, so the Color Studio could not start importing it.

## Root cause

The error is emitted by Windows Cloud Files / Files On-Demand integration, before the page receives a usable File object. It is not an HTTP upload failure and not evidence that the Color Studio sent the photo to a server. The selected path shown in the screenshot is under a CrossDevice / phone-linked WhatsApp folder, which can contain cloud-backed placeholders. Browser JavaScript cannot start or repair a stopped Windows cloud-file provider.

## Changes made

- Added a resilient photo decoder: use createImageBitmap when available, then fall back to the Image/object-URL path.
- Added clear error recovery text for cloud-backed files, unsupported files, oversized photos and decode failures.
- Added drag-and-drop import as an alternate route once a file is available locally.
- Reset the file input after selection so the same file can be retried.
- Added browser self-test coverage for a generated PNG import, recovery guidance and the drop target.
- Kept local-only processing; no image upload endpoint or external image transfer was introduced.

## User-side workaround for Windows 0x8007016A

1. Open the photo in the phone/WhatsApp app and use Download / Save as to a normal local folder such as Pictures or Desktop.
2. Wait until the local download/copy has completed; if File Explorer shows a cloud icon or pending sync, make the file available offline / download it first.
3. In Color Studio, select that local copy. Alternatively, drag the downloaded local copy onto the photo preview.
4. If Windows still reports 0x8007016A for files in that folder, restart the relevant cloud sync provider (for example OneDrive) and verify its account/sync status, or use a folder outside the phone-linked/cloud-backed location.

## Verification boundary

The code now handles browser-side decoding and provides a local-file fallback. It cannot repair a Windows provider that fails before the browser receives the file. Automated browser CI and production deployment must be checked after the pull request; this document does not claim that a physical Windows cloud-provider issue was reproduced or fixed by website code.
