/**
 * Generates reproducible binary and text QA fixtures in /tests/fixtures:
 *  - sample-notes.txt       (~220 words, valid TXT)
 *  - sample-notes.pdf       (valid PDF 1.4 with extractable text)
 *  - sample-notes.docx      (valid OOXML DOCX with extractable text)
 *  - oversized-notes.txt    (5,200 words -> triggers 400 WORD_LIMIT_EXCEEDED)
 *  - empty-notes.txt        (whitespace only -> triggers 400 EMPTY_NOTE)
 *  - corrupted.pdf          (invalid PDF bytes)
 *  - corrupted.docx         (invalid DOCX bytes)
 *  - unsupported.csv        (unsupported MIME type -> 400 UNSUPPORTED_FILE_TYPE)
 *  - sample-image.png       (1x1 valid PNG -> 501 OCR_NOT_IMPLEMENTED)
 *
 * Run: npm run generate:fixtures
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SAMPLE_STUDY_NOTES = `Cell Biology Study Notes: Photosynthesis and Mitosis

Photosynthesis is the biochemical process by which plants, algae, and some bacteria convert light energy into chemical energy stored in glucose. It takes place inside chloroplasts, primarily within the thylakoid membranes and the stroma. Chlorophyll absorbs red and blue wavelengths of light while reflecting green light.

The process consists of two main stages:
1. Light-dependent reactions occur in the thylakoid membranes. Water molecules are split by photolysis, releasing oxygen gas as a byproduct and generating ATP and NADPH.
2. The Calvin cycle (light-independent reactions) occurs in the stroma. Carbon dioxide is fixed by the enzyme RuBisCO and reduced using ATP and NADPH to produce G3P and ultimately glucose.

Cell Mitosis is the process of nuclear division in eukaryotic somatic cells that produces two genetically identical daughter cells. Mitosis proceeds through four core phases:
- Prophase: Chromatin condenses into visible chromosomes, and the mitotic spindle begins to form.
- Metaphase: Chromosomes align along the metaphase plate at the cell equator.
- Anaphase: Sister chromatids separate and are pulled toward opposite poles by spindle fibers.
- Telophase: Nuclear envelopes reform around each chromosome set, followed by cytokinesis dividing the cytoplasm.

Understanding both energy capture via photosynthesis and cellular reproduction via mitosis is essential for introductory biology exams.`;

/**
 * Build a minimal, valid PDF 1.4 containing extractable Helvetica text.
 */
