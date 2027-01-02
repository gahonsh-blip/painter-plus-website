/* Painter Plus Photo Colour Lab — local-first, no external upload.
   Smart selection uses connected colour similarity; brush/erase refine the mask.
   This is an assisted browser tool, not a cloud AI segmentation claim. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const canvas = $('pp-room-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const upload = $('pp-room-upload');
  const empty = $('pp-empty-state');
  const hint = $('pp-canvas-hint');
  const status = $('pp-photo-status');
  const tolerance = $('pp-tolerance');
  const brushSize = $('pp-brush');
  const shadesEl = $('pp-shade-grid');
  const starterPalette = [
    ['Warm Ivory','#F2EBDD','neutral'],['Soft Linen','#E8E0D2','neutral'],['Sandstone','#D9D3C6','neutral'],['Mushroom','#B8AA98','neutral'],['Stone Grey','#A9AAA5','neutral'],['Cloud White','#F6F5F0','neutral'],
    ['Sage Mist','#C5D1C2','green'],['Eucalyptus','#A7B99F','green'],['Olive Grove','#78866B','green'],['Forest Shade','#405B48','green'],['Mint Leaf','#D2E2D4','green'],
    ['Sky Wash','#C9DDEA','blue'],['Coastal Blue','#789FB6','blue'],['Deep Ocean','#365A70','blue'],['Dusty Blue','#9BAFBD','blue'],
    ['Blush Clay','#D9B5A8','warm'],['Terracotta','#B96E57','warm'],['Soft Peach','#E9C3A8','warm'],['Golden Sand','#D7B77C','warm'],['Rosewood','#865C58','warm']
  ];
  const palette = starterPalette.concat((window.PPBrandShades || []).map(s => [s.name,s.hex,s.family,s.brand,s.code]));
  let selectedBrand = 'all';
  let selectedCombo = null;
  let image = null, original = null, mask = null, aiSurfaces = null, autoPalette = { ceiling:'#F6F5F0', door:'#A98562', frame:'#E8E0D2' }, current = '#D9D3C6', currentName = 'Sandstone', family = 'all', tool = 'select', compare = false, history = [], drawing = false, lastPoint = null;
  const maxSide = 1500;
  const safeHex = (v) => /^#[0-9a-f]{6}$/i.test(v);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  // Relative lighting preview in linear-light RGB. This is a display simulation,
  // not a lux or correlated-colour-temperature measurement.
  const srgbToLinear = (v) => { v = clamp(v, 0, 255) / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  const linearToSrgb = (v) => { v = clamp(v, 0, 1); return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); };
  function transformLighting(r, g, b, ev, warmth) {
    const exposure = Math.pow(2, clamp(Number(ev) || 0, -0.45, 0.55));
    const shift = clamp(Number(warmth) || 0, -30, 30) / 30;
    const warmRed = Math.exp(0.105 * shift), warmBlue = Math.exp(-0.105 * shift);
    const greenBalance = Math.exp(-0.018 * Math.abs(shift));
    return [
      Math.round(linearToSrgb(srgbToLinear(r) * exposure * warmRed)),
      Math.round(linearToSrgb(srgbToLinear(g) * exposure * greenBalance)),
      Math.round(linearToSrgb(srgbToLinear(b) * exposure * warmBlue))
    ];
  }
  window.PPLightingMath = { transformLighting, srgbToLinear, linearToSrgb };
  function pushHistory() {
    if (!mask) return;
    history.push(new Uint8ClampedArray(mask));
    if (history.length > 12) history.shift();
    $('pp-undo').disabled = false;
  }
  function hexRgb(hex) { return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)]; }
  function render() {
    $('pp-selected-chip').style.background=current;
    $('pp-selected-hex').textContent=current.toUpperCase();
    $('pp-selected-name').textContent=currentName;
    $('pp-selected-code').textContent=(window.PPSelectedBrand ? window.PPSelectedBrand+' · '+window.PPSelectedCode+' · ' : 'Digital preview · ')+current.toUpperCase();
    const params=new URLSearchParams({shade:current.slice(1),name:currentName,finish:$('pp-finish').value,brand:window.PPSelectedBrand||'',code:window.PPSelectedCode||'',light:$('pp-light-level')?.value||'0',warmth:$('pp-light-warmth')?.value||'0',depth:$('pp-colour-depth')?.value||'83',room:$('pp-room-type')?.value||''});
    $('pp-quote').href='./contact.html?'+params.toString();
    const light = Number($('pp-light-level')?.value || 0);
    const warmth = Number($('pp-light-warmth')?.value || 0);
    const lightReadout=$('pp-light-level-value'); if(lightReadout) lightReadout.textContent=(light>0?'+':'')+(light/100).toFixed(2)+' EV';
    const warmthReadout=$('pp-light-warmth-value'); if(warmthReadout) warmthReadout.textContent=(warmth>0?'+':'')+warmth;
    const depthReadout=$('pp-colour-depth-value'); if(depthReadout) depthReadout.textContent=String($('pp-colour-depth')?.value||83)+'%';
    if (!original) return;
    const out = new ImageData(new Uint8ClampedArray(original.data), original.width, original.height);
    function applyPaintLayer(layerMask, hex, layerDepth) {
      if (!layerMask || layerMask.length !== original.width * original.height || !safeHex(hex)) return;
      const rgb=hexRgb(hex), finish=$('pp-finish').value;
      const sheen=finish==='gloss'?0.24:finish==='satin'?0.13:finish==='eggshell'?0.07:0.025;
      const depth=clamp(Number(layerDepth)||83,0,100)/100;
      for(let i=0;i<layerMask.length;i++){
        const a=layerMask[i]/255;if(!a)continue;
        const p=i*4,lum=(original.data[p]*0.2126+original.data[p+1]*0.7152+original.data[p+2]*0.0722)/255;
        const shade=0.58+lum*0.62,paintAlpha=a*depth,gloss=sheen*Math.max(0,lum-0.62);
        for(let c=0;c<3;c++){const pigment=clamp(rgb[c]*shade+255*gloss,0,255);out.data[p+c]=Math.round(out.data[p+c]*(1-paintAlpha*0.83)+pigment*(paintAlpha*0.83));}
      }
    }
    if (!compare) {
      if(mask) applyPaintLayer(mask,current,Number($('pp-colour-depth')?.value||83));
      if(aiSurfaces){
        applyPaintLayer(aiSurfaces.ceiling,autoPalette.ceiling,76);
        applyPaintLayer(aiSurfaces.door,autoPalette.door,88);
        applyPaintLayer(aiSurfaces.frame,autoPalette.frame,82);
      }
    }
    const exposureEv = light / 100;
    for(let p=0;p<out.data.length;p+=4){
      const adjusted = transformLighting(out.data[p], out.data[p+1], out.data[p+2], exposureEv, warmth);
      out.data[p]=adjusted[0]; out.data[p+1]=adjusted[1]; out.data[p+2]=adjusted[2];
    }
    canvas.width=original.width; canvas.height=original.height;
    ctx.putImageData(compare ? original : out,0,0);
    $('pp-download').disabled=false;
  }
  function selectRegion(x,y) {
    if (!original || !mask) return;
    const w=original.width,h=original.height,start=(y*w+x)*4,data=original.data;
    const base=[data[start],data[start+1],data[start+2]], tol=Number(tolerance.value), tol2=tol*tol*3;
    const seen=new Uint8Array(w*h), stack=[y*w+x], picked=[];
    seen[y*w+x]=1;
    const limit=Math.min(w*h,Math.max(1,Math.floor(w*h*0.72)));
    while(stack.length && picked.length<limit) {
      const idx=stack.pop(), p=idx*4;
      const dr=data[p]-base[0],dg=data[p+1]-base[1],db=data[p+2]-base[2];
      if(dr*dr+dg*dg+db*db>tol2) continue;
      picked.push(idx);
      const xx=idx%w, yy=(idx/w)|0;
      const ns=[];
      if(xx>0)ns.push(idx-1); if(xx<w-1)ns.push(idx+1); if(yy>0)ns.push(idx-w); if(yy<h-1)ns.push(idx+w);
      for(const n of ns) if(!seen[n]) {seen[n]=1;stack.push(n);}
    }
    if(!picked.length) return;
    pushHistory();
    for(const i of picked) mask[i]=255;
    render();
    syncSaveButton();
    status.textContent=picked.length.toLocaleString()+' pixels selected · brush to refine';
  }
  function brush(x,y,erase) {
    if(!mask)return;
    const r=Number(brushSize.value)*Math.max(original.width/canvas.clientWidth,original.height/canvas.clientHeight), w=original.width,h=original.height;
    const x0=clamp(Math.floor(x-r),0,w-1),x1=clamp(Math.ceil(x+r),0,w-1),y0=clamp(Math.floor(y-r),0,h-1),y1=clamp(Math.ceil(y+r),0,h-1);
    for(let yy=y0;yy<=y1;yy++)for(let xx=x0;xx<=x1;xx++)if((xx-x)*(xx-x)+(yy-y)*(yy-y)<=r*r)mask[yy*w+xx]=erase?0:255;
  }
  function point(e) {
    const rect=canvas.getBoundingClientRect();
    return {x:clamp((e.clientX-rect.left)/rect.width*canvas.width,0,canvas.width-1)|0,y:clamp((e.clientY-rect.top)/rect.height*canvas.height,0,canvas.height-1)|0};
  }
  function drawStroke(a,b,erase) {
    const dx=b.x-a.x,dy=b.y-a.y,steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/(Number(brushSize.value)*0.35)));
    for(let s=0;s<=steps;s++){const t=s/steps;brush(Math.round(a.x+dx*t),Math.round(a.y+dy*t),erase);}
  }
  async function loadFile(file) {
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/i.test(file.type || '')) {
      status.textContent = 'Unsupported file. Choose a JPG, PNG or WebP photo.';
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      status.textContent = 'Photo is over 15 MB. Choose a smaller image.';
      return;
    }
    status.textContent = 'Opening photo…';
    try {
      let bitmap;
      if ('createImageBitmap' in window) {
        try { bitmap = await createImageBitmap(file); } catch (_) { bitmap = null; }
      }
      if (bitmap) {
        const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
        const w = Math.max(1, Math.round(bitmap.width * scale));
        const h = Math.max(1, Math.round(bitmap.height * scale));
        canvas.width = w; canvas.height = h;
        ctx.drawImage(bitmap, 0, 0, w, h);
        bitmap.close();
      } else {
        const url = URL.createObjectURL(file);
        try {
          const img = new Image();
          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = () => reject(new Error('The browser could not decode this image.'));
            img.src = url;
          });
          const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
          const w = Math.max(1, Math.round(img.naturalWidth * scale));
          const h = Math.max(1, Math.round(img.naturalHeight * scale));
          canvas.width = w; canvas.height = h;
          ctx.drawImage(img, 0, 0, w, h);
        } finally { URL.revokeObjectURL(url); }
      }
      original = ctx.getImageData(0, 0, canvas.width, canvas.height);
      aiSurfaces = null;
      image = true;
      mask = new Uint8ClampedArray(canvas.width * canvas.height);
      syncSaveButton();
      history = [];
      empty.hidden = true;
      canvas.style.display = 'block';
      hint.hidden = false;
      status.textContent = 'Photo ready · tap a wall to select';
      window.dispatchEvent(new CustomEvent('pp-photo-loaded'));
      $('pp-download').disabled = true;
      $('pp-undo').disabled = true;
    } catch (error) {
      status.textContent = 'Could not read this photo. If it is in OneDrive, WhatsApp or a phone-linked cloud folder, first download it or copy it to Pictures/Desktop, wait for the local copy to finish, then choose that copy. You can also drag a downloaded photo onto the preview.';
      console.warn('[Painter Plus] Photo import failed:', error);
    }
  }
  function renderPalette() {
    const q=$('pp-colour-search').value.trim().toLowerCase();
    const items=palette.filter(([name,hex,f,brand,code])=>(family==='all'||family===f)&&(selectedBrand==='all'||(brand||'Painter Plus')===selectedBrand)&&(!q||[name,hex,brand||'',code||''].join(' ').toLowerCase().includes(q)));
    shadesEl.innerHTML=items.map(([name,hex,f,brand,code])=>'<button type="button" class="pp-shade'+(hex===current?' is-active':'')+'" data-hex="'+hex+'" data-name="'+name+'" data-brand="'+(brand||'')+'" data-code="'+(code||'')+'" aria-label="'+name+' '+(code||hex)+'" title="'+name+' · '+(code||hex)+'"><span style="background:'+hex+'"></span><small>'+name+'</small><em>'+(brand?brand+' · '+code:hex)+'</em></button>').join('');
  }
  shadesEl.addEventListener('click',e=>{const b=e.target.closest('[data-hex]');if(!b)return;current=b.dataset.hex;currentName=b.dataset.name;window.PPSelectedBrand=b.dataset.brand||'';window.PPSelectedCode=b.dataset.code||'';compare=false;renderPalette();render();});
  document.querySelectorAll('[data-family]').forEach(b=>b.addEventListener('click',()=>{family=b.dataset.family;document.querySelectorAll('[data-family]').forEach(x=>x.classList.toggle('is-active',x===b));renderPalette();}));
  $('pp-colour-search').addEventListener('input',renderPalette);
  const brandFilter=$('pp-brand-filter');
  if(brandFilter) brandFilter.addEventListener('change',e=>{selectedBrand=e.target.value;renderPalette();});
  $('pp-custom-colour').addEventListener('input',e=>{current=e.target.value.toUpperCase();currentName='Custom colour';window.PPSelectedBrand='';window.PPSelectedCode='';compare=false;renderPalette();render();});
  $('pp-finish').addEventListener('change',()=>{compare=false;render();});
  upload.addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    loadFile(file);
    // Allow selecting the same file again after a failed/cancelled attempt.
    e.target.value = '';
  });
  const photoStage = $('pp-photo-stage');
  ['dragenter', 'dragover'].forEach(type => photoStage.addEventListener(type, e => {
    e.preventDefault();
    photoStage.classList.add('is-file-dragging');
  }));
  ['dragleave', 'drop'].forEach(type => photoStage.addEventListener(type, e => {
    e.preventDefault();
    photoStage.classList.remove('is-file-dragging');
  }));
  photoStage.addEventListener('drop', e => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadFile(file);
  });
  document.querySelectorAll('[data-tool]').forEach(b=>b.addEventListener('click',()=>{tool=b.dataset.tool;document.querySelectorAll('[data-tool]').forEach(x=>{x.classList.toggle('is-active',x===b);x.setAttribute('aria-pressed',String(x===b));});}));
  canvas.addEventListener('pointerdown',e=>{if(!original)return;const p=point(e);if(tool==='select'){selectRegion(p.x,p.y);return;}pushHistory();drawing=true;lastPoint=p;canvas.setPointerCapture(e.pointerId);brush(p.x,p.y,tool==='erase');render();syncSaveButton();});
  canvas.addEventListener('pointermove',e=>{if(!drawing)return;const p=point(e);drawStroke(lastPoint,p,tool==='erase');lastPoint=p;render();syncSaveButton();});
  canvas.addEventListener('pointerup',()=>{drawing=false;lastPoint=null;syncSaveButton();});
  canvas.addEventListener('pointercancel',()=>{drawing=false;lastPoint=null;syncSaveButton();});
  $('pp-tolerance').addEventListener('input',e=>$('pp-tolerance-value').textContent=e.target.value);
  $('pp-brush').addEventListener('input',e=>$('pp-brush-value').textContent=e.target.value+' px');
  $('pp-undo').addEventListener('click',()=>{if(!history.length)return;mask=history.pop();$('pp-undo').disabled=!history.length;compare=false;render();syncSaveButton();});
  $('pp-clear').addEventListener('click',()=>{if(!mask)return;pushHistory();mask.fill(0);compare=false;render();syncSaveButton();status.textContent='Paint cleared · select another wall';});
  $('pp-compare').addEventListener('click',()=>{if(!original)return;compare=!compare;$('pp-compare').textContent=compare?'Show painted preview':'Show original';render();});
  $('pp-download').addEventListener('click',()=>{if(!original)return;const was=compare;compare=false;render();const a=document.createElement('a');a.download='painter-plus-colour-preview.jpg';a.href=canvas.toDataURL('image/jpeg',0.92);a.click();compare=was;render();});
  const PROJECT_KEY='ppColorStudioWholeHomeV2';let savedProject={name:'',rooms:[]};
  try{const v=JSON.parse(localStorage.getItem(PROJECT_KEY)||'null');if(v&&Array.isArray(v.rooms))savedProject=v;}catch(_){}
  const projectName=$('pp-project-name'),savedList=$('pp-saved-rooms'),projectStatus=$('pp-project-status'),saveRoomButton=$('pp-save-room');
  if(projectName)projectName.value=savedProject.name||'';
  function persistProject(){savedProject.name=projectName.value.trim();try{localStorage.setItem(PROJECT_KEY,JSON.stringify(savedProject));return true;}catch(_){projectStatus.textContent='Browser storage is full. Export the backup and use smaller photos; this room was not saved.';return false;}}
  function safeText(s){return String(s||'').replace(/[&<>"]/g,'');}
  function showSavedRooms(){if(!savedList)return;savedList.innerHTML=savedProject.rooms.map((r,i)=>'<article class="pp-saved-card"><img src="'+r.preview+'" alt="Saved painted preview"><div><h4>'+(i+1)+'. '+safeText(r.location)+'</h4><p>'+safeText(r.kind)+' · '+safeText(r.brand)+'</p><p><span class="pp-saved-chip" style="background:'+r.hex+'"></span>'+safeText(r.shade)+' · '+r.hex+' · '+r.finish+'</p><p>Area '+r.area.toFixed(1)+' ft² · '+r.coats+' coats · approx. '+r.litres.toFixed(2)+' L</p><p>'+safeText(r.notes)+'</p><button type="button" class="pp-tool-button" data-delete-room="'+i+'">Remove saved record</button></div></article>').join('');}
  function hasPaintSelection(){return !!(mask&&mask.some(v=>v>0));}
  function syncSaveButton(){if(saveRoomButton)saveRoomButton.disabled=!(original&&hasPaintSelection());}
  if(saveRoomButton)saveRoomButton.addEventListener('click',()=>{if(!original||!hasPaintSelection()){projectStatus.textContent='Upload a photo, select the wall and apply a colour before saving.';return;}
    const location=$('pp-save-location').value.trim(),width=Number($('pp-save-width').value),height=Number($('pp-save-height').value),coats=Number($('pp-save-coats').value)||2,coverage=Number($('pp-save-coverage').value)||110;
    if(!location||!(width>0)||!(height>0)){projectStatus.textContent='Enter the exact room/location and positive width and height before saving.';return;}
    const area=width*height,litres=area*coats/coverage*1.10,preview=canvas.toDataURL('image/jpeg',0.82);
    savedProject.rooms.push({location,kind:$('pp-save-kind').value,width,height,area,brand:$('pp-save-brand').value,coats,coverage,litres,shade:currentName,hex:current.toUpperCase(),brandShade:window.PPSelectedBrand||'',shadeCode:window.PPSelectedCode||'',finish:$('pp-finish').value,light:Number($('pp-light-level').value),warmth:Number($('pp-light-warmth').value),depth:Number($('pp-colour-depth').value),notes:$('pp-save-notes').value.trim(),preview,savedAt:new Date().toISOString()});
    if(!persistProject()){savedProject.rooms.pop();return;}showSavedRooms();projectStatus.textContent='Saved '+location+' with the actual painted photo preview and room details.';});
  projectName?.addEventListener('change',persistProject);
  savedList?.addEventListener('click',e=>{const b=e.target.closest('[data-delete-room]');if(!b)return;savedProject.rooms.splice(Number(b.dataset.deleteRoom),1);persistProject();showSavedRooms();});
  $('pp-print-project')?.addEventListener('click',()=>{if(!savedProject.rooms.length){projectStatus.textContent='Save at least one painted room before printing.';return;}persistProject();const w=window.open('','_blank');if(!w){projectStatus.textContent='Allow pop-ups to print the A4 report.';return;}
    const cards=savedProject.rooms.map((r,i)=>'<article><img src="'+r.preview+'"><div><h2>'+(i+1)+'. '+safeText(r.location)+'</h2><p>'+safeText(r.kind)+' · '+safeText(r.brand)+'</p><p><b>Shade:</b> '+safeText(r.shade)+' · '+r.hex+' '+safeText(r.brandShade)+' '+safeText(r.shadeCode)+'</p><p><b>Finish:</b> '+r.finish+' · <b>Dimensions:</b> '+r.width+' × '+r.height+' ft · <b>Area:</b> '+r.area.toFixed(1)+' ft²</p><p><b>Coats:</b> '+r.coats+' · <b>Estimated quantity:</b> '+r.litres.toFixed(2)+' L</p><p>'+safeText(r.notes)+'</p></div></article>').join('');
    w.document.write('<!doctype html><html><head><meta charset="utf-8"><title>Painter Plus whole-home colour record</title><style>@page{size:A4;margin:12mm}body{font:10pt Arial;color:#173b32}h1{font-size:20pt}article{display:grid;grid-template-columns:38% 1fr;gap:8mm;padding:5mm 0;border-bottom:1px solid #bbb;break-inside:avoid}img{width:100%;max-height:65mm;object-fit:contain;background:#eef3f0}h2{font-size:13pt;margin:0 0 5px}p{margin:4px 0;line-height:1.35}</style></head><body><h1>Painter Plus · Whole-home Colour Record</h1><p><b>Project:</b> '+safeText(savedProject.name||'Untitled')+'</p><p><b>Saved areas:</b> '+savedProject.rooms.length+' · Quantities are planning estimates; verify manufacturer coverage before purchase.</p>'+cards+'</body></html>');w.document.close();setTimeout(()=>w.print(),500);});
  $('pp-export-project')?.addEventListener('click',()=>{persistProject();const blob=new Blob([JSON.stringify(savedProject,null,2)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='painter-plus-colour-project.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);});
  showSavedRooms();syncSaveButton();

  const comboGrid=$('pp-combo-grid');
  if(comboGrid) comboGrid.innerHTML=[{"title":"Warm Modern","desc":"Popular neutral base with a warm feature wall","colors":[["Warm Ivory","#F2EBDD"],["Greige","#CFC5B7"],["Terracotta","#B96E57"]]},{"title":"Sage Calm","desc":"Soft green, creamy white and natural wood tones","colors":[["Cloud White","#F6F5F0"],["Sage Mist","#C5D1C2"],["Olive Grove","#78866B"]]},{"title":"Blue Serenity","desc":"Cool bedroom or study combination","colors":[["Soft Linen","#E8E0D2"],["Sky Wash","#C9DDEA"],["Deep Ocean","#365A70"]]},{"title":"Earth & Clay","desc":"Earthy Indian palette for a warm, grounded look","colors":[["Sandstone","#D9D3C6"],["Golden Sand","#D7B77C"],["Terracotta","#B96E57"]]},{"title":"Classic Exterior","desc":"Light body shade with stronger trim and gate accent","colors":[["Warm Ivory","#F2EBDD"],["Stone Grey","#A9AAA5"],["Forest Shade","#405B48"]]},{"title":"Soft Luxury","desc":"Layered neutrals for a quiet premium interior","colors":[["Cloud White","#F6F5F0"],["Mushroom","#B8AA98"],["Stone Grey","#A9AAA5"]]},{"title":"Kids Playful","desc":"Fresh pastels with one energetic accent","colors":[["Cloud White","#F6F5F0"],["Mint Leaf","#D2E2D4"],["Blush Clay","#D9B5A8"]]},{"title":"Modern Contrast","desc":"Clean neutral, charcoal-like blue and soft grey","colors":[["Soft Linen","#E8E0D2"],["Dusty Blue","#9BAFBD"],["Deep Ocean","#365A70"]]}].map(c=>'<article class="pp-combo-card"><strong>'+c.title+'</strong><small>'+c.desc+'</small><div>'+c.colors.map(v=>'<button type="button" class="pp-combo-swatch" data-hex="'+v[1]+'" data-name="'+v[0]+'" title="Use '+v[0]+'" style="background:'+v[1]+'" aria-label="Use '+v[0]+'"></button>').join('')+'</div></article>').join('');
  if(comboGrid) comboGrid.addEventListener('click',e=>{const b=e.target.closest('[data-hex]');if(!b)return;current=b.dataset.hex;currentName=b.dataset.name;window.PPSelectedBrand='';window.PPSelectedCode='';compare=false;renderPalette();render();});
  const copyCode=$('pp-copy-shade');
  if(copyCode) copyCode.addEventListener('click',async()=>{const text=[currentName,window.PPSelectedBrand,window.PPSelectedCode,current.toUpperCase()].filter(Boolean).join(' · ');try{await navigator.clipboard.writeText(text);status.textContent='Shade details copied';}catch(_){status.textContent=text;}});
  // Master lighting and pigment controls: approximate on-screen simulation only.
  ['pp-light-level','pp-light-warmth','pp-colour-depth'].forEach(id=>{
    const el=$(id); if(el) el.addEventListener('input',()=>{compare=false;render();});
  });
  const roomSelect=$('pp-room-type'), comboList=$('pp-room-combos'), masterButton=$('pp-master-match');
  function renderRoomCombos(){
    if(!comboList||!roomSelect)return;
    const room=roomSelect.value;
    const items=(window.PPDesignerCombos||[]).filter(c=>room==='all'||c.room===room);
    comboList.innerHTML=items.map((c,i)=>'<article class="pp-room-combo-card"><div class="pp-room-combo-title"><strong>'+c.title+'</strong><small>'+((window.PPDesignerRoomLabels||{})[c.room]||c.room)+' · '+c.type+'</small></div><div class="pp-room-combo-swatches">'+c.colors.map(col=>'<button type="button" class="pp-room-swatch" data-hex="'+col.hex+'" data-role="'+col.role+'" title="'+col.role+': '+col.hex+'" style="background:'+col.hex+'"><span>'+col.role+'</span></button>').join('')+'</div></article>').join('');
  }
  if(roomSelect) roomSelect.addEventListener('change',renderRoomCombos);
  if(comboList) comboList.addEventListener('click',e=>{
    const b=e.target.closest('[data-hex]');if(!b)return;
    current=b.dataset.hex;currentName=b.dataset.role+' · Designer palette';
    window.PPSelectedBrand='';window.PPSelectedCode='';compare=false;renderPalette();render();
    status.textContent='Selected '+b.dataset.role+' colour from designer combination';
  });
  if(masterButton) masterButton.addEventListener('click',()=>{
    const room=roomSelect?roomSelect.value:'all';
    const options=(window.PPDesignerCombos||[]).filter(c=>room==='all'||c.room===room);
    if(!options.length)return;
    const light=Number($('pp-light-level')?.value||0);
    const warmth=Number($('pp-light-warmth')?.value||0);
    // Prefer a room-appropriate balanced palette; dim rooms get a lighter base.
    const chosen=options.find(c=>c.type===(room==='facade'||room==='trim'||room==='gate'||room==='verandah'?'exterior':'interior'))||options[0];
    const base=chosen.colors.find(c=>/body|wall/i.test(c.role))||chosen.colors[0];
    selectedCombo=chosen;
    autoPalette={...autoPalette};
    for(const item of chosen.colors){
      const role=String(item.role||'').toLowerCase();
      if(role.includes('ceiling'))autoPalette.ceiling=item.hex;
      else if(/door|wood/.test(role))autoPalette.door=item.hex;
      else if(/trim|frame|border/.test(role))autoPalette.frame=item.hex;
    }
    current=base.hex;currentName=base.role+' · '+chosen.title;
    window.PPSelectedBrand='Painter Plus Designer';window.PPSelectedCode=chosen.room.toUpperCase();
    if(light< -10){$('pp-light-level').value=-5;}
    if(light>35){$('pp-colour-depth').value=75;}
    if(warmth>12 && $('pp-light-warmth').value>12){$('pp-light-warmth').value=10;}
    renderRoomCombos();renderPalette();render();
    const label=$('pp-master-result');if(label)label.textContent=chosen.title+' · '+chosen.colors.map(c=>c.role+': '+c.hex).join(' | ');
    status.textContent='Master match applied · '+chosen.title;
  });
  renderRoomCombos();
  renderPalette();
  window.PPPhotoColourLab={
    getState:()=>({loaded:!!original,width:original&&original.width,height:original&&original.height,selectedPixels:mask?mask.reduce((n,v)=>n+(v>0),0):0,autoSurfaces:aiSurfaces?Object.keys(aiSurfaces):[],shade:current,shadeName:currentName,brand:window.PPSelectedBrand||'',shadeCode:window.PPSelectedCode||'',finish:$('pp-finish')?.value||'matte',room:$('pp-room-type')?.value||'',coats:Number($('pp-save-coats')?.value||2),coverage:Number($('pp-save-coverage')?.value||110),tool,light:Number($('pp-light-level')?.value||0),warmth:Number($('pp-light-warmth')?.value||0),depth:Number($('pp-colour-depth')?.value||83)}),
    getSelectedMask:()=>mask?new Uint8ClampedArray(mask):null,
    setAIMask:(data,meta)=>{if(!original||!data||data.length!==original.width*original.height)return false;pushHistory();mask=new Uint8ClampedArray(data);aiSurfaces=null;window.PPRoomAIResult=meta||null;compare=false;render();syncSaveButton();return true;},
    setAISurfaces:(surfaces,meta)=>{if(!original||!surfaces||!surfaces.wall||surfaces.wall.length!==original.width*original.height)return false;pushHistory();aiSurfaces={};for(const key of ['ceiling','door','window','floor','furniture','frame'])if(surfaces[key]&&surfaces[key].length===original.width*original.height)aiSurfaces[key]=new Uint8ClampedArray(surfaces[key]);mask=new Uint8ClampedArray(surfaces.wall);window.PPRoomAIResult=meta||null;compare=false;render();syncSaveButton();return true;},
    clearSelection:()=>{if(!mask)return;pushHistory();mask.fill(0);aiSurfaces=null;window.PPRoomAIResult=null;render();syncSaveButton();},
    selectRegion,render,renderRoomCombos
  };
})();