const asyncHandler = require("express-async-handler");
const Teacher = require("../models/Teacher");

// @desc    Get all teachers
// @route   GET /api/teachers
// @access  Private (admin)
const getTeachers = asyncHandler(async (req, res) => {
  const teachers = await Teacher.find()
    .populate("user", "name email profile gender")
    .populate("classes", "name");

  res.json({ success: true, count: teachers.length, teachers });
});

// @desc    Get a single teacher's profile
// @route   GET /api/teachers/:id
// @access  Private (own teacher, admin)
const getTeacherById = asyncHandler(async (req, res) => {
  const teacher = await Teacher.findById(req.params.id)
    .populate("user", "name email profile gender")
    .populate("classes", "name");

  if (!teacher) {
    res.status(404);
    throw new Error("Teacher not found");
  }

  if (
    req.user.role === "teacher" &&
    teacher.user._id.toString() !== req.user._id.toString()
  ) {
    res.status(403);
    throw new Error("Not authorized to view this teacher's profile");
  }

  res.json({ success: true, teacher });
});

// @desc    Update a teacher's subjects
// @route   PUT /api/teachers/:id
// @access  Private (own teacher, admin)
const updateTeacher = asyncHandler(async (req, res) => {
  const teacher = await Teacher.findById(req.params.id);

  if (!teacher) {
    res.status(404);
    throw new Error("Teacher not found");
  }

  if (
    req.user.role === "teacher" &&
    teacher.user.toString() !== req.user._id.toString()
  ) {
    res.status(403);
    throw new Error("Not authorized to update this teacher's profile");
  }

  if (req.body.subjects) teacher.subjects = req.body.subjects;
  await teacher.save();

  res.json({ success: true, teacher });
});

module.exports = { getTeachers, getTeacherById, updateTeacher };
