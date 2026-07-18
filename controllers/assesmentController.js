const Assessment = require("../models/Assessment");
const Submission = require("../models/Submission");
const asyncHandler = require("express-async-handler");

// Create a new assessment
exports.createAssessment = asyncHandler(async (req, res) => {
  if (!req.body.title || !req.body.class || !req.body.totalMarks || !req.body.duration) {
    return res.status(400).json({ message: "Title, class, total marks, and duration are required" });
  }

  if(!req.body.questions || req.body.questions.length === 0) {
    return res.status(400).json({ message: "Assessment must have at least one question" });
  }

  try {
    const assessment = await Assessment.create({
      ...req.body,
      teacher: req.user._id,
    });
    res.status(201).json(assessment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get all assessments (for teacher)
exports.getAssessments = asyncHandler(async (req, res) => {
  try {
    const assessments = await Assessment.find({ teacher: req.user._id }).populate("class");
    res.json(assessments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});



// Get a single assessment by ID
exports.getAssessment = asyncHandler(async (req, res) => {
  try {
    const assessment = await Assessment.findById(req.params.id)
    .populate("class");
    if (!assessment) return res.status(404).json({ message: "Assessment not found" });
    res.json(assessment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update assessment
exports.updateAssessment = asyncHandler(async (req, res) => {
  try {
    const assessment = await Assessment.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    if (!assessment) return res.status(404).json({ message: "Assessment not found" });
    res.json(assessment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
} );

// @desc    Delete an assessment
// @route   DELETE /api/assessments/:id
// @access  Private (owning teacher, admin)
exports.deleteAssessment = asyncHandler(async (req, res) => {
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
    throw new Error("Not authorized to delete this assessment");
  }

  await Submission.deleteMany({ assessment: assessment._id });
  await assessment.deleteOne();

  res.json({ success: true, message: "Assessment deleted" });
});
