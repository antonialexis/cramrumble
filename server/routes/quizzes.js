const express = require('express');
const mongoose = require('mongoose');
const Note = require('../models/Note');
const Quiz = require('../models/Quiz');
const { DIFFICULTIES } = require('../models/Quiz');
const geminiQuizService = require('../services/geminiQuiz');
const requireAuth = require('../middleware/auth');
const {
  quizGenerateRateLimiter,
  quizGenerateConcurrencyLimiter,
} = require('../middleware/rateLimit');
const AppError = require('../utils/AppError');

const router = express.Router();

const MIN_GENERATE_QUESTIONS = 5;
const MAX_QUESTIONS = 30;
const DEFAULT_GENERATE_QUESTIONS = 10;

function validateTitle(title) {
  if (typeof title !== 'string') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Title must be a string.');
  }
  const trimmed = title.trim();
  if (trimmed.length < 1 || trimmed.length > 120) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Title is required and must be at most 120 characters.'
    );
  }
  return trimmed;
}

function validateDescription(description) {
  if (typeof description !== 'string') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Description must be a string.');
  }
  const trimmed = description.trim();
  if (trimmed.length > 500) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Description must be at most 500 characters.');
  }
  return trimmed;
}

function validateDifficulty(difficulty) {
  if (typeof difficulty !== 'string' || !DIFFICULTIES.includes(difficulty)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Difficulty must be one of: ${DIFFICULTIES.join(', ')}.`
    );
  }
  return difficulty;
}

function validateQuestion(question, index) {
  if (!question || typeof question !== 'object' || Array.isArray(question)) {
    throw new AppError(400, 'VALIDATION_ERROR', `Question at index ${index} must be an object.`);
  }

  if (typeof question.prompt !== 'string') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Question ${index + 1}: prompt must be a non-empty string.`
    );
  }
  const prompt = question.prompt.trim();
  if (prompt.length < 1 || prompt.length > 500) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Question ${index + 1}: prompt must be between 1 and 500 characters.`
    );
  }

  if (!Array.isArray(question.options) || question.options.length !== 4) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Question ${index + 1}: options must be an array of exactly 4 strings.`
    );
  }

  const options = question.options.map((option, optIdx) => {
    if (typeof option !== 'string') {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Question ${index + 1}, option ${optIdx + 1}: must be a non-empty string.`
      );
    }
    const trimmedOption = option.trim();
    if (trimmedOption.length < 1 || trimmedOption.length > 200) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `Question ${index + 1}, option ${optIdx + 1}: must be between 1 and 200 characters.`
      );
    }
    return trimmedOption;
  });

  if (
    typeof question.correctIndex !== 'number' ||
    !Number.isInteger(question.correctIndex) ||
    question.correctIndex < 0 ||
    question.correctIndex > 3
  ) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Question ${index + 1}: correctIndex must be an integer between 0 and 3.`
    );
  }

  if (typeof question.topic !== 'string') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Question ${index + 1}: topic must be a non-empty string.`
    );
  }
  const topic = question.topic.trim();
  if (topic.length < 1 || topic.length > 80) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Question ${index + 1}: topic must be between 1 and 80 characters.`
    );
  }

  if (typeof question.explanation !== 'string') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Question ${index + 1}: explanation must be a non-empty string.`
    );
  }
  const explanation = question.explanation.trim();
  if (explanation.length < 1 || explanation.length > 600) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Question ${index + 1}: explanation must be between 1 and 600 characters.`
    );
  }

  return {
    prompt,
    options,
    correctIndex: question.correctIndex,
    topic,
    explanation,
  };
}

function validateQuestions(questions) {
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > MAX_QUESTIONS) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `Questions must be an array containing between 1 and ${MAX_QUESTIONS} items.`
    );
  }

  return questions.map((question, index) => validateQuestion(question, index));
}

router.use(requireAuth);

