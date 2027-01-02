const assert=require('node:assert/strict');const M=require('../js/room-intelligence-core.js');
assert.equal(M.count(new Uint8Array([0,127,128,255])),2);
const ok=M.estimate(2100,100,40,{doorWidth:3,doorHeight:7});
assert.equal(ok.valid,true);assert.equal(ok.doorSqft,21);assert.equal(ok.wallSqft,441);assert.equal(ok.windowSqft,8.4);assert.equal(ok.grossWallSqft,470.4);
assert.equal(ok.accuracyStatus,'not-benchmarked');
assert.match(ok.warning,/No certified accuracy percentage/);
assert.equal(M.estimate(1000,0,0).valid,false);
assert.equal(M.litres(220,2,110),4.4);
assert.equal(M.litres(110,1,110),1.1);
console.log('room-intelligence tests: 6 assertions passed');
const quad=[[0,0],[2,0],[2,2],[0,2]];
const fullMask=new Uint8ClampedArray([255,255,255,255]);
assert.equal(M.calibratedMaskArea(fullMask,2,2,quad,4,6),24);
const onePixel=new Uint8ClampedArray([255,0,0,0]);
assert.equal(M.calibratedMaskArea(onePixel,2,2,quad,4,6),6);
assert.equal(M.calibratedMaskArea(fullMask,2,2,[[0,0],[2,2],[2,0],[0,2]],4,6),0);
assert.equal(M.calibratedMaskArea(fullMask,2,2,quad,0,6),0);
assert.equal(M.count(new Uint8Array([0,1,127,128,255])),2);
console.log('perspective calibration tests: 5 assertions passed');

assert.equal(M.maskThreshold(new Float32Array([0,0.2,0.4,0.8])),0.5);
assert.equal(M.maskThreshold(new Uint8Array([0,64,128,255])),127);
console.log('mask threshold tests: 2 assertions passed');

const comps=new Uint8Array([255,255,0,0,0,0,0,0,0,255,255,0]);
assert.equal(M.componentCount(comps,4,3,2),2);
assert.equal(M.componentCount(comps,4,3,3),0);
console.log('connected surface region tests: 2 assertions passed');
