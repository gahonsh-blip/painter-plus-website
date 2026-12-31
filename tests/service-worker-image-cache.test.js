/* Regression checks for the intermittent home-gallery image failure. */
const assert = require('assert');
const fs = require('fs');
const sw = fs.readFileSync('sw.js', 'utf8');
const script = fs.readFileSync('js/script.js', 'utf8');

// The service worker must recognize image/jpeg and image/png MIME types.
// A doubled escape here terminates the regex early and throws ReferenceError
// when the first controlled image request is made.
assert.ok(sw.includes('const isImageResponse = /^image\\//i.test'),
  'service worker must use a valid image MIME-type regex');
const mimePattern = /^image\//i;
assert.ok(mimePattern.test('image/jpeg'));
assert.ok(mimePattern.test('image/png'));
assert.ok(!mimePattern.test('text/html'));

// Never switch the visible slide when decode() rejects: keep the last good image.
assert.ok(!script.includes('img.decode().then(() => true).catch(() => true)'),
  'decode failure must not be treated as a successful image');
assert.ok(script.includes('catch (_) { return; }'),
  'failed decode must leave the current slide visible');

console.log('ok  service-worker image MIME handling');
console.log('ok  gallery retains last successfully decoded photo');
