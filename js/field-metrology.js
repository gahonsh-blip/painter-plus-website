/* Painter Plus: sensor-backed depth and certificate-backed lighting records.
 * Depth values come only from WebXR Depth Sensing; no photo/AI fallback is presented as depth.
 * Lux values are entered from a calibrated external meter; the browser cannot certify a meter.
 */
(function(){
'use strict';
const host=document.getElementById('photo-colour-lab');
if(!host||document.getElementById('pp-field-metrology'))return;
const root=document.createElement('section');root.id='pp-field-metrology';root.className='pp-field-metrology';
root.innerHTML=`
<section class="pp-fm-card" aria-labelledby="pp-fm-depth-title">
 <span class="pp-fm-kicker">FIELD METROLOGY · DEVICE SENSOR</span><h2 id="pp-fm-depth-title">Live Depth Scan</h2>
 <p>Supported Android AR devices only. Reads actual WebXR depth-map samples in metres; it will not estimate depth from a normal photograph.</p>
 <div class="pp-fm-actions"><button type="button" id="pp-fm-depth-start">Start depth scan</button><button type="button" id="pp-fm-depth-stop" disabled>Stop scan</button></div>
 <output id="pp-fm-depth-status" aria-live="polite">Depth sensor not started.</output>
 <div class="pp-fm-metrics"><div><small>Centre distance</small><b id="pp-fm-centre">—</b></div><div><small>Sample range</small><b id="pp-fm-range">—</b></div><div><small>Valid samples</small><b id="pp-fm-count">0</b></div></div>
 <p class="pp-fm-note">Distance is sensor-derived, not a certified room dimension. Move the device slowly and keep the target surface visible. Browser/device support varies.</p>
</section>
<section class="pp-fm-card" aria-labelledby="pp-fm-lux-title">
 <span class="pp-fm-kicker">LIGHTING · CALIBRATED METER RECORD</span><h2 id="pp-fm-lux-title">Certificate-backed Lux Survey</h2>
 <p>Enter readings from a calibrated lux meter at a consistent work-plane height. Nine points are used to calculate mean illuminance and uniformity.</p>
 <div class="pp-fm-form">
  <label>Meter make / model<input id="pp-fm-meter" required placeholder="e.g. meter make and model"></label>
  <label>Serial number<input id="pp-fm-serial" required placeholder="Instrument serial number"></label>
  <label>Calibration certificate number<input id="pp-fm-cert" required placeholder="Certificate ID"></label>
  <label>Calibration date<input id="pp-fm-caldate" type="date" required></label>
  <label>Valid until<input id="pp-fm-validto" type="date" required></label>
  <label>Calibration uncertainty (%)<input id="pp-fm-uncertainty" type="number" min="0" max="100" step="0.1" value="2"></label>
  <label>Measurement plane height (m)<input id="pp-fm-height" type="number" min="0" max="10" step="0.01" value="0.8"></label>
  <label>Room / zone<input id="pp-fm-zone" placeholder="Room name or zone"></label>
 </div>
 <div class="pp-fm-grid-label">Lux readings (9-point grid)</div><div class="pp-fm-grid" id="pp-fm-readings"></div>
 <button type="button" id="pp-fm-calc">Calculate and save survey</button>
 <output id="pp-fm-lux-status" aria-live="polite">No survey recorded.</output>
 <div id="pp-fm-lux-result" class="pp-fm-result" aria-live="polite"></div>
 <button type="button" id="pp-fm-export" disabled>Export survey CSV</button>
 <p class="pp-fm-note">This creates an auditable survey record; it does not issue a legal certificate or independently validate the calibration certificate. Certification depends on the instrument, calibration laboratory, scope and applicable standard.</p>
</section>`;
const style=document.createElement('style');style.textContent=`
.pp-field-metrology{display:grid;gap:14px;margin:18px 0;color:#193c32}.pp-fm-card{padding:17px;border:1px solid #cdded4;border-radius:16px;background:#f7fbf8}.pp-fm-kicker{font-size:.65rem;letter-spacing:.1em;font-weight:800;color:#547b68}.pp-fm-card h2{margin:5px 0;font-size:1.25rem}.pp-fm-card p,.pp-fm-note{font-size:.76rem;line-height:1.5;color:#526b60}.pp-fm-actions{display:flex;gap:8px;flex-wrap:wrap}.pp-fm-card button{min-height:44px;padding:9px 15px;border:0;border-radius:9px;background:#176b55;color:#fff;font-weight:750}.pp-fm-card button:disabled{opacity:.45}.pp-fm-metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}.pp-fm-metrics div{padding:10px;border-radius:9px;background:#eaf3ed}.pp-fm-metrics small,.pp-fm-metrics b{display:block}.pp-fm-metrics small{font-size:.65rem}.pp-fm-metrics b{font-size:1rem;margin-top:4px}.pp-fm-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.pp-fm-form label{display:grid;gap:4px;font-size:.7rem;font-weight:700}.pp-fm-form input{width:100%;min-width:0;min-height:42px;padding:8px;border:1px solid #b9cfc1;border-radius:8px;background:#fff;color:#193c32}.pp-fm-grid-label{font-size:.76rem;font-weight:800;margin:13px 0 7px}.pp-fm-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:12px}.pp-fm-grid label{font-size:.68rem}.pp-fm-grid input{width:100%;min-height:42px;padding:8px;border:1px solid #b9cfc1;border-radius:8px}.pp-fm-result{margin:10px 0;font-size:.8rem;line-height:1.55}.pp-fm-card output{display:block;margin-top:9px;font-size:.78rem;font-weight:700}@media(max-width:480px){.pp-fm-form{grid-template-columns:1fr}.pp-fm-metrics{grid-template-columns:1fr 1fr}}
`;document.head.appendChild(style);
host.querySelector('.container')?.appendChild(root);
const readings=document.getElementById('pp-fm-readings');
for(let i=0;i<9;i++){const label=document.createElement('label');label.textContent='Point '+(i+1);const input=document.createElement('input');input.type='number';input.min='0';input.max='200000';input.step='0.1';input.inputMode='decimal';input.id='pp-fm-lux-'+i;input.placeholder='lux';input.setAttribute('aria-label','Lux reading point '+(i+1));label.appendChild(input);readings.appendChild(label);}
let session=null,gl=null,layer=null,values=[],lastSurvey=null,raf=0;
const $=id=>document.getElementById(id);
function setDepth(s){$('pp-fm-depth-status').textContent=s;}
async function startDepth(){
 if(!navigator.xr){setDepth('This browser does not expose WebXR. No depth reading available.');return;}
 try{
  const supported=await navigator.xr.isSessionSupported('immersive-ar');
  if(!supported){setDepth('AR is not supported on this device/browser. Try a supported ARCore Android device with Chrome and HTTPS.');return;}
  session=await navigator.xr.requestSession('immersive-ar',{requiredFeatures:['local','depth-sensing'],depthSensing:{usagePreference:['cpu-optimized','gpu-optimized'],dataFormatPreference:['float32','luminance-alpha']}});
  const canvas=document.createElement('canvas');gl=canvas.getContext('webgl',{xrCompatible:true,alpha:false});
  if(!gl)throw new Error('WebGL XR context unavailable');
  await gl.makeXRCompatible();layer=new XRWebGLLayer(session,gl);session.updateRenderState({baseLayer:layer});
  $('pp-fm-depth-start').disabled=true;$('pp-fm-depth-stop').disabled=false;values=[];
  session.addEventListener('end',()=>{session=null;$('pp-fm-depth-start').disabled=false;$('pp-fm-depth-stop').disabled=true;setDepth('Depth session ended.');});
  const tick=(time,frame)=>{
   if(!session)return;
   const pose=frame.getViewerPose(session.renderState.baseLayer.referenceSpace||session._ppRef);
   if(pose){for(const view of pose.views){const info=frame.getDepthInformation?.(view);if(!info)continue;const x=Math.floor(info.width/2),y=Math.floor(info.height/2);const metres=info.getDepthInMeters?info.getDepthInMeters(x,y):null;if(Number.isFinite(metres)&&metres>0&&metres<30){values.push(metres);if(values.length>300)values.shift();const sorted=values.slice().sort((a,b)=>a-b);const median=sorted[Math.floor(sorted.length/2)];$('pp-fm-centre').textContent=median.toFixed(3)+' m';$('pp-fm-range').textContent=sorted[0].toFixed(2)+'–'+sorted[sorted.length-1].toFixed(2)+' m';$('pp-fm-count').textContent=String(values.length);setDepth('Live sensor depth available · move slowly for more samples.');}}}
   raf=session.requestAnimationFrame(tick);
  };
  const ref=await session.requestReferenceSpace('local');session._ppRef=ref;raf=session.requestAnimationFrame(tick);
 }catch(e){setDepth('Depth scan could not start: '+(e?.message||'unsupported feature or permission denied')+'. No fallback estimate was substituted.');if(session){try{await session.end();}catch(_){}}}
}
$('pp-fm-depth-start').addEventListener('click',startDepth);
$('pp-fm-depth-stop').addEventListener('click',()=>session?.end());
function calculate(){
 const ids=['meter','serial','cert','caldate','validto','uncertainty','height','zone'];const meta={};for(const id of ids)meta[id]=$( 'pp-fm-'+id).value.trim();
 const nums=Array.from({length:9},(_,i)=>Number($('pp-fm-lux-'+i).value));
 if(ids.slice(0,5).some(k=>!meta[k])||nums.some((n,i)=>!$('pp-fm-lux-'+i).value.trim()||!Number.isFinite(n)||n<0)){ $('pp-fm-lux-status').textContent='Please complete instrument details and all 9 non-negative lux readings.';return;}
 if(new Date(meta.validto+'T23:59:59')<new Date()||new Date(meta.caldate)>new Date(meta.validto)){ $('pp-fm-lux-status').textContent='Calibration dates are invalid or the certificate validity has expired.';return;}
 const sorted=nums.slice().sort((a,b)=>a-b),mean=nums.reduce((a,b)=>a+b,0)/9,min=sorted[0],max=sorted[8],uniformity=mean?min/mean:0;
 lastSurvey={schema:'painterplus-lux-survey-v1',createdAt:new Date().toISOString(),instrument:{makeModel:meta.meter,serial:meta.serial,certificate:meta.cert,calibrationDate:meta.caldate,validUntil:meta.validto,statedUncertaintyPercent:Number(meta.uncertainty)||0},zone:meta.zone,measurementPlaneHeightM:Number(meta.height)||0,readingsLux:nums,statistics:{meanLux:mean,minLux:min,maxLux:max,uniformityMinOverMean:uniformity},status:'user-entered-readings-certificate-not-independently-verified'};
 $('pp-fm-lux-result').textContent='Mean: '+mean.toFixed(1)+' lx · Minimum: '+min.toFixed(1)+' lx · Maximum: '+max.toFixed(1)+' lx · Uniformity (min/mean): '+(uniformity*100).toFixed(1)+'% · Stated meter uncertainty: ±'+(Number(meta.uncertainty)||0)+'%.';
 $('pp-fm-lux-status').textContent='Survey calculated. Certificate details are recorded but not independently authenticated.';
 $('pp-fm-export').disabled=false;
}
$('pp-fm-calc').addEventListener('click',calculate);
$('pp-fm-export').addEventListener('click',()=>{if(!lastSurvey)return;const rows=[['field','value'],['schema',lastSurvey.schema],['createdAt',lastSurvey.createdAt],['meter',lastSurvey.instrument.makeModel],['serial',lastSurvey.instrument.serial],['certificate',lastSurvey.instrument.certificate],['calibrationDate',lastSurvey.instrument.calibrationDate],['validUntil',lastSurvey.instrument.validUntil],['zone',lastSurvey.zone],['measurementPlaneHeightM',lastSurvey.measurementPlaneHeightM],...lastSurvey.readingsLux.map((v,i)=>['point'+(i+1)+'_lux',v]),...Object.entries(lastSurvey.statistics),['status',lastSurvey.status]];const csv=rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');const blob=new Blob([csv],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='painterplus-lux-survey-'+new Date().toISOString().slice(0,10)+'.csv';a.click();URL.revokeObjectURL(url);});
})();