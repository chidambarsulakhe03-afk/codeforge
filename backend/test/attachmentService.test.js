const test = require('node:test');
const assert = require('node:assert/strict');
const { extractAttachments } = require('../src/services/attachmentService');

test('keeps text attachments and forwards supported image data separately', async () => {
  const result = await extractAttachments([
    { name: 'code.js', content: 'console.log("hi")' },
    { name: 'photo.png', data: 'aGVsbG8=', mimeType: 'image/png' },
  ]);
  assert.match(result.text, /console\.log/);
  assert.deepEqual(result.images, ['aGVsbG8=']);
  assert.deepEqual(result.imageMimeTypes, ['image/png']);
});

test('reports malformed PDF attachments clearly', async () => {
  await assert.rejects(extractAttachments([{
    name: 'report.pdf',
    data: 'JVBERi0=',
    mimeType: 'application/pdf',
  }]), /report\.pdf: the PDF could not be read/);
});

test('rejects unsupported image formats', async () => {
  await assert.rejects(
    extractAttachments([{ name: 'photo.gif', data: 'aGVsbG8=', mimeType: 'image/gif' }]),
    /use a JPG, PNG, or WebP image/,
  );
});
