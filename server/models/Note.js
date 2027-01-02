const mongoose = require('mongoose');

const SOURCE_TYPES = ['pdf', 'docx', 'txt', 'text', 'image'];

const noteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required.'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Title is required.'],
      trim: true,
      minlength: [1, 'Title cannot be empty.'],
      maxlength: [120, 'Title must be at most 120 characters.'],
    },
    sourceType: {
      type: String,
      enum: SOURCE_TYPES,
      required: [true, 'Source type is required.'],
    },
    originalFileName: {
      type: String,
      default: null,
      maxlength: [255, 'Original file name must be at most 255 characters.'],
    },
    extractedText: {
      type: String,
      required: [true, 'Extracted text is required.'],
      maxlength: [60000, 'Extracted text must be at most 60000 characters.'],
    },
    wordCount: {
      type: Number,
      required: [true, 'Word count is required.'],
      min: [1, 'Note must contain at least 1 word.'],
      max: [5000, 'Note must contain at most 5000 words.'],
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
        delete ret.__v;
        return ret;
      },
    },
  }
);

const Note = mongoose.models.Note || mongoose.model('Note', noteSchema);

module.exports = Note;
module.exports.SOURCE_TYPES = SOURCE_TYPES;