router.post(
  '/generate',
  quizGenerateRateLimiter,
  quizGenerateConcurrencyLimiter,
  async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.user.id)) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { noteId, title, questionCount, difficulty } = body;

    if (typeof noteId !== 'string' || !noteId.trim() || !mongoose.isValidObjectId(noteId)) {
      throw new AppError(400, 'VALIDATION_ERROR', 'A valid noteId is required.');
    }

    let customTitle = null;
    if (title !== undefined && title !== null) {
      if (typeof title !== 'string') {
        throw new AppError(400, 'VALIDATION_ERROR', 'Title must be a string.');
      }
      const trimmedTitle = title.trim();
      if (trimmedTitle.length > 120) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Title must be at most 120 characters.');
      }
      if (trimmedTitle.length > 0) {
        customTitle = trimmedTitle;
      }
    }

    let resolvedQuestionCount = DEFAULT_GENERATE_QUESTIONS;
    if (questionCount !== undefined && questionCount !== null) {
      if (
        typeof questionCount !== 'number' ||
        !Number.isInteger(questionCount) ||
        questionCount < MIN_GENERATE_QUESTIONS ||
        questionCount > MAX_QUESTIONS
      ) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          `questionCount must be an integer between ${MIN_GENERATE_QUESTIONS} and ${MAX_QUESTIONS}.`
        );
      }
      resolvedQuestionCount = questionCount;
    }

    const resolvedDifficulty =
      difficulty !== undefined && difficulty !== null ? validateDifficulty(difficulty) : 'mixed';

    const note = await Note.findById(noteId);
    if (!note) {
      throw new AppError(404, 'NOT_FOUND', 'Note not found.');
    }

    if (String(note.userId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to use this note.');
    }

    const generated = await geminiQuizService.generateQuizFromNotes({
      text: note.extractedText,
      questionCount: resolvedQuestionCount,
      difficulty: resolvedDifficulty,
    });

    const quiz = await Quiz.create({
      userId: req.user.id,
      noteId: note._id,
      title: customTitle || generated.title,
      description: '',
      difficulty: resolvedDifficulty,
      questions: generated.questions,
    });

    return res.status(201).json({ quiz });
  } catch (err) {
    return next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.user.id)) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};

    const title = validateTitle(body.title);
    const description =
      body.description !== undefined && body.description !== null
        ? validateDescription(body.description)
        : '';
    const difficulty =
      body.difficulty !== undefined && body.difficulty !== null
        ? validateDifficulty(body.difficulty)
        : 'mixed';
    const questions = validateQuestions(body.questions);

    let resolvedNoteId = null;
    if (body.noteId !== undefined && body.noteId !== null) {
      if (typeof body.noteId !== 'string' || !mongoose.isValidObjectId(body.noteId)) {
        throw new AppError(400, 'VALIDATION_ERROR', 'noteId must be a valid ID or null.');
      }
      const note = await Note.findById(body.noteId);
      if (!note) {
        throw new AppError(404, 'NOT_FOUND', 'Note not found.');
      }
      if (String(note.userId) !== req.user.id) {
        throw new AppError(403, 'FORBIDDEN', 'You do not have permission to reference this note.');
      }
      resolvedNoteId = note._id;
    }

    const quiz = await Quiz.create({
      userId: req.user.id,
      noteId: resolvedNoteId,
      title,
      description,
      difficulty,
      questions,
    });

    return res.status(201).json({ quiz });
  } catch (err) {
    return next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.user.id)) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }

    const rawQuizzes = await Quiz.aggregate([
      { $match: { userId: new mongoose.Types.ObjectId(req.user.id) } },
      { $sort: { createdAt: -1 } },
      {
        $project: {
          _id: 1,
          noteId: 1,
          title: 1,
          description: 1,
          difficulty: 1,
          questionCount: { $size: { $ifNull: ['$questions', []] } },
          createdAt: 1,
          updatedAt: 1,
        },
      },
    ]);

    const quizzes = rawQuizzes.map((quiz) => ({
      _id: String(quiz._id),
      noteId: quiz.noteId != null ? String(quiz.noteId) : null,
      title: quiz.title,
      description: quiz.description ?? '',
      difficulty: quiz.difficulty,
      questionCount: quiz.questionCount,
      createdAt: quiz.createdAt instanceof Date ? quiz.createdAt.toISOString() : quiz.createdAt,
      updatedAt: quiz.updatedAt instanceof Date ? quiz.updatedAt.toISOString() : quiz.updatedAt,
    }));

    return res.status(200).json({ quizzes });
  } catch (err) {
    return next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError(404, 'NOT_FOUND', 'Quiz not found.');
    }

    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      throw new AppError(404, 'NOT_FOUND', 'Quiz not found.');
    }

    if (String(quiz.userId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to access this quiz.');
    }

    return res.status(200).json({ quiz });
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError(404, 'NOT_FOUND', 'Quiz not found.');
    }

    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      throw new AppError(404, 'NOT_FOUND', 'Quiz not found.');
    }

    if (String(quiz.userId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to update this quiz.');
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};

    if (body.title !== undefined) {
      quiz.title = validateTitle(body.title);
    }

    if (body.description !== undefined) {
      quiz.description = validateDescription(body.description);
    }

    if (body.difficulty !== undefined) {
      quiz.difficulty = validateDifficulty(body.difficulty);
    }

    if (body.questions !== undefined) {
      quiz.questions = validateQuestions(body.questions);
    }

    await quiz.save();

    return res.status(200).json({ quiz });
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/:id/append-questions',
  quizGenerateRateLimiter,
  quizGenerateConcurrencyLimiter,
  async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError(404, 'NOT_FOUND', 'Quiz not found.');
    }

    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      throw new AppError(404, 'NOT_FOUND', 'Quiz not found.');
    }

    if (String(quiz.userId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to update this quiz.');
    }

    const remaining = MAX_QUESTIONS - quiz.questions.length;
    if (remaining <= 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `This quiz already has the maximum of ${MAX_QUESTIONS} questions.`
      );
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const requested = body.count === undefined ? 5 : Number(body.count);
    if (!Number.isInteger(requested) || requested < 1 || requested > 10) {
      throw new AppError(400, 'VALIDATION_ERROR', 'count must be an integer between 1 and 10.');
    }

    const toAdd = Math.min(requested, remaining);

    let sourceText = '';
    if (quiz.noteId) {
      const note = await Note.findById(quiz.noteId);
      if (note && String(note.userId) === req.user.id && note.extractedText) {
        sourceText = note.extractedText;
      }
    }

    if (!sourceText) {
      sourceText = [
        `Quiz title: ${quiz.title}`,
        quiz.description ? `Description: ${quiz.description}` : '',
        ...quiz.questions.map(
          (q, idx) =>
            `Topic: ${q.topic}\nExisting Q${idx + 1}: ${q.prompt}\nKey concept: ${q.explanation}`
        ),
      ]
        .filter(Boolean)
        .join('\n\n');
    }

    const generated = await geminiQuizService.generateQuizFromNotes({
      text: sourceText,
      questionCount: toAdd,
      difficulty: quiz.difficulty || 'mixed',
      excludePrompts: quiz.questions.map((q) => q.prompt),
    });

    const newQuestions = validateQuestions(generated.questions).slice(0, remaining);
    quiz.questions.push(...newQuestions);
    await quiz.save();

    return res.status(200).json({
      quiz,
      addedCount: newQuestions.length,
    });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      throw new AppError(404, 'NOT_FOUND', 'Quiz not found.');
    }

    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) {
      throw new AppError(404, 'NOT_FOUND', 'Quiz not found.');
    }

    if (String(quiz.userId) !== req.user.id) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have permission to delete this quiz.');
    }

    await quiz.deleteOne();

    return res.status(200).json({ deletedId: String(quiz._id) });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
