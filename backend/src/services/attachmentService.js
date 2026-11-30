const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');

const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function attachmentError(message) {
  const error = new Error(message);
  error.status = 400;
  return error;
}

async function extractAttachments(attachments) {
  const text = [];
  const images = [];
  const imageMimeTypes = [];

  for (const file of attachments) {
    if (file.data === undefined) {
      text.push(`--- ${file.name} ---\n${file.content}`);
      continue;
    }

    if (file.mimeType.startsWith('image/')) {
      if (!IMAGE_TYPES.has(file.mimeType)) {
        throw attachmentError(`${file.name}: use a JPG, PNG, or WebP image.`);
      }
      images.push(file.data);
      imageMimeTypes.push(file.mimeType);
      text.push(`--- Image attached: ${file.name} ---`);
      continue;
    }

    const buffer = Buffer.from(file.data, 'base64');
    let extracted;
    if (file.name.toLowerCase().endsWith('.pdf') && file.mimeType === 'application/pdf') {
      try {
        extracted = (await pdfParse(buffer)).text;
      } catch {
        throw attachmentError(`${file.name}: the PDF could not be read.`);
      }
    } else if (file.name.toLowerCase().endsWith('.docx')
      && file.mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      try {
        extracted = (await mammoth.extractRawText({ buffer })).value;
      } catch {
        throw attachmentError(`${file.name}: the Word document could not be read.`);
      }
    } else {
      throw attachmentError(`${file.name}: unsupported attachment type.`);
    }

    const content = extracted.trim();
    if (!content) throw attachmentError(`${file.name}: no readable text was found.`);
    if (content.length > 50000) {
      throw attachmentError(`${file.name}: extracted text exceeds the 50 KB limit.`);
    }
    text.push(`--- ${file.name} ---\n${content}`);
  }

  return { text: text.join('\n\n'), images, imageMimeTypes };
}

module.exports = { extractAttachments };
