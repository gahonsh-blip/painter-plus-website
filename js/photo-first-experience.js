/* Photo-first, zero-clutter client experience.
 * All room intelligence stays behind the scenes. The client uploads a photo,
 * waits while the existing on-device segmenter detects surfaces, then taps a
 * shade. No model/configuration controls are exposed in the customer flow.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const host = $('photo-colour-lab');
  if (!host) return;

  const style = document.createElement('style');
  style.textContent = `
    /* Keep the customer journey intentionally simple; engines remain active. */
    #pp-smart-choice, #pp-ai-design-suite, #pp-field-metrology, .pp-unified-start, .cs-hero-actions a[href='#classic-studio'],
    .pp-lighting-controls, .pp-master-controller, .pp-combo-heading,
    #pp-combo-grid, #pp-ai-project, .pp-brand-sources,
    .pp-colour-search, #pp-brand-filter, .pp-catalog-note,
    .pp-colour-families, .pp-custom-shade, .pp-selected-shade,
    .pp-photo-actions:not(.pp-export-actions), .pp-adjust-row,
    .pp-canvas-hint, .pp-lab-foot { display:none !important; }
    .pp-lab-heading p { max-width:42rem; }\n    /* Keep legacy demo geometry alive for existing QA, but remove it from the customer viewport. */\n    #classic-studio { display:block !important; position:absolute !important; left:-100000px !important; top:0 !important; width:1100px !important; visibility:hidden !important; pointer-events:none !important; }
    .pp-photo-panel { position:relative; }
    .pp-photo-stage { min-height:260px; }
    .pp-scan-overlay { position:absolute; z-index:5; inset:0; display:none; place-content:center;
      text-align:center; padding:24px; background:rgba(10,31,25,.78); color:#fff; }
    .pp-scan-overlay.is-active { display:grid; }
    .pp-scan-ring { width:54px;height:54px;border:4px solid #ffffff55;border-top-color:#9be5bd;
      border-radius:50%;animation:pp-scan-spin .85s linear infinite;margin:0 auto 15px; }
    .pp-scan-title {font-size:1.12rem;font-weight:850}
    .pp-scan-copy {font-size:.86rem;opacity:.9;margin-top:7px}
    .pp-scan-track {height:5px;max-width:250px;width:70vw;background:#ffffff35;border-radius:99px;overflow:hidden;margin:17px auto 0}
    .pp-scan-track i {display:block;width:35%;height:100%;background:#9be5bd;border-radius:99px;animation:pp-scan-progress 1.5s ease-in-out infinite}
    @keyframes pp-scan-spin {to{transform:rotate(360deg)}}
    @keyframes pp-scan-progress {0%{transform:translateX(-110%)}100%{transform:translateX(310%)}}
    .pp-colour-panel { position:relative; }
    .pp-colour-panel:before {content:'Choose a colour';display:block;font-size:1.15rem;font-weight:850;color:#173d30;margin:0 0 12px}
    .pp-step {display:none}
    .pp-shade-grid {max-height:none;grid-template-columns:repeat(4,minmax(0,1fr));gap:9px}
    .pp-shade {padding:5px;border-radius:11px}
    .pp-shade span {height:48px}
    .pp-shade small {font-size:.7rem;font-weight:750}
    .pp-shade em {display:none}
    .pp-shade.is-active {outline:3px solid #176b55;outline-offset:1px}
    .pp-photo-toolbar {min-height:48px}
    .pp-first-save-row {display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-top:1px solid #edf1ef}
    .pp-first-save-row button {min-height:44px;padding:10px 16px;border:0;border-radius:10px;background:#176b55;color:white;font-weight:800}
    .pp-first-save-row output {font-size:.76rem;color:#526b60}
    @media(max-width:560px){.pp-shade-grid{grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}.pp-shade span{height:40px}.pp-shade small{font-size:.62rem}.pp-scan-title{font-size:1rem}}
  `;
  document.head.appendChild(style);\n  const legacyDemo = $('classic-studio');\n  if (legacyDemo && 'open' in legacyDemo) legacyDemo.open = true;

  const stage = $('pp-photo-stage');
  const overlay = document.createElement('div');
  overlay.className = 'pp-scan-overlay';
  overlay.setAttribute('role','status');
  overlay.setAttribute('aria-live','polite');
  overlay.innerHTML = '<div><div class="pp-scan-ring" aria-hidden="true"></div><div class="pp-scan-title">कृपया प्रतीक्षा करें…</div><div class="pp-scan-copy">फोटो स्कैन हो रही है · दीवारें और कमरे की सतहें पहचानी जा रही हैं</div><div class="pp-scan-track"><i></i></div></div>';
  stage?.appendChild(overlay);

  const saveRow = document.createElement('div');
  saveRow.className = 'pp-first-save-row';
  saveRow.innerHTML = '<output id="pp-first-choice-status" aria-live="polite">रंग चुनें और कमरे में उसका परिणाम देखें।</output><button id="pp-first-save" type="button" disabled>रंग सेव करें</button>';
  $('pp-shade-grid')?.insertAdjacentElement('afterend',saveRow);

  let scanStarted = 0, scanDone = false, minimumTimer = null;
  function showScanning() {
    scanStarted = Date.now();
    scanDone = false;
    overlay.classList.add('is-active');
    $('pp-photo-status').textContent = 'Scanning room…';
    $('pp-first-choice-status').textContent = 'AI दीवारों और सतहों को पहचान रहा है…';
    $('pp-first-save').disabled = true;
    const messages = [
      'फोटो की गुणवत्ता और रोशनी जाँची जा रही है…',
      'दीवारों के किनारे और कोने पहचाने जा रहे हैं…',
      'दरवाजे, खिड़कियाँ और दूसरी सतहें अलग की जा रही हैं…',
      'पेंट प्रीव्यू तैयार किया जा रहा है…'
    ];
    let index = 0;
    clearInterval(minimumTimer);
    minimumTimer = setInterval(() => {
      if (scanDone) return;
      overlay.querySelector('.pp-scan-copy').textContent = messages[Math.min(index++, messages.length - 1)];
    }, 1350);
  }
  function finishScanning(ok, message) {
    scanDone = true;
    const wait = Math.max(0, 5000 - (Date.now() - scanStarted));
    setTimeout(() => {
      overlay.classList.remove('is-active');
      clearInterval(minimumTimer);
      $('pp-photo-status').textContent = ok ? 'Room scan complete · choose a colour' : 'Photo ready · automatic scan unavailable';
      $('pp-first-choice-status').textContent = message || (ok ? 'दीवारें चुन ली गई हैं। अब नीचे रंग चुनें।' : 'इस फोटो में ऑटोमैटिक पहचान उपलब्ध नहीं हुई।');
      $('pp-first-save').disabled = !window.PPPhotoColourLab?.getState?.().loaded;
    }, wait);
  }

  window.addEventListener('pp-photo-loaded', showScanning);
  window.addEventListener('pp:room-ai-complete', event => {
    const meta = event.detail || window.PPRoomAIResult;
    const wallReady = !!(meta && meta.wallPixels > 0 && window.PPPhotoColourLab?.getState?.().selectedPixels > 0);
    finishScanning(wallReady, wallReady
      ? 'दीवारें और उपलब्ध सतहें अपने आप चुन ली गई हैं। नीचे कोई भी रंग टैप करें।'
      : 'फोटो स्कैन हुई, लेकिन पेंट करने योग्य दीवार भरोसे से नहीं मिली।');
  });

  // Surface palette selection is already wired to the renderer. This handler
  // only updates the simple customer-facing confirmation and save affordance.
  $('pp-shade-grid')?.addEventListener('click', event => {
    if (!event.target.closest('[data-hex]')) return;
    const selected = window.PPPhotoColourLab?.getState?.();
    $('pp-first-choice-status').textContent = 'चुना गया रंग कमरे के पहचाने गए पेंटेबल हिस्सों पर लागू है।';
    $('pp-first-save').disabled = !selected?.loaded;
  });

  $('pp-first-save').addEventListener('click', () => {
    const state = window.PPPhotoColourLab?.getState?.();
    const canvas = $('pp-room-canvas');
    if (!state?.loaded || !canvas) return;
    try {
      const record = {
        schema: 'painterplus-room-choice-v1',
        savedAt: new Date().toISOString(),
        shade: state.shade,
        shadeName: state.shadeName,
        brand: state.brand,
        shadeCode: state.shadeCode,
        preview: previewCanvas.toDataURL('image/jpeg', .68)
      };
      const key = 'painterplus.saved-room-choices.v1';
      const records = JSON.parse(localStorage.getItem(key) || '[]');
      records.unshift(record);
      localStorage.setItem(key, JSON.stringify(records.slice(0, 5)));
      $('pp-first-choice-status').textContent = 'आपका चुना हुआ रंग और रूम प्रीव्यू इस डिवाइस पर सेव हो गया।';
    } catch (_) {
      $('pp-first-choice-status').textContent = 'सेव नहीं हो पाया। फोटो का प्रीव्यू डाउनलोड करके सुरक्षित रखें।';
    }
  });

  // The segmentation module may fail to load on a restricted/offline browser.
  // Surface the real failure without exposing internal controls to customers.
  const summary = $('pp-ai-project-status');
  if (summary && window.MutationObserver) {
    new MutationObserver(() => {
      const value = summary.textContent || '';
      if (/could not load or run|could not confidently identify/i.test(value)) {
        finishScanning(false, 'ऑटो स्कैन उपलब्ध नहीं हुआ। बेहतर रोशनी वाली फोटो के साथ फिर कोशिश करें।');
      }
    }).observe(summary, {childList:true,subtree:true,characterData:true});
  }
})();
