const asyncHandler = require("express-async-handler");
const Result = require("../models/Results");
const Assessment = require("../models/Assessment");
const Student = require("../models/Student");

// @desc    Get a student's full result history
// @route   GET /api/results/student/:studentId
// @access  Private (own student, teacher, admin)
const getResultsByStudent = asyncHandler(async (req, res) => {
  if (
    req.user.role === "student" &&
    req.user._id.toString() !== req.params.studentId
  ) {
    res.status(403);
    throw new Error("Not authorized to view another student's results");
  }

  const results = await Result.find({ student: req.params.studentId })
    .populate("assessment", "title totalMarks class startDateTime")
    .sort({ createdAt: -1 });

  res.json({ success: true, count: results.length, results });
});

// @desc    Get all results for an assessment, with class-level stats
// @route   GET /api/results/assessment/:assessmentId
// @access  Private (owning teacher, admin)
const getResultsByAssessment = asyncHandler(async (req, res) => {
  const assessment = await Assessment.findById(req.params.assessmentId);
  if (!assessment) {
    res.status(404);
    throw new Error("Assessment not found");
  }

  if (
    req.user.role === "teacher" &&
    assessment.teacher.toString() !== req.user._id.toString()
  ) {
    res.status(403);
    throw new Error("Not authorized to view results for this assessment");
  }

  const results = await Result.find({ assessment: req.params.assessmentId })
    .populate("student", "name email")
    .sort({ percentage: -1 });

  const scores = results.map((r) => r.percentage);
  const average = scores.length
    ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
    : 0;
  const highest = scores.length ? Math.max(...scores) : 0;
  const lowest = scores.length ? Math.min(...scores) : 0;

  res.json({
    success: true,
    count: results.length,
    stats: { average, highest, lowest },
    results,
  });
});

// @desc    Class-wide performance analytics across all assessments
// @route   GET /api/results/class/:classId
// @access  Private (teacher, admin)
const getClassAnalytics = asyncHandler(async (req, res) => {
  const assessments = await Assessment.find({ class: req.params.classId }).select(
    "title totalMarks startDateTime"
  );
  const assessmentIds = assessments.map((a) => a._id);

  const results = await Result.find({
    assessment: { $in: assessmentIds },
  }).populate("student", "name email");

  // Assessment-wise breakdown
  const assessmentBreakdown = assessments.map((a) => {
    const relevant = results.filter(
      (r) => r.assessment.toString() === a._id.toString()
    );
    const scores = relevant.map((r) => r.percentage);
    return {
      assessment: { _id: a._id, title: a.title, startDateTime: a.startDateTime },
      submissions: relevant.length,
      average: scores.length
        ? Math.round((scores.reduce((x, y) => x + y, 0) / scores.length) * 100) / 100
        : 0,
      highest: scores.length ? Math.max(...scores) : 0,
      lowest: scores.length ? Math.min(...scores) : 0,
    };
  });

  // Student-wise averages (to flag high/low performers)
  const studentMap = {};
  results.forEach((r) => {
    const id = r.student._id.toString();
    if (!studentMap[id]) {
      studentMap[id] = { student: r.student, percentages: [] };
    }
    studentMap[id].percentages.push(r.percentage);
  });

  const studentPerformance = Object.values(studentMap)
    .map(({ student, percentages }) => ({
      student,
      average:
        Math.round(
          (percentages.reduce((a, b) => a + b, 0) / percentages.length) * 100
        ) / 100,
      assessmentsTaken: percentages.length,
    }))
    .sort((a, b) => b.average - a.average);

  const lowPerformers = studentPerformance.filter((s) => s.average < 50);
  const highPerformers = studentPerformance.filter((s) => s.average >= 85);

  res.json({
    success: true,
    classId: req.params.classId,
    totalAssessments: assessments.length,
    assessmentBreakdown,
    studentPerformance,
    highPerformers,
    lowPerformers,
  });
});

module.exports = {
  getResultsByStudent,
  getResultsByAssessment,
  getClassAnalytics,
};
