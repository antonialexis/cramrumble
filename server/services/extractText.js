const path = require('path');
const { PDFParse } = require('pdf-parse');
const mammoth = require('mammoth');
const AppError = require('../utils/AppError');

const MAX_WORD_COUNT = 5000;
const MAX_CHAR_COUNT = 60000;
const MAX_PDF_PAGES = 100;
const MAX_DOCX_ENTRIES = 500;
const MAX_DOCX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024;
const PARSE_TIMEOUT_MS = 10000;
const MAX_FILENAME_LENGTH = 255;

const PDF_MIME = 'application/pdf';
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const TXT_MIME = 'text/plain';
const IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const SUPPORTED_MIMES = new Set([PDF_MIME, DOCX_MIME, TXT_MIME, ...IMAGE_MIMES]);

const PDF_MAGIC = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d]);
const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
const RIFF_MAGIC = Buffer.from([0x52, 0x49, 0x46, 0x46]);
const WEBP_MAGIC = Buffer.from([0x57, 0x45, 0x42, 0x50]);

function normalizeMimeType(mimetype) {
  return typeof mimetype === 'string' ? mimetype.split(';')[0].trim().toLowerCase() : '';
}

function isSupportedMimeType(mimetype) {
  return SUPPORTED_MIMES.has(normalizeMimeType(mimetype));
}

function hasPrefix(buffer, prefix) {
  return buffer.length >= prefix.length && buffer.subarray(0, prefix.length).equals(prefix);
}

function hasValidMagicBytes(buffer, mimetype) {
  if (mimetype === PDF_MIME) {
    return hasPrefix(buffer, PDF_MAGIC);
  }
  if (mimetype === DOCX_MIME) {
    return hasPrefix(buffer, ZIP_MAGIC);
  }
  if (mimetype === TXT_MIME) {
    return !buffer.includes(0x00);
  }
  if (mimetype === 'image/png') {
    return hasPrefix(buffer, PNG_MAGIC);
  }
  if (mimetype === 'image/jpeg') {
    return hasPrefix(buffer, JPEG_MAGIC);
  }
  if (mimetype === 'image/webp') {
    return (
      buffer.length >= 12 &&
      hasPrefix(buffer, RIFF_MAGIC) &&
      buffer.subarray(8, 12).equals(WEBP_MAGIC)
    );
  }
  return false;
}

function sanitizeOriginalFileName(filename) {
  if (typeof filename !== 'string') {
    return null;
  }
  const stripped = filename.replace(/[\x00-\x1f\x7f]/g, '').replace(/\\/g, '/').trim();
  if (!stripped) {
    return null;
  }
  const base = path.posix.basename(stripped).trim();
  if (!base || base === '.' || base === '..') {
    return null;
  }
  return base.slice(0, MAX_FILENAME_LENGTH);
}

function validateZipBounds(buffer) {
  const minEocdOffset = Math.max(0, buffer.length - 65557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= minEocdOffset; i -= 1) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid DOCX archive structure.');
  }

  const entryCount = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirSize = buffer.readUInt32LE(eocdOffset + 12);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (entryCount === 0xffff || centralDirSize === 0xffffffff || centralDirOffset === 0xffffffff) {
    throw new AppError(400, 'VALIDATION_ERROR', 'DOCX archive exceeds allowed size bounds.');
  }

  if (entryCount > MAX_DOCX_ENTRIES) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `DOCX archive exceeds the maximum limit of ${MAX_DOCX_ENTRIES} entries.`
    );
  }

  if (centralDirOffset + centralDirSize > eocdOffset) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid DOCX archive directory.');
  }

  let cursor = centralDirOffset;
  let totalUncompressedBytes = 0;

  for (let entry = 0; entry < entryCount; entry += 1) {
    if (cursor + 46 > centralDirOffset + centralDirSize || buffer.readUInt32LE(cursor) !== 0x02014b50) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid DOCX archive header.');
    }

    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const fileNameLen = buffer.readUInt16LE(cursor + 28);
    const extraLen = buffer.readUInt16LE(cursor + 30);
    const commentLen = buffer.readUInt16LE(cursor + 32);

    if (uncompressedSize === 0xffffffff) {
      throw new AppError(400, 'VALIDATION_ERROR', 'DOCX archive exceeds allowed size bounds.');
    }

    totalUncompressedBytes += uncompressedSize;
    if (totalUncompressedBytes > MAX_DOCX_UNCOMPRESSED_BYTES) {
      throw new AppError(400, 'VALIDATION_ERROR', 'DOCX uncompressed content exceeds allowed size limit.');
    }

    cursor += 46 + fileNameLen + extraLen + commentLen;
  }
}

