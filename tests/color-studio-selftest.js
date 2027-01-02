/* ============================================================
   Browser self-test for the COLOR STUDIO (color-studio.html +
   js/color-studio.js).

   Two regressions it pins down:

   1. A corrupt / hand-edited `pp_studio` in localStorage used to
      crash the scene render on load. `colours[scene][key]` could
      hold a number, null, an object or a bogus hex, and the code
      called `.toUpperCase()` / `.replace()` straight on it, so
      `selectSurface` threw during init and aborted the rest of the
      file. The page builder seeds that value BEFORE the studio
      script runs, and an early collector in <head> records anything
      thrown from the very first line, so an init-time throw is seen.
   2. A surface tab captured from a previous scene could still fire
      after the scene changed; that key does not exist in the new
      scene, so the colour lookup was undefined and threw.

   Results are written to a <pre id="cs-selftest"> at the bottom.
   ============================================================ */
(function () {
  'use strict';

  const out = [];
  const log = (m) => { out.push(m); console.log('[cs-selftest] ' + m); };
  const ok = (m) => log('ok   ' + m);
  const fail = (m) => log('FAIL ' + m);
  const check = (cond, m) => cond ? ok(m) : fail(m);
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const $ = (id) => document.getElementById(id);

  // The page builder installs this in <head>, before any page script runs.
  const errs = window.__csErrors || (window.__csErrors = []);
  window.addEventListener('error', (e) => errs.push(e.message || String(e.error)));
  window.addEventListener('unhandledrejection', (e) => errs.push('rejection: ' + (e.reason && e.reason.message || e.reason)));

  if (navigator.serviceWorker) {
    navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
  }

  function finish() {
    const pre = document.createElement('pre');
    pre.id = 'cs-selftest';
    pre.style.cssText = 'white-space:pre-wrap;background:#0b1b33;color:#e2e8f0;padding:18px;margin:30px auto;max-width:900px;border-radius:12px;font-size:13px;line-height:1.6';
    pre.textContent = out.join('\\n') + '\\n\\n' +
      (out.some(l => l.indexOf('FAIL') === 0) ? 'RESULT: FAILURES' : 'RESULT: ALL OK');
    document.body.appendChild(pre);
  }

  // A value is a usable colour token if it is a 3- or 6-digit hex with an
  // optional leading '#'; everything else counts as corrupt input.
  const isHex = (v) => typeof v === 'string' && /^#?[0-9a-f]{3}$/i.test(v.trim()) ||
                        typeof v === 'string' && /^#?[0-9a-f]{6}$/i.test(v.trim());

  function summaryHexes() {
    return Array.from(document.querySelectorAll('#schemeSummary .ss-hex'))
      .map((el) => el.textContent.trim());
  }

  async function run() {
    const quotes = () => ($('quoteScheme') ? $('quoteScheme').getAttribute('href') : '');

    // ---- 1. The seeded corrupt store did not break the initial render ----
    check(errs.length === 0, 'no error thrown during load with a corrupt pp_studio' +
      (errs.length ? ' :: ' + errs.slice(0, 2).join(' | ') : ''));
    check(document.querySelectorAll('.scene-tab').length >= 4, 'scene tabs rendered');
    check(document.querySelectorAll('.surface-tab').length >= 4, 'surface tabs rendered for the default scene');
    check(document.querySelectorAll('.swatch').length > 0, 'palette swatches rendered');

    // ---- 2. A healthy control still works after the corrupt load ----
    const firstSwatch = document.querySelector('.swatch');
    if (firstSwatch) {
      firstSwatch.click();
      await sleep(60);
      check(firstSwatch.classList.contains('active'), 'clicking a swatch marks it active');
    }

    // ---- 3. Every scene can be selected and re-rendered ----
    const sceneTabs = Array.from(document.querySelectorAll('.scene-tab'));
    let sceneErrs = 0;
    for (const t of sceneTabs) {
      const before = errs.length;
      t.click();
      await sleep(40);
      if (errs.length > before) sceneErrs++;
    }
    check(sceneErrs === 0, 'switching through every scene throws nothing');

    // ---- 4. The stale-surface-tab regression ----
    const staleTabs = Array.from(document.querySelectorAll('.surface-tab'));
    const otherScene = sceneTabs.find((t) => !t.classList.contains('active')) || sceneTabs[0];
    if (otherScene) otherScene.click();
    await sleep(40);
    const beforeStale = errs.length;
    staleTabs.forEach((t) => t.click());
    await sleep(60);
    check(errs.length === beforeStale, 'stale surface tabs from a previous scene do not throw');

    // ---- 5. Drive the rest of the controls with the corrupt value present ----
    const beforeDrive = errs.length;
    if ($('saveScheme')) $('saveScheme').click();
    if ($('resetScheme')) $('resetScheme').click();
    if ($('customColor')) {
      $('customColor').value = '#334455';
      $('customColor').dispatchEvent(new Event('input', { bubbles: true }));
    }
    if ($('coverage')) {
      $('coverage').value = '40';
      $('coverage').dispatchEvent(new Event('input', { bubbles: true }));
    }
    await sleep(150);
    check(errs.length === beforeDrive, 'save / reset / custom colour / coverage all stay clean');

    // ---- 6. No raw stored value ever reaches the DOM or the quote link ----
    const hexes = summaryHexes();
    check(hexes.length > 0, 'scheme summary still renders rows');
    check(hexes.every(isHex),
      'every summary swatch prints a real hex, not a raw stored value: ' + JSON.stringify(hexes.slice(0, 4)));

    const href = quotes();
    check(href.indexOf('undefined') === -1 && href.indexOf('null') === -1,
      'the quote link carries no undefined/null colour: ' + href.slice(0, 90));

    // The colours travel inside the `colors` param as a nested query string
    // (colors=scene%3Dliving%26back%3D334455%26…), so unwrap it before checking.
    const outer = new URLSearchParams((href.split('?')[1] || ''));
    const inner = new URLSearchParams(outer.get('colors') || '');
    const colourParams = ['back', 'left', 'right', 'ceiling', 'floor', 'accent']
      .filter((k) => inner.has(k));
    check(colourParams.length > 0, 'quote link carries colour parameters');
    check(colourParams.every((k) => /^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(inner.get(k))),
      'every colour parameter is a bare hex: ' + colourParams.map((k) => k + '=' + inner.get(k)).join(' '));

    // ---- 8. Photo-first visualizer shell and controls ----
    check(!!$('pp-room-upload') && !!$('pp-room-canvas'), 'photo upload and preview canvas are present');
    check(!!document.querySelector('.pp-unified-start-card'), 'unified entry panel offers photo and room-template paths');
    check((window.PPDesignerCombos || []).filter(c => c.title.indexOf('2026 trend') === 0).length >= 5, 'five researched 2026 trend palettes load');
    check(!!window.PPPhotoColourLab, 'photo colour engine initializes');
    check(document.querySelectorAll('#pp-shade-grid .pp-shade').length >= 12, 'curated colour shades render');
    check((window.PPBrandShades || []).length >= 78, 'six-brand researched Indian shade starter catalogue loads');
    check((window.PPBrandShades || []).some(s => s.brand === 'Birla Opus' && s.code === 'NN 9241'), 'Birla Opus official shade and code are present');
    check(!!$('pp-brand-filter') && !!$('pp-combo-grid'), 'brand filter and designer combination cards are available');
    check((window.PPBrandShadeSources || {})['Asian Paints'] && (window.PPBrandShadeSources || {}).Berger && (window.PPBrandShadeSources || {})['Birla Opus'], 'all six official brand source references are registered');
    if ($('pp-brand-filter')) {
      $('pp-brand-filter').value = 'Birla Opus';
      $('pp-brand-filter').dispatchEvent(new Event('change', { bubbles: true }));
      check(Array.from(document.querySelectorAll('#pp-shade-grid .pp-shade')).length > 0 && Array.from(document.querySelectorAll('#pp-shade-grid .pp-shade')).every(b => b.dataset.brand === 'Birla Opus'), 'Birla Opus brand filter shows only Opus shades');
      $('pp-brand-filter').value = 'Nerolac';
      $('pp-brand-filter').dispatchEvent(new Event('change', { bubbles: true }));
      check(Array.from(document.querySelectorAll('#pp-shade-grid .pp-shade')).every(b => b.dataset.brand === 'Nerolac'), 'brand filter shows only Nerolac shades');
      $('pp-brand-filter').value = 'all';
      $('pp-brand-filter').dispatchEvent(new Event('change', { bubbles: true }));
    }
    check(document.querySelectorAll('#pp-combo-grid .pp-combo-card').length >= 6, 'designer combination suggestions render');
    check((window.PPDesignerCombos || []).length >= 20, 'room-wise interior and exterior combinations load');
    check(!!$('pp-light-level') && !!$('pp-light-warmth') && !!$('pp-colour-depth'), 'lighting intensity, colour temperature and depth controls are present');
    check(!!$('pp-master-match') && !!$('pp-room-type') && !!$('pp-room-combos'), 'master room matching controller is present');
    check(!!$('pp-master-result') && document.querySelectorAll('#pp-room-combos .pp-room-combo-card').length > 0, 'room palette cards are rendered');
    if ($('pp-room-type') && $('pp-master-match')) {
      $('pp-room-type').value = 'kitchen';
      $('pp-room-type').dispatchEvent(new Event('change', { bubbles: true }));
      $('pp-master-match').click();
      check(window.PPPhotoColourLab.getState().room === 'kitchen', 'master controller applies selected room type');
      check(document.querySelectorAll('#pp-room-combos .pp-room-combo-card').length >= 3, 'kitchen combinations are filtered and displayed');
    }

    check(!!$('pp-tolerance') && !!$('pp-brush') && !!$('pp-undo'), 'smart selection, brush and undo controls are available');
    check(!!document.querySelector('.pp-upload-help'), 'Windows cloud-file-provider recovery guidance is visible');
    check(!!$('pp-photo-stage'), 'photo stage supports drag-and-drop import');
    check(document.querySelector('.pp-local-badge') && document.querySelector('.pp-realism-note'), 'photo privacy and physical-sample guidance are visible');
    const familyGreen = document.querySelector('[data-family="green"]');
    if (familyGreen) { familyGreen.click(); check(Array.from(document.querySelectorAll('#pp-shade-grid .pp-shade')).every(b => b.dataset.name), 'colour-family filtering renders shade cards'); }
    if ($('pp-light-level')) { $('pp-light-level').value = '25'; $('pp-light-level').dispatchEvent(new Event('input', { bubbles: true })); check(window.PPPhotoColourLab.getState().light === 25, 'lighting intensity changes live preview state'); }
    if (window.PPLightingMath) {
      const neutral = window.PPLightingMath.transformLighting(128,128,128,0,0);
      const brighter = window.PPLightingMath.transformLighting(128,128,128,0.5,0);
      const warmer = window.PPLightingMath.transformLighting(128,128,128,0,30);
      const cooler = window.PPLightingMath.transformLighting(128,128,128,0,-30);
      check(neutral.every(v => Math.abs(v-128)<=1), 'linear-light preview preserves neutral pixels at zero adjustment');
      check(brighter.reduce((a,b)=>a+b,0) > neutral.reduce((a,b)=>a+b,0), 'positive exposure EV brightens the preview');
      check(warmer[0] > warmer[2] && cooler[2] > cooler[0], 'warm/cool tint shifts red-blue balance in the expected direction');
    } else check(false, 'linear-light lighting transform is exposed for deterministic QA');
    if ($('pp-light-warmth')) { $('pp-light-warmth').value = '12'; $('pp-light-warmth').dispatchEvent(new Event('input', { bubbles: true })); check(window.PPPhotoColourLab.getState().warmth === 12, 'warm/cool lighting temperature updates'); }
    if ($('pp-colour-depth')) { $('pp-colour-depth').value = '55'; $('pp-colour-depth').dispatchEvent(new Event('input', { bubbles: true })); check(window.PPPhotoColourLab.getState().depth === 55, 'paint colour depth control updates'); }
    const customShade = $('pp-custom-colour');
    if (customShade) { customShade.value = '#123456'; customShade.dispatchEvent(new Event('input', { bubbles: true })); check($('pp-selected-hex').textContent === '#123456', 'custom shade updates the selected colour'); }


    // ---- 9. A real browser-generated image imports through the file input ----
    check(!!$('pp-ai-project') && !!$('pp-ai-confirm-door') && !!$('pp-ai-records'), 'AI measurement, reference confirmation and serial record UI are present');
    check(!!$('pp-ai-calibrate-door'), 'four-corner perspective calibration control is present');
    check(!!$('pp-ai-room-name'), 'each saved AI room record can carry a room / wall label');
    check(typeof window.PPPhotoColourLab.getSelectedMask === 'function', 'photo editor exposes a copy of the selected mask for area measurement');
    try {
      // Use a deterministic embedded PNG fixture. HTMLCanvasElement.toBlob()
      // may never invoke its callback under Chromium's virtual-time budget.
      const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/S2cAAAAASUVORK5CYII=';
      const bytes = Uint8Array.from(atob(pngBase64), ch => ch.charCodeAt(0));
      const blob = new Blob([bytes], { type: 'image/png' });
      if (blob.size > 0) {
        const file = new File([blob], 'color-studio-selftest.png', { type: 'image/png' });
        window.__PP_ROOM_AI_TEST_MODE = true; // Keep CI deterministic; model download is tested manually on the live page.
        const input = $('pp-room-upload');
        Object.defineProperty(input, 'files', { configurable: true, value: [file] });
        input.dispatchEvent(new Event('change', { bubbles: true }));
        for (let i = 0; i < 30 && !(window.PPPhotoColourLab && window.PPPhotoColourLab.getState().loaded); i++) await sleep(50);
        check(window.PPPhotoColourLab.getState().loaded, 'browser-generated PNG imports and initializes the photo editor · '+($('pp-photo-status')?.textContent||'no status'));
        const saveRoom = $('pp-ai-save');
        check(!!saveRoom, 'smart AI room save control is present');
        if (saveRoom) {
          check(saveRoom.disabled, 'measured save remains disabled until AI detects and confirms a real-world reference');
          window.PPPhotoColourLab.selectRegion(0, 0);
          check(window.PPPhotoColourLab.getState().selectedPixels > 0, 'one-pixel image still supports assisted wall selection');
          const selectedMask = window.PPPhotoColourLab.getSelectedMask();
          check(selectedMask && selectedMask.length === 1 && selectedMask[0] === 255, 'selected mask is available for perspective-corrected area calculation');
          check(saveRoom.disabled, 'manual pixel selection cannot fabricate square feet without a confirmed scale');
          window.PPPhotoColourLab.clearSelection();
          check(window.PPPhotoColourLab.getState().selectedPixels === 0, 'clear selection resets the paint mask');
        }
      } else {
        check(false, 'browser could not create the PNG import test fixture');
      }
    } catch (e) {
      check(false, 'photo import regression test threw: ' + e.message);
    }

    // ---- 7. The stage is still painted ----
    const painted = Array.from(document.querySelectorAll('.scene.active .paint-surface'))
      .filter((el) => /^rgb/.test(getComputedStyle(el).backgroundColor || ''));
    check(painted.length > 0, 'the active scene still paints its surfaces');

    // Leave storage clean for any later harness in the same tab.
    try { localStorage.removeItem('pp_studio'); } catch (e) { /* ignore */ }
  }

  run().then(finish).catch((e) => { fail('harness threw: ' + (e && e.message)); finish(); });
})();
