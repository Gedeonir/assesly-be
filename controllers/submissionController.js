const asyncHandler = require("express-async-handler");
const Assessment = require("../models/Assessment");
const Submission = require("../models/Submission");
const Result = require("../models/Results");
const Student = require("../models/Student");
const { percentageToGrade } = require("../utils/grading");

// Recompute a Submission's total + fullyGraded flag, then upsert the matching Result
const recalculateAndSyncResult = async (submission, assessment) => {
  submission.totalObtained = submission.answers.reduce(
    (sum, a) => sum + (a.marksAwarded || 0),
    0
  );
  submission.fullyGraded = submission.answers.every((a) => a.autoGraded);
  await submission.save();

  const percentage =
    assessment.totalMarks > 0
      ? Math.round((submission.totalObtained / assessment.totalMarks) * 10000) / 100
      : 0;

  const result = await Result.findOneAndUpdate(
    { student: submission.student, assessment: assessment._id },
    {
      score: submission.totalObtained,
      percentage,
      grade: percentageToGrade(percentage),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  // Keep Assessment.doneBy in sync for quick lookups
  await Assessment.updateOne(
    { _id: assessment._id, "doneBy.user": submission.student },
    { $set: { "doneBy.$.obtained": submission.totalObtained } }
  );
  await Assessment.updateOne(
    { _id: assessment._id, "doneBy.user": { $ne: submission.student } },
    { $push: { doneBy: { user: submission.student, obtained: submission.totalObtained } } }
  );

  return result;
};

// @desc    Submit answers for an assessment (one-time submission, auto-grades MCQs)
// @route   POST /api/assessments/:id/submit
// @access  Private (student)
const submitAssessment = asyncHandler(async (req, res) => {
  const { answers } = req.body; // [{ questionId, studentAnswer }]

  if (!Array.isArray(answers)) {
    res.status(400);
    throw new Error("answers must be an array of { questionId, studentAnswer }");
  }

  const assessment = await Assessment.findById(req.params.id);
  if (!assessment) {
    res.status(404);
    throw new Error("Assessment not found");
  }

  const now = new Date();
  if (now < assessment.startDateTime) {
    res.status(403);
    throw new Error("This assessment is not open yet");
  }
  if (now > assessment.endDateTime) {
    res.status(403);
    throw new Error("This assessment window has closed");
  }

  const alreadySubmitted = await Submission.findOne({
    student: req.user._id,
    assessment: assessment._id,
  });
  if (alreadySubmitted) {
    res.status(400);
    throw new Error("You have already submitted this assessment");
  }

  const answerMap = new Map(
    answers.map((a) => [String(a.questionId), a.studentAnswer])
  );

  const gradedAnswers = assessment.questions.map((q) => {
    const studentAnswer = answerMap.get(String(q._id)) ?? "";

    if (q.type === "mcq") {
      const isCorrect =
        studentAnswer.trim().toLowerCase() ===
        (q.correctAnswer || "").trim().toLowerCase();
      return {
        question: q._id,
        type: q.type,
        studentAnswer,
        marksAwarded: isCorrect ? q.marks || 0 : 0,
        maxMarks: q.marks || 0,
        autoGraded: true,
      };
    }

    // Short answer: attempt simple keyword-based auto-grading if the studentAnswer
    // matches the stored correctAnswer closely; otherwise leave for manual grading.
    if (q.correctAnswer) {
      const normalize = (s) => s.trim().toLowerCase();
      const exact = normalize(studentAnswer) === normalize(q.correctAnswer);
      const keywordHit =
        !exact &&
        studentAnswer &&
        normalize(studentAnswer).includes(normalize(q.correctAnswer));

      if (exact) {
        return {
          question: q._id,
          type: q.type,
          studentAnswer,
          marksAwarded: q.marks || 0,
          maxMarks: q.marks || 0,
          autoGraded: true,
        };
      }
      if (keywordHit) {
        // Partial credit for keyword match; teacher can still override manually
        return {
          question: q._id,
          type: q.type,
          studentAnswer,
          marksAwarded: Math.round((q.marks || 0) * 0.5),
          maxMarks: q.marks || 0,
          autoGraded: false,
        };
      }
    }

    return {
      question: q._id,
      type: q.type,
      studentAnswer,
      marksAwarded: 0,
      maxMarks: q.marks || 0,
      autoGraded: false, // awaiting manual grading
    };
  });

  const submission = await Submission.create({
    student: req.user._id,
    assessment: assessment._id,
    answers: gradedAnswers,
  });

  const result = await recalculateAndSyncResult(submission, assessment);

  res.status(201).json({
    success: true,
    message: submission.fullyGraded
      ? "Submitted and graded"
      : "Submitted. Some short-answer questions await manual grading.",
    submission,
    result,
  });
});

// @desc    Get a student's own submission for an assessment
// @route   GET /api/assessments/:id/submission
// @access  Private (student - own only; teacher/admin any)
const getSubmission = asyncHandler(async (req, res) => {
  const studentId =
    req.user.role === "student" ? req.user._id : req.query.studentId;

  if (!studentId) {
    res.status(400);
    throw new Error("studentId is required");
  }

  const submission = await Submission.findOne({
    student: studentId,
    assessment: req.params.id,
  }).populate("student", "name email");

  if (!submission) {
    res.status(404);
    throw new Error("No submission found");
  }

  res.json({ success: true, submission });
});

// @desc    Get all submissions for an assessment (teacher/admin)
// @route   GET /api/assessments/:id/submissions
// @access  Private (teacher, admin)
const getSubmissionsForAssessment = asyncHandler(async (req, res) => {
  const submissions = await Submission.find({ assessment: req.params.id }).populate(
    "student",
    "name email"
  );

  res.json({ success: true, count: submissions.length, submissions });
});

// @desc    Manually grade (or override) a specific answer within a submission
// @route   PUT /api/assessments/:id/submissions/:submissionId/grade
// @access  Private (owning teacher, admin)
const gradeSubmissionAnswer = asyncHandler(async (req, res) => {
  const { questionId, marksAwarded } = req.body;

  if (!questionId || marksAwarded === undefined) {
    res.status(400);
    throw new Error("questionId and marksAwarded are required");
  }

  const assessment = await Assessment.findById(req.params.id);
  if (!assessment) {
    res.status(404);
    throw new Error("Assessment not found");
  }

  if (
    req.user.role === "teacher" &&
    assessment.teacher.toString() !== req.user._id.toString()
  ) {
    res.status(403);
    throw new Error("Not authorized to grade this assessment");
  }

  const submission = await Submission.findById(req.params.submissionId);
  if (!submission) {
    res.status(404);
    throw new Error("Submission not found");
  }

  const answer = submission.answers.find(
    (a) => String(a.question) === String(questionId)
  );
  if (!answer) {
    res.status(404);
    throw new Error("Question not found in this submission");
  }

  if (marksAwarded < 0 || marksAwarded > answer.maxMarks) {
    res.status(400);
    throw new Error(`marksAwarded must be between 0 and ${answer.maxMarks}`);
  }

  answer.marksAwarded = marksAwarded;
  answer.autoGraded = true; // now finalized by a human

  const result = await recalculateAndSyncResult(submission, assessment);

  res.json({ success: true, submission, result });
});

module.exports = {
  submitAssessment,
  getSubmission,
  getSubmissionsForAssessment,
  gradeSubmissionAnswer,
};
