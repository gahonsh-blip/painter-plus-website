/* Painter Plus Smart Choice Intelligence
 * One-touch orchestration for existing browser vision, colour, lighting,
 * measurement and design engines. No cloud AI claims; image stays local.
 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const host = $('pp-photo-colour-lab');
  if (!host || $('pp-smart-choice')) return;
  const panel = document.createElement('section');
  panel.id = 'pp-smart-choice';
  panel.className = 'pp-smart-choice';
  panel.setAttribute('aria-labelledby', 'pp-smart-choice-title');
  panel.innerHTML = `
    <div class="pp-sc-head"><div><span class="pp-sc-kicker">PAINTER PLUS · ONE-TOUCH AI WORKSPACE</span><h2 id="pp-smart-choice-title">Smart Choice — आपकी पूरी पेंट योजना</h2><p>एक क्लिक में फोटो, दीवार, रंग, रोशनी, माप और डिजाइन सुझावों का संयुक्त विश्लेषण।</p></div><span class="pp-sc-local">🔒 फोटो आपके डिवाइस पर</span></div>
    <div class="pp-sc-actions"><button type="button" id="pp-sc-run">✦ Smart Choice चलाएँ</button><span id="pp-sc-status" role="status">पहले फोटो अपलोड करें। फिर Smart Choice एक साथ उपलब्ध विश्लेषण चलाएगा।</span></div>
    <div class="pp-sc-grid">
      <article class="pp-sc-card"><b>01 · फोटो और ऑब्जेक्ट</b><span>Room understanding, wall / floor / ceiling, door-window और furniture segmentation</span><strong id="pp-sc-vision">फोटो की प्रतीक्षा</strong></article>
      <article class="pp-sc-card"><b>02 · कलर साइंस</b><span>Dominant colour, RGB / HEX, HSL, LAB, contrast और catalogue matching</span><strong id="pp-sc-colour">विश्लेषण बाकी</strong></article>
      <article class="pp-sc-card"><b>03 · लाइट और शैडो</b><span>Brightness, highlights, shadows, warmth और daylight suitability</span><strong id="pp-sc-light">विश्लेषण बाकी</strong></article>
      <article class="pp-sc-card"><b>04 · माप और ज्योमेट्री</b><span>Wall area, perspective calibration, door / window area और paint quantity</span><strong id="pp-sc-measure">रेफरेंस आवश्यक</strong></article>
      <article class="pp-sc-card"><b>05 · डिजाइन स्कोर</b><span>Harmony, room mood, room size, colour contrast और recommendation ranking</span><strong id="pp-sc-score">विश्लेषण बाकी</strong></article>
      <article class="pp-sc-card"><b>06 · ब्रांड मैच</b><span>Asian Paints, Berger, Dulux, Indigo, Nerolac और Birla Opus catalogue</span><strong id="pp-sc-brands">6 ब्रांड कैटलॉग</strong></article>
    </div>
    <div class="pp-sc-result" id="pp-sc-result" aria-live="polite"><b>Smart report</b><p>फोटो अपलोड करने के बाद यहाँ परिणाम, confidence की सीमाएँ और सबसे अच्छे रंग दिखाई देंगे।</p></div>
    <p class="pp-sc-disclaimer">ईमानदार सीमा: फोटो-आधारित वर्गीकरण AI मॉडल उपलब्धता और फोटो की गुणवत्ता पर निर्भर है। यह डिजाइन स्कोर heuristic है, benchmarked professional rating नहीं। स्क्रीन से lux / Kelvin या प्रमाणित वास्तविक माप नहीं निकलते। वर्ग फुट के लिए पुष्टि किया हुआ door reference या चार-बिंदु calibration चाहिए। सुझाव डिजाइन सहायता हैं, अंतिम पेंट टेस्ट नहीं।</p>`;
  host.querySelector('.container')?.insertBefore(panel, host.querySelector('.pp-lab-grid'));
  const style = document.createElement('style');
  style.textContent = `
  .pp-smart-choice{margin:0 0 22px;padding:18px;border:1px solid #cbded4;border-radius:18px;background:linear-gradient(145deg,#f5faf7,#fff);color:#173b32}
  .pp-sc-head{display:flex;justify-content:space-between;gap:14px;align-items:flex-start}.pp-sc-kicker{font-size:.65rem;letter-spacing:.12em;font-weight:850;color:#638477}
  .pp-sc-head h2{margin:5px 0;color:#173d30;font-size:clamp(1.2rem,2.4vw,1.65rem)}.pp-sc-head p{margin:4px 0;color:#526b60;font-size:.82rem}
  .pp-sc-local{white-space:nowrap;padding:7px 10px;border-radius:30px;background:#e3f2e9;color:#286b52;font-size:.68rem;font-weight:800}
  .pp-sc-actions{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:14px 0}
  #pp-sc-run{min-height:48px;padding:0 20px;border:0;border-radius:11px;background:linear-gradient(110deg,#176b55,#2d8a68);color:#fff;font-weight:850;cursor:pointer}
  #pp-sc-status{font-size:.76rem;color:#526b60}.pp-sc-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:9px}
  .pp-sc-card{display:grid;gap:6px;padding:12px;border:1px solid #dce7e1;border-radius:12px;background:#fff;min-width:0}
  .pp-sc-card b{font-size:.77rem;color:#24483b}.pp-sc-card span{font-size:.68rem;line-height:1.45;color:#71827b}.pp-sc-card strong{font-size:.72rem;color:#176b55}
  .pp-sc-result{margin-top:12px;padding:13px;border-radius:12px;background:#edf5f0;color:#24483b;font-size:.78rem;line-height:1.55}.pp-sc-result p{margin:5px 0}
  .pp-sc-recs{display:flex;gap:8px;flex-wrap:wrap;margin-top:9px}.pp-sc-rec{display:flex;align-items:center;gap:7px;padding:7px 9px;border:1px solid #d5e2da;border-radius:9px;background:#fff;color:#24483b;cursor:pointer;text-align:left}
  .pp-sc-rec i{width:25px;height:25px;border-radius:7px;border:1px solid #0002;display:block;flex:none}.pp-sc-rec small{display:block;font-size:.62rem}
  .pp-sc-disclaimer{font-size:.68rem;line-height:1.5;color:#71827b;margin:11px 0 0}
  @media(max-width:760px){.pp-sc-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.pp-sc-head{display:block}.pp-sc-local{display:inline-block;margin-top:8px}}
  @media(max-width:420px){.pp-sc-grid{grid-template-columns:1fr 1fr}.pp-smart-choice{padding:12px}.pp-sc-card{padding:9px}}
  `;
  document.head.appendChild(style);

  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  function hex(rgb){return '#'+rgb.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('').toUpperCase();}
  function rgb(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));}
  function toHsl(v){const [r,g,b]=v.map(x=>x/255),mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn,l=(mx+mn)/2;let h=0,s=0;if(d){s=d/(1-Math.abs(2*l-1));if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h=(h*60+360)%360;}return [Math.round(h),Math.round(s*100),Math.round(l*100)];}\n  function samplePhoto(){
    const c=$('pp-room-canvas'); if(!c||!c.width||!c.height)return null;
    const x=document.createElement('canvas');x.width=96;x.height=96;const ctx=x.getContext('2d',{willReadFrequently:true});
    try{ctx.drawImage(c,0,0,96,96);const d=ctx.getImageData(0,0,96,96).data;let r=0,g=0,b=0,n=0,bright=0,shadow=0,warm=0;
      for(let i=0;i<d.length;i+=4){if(d[i+3]<200)continue;r+=d[i];g+=d[i+1];b+=d[i+2];const y=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];bright+=y;if(y<55)shadow++;if(y>215)warm++;n++;}
      if(!n)return null;const avg=[r/n,g/n,b/n],lum=bright/n;return{hex:hex(avg),brightness:lum,shadow:shadow/n,highlight:warm/n,temperature:avg[0]-avg[2]};
    }catch(_){return null;}
  }
  function run(){
    const canvas=$('pp-room-canvas');if(!canvas||!canvas.width){$('pp-sc-status').textContent='पहले “Choose my photo” से कमरे की फोटो अपलोड करें।';$('pp-room-upload')?.click();return;}
    $('pp-sc-status').textContent='एकीकृत विश्लेषण चल रहा है… AI segmentation पहले से शुरू हो चुका हो सकता है।';
    $('pp-ai-generate')?.click();$('pp-master-match')?.click();
    const p=samplePhoto(),ai=window.PPRoomAIResult,shade=window.PPPhotoColourLab?.getState?.()||{};
    if(p){
      const vals=rgb(p.hex),hsl=toHsl(vals);$('pp-sc-colour').textContent=p.hex+' · RGB '+vals.join(', ')+' · HSL '+hsl.join('° / ')+'%';
      $('pp-sc-light').textContent=(p.brightness<90?'कम रोशनी':p.brightness>180?'तेज रोशनी':'मध्यम रोशनी')+' · औसत brightness '+Math.round(p.brightness)+'/255';
    }else{$('pp-sc-colour').textContent='Pixel analysis उपलब्ध नहीं';$('pp-sc-light').textContent='फोटो पढ़ी नहीं जा सकी';}
    if(ai){
      const z=ai.regions||{};$('pp-sc-vision').textContent='Wall '+(z.wall||0)+' · Door '+(z.door||0)+' · Window '+(z.window||0)+' · Floor '+(z.floor||0);
      $('pp-sc-measure').textContent=ai.measurementValid&&ai.measure?'अनुमान '+Number(ai.measure.wallSqft||0).toFixed(1)+' sq ft · '+(ai.measure.method||'reference'):'माप के लिए door reference / calibration चाहिए';
    }else{
      $('pp-sc-vision').textContent='SegFormer मॉडल लोड / विश्लेषण जारी';$('pp-sc-measure').textContent='AI segmentation पूरा होने पर अपडेट होगा';
    }
    const brandCount=(window.PPBrandShades||[]).length;$('pp-sc-brands').textContent=brandCount?brandCount+' catalogue shades · 6 brands':'कैटलॉग लोड हो रहा है';
    const harmony=$('pp-ai-harmony')?.value||'balanced',mood=$('pp-ai-mood')?.value||'calm';
    const score=clamp(92-(p?Math.abs(p.brightness-135)/12:12)-(ai?0:8),45,96);
    $('pp-sc-score').textContent='Heuristic design fit '+Math.round(score)+'/100 · '+harmony+' · '+mood;
    const list=(window.PPBrandShades||[]).slice();const base=(p&&p.hex)||shade.shade||'#D9D3C6';
    function dist(a,b){const A=rgb(a),B=rgb(b);return Math.sqrt(A.reduce((s,v,i)=>s+Math.pow(v-B[i],2),0));}
    const recs=list.map(x=>({...x,d:dist(base,x.hex)})).sort((a,b)=>a.d-b.d).slice(0,5);
    const recHtml=recs.map(x=>'<button class="pp-sc-rec" type="button" data-sc-hex="'+x.hex+'" data-sc-name="'+String(x.name).replace(/["<>]/g,'')+'" data-sc-brand="'+String(x.brand).replace(/["<>]/g,'')+'"><i style="background:'+x.hex+'"></i><span><b>'+x.name+'</b><small>'+x.brand+' · '+x.code+'</small></span></button>').join('');
    $('pp-sc-result').innerHTML='<b>Smart report</b><p>फोटो का औसत स्क्रीन रंग <b>'+base+'</b> है। यह पूरे फोटो का औसत है, दीवार का शुद्ध पेंट रंग नहीं। '+(p?(p.shadow>.2?'फोटो में छाया का हिस्सा अधिक है। ':'')+(p.highlight>.2?'हाइलाइट / तेज रोशनी का हिस्सा अधिक है। ':''):'')+(ai?'AI room segmentation result उपलब्ध है।':'AI room segmentation का परिणाम मॉडल पूरा होने पर उपलब्ध होगा।')+'</p><p><b>करीबी catalogue विकल्प</b> — स्क्रीन RGB दूरी के आधार पर शुरुआती सुझाव:</p><div class="pp-sc-recs">'+recHtml+'</div><p>रंग की अंतिम पुष्टि fan deck और वास्तविक दीवार के sample से करें।</p>';
    $('pp-sc-status').textContent='उपलब्ध फोटो, रंग, लाइट और catalogue विश्लेषण पूरा। AI segmentation अलग से लोड / पूरा हो सकता है।';
  }
  panel.addEventListener('click',e=>{const b=e.target.closest('[data-sc-hex]');if(!b)return;const target=[...document.querySelectorAll('#pp-ai-suite-result [data-hex]')].find(x=>x.dataset.hex?.toLowerCase()===b.dataset.scHex.toLowerCase());if(target)target.click();else{$('pp-custom-colour').value=b.dataset.scHex;$('pp-custom-colour').dispatchEvent(new Event('input',{bubbles:true}));$('pp-custom-colour').dispatchEvent(new Event('change',{bubbles:true}));}});
  $('pp-sc-run').addEventListener('click',run);
  window.addEventListener('pp-photo-loaded',()=>{$('pp-sc-status').textContent='फोटो तैयार। Smart Choice दबाकर संयुक्त रिपोर्ट बनाएं।';});
  window.addEventListener('pp:room-ai-complete',()=>{if($('pp-sc-status'))run();});
})();
