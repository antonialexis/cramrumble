const mongoose = require('mongoose');

const DIFFICULTIES = ['easy', 'medium', 'hard', 'mixed'];

const questionSchema = new mongoose.Schema(
  {
    prompt: {
      type: String,
      required: [true, 'Question prompt is required.'],
      trim: true,
      minlength: [1, 'Question prompt cannot be empty.'],
      maxlength: [500, 'Question prompt must be at most 500 characters.'],
    },
    options: {
      type: [
        {
          type: String,
          trim: true,
          minlength: [1, 'Option cannot be empty.'],
          maxlength: [200, 'Each option must be at most 200 characters.'],
        },
      ],
      required: [true, 'Question options are required.'],
      validate: {
        validator(options) {
          return (
            Array.isArray(options) &&
            options.length === 4 &&
            options.every(
              (option) =>
                typeof option === 'string' &&
                option.trim().length >= 1 &&
                option.trim().length <= 200
            )
          );
        },
        message: 'Each question must have exactly 4 non-empty options (max 200 characters each).',
      },
    },
    correctIndex: {
      type: Number,
      required: [true, 'correctIndex is required.'],
      min: [0, 'correctIndex must be an integer between 0 and 3.'],
      max: [3, 'correctIndex must be an integer between 0 and 3.'],
      validate: {
        validator: Number.isInteger,
        message: 'correctIndex must be an integer between 0 and 3.',
      },
    },
    topic: {
      type: String,
      required: [true, 'Question topic is required.'],
      trim: true,
      minlength: [1, 'Question topic cannot be empty.'],
      maxlength: [80, 'Question topic must be at most 80 characters.'],
    },
    explanation: {
      type: String,
      required: [true, 'Question explanation is required.'],
      trim: true,
      minlength: [1, 'Question explanation cannot be empty.'],
      maxlength: [600, 'Question explanation must be at most 600 characters.'],
    },
  },
  {
    _id: true,
    toJSON: {
      transform(_doc, ret) {
        ret._id = String(ret._id);
        return ret;
      },
    },
  }
);

const quizSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required.'],
      index: true,
    },
    noteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Note',
      default: null,
    },
    title: {
      type: String,
      required: [true, 'Title is required.'],
      trim: true,
      minlength: [1, 'Title cannot be empty.'],
      maxlength: [120, 'Title must be at most 120 characters.'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Description must be at most 500 characters.'],
    },
    difficulty: {
      type: String,
      enum: DIFFICULTIES,
      default: 'mixed',
    },
    questions: {
      type: [questionSchema],
      required: [true, 'Questions are required.'],
      validate: {
        validator(questions) {
          return Array.isArray(questions) && questions.length >= 1 && questions.length <= 30;
        },
        message: 'Quiz must contain between 1 and 30 questions.',
      },
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret._id = String(ret._id);
        if (ret.userId != null) {
          ret.userId = String(ret.userId);
        }
        ret.noteId = ret.noteId != null ? String(ret.noteId) : null;
        if (Array.isArray(ret.questions)) {
          ret.questions = ret.questions.map((q) => ({
            ...q,
            _id: String(q._id),
          }));
        }
        delete ret.__v;
        return ret;
      },
    },
  }
);

const Quiz = mongoose.models.Quiz || mongoose.model('Quiz', quizSchema);

module.exports = Quiz;
module.exports.DIFFICULTIES = DIFFICULTIES;