function buildValidPdf(lines) {
  const escapedLines = lines.map((line) =>
    line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  );

  const streamOps = [
    'BT',
    '/F1 11 Tf',
    '50 750 Td',
    '15 TL',
    ...escapedLines.map((line, i) => (i === 0 ? `(${line}) Tj` : `T* (${line}) Tj`)),
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    `5 0 obj\n<< /Length ${Buffer.byteLength(streamOps, 'utf8')} >>\nstream\n${streamOps}\nendstream\nendobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

/**
 * Minimal uncompressed ZIP builder (Store method 0) with valid CRC-32 so mammoth can read the DOCX.
 */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function buildZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, content } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const dataBuf = Buffer.isBuffer(content) ? content : Buffer.from(content, 'utf8');
    const crc = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // local file header signature
    localHeader.writeUInt16LE(20, 4);         // version needed
    localHeader.writeUInt16LE(0, 6);          // flags
    localHeader.writeUInt16LE(0, 8);          // compression: store
    localHeader.writeUInt16LE(0, 10);         // mod time
    localHeader.writeUInt16LE(0, 12);         // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);         // extra len

    localParts.push(localHeader, nameBuf, dataBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // central dir signature
    centralHeader.writeUInt16LE(20, 4);         // version made by
    centralHeader.writeUInt16LE(20, 6);         // version needed
    centralHeader.writeUInt16LE(0, 8);          // flags
    centralHeader.writeUInt16LE(0, 10);         // compression: store
    centralHeader.writeUInt16LE(0, 12);         // mod time
    centralHeader.writeUInt16LE(0, 14);         // mod date
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);         // extra len
    centralHeader.writeUInt16LE(0, 32);         // comment len
    centralHeader.writeUInt16LE(0, 34);         // disk number
    centralHeader.writeUInt16LE(0, 36);         // internal attrs
    centralHeader.writeUInt32LE(0, 38);         // external attrs
    centralHeader.writeUInt32LE(offset, 42);    // relative offset

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

function escapeXml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildValidDocx(paragraphs) {
  const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`;

  const rels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`;

  const bodyXml = paragraphs
    .map((p) => `<w:p><w:r><w:t>${escapeXml(p)}</w:t></w:r></w:p>`)
    .join('');

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${bodyXml}</w:body>
</w:document>`;

  return buildZip([
    { name: '[Content_Types].xml', content: contentTypes },
    { name: '_rels/.rels', content: rels },
    { name: 'word/document.xml', content: documentXml },
  ]);
}

// 1. Valid TXT
fs.writeFileSync(path.join(__dirname, 'sample-notes.txt'), SAMPLE_STUDY_NOTES, 'utf8');

// 2. Valid PDF
const pdfLines = SAMPLE_STUDY_NOTES.split('\n').filter(Boolean).flatMap((p) => {
  const words = p.split(' ');
  const wrapped = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).trim().length > 78) {
      wrapped.push(line.trim());
      line = w;
    } else {
      line = (line + ' ' + w).trim();
    }
  }
  if (line) wrapped.push(line.trim());
  return wrapped;
});
fs.writeFileSync(path.join(__dirname, 'sample-notes.pdf'), buildValidPdf(pdfLines));

// 3. Valid DOCX
const docxParagraphs = SAMPLE_STUDY_NOTES.split('\n\n').map((p) => p.replace(/\n/g, ' ').trim());
fs.writeFileSync(path.join(__dirname, 'sample-notes.docx'), buildValidDocx(docxParagraphs));

// 4. Oversized (>5,000 words -> 5,200 words)
const oversizedSentence = 'Mitosis and photosynthesis are foundational biology concepts tested in CramRumble quizzes.';
const oversizedWords = [];
while (oversizedWords.length < 5200) {
  oversizedWords.push(...oversizedSentence.split(' '));
}
fs.writeFileSync(
  path.join(__dirname, 'oversized-notes.txt'),
  oversizedWords.slice(0, 5200).join(' '),
  'utf8'
);

// 5. Empty / whitespace-only TXT
fs.writeFileSync(path.join(__dirname, 'empty-notes.txt'), '   \n\t  \n', 'utf8');

// 6. Corrupted PDF (valid header prefix, garbage body)
fs.writeFileSync(
  path.join(__dirname, 'corrupted.pdf'),
  Buffer.from('%PDF-1.4\n%%CORRUPTED_BINARY_STREAM_INVALID_XREF\x00\xff\xfe\xfd', 'binary')
);

// 7. Corrupted DOCX (not a valid zip archive)
fs.writeFileSync(
  path.join(__dirname, 'corrupted.docx'),
  Buffer.from('NOT_A_ZIP_ARCHIVE_CORRUPTED_DOCX_CONTENT', 'utf8')
);

// 8. Unsupported file type (CSV)
fs.writeFileSync(
  path.join(__dirname, 'unsupported.csv'),
  'topic,question,answer\nBiology,What is ATP?,Energy currency\n',
  'utf8'
);

// 9. Valid 1x1 PNG image (for OCR_NOT_IMPLEMENTED 501 check)
const PNG_1X1_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
fs.writeFileSync(
  path.join(__dirname, 'sample-image.png'),
  Buffer.from(PNG_1X1_BASE64, 'base64')
);

console.log('Generated QA fixtures in:', __dirname);
