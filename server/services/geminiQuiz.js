const { GoogleGenAI, Type } = require('@google/genai');
const env = require('../config/env');
const AppError = require('../utils/AppError');

const QUIZ_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  required: ['title', 'questions'],
  properties: {
    title: { type: Type.STRING },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ['prompt', 'options', 'correctIndex', 'topic', 'explanation'],
        properties: {
          prompt: { type: Type.STRING },
          options: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            minItems: 4,
            maxItems: 4,
          },
          correctIndex: {
            type: Type.INTEGER,
            minimum: 0,
            maximum: 3,
          },
          topic: { type: Type.STRING },
          explanation: { type: Type.STRING },
        },
      },
    },
  },
};

function buildPrompt(text, questionCount, difficulty, excludePrompts = []) {
  const difficultyInstruction =
    difficulty === 'mixed'
      ? 'Use a balanced mix of easy, medium, and hard questions.'
      : `Target "${difficulty}" difficulty for all questions.`;

  const exclusionLines =
    Array.isArray(excludePrompts) && excludePrompts.length > 0
      ? [
          '',
          'Do NOT repeat or closely paraphrase any of these existing questions:',
          ...excludePrompts.map((p, i) => `${i + 1}. ${p}`),
        ]
      : [];

  return [
    'You are an expert study quiz generator for CramRumble.',
    `Generate a multiple-choice quiz with exactly ${questionCount} questions based strictly on the study notes below.`,
    difficultyInstruction,
    ...exclusionLines,
    '',
    'Requirements:',
    '- Return a concise quiz "title" (max 120 characters).',
    '- Each question must have:',
    '  - "prompt": clear question text (max 500 characters).',
    '  - "options": array of exactly 4 distinct, plausible answer choices (max 200 characters each).',
    '  - "correctIndex": integer 0, 1, 2, or 3 indicating the single correct option.',
    '  - "topic": concise topic label from the notes (max 80 characters) suitable for weak-topic tracking.',
    '  - "explanation": clear explanation of why the correct option is right (max 600 characters).',
    '- Do not reference information outside the provided notes.',
    '',
    'Study Notes:',
    '"""',
    text,
    '"""',
  ].join('\n');
}

function normalizeGeneratedQuiz(parsed, expectedCount) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new AppError(502, 'AI_GENERATION_FAILED', 'AI returned an invalid quiz structure.');
  }

  const rawTitle = typeof parsed.title === 'string' ? parsed.title.trim() : '';
  if (!rawTitle) {
    throw new AppError(502, 'AI_GENERATION_FAILED', 'AI response is missing a valid quiz title.');
  }

  if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
    throw new AppError(502, 'AI_GENERATION_FAILED', 'AI response did not contain any questions.');
  }

  const maxCount = Math.min(Math.max(expectedCount, 1), 30);
  const rawQuestions = parsed.questions.slice(0, maxCount);

  const questions = rawQuestions.map((q) => {
    if (!q || typeof q !== 'object' || Array.isArray(q)) {
      throw new AppError(502, 'AI_GENERATION_FAILED', 'AI returned a malformed question item.');
    }

    const prompt = typeof q.prompt === 'string' ? q.prompt.trim().slice(0, 500) : '';
    const topic = typeof q.topic === 'string' ? q.topic.trim().slice(0, 80) : '';
    const explanation =
      typeof q.explanation === 'string' ? q.explanation.trim().slice(0, 600) : '';

    if (!prompt || !topic || !explanation) {
      throw new AppError(
        502,
        'AI_GENERATION_FAILED',
        'AI returned a question with missing prompt, topic, or explanation.'
      );
    }

    if (!Array.isArray(q.options) || q.options.length !== 4) {
      throw new AppError(
        502,
        'AI_GENERATION_FAILED',
        'AI returned a question without exactly 4 options.'
      );
    }

    const options = q.options.map((opt) =>
      typeof opt === 'string' ? opt.trim().slice(0, 200) : ''
    );
    if (options.some((opt) => !opt)) {
      throw new AppError(502, 'AI_GENERATION_FAILED', 'AI returned an empty answer option.');
    }

    if (
      typeof q.correctIndex !== 'number' ||
      !Number.isInteger(q.correctIndex) ||
      q.correctIndex < 0 ||
      q.correctIndex > 3
    ) {
      throw new AppError(
        502,
        'AI_GENERATION_FAILED',
        'AI returned a question with an invalid correctIndex.'
      );
    }

    return {
      prompt,
      options,
      correctIndex: q.correctIndex,
      topic,
      explanation,
    };
  });

  return {
    title: rawTitle.slice(0, 120),
    questions,
  };
}

/**
 * Generates quiz title and questions from study notes using Gemini Structured Outputs.
 *
 * @param {{ text: string, questionCount?: number, difficulty?: 'easy'|'medium'|'hard'|'mixed' }} params
 * @returns {Promise<{ title: string, questions: Array<{ prompt: string, options: string[], correctIndex: number, topic: string, explanation: string }> }>}
 */
async function generateQuizFromNotes({
  text,
  questionCount = 10,
  difficulty = 'mixed',
  excludePrompts = [],
}) {
  const apiKey = (process.env.GEMINI_API_KEY || env.GEMINI_API_KEY || '').trim();
  const model =
    (process.env.GEMINI_MODEL || env.GEMINI_MODEL || 'gemini-2.5-flash').trim() ||
    'gemini-2.5-flash';

  if (!apiKey) {
    throw new AppError(502, 'AI_GENERATION_FAILED', 'Gemini API key is not configured.');
  }

  let response;
  try {
    const ai = new GoogleGenAI({ apiKey });
    response = await ai.models.generateContent({
      model,
      contents: buildPrompt(text, questionCount, difficulty, excludePrompts),
      config: {
        responseMimeType: 'application/json',
        responseSchema: QUIZ_RESPONSE_SCHEMA,
      },
    });
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(502, 'AI_GENERATION_FAILED', 'Failed to generate quiz with Gemini API.');
  }

  const rawText = typeof response?.text === 'string' ? response.text.trim() : '';
  if (!rawText) {
    throw new AppError(502, 'AI_GENERATION_FAILED', 'Gemini API returned an empty response.');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new AppError(502, 'AI_GENERATION_FAILED', 'Failed to parse JSON from Gemini API.');
  }

  return normalizeGeneratedQuiz(parsed, questionCount);
}

module.exports = {
  generateQuizFromNotes,
  QUIZ_RESPONSE_SCHEMA,
  normalizeGeneratedQuiz,
};
