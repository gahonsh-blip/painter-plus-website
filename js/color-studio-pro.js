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
  const palette = [
    ['Warm Ivory','#F2EBDD','neutral'],['Soft Linen','#E8E0D2','neutral'],['Sandstone','#D9D3C6','neutral'],['Mushroom','#B8AA98','neutral'],['Stone Grey','#A9AAA5','neutral'],['Cloud White','#F6F5F0','neutral'],
    ['Sage Mist','#C5D1C2','green'],['Eucalyptus','#A7B99F','green'],['Olive Grove','#78866B','green'],['Forest Shade','#405B48','green'],['Mint Leaf','#D2E2D4','green'],
    ['Sky Wash','#C9DDEA','blue'],['Coastal Blue','#789FB6','blue'],['Deep Ocean','#365A70','blue'],['Dusty Blue','#9BAFBD','blue'],
    ['Blush Clay','#D9B5A8','warm'],['Terracotta','#B96E57','warm'],['Soft Peach','#E9C3A8','warm'],['Golden Sand','#D7B77C','warm'],['Rosewood','#865C58','warm']
  ];
  let image = null, original = null, mask = null, current = '#D9D3C6', currentName = 'Sandstone', family = 'all', tool = 'select', compare = false, history = [], drawing = false, lastPoint = null;
  const maxSide = 1500;
  const safeHex = (v) => /^#[0-9a-f]{6}$/i.test(v);
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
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
    $('pp-selected-code').textContent='Preview shade · '+current.toUpperCase();
    const params=new URLSearchParams({shade:current.slice(1),name:currentName,finish:$('pp-finish').value});
    $('pp-quote').href='./contact.html?'+params.toString();
    if (!original || !mask) return;
    const out = new ImageData(new Uint8ClampedArray(original.data), original.width, original.height);
    if (!compare) {
      const rgb = hexRgb(current);
      const finish = $('pp-finish').value;
      const sheen = finish === 'gloss' ? 0.24 : finish === 'satin' ? 0.13 : finish === 'eggshell' ? 0.07 : 0.025;
      for (let i=0;i<mask.length;i++) {
        const a = mask[i] / 255;
        if (!a) continue;
        const p=i*4, lum=(original.data[p]*0.2126+original.data[p+1]*0.7152+original.data[p+2]*0.0722)/255;
        const shade=0.58+lum*0.62;
        const gloss = sheen * Math.max(0, lum-0.62);
        for(let c=0;c<3;c++) {
          const pigment=clamp(rgb[c]*shade+255*gloss,0,255);
          out.data[p+c]=Math.round(original.data[p+c]*(1-a*0.83)+pigment*(a*0.83));
        }
      }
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
    const limit=Math.min(w*h,Math.floor(w*h*0.72));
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
    if (!/^image\\/(jpeg|png|webp)$/i.test(file.type || '')) {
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
      image = true;
      mask = new Uint8ClampedArray(canvas.width * canvas.height);
      history = [];
      empty.hidden = true;
      canvas.style.display = 'block';
      hint.hidden = false;
      status.textContent = 'Photo ready · tap a wall to select';
      $('pp-download').disabled = true;
      $('pp-undo').disabled = true;
    } catch (error) {
      status.textContent = 'Could not read this photo. If it is in OneDrive, WhatsApp or a phone-linked cloud folder, first download it or copy it to Pictures/Desktop, wait for the local copy to finish, then choose that copy. You can also drag a downloaded photo onto the preview.';
      console.warn('[Painter Plus] Photo import failed:', error);
    }
  }
  function renderPalette() {
    const q=$('pp-colour-search').value.trim().toLowerCase();
    const items=palette.filter(([name,hex,f])=>(family==='all'||family===f)&&(!q||name.toLowerCase().includes(q)||hex.toLowerCase().includes(q)));
    shadesEl.innerHTML=items.map(([name,hex])=>'<button type="button" class="pp-shade'+(hex===current?' is-active':'')+'" data-hex="'+hex+'" data-name="'+name+'" aria-label="'+name+' '+hex+'" title="'+name+'"><span style="background:'+hex+'"></span><small>'+name+'</small></button>').join('');
  }
  shadesEl.addEventListener('click',e=>{const b=e.target.closest('[data-hex]');if(!b)return;current=b.dataset.hex;currentName=b.dataset.name;compare=false;renderPalette();render();});
  document.querySelectorAll('[data-family]').forEach(b=>b.addEventListener('click',()=>{family=b.dataset.family;document.querySelectorAll('[data-family]').forEach(x=>x.classList.toggle('is-active',x===b));renderPalette();}));
  $('pp-colour-search').addEventListener('input',renderPalette);
  $('pp-custom-colour').addEventListener('input',e=>{current=e.target.value.toUpperCase();currentName='Custom colour';compare=false;renderPalette();render();});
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
  canvas.addEventListener('pointerdown',e=>{if(!original)return;const p=point(e);if(tool==='select'){selectRegion(p.x,p.y);return;}pushHistory();drawing=true;lastPoint=p;canvas.setPointerCapture(e.pointerId);brush(p.x,p.y,tool==='erase');render();});
  canvas.addEventListener('pointermove',e=>{if(!drawing)return;const p=point(e);drawStroke(lastPoint,p,tool==='erase');lastPoint=p;render();});
  canvas.addEventListener('pointerup',()=>{drawing=false;lastPoint=null;});
  canvas.addEventListener('pointercancel',()=>{drawing=false;lastPoint=null;});
  $('pp-tolerance').addEventListener('input',e=>$('pp-tolerance-value').textContent=e.target.value);
  $('pp-brush').addEventListener('input',e=>$('pp-brush-value').textContent=e.target.value+' px');
  $('pp-undo').addEventListener('click',()=>{if(!history.length)return;mask=history.pop();$('pp-undo').disabled=!history.length;compare=false;render();});
  $('pp-clear').addEventListener('click',()=>{if(!mask)return;pushHistory();mask.fill(0);compare=false;render();status.textContent='Paint cleared · select another wall';});
  $('pp-compare').addEventListener('click',()=>{if(!original)return;compare=!compare;$('pp-compare').textContent=compare?'Show painted preview':'Show original';render();});
  $('pp-download').addEventListener('click',()=>{if(!original)return;const was=compare;compare=false;render();const a=document.createElement('a');a.download='painter-plus-colour-preview.jpg';a.href=canvas.toDataURL('image/jpeg',0.92);a.click();compare=was;render();});
  renderPalette();
  window.PPPhotoColourLab={getState:()=>({loaded:!!original,selectedPixels:mask?mask.reduce((n,v)=>n+(v>0),0):0,shade:current,tool}),selectRegion,render};
})();