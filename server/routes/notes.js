const path = require('path');
const express = require('express');
const mongoose = require('mongoose');
const multer = require('multer');
const Note = require('../models/Note');
const extractTextService = require('../services/extractText');
const requireAuth = require('../middleware/auth');
const {
  noteUploadRateLimiter,
  noteUploadConcurrencyLimiter,
} = require('../middleware/rateLimit');
const AppError = require('../utils/AppError');

const router = express.Router();

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
    fields: 10,
    parts: 11,
  },
  fileFilter(_req, file, cb) {
    const mimetype = extractTextService.normalizeMimeType(file?.mimetype);
    if (!extractTextService.isSupportedMimeType(mimetype)) {
      return cb(
        new AppError(
          400,
          'UNSUPPORTED_FILE_TYPE',
          `Unsupported file type: ${mimetype || 'unknown'}.`
        )
      );
    }
    return cb(null, true);
  },
});

function maybeHandleFileUpload(req, res, next) {
  if (!req.is('multipart/form-data')) {
    return next();
  }

  return upload.single('file')(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new AppError(413, 'FILE_TOO_LARGE', 'Uploaded file exceeds the 10 MB size limit.')
        );
      }
      return next(new AppError(400, 'VALIDATION_ERROR', err.message || 'File upload failed.'));
    }

    if (err instanceof AppError) {
      return next(err);
    }

    return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid multipart file upload.'));
  });
}

function deriveTitleFromFilename(filename) {
  const safeBase = extractTextService.sanitizeOriginalFileName(filename);
  if (!safeBase) {
    return 'Untitled Note';
  }
  const ext = path.extname(safeBase);
  const withoutExt = ext ? safeBase.slice(0, -ext.length).trim() : safeBase;
  const title = withoutExt || safeBase || 'Untitled Note';
  return title.slice(0, 120);
}

router.use(requireAuth);

router.post(
  '/',
  noteUploadRateLimiter,
  noteUploadConcurrencyLimiter,
  maybeHandleFileUpload,
  async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.user.id)) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const hasFile = Boolean(req.file);

    const { extractedText, wordCount, sourceType, originalFileName } =
      await extractTextService.extractText({
        file: req.file,
        text: body.text,
      });

    let resolvedTitle = '';
    if (body.title !== undefined && body.title !== null) {
      if (typeof body.title !== 'string') {
        throw new AppError(400, 'VALIDATION_ERROR', 'Title must be a string.');
      }
      resolvedTitle = body.title.trim();
      if (resolvedTitle.length > 120) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Title must be at most 120 characters.');
      }
    }

    if (!resolvedTitle) {
      if (hasFile) {
        resolvedTitle = deriveTitleFromFilename(originalFileName || req.file.originalname);
      } else {
        throw new AppError(400, 'VALIDATION_ERROR', 'Title is required.');
      }
    }

    const note = await Note.create({
      userId: req.user.id,
      title: resolvedTitle,
      sourceType,
      originalFileName,
      extractedText,
      wordCount,
    });

    return res.status(201).json({ note });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.user.id)) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const notes = await Note.find({ userId: req.user.id })
      .select('-extractedText')
      .sort({ createdAt: -1 });

    return res.status(200).json({ notes });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    const note = await Note.findById(req.params.id);
    if (!note) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    if (String(note.userId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to access this note.');
    }

    return res.status(200).json({ note });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    const note = await Note.findById(req.params.id);
    if (!note) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    if (String(note.userId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to delete this note.');
    }

    await note.deleteOne();

    return res.status(200).json({ deletedId: String(note._id) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
