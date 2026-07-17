const asyncHandler = require("express-async-handler");
const Student = require("../models/Student");

// @desc    Get all students (optionally filtered by class)
// @route   GET /api/students
// @access  Private (teacher, admin)
const getStudents = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.classId) filter.className = req.query.classId;

  const students = await Student.find(filter)
    .populate("user", "name email profile gender")
    .populate("className", "name");

  res.json({ success: true, count: students.length, students });
});

// @desc    Get a single student's profile
// @route   GET /api/students/:id
// @access  Private (own student, teacher, admin)
const getStudentById = asyncHandler(async (req, res) => {
  const student = await Student.findById(req.params.id)
    .populate("user", "name email profile gender")
    .populate("className", "name");

  if (!student) {
    res.status(404);
    throw new Error("Student not found");
  }

  if (
    req.user.role === "student" &&
    student.user._id.toString() !== req.user._id.toString()
  ) {
    res.status(403);
    throw new Error("Not authorized to view this student's profile");
  }

  res.json({ success: true, student });
});

// @desc    Update a student's attendance percentage
// @route   PUT /api/students/:id/attendance
// @access  Private (teacher, admin)
const updateAttendance = asyncHandler(async (req, res) => {
  const { attendancePercentage } = req.body;

  if (
    attendancePercentage === undefined ||
    attendancePercentage < 0 ||
    attendancePercentage > 100
  ) {
    res.status(400);
    throw new Error("attendancePercentage must be a number between 0 and 100");
  }

  const student = await Student.findByIdAndUpdate(
    req.params.id,
    { attendancePercentage },
    { new: true, runValidators: true }
  );

  if (!student) {
    res.status(404);
    throw new Error("Student not found");
  }

  res.json({ success: true, student });
});

module.exports = { getStudents, getStudentById, updateAttendance };
