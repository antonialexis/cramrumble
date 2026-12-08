const { PDFParse } = require('pdf-parse');
const mammoth = require('mammoth');
const AppError = require('../utils/AppError');

const MAX_WORD_COUNT = 5000;

const PDF_MIME = 'application/pdf';
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const TXT_MIME = 'text/plain';
const IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

function countWords(text) {
  if (typeof text !== 'string') {
    return 0;
  }
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * OCR stub for image uploads. Replace implementation when an OCR provider is enabled
 * without changing extractText or route contracts.
 *
 * @param {Buffer} _buffer
 * @param {string} _mimetype
 * @returns {Promise<string>}
 */
async function extractImageOcr(_buffer, _mimetype) {
  throw new AppError(
    501,
    'OCR_NOT_IMPLEMENTED',
    'Image OCR text extraction is not implemented yet.'
  );
}

async function extractPdfText(buffer) {
  if (buffer.length === 0) {
    return '';
  }

  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText({ pageJoiner: '' });
    return typeof result?.text === 'string' ? result.text : '';
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'Failed to extract text from PDF file.');
  } finally {
    await parser.destroy().catch(() => {});
  }
}

async function extractDocxText(buffer) {
  if (buffer.length === 0) {
    return '';
  }

  try {
    const result = await mammoth.extractRawText({ buffer });
    return typeof result?.value === 'string' ? result.value : '';
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'Failed to extract text from DOCX file.');
  }
}

/**
 * Extracts and validates text from either an uploaded multer file or raw text.
 *
 * @param {{ file?: { buffer: Buffer, mimetype: string, originalname: string }, text?: string }} input
 * @returns {Promise<{ extractedText: string, wordCount: number, sourceType: 'pdf'|'docx'|'txt'|'text'|'image', originalFileName: string|null }>}
 */
async function extractText(input = {}) {
  const { file, text } = input || {};

  let rawText = '';
  let sourceType;
  let originalFileName = null;

  if (file) {
    if (!Buffer.isBuffer(file.buffer)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Uploaded file buffer is missing or invalid.');
    }

    const mimetype =
      typeof file.mimetype === 'string'
        ? file.mimetype.split(';')[0].trim().toLowerCase()
        : '';

    originalFileName =
      typeof file.originalname === 'string' && file.originalname.trim()
        ? file.originalname.trim()
        : null;

    if (mimetype === PDF_MIME) {
      rawText = await extractPdfText(file.buffer);
      sourceType = 'pdf';
    } else if (mimetype === DOCX_MIME) {
      rawText = await extractDocxText(file.buffer);
      sourceType = 'docx';
    } else if (mimetype === TXT_MIME) {
      rawText = file.buffer.toString('utf8');
      sourceType = 'txt';
    } else if (IMAGE_MIMES.has(mimetype)) {
      rawText = await extractImageOcr(file.buffer, mimetype);
      sourceType = 'image';
    } else {
      throw new AppError(
        400,
        'UNSUPPORTED_FILE_TYPE',
        `Unsupported file type: ${mimetype || 'unknown'}.`
      );
    }
  } else {
    if (text === undefined || text === null) {
      throw new AppError(400, 'EMPTY_NOTE', 'Note content is required.');
    }
    if (typeof text !== 'string') {
      throw new AppError(400, 'VALIDATION_ERROR', 'Note text must be a string.');
    }
    rawText = text;
    sourceType = 'text';
    originalFileName = null;
  }

  const extractedText = typeof rawText === 'string' ? rawText.trim() : '';
  const wordCount = countWords(extractedText);

  if (wordCount === 0) {
    throw new AppError(400, 'EMPTY_NOTE', 'Note contains no extractable text.');
  }

  if (wordCount > MAX_WORD_COUNT) {
    throw new AppError(
      400,
      'WORD_LIMIT_EXCEEDED',
      `Note exceeds the maximum limit of ${MAX_WORD_COUNT} words (found ${wordCount}).`
    );
  }

  return {
    extractedText,
    wordCount,
    sourceType,
    originalFileName,
  };
}

module.exports = extractText;
module.exports.extractText = extractText;
module.exports.extractImageOcr = extractImageOcr;
module.exports.countWords = countWords;
module.exports.MAX_WORD_COUNT = MAX_WORD_COUNT;
