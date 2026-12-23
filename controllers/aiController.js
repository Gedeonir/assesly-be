const asyncHandler = require("express-async-handler");

const {
  generateAssessmentQuestions,
} = require("../services/aiService");

exports.generateAssessment = asyncHandler(async (req, res) => {
  const {
    subject,
    topic,
    grade,
    difficulty,
    questionCount,
    questionTypes,
    totalMarks,
    additionalInstructions,
  } = req.body;

  // Validate required fields
  if (
    !subject ||
    !topic ||
    !grade ||
    !difficulty ||
    !Number.isInteger(questionCount) ||
    !Number.isInteger(totalMarks) ||
    !Array.isArray(questionTypes) ||
    questionTypes.length === 0
  ) {
    return res.status(400).json({
      message: "Please provide valid assessment generation details.",
    });
  }

  if (questionCount < 1 || questionCount > 30) {
    return res.status(400).json({
      message: "Question count must be between 1 and 30.",
    });
  }

  if (totalMarks < 1) {
    return res.status(400).json({
      message: "Total marks must be at least 1.",
    });
  }

  const allowedTypes = ["mcq", "short"];

  if (
    questionTypes.some((type) => !allowedTypes.includes(type))
  ) {
    return res.status(400).json({
      message: "Unsupported question type.",
    });
  }

  const uniqueTypes = [...new Set(questionTypes)];

  const generated = await generateAssessmentQuestions({
    subject,
    topic,
    grade,
    difficulty,
    questionCount,
    questionTypes: uniqueTypes,
    totalMarks,
    additionalInstructions,
  });

  const questions = generated.questions;

  // Validate AI output before returning it
  if (
    !Array.isArray(questions) ||
    questions.length !== questionCount
  ) {
    return res.status(502).json({
      message: "AI generated an invalid number of questions. Please retry.",
    });
  }

  const validQuestions = questions.every((question) => {
    if (
      !allowedTypes.includes(question.type) ||
      typeof question.question !== "string" ||
      !Number.isInteger(question.marks) ||
      question.marks < 1
    ) {
      return false;
    }

    if (
      question.type === "mcq" &&
      (
        !Array.isArray(question.options) ||
        question.options.length !== 4 ||
        !question.options.includes(question.correctAnswer)
      )
    ) {
      return false;
    }

    if (
      question.type === "short" &&
      (
        !question.correctAnswer ||
        !question.markingGuide ||
        !Array.isArray(question.markingCriteria) ||
        question.markingCriteria.length === 0 ||
        question.markingCriteria.some(
          (criterion) =>
            !criterion.criterion ||
            !Number.isInteger(criterion.marks) ||
            criterion.marks < 0
        ) ||
        question.markingCriteria.reduce(
          (sum, criterion) => sum + criterion.marks,
          0
        ) !== question.marks
      )
    ) {
      return false;
    }

    return true;
  });

  if (!validQuestions) {
    return res.status(502).json({
      message: "AI generated invalid question data. Please retry.",
    });
  }

  const calculatedTotal = questions.reduce(
    (sum, question) => sum + question.marks,
    0
  );

  if (calculatedTotal !== totalMarks) {
    return res.status(502).json({
      message:
        "AI generated questions whose marks do not match the requested total. Please retry.",
    });
  }

  res.json({
    title: generated.title,
    subject,
    topic,
    totalMarks: calculatedTotal,
    questions,
  });
});