async function withTimeout(promise, timeoutMs, onTimeout) {
  let timerId = null;
  const timeoutPromise = new Promise((_resolve, reject) => {
    timerId = setTimeout(() => {
      if (typeof onTimeout === 'function') {
        onTimeout();
      }
      reject(new AppError(400, 'VALIDATION_ERROR', 'File parsing timed out.'));
    }, timeoutMs);
    if (typeof timerId.unref === 'function') {
      timerId.unref();
    }
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }
}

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
    const result = await withTimeout(
      parser.getText({ first: MAX_PDF_PAGES, pageJoiner: '' }),
      PARSE_TIMEOUT_MS,
      () => {
        parser.destroy().catch(() => {});
      }
    );

    if (typeof result?.total === 'number' && result.total > MAX_PDF_PAGES) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `PDF exceeds the maximum limit of ${MAX_PDF_PAGES} pages.`
      );
    }

    return typeof result?.text === 'string' ? result.text : '';
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(400, 'VALIDATION_ERROR', 'Failed to extract text from PDF file.');
  } finally {
    await parser.destroy().catch(() => {});
  }
}

async function extractDocxText(buffer) {
  if (buffer.length === 0) {
    return '';
  }

  validateZipBounds(buffer);

  try {
    const result = await withTimeout(
      mammoth.extractRawText({ buffer }),
      PARSE_TIMEOUT_MS
    );
    return typeof result?.value === 'string' ? result.value : '';
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(400, 'VALIDATION_ERROR', 'Failed to extract text from DOCX file.');
  }
}

async function extractText(input = {}) {
  const { file, text } = input || {};

  let rawText = '';
  let sourceType;
  let originalFileName = null;

  if (file) {
    if (!Buffer.isBuffer(file.buffer)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Uploaded file buffer is missing or invalid.');
    }

    const mimetype = normalizeMimeType(file.mimetype);
    originalFileName = sanitizeOriginalFileName(file.originalname);

    if (!isSupportedMimeType(mimetype)) {
      throw new AppError(
        400,
        'UNSUPPORTED_FILE_TYPE',
        `Unsupported file type: ${mimetype || 'unknown'}.`
      );
    }

    if (file.buffer.length === 0) {
      throw new AppError(400, 'EMPTY_NOTE', 'Note contains no extractable text.');
    }

    if (!hasValidMagicBytes(file.buffer, mimetype)) {
      throw new AppError(
        400,
        'UNSUPPORTED_FILE_TYPE',
        `File content does not match declared file type: ${mimetype}.`
      );
    }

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

  if (extractedText.length > MAX_CHAR_COUNT) {
    throw new AppError(
      400,
      'WORD_LIMIT_EXCEEDED',
      `Note exceeds the maximum limit of ${MAX_CHAR_COUNT} characters (found ${extractedText.length}).`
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
module.exports.normalizeMimeType = normalizeMimeType;
module.exports.isSupportedMimeType = isSupportedMimeType;
module.exports.sanitizeOriginalFileName = sanitizeOriginalFileName;
module.exports.MAX_WORD_COUNT = MAX_WORD_COUNT;
module.exports.MAX_CHAR_COUNT = MAX_CHAR_COUNT;
module.exports.MAX_PDF_PAGES = MAX_PDF_PAGES;
module.exports.MAX_DOCX_ENTRIES = MAX_DOCX_ENTRIES;
module.exports.MAX_DOCX_UNCOMPRESSED_BYTES = MAX_DOCX_UNCOMPRESSED_BYTES;
module.exports.MAX_FILENAME_LENGTH = MAX_FILENAME_LENGTH;
