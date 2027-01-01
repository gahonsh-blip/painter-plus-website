const assert=require('node:assert/strict');const M=require('../js/room-intelligence-core.js');
assert.equal(M.count(new Uint8Array([0,127,128,255])),2);
const ok=M.estimate(2100,100,40,{doorWidth:3,doorHeight:7});
assert.equal(ok.valid,true);assert.equal(ok.doorSqft,21);assert.equal(ok.wallSqft,441);assert.equal(ok.windowSqft,8.4);assert.equal(ok.grossWallSqft,470.4);
assert.equal(M.estimate(1000,0,0).valid,false);
assert.equal(M.litres(220,2,110),4.4);
assert.equal(M.litres(110,1,110),1.1);
console.log('room-intelligence tests: 6 assertions passed');