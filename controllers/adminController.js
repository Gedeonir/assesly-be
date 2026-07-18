const asyncHandler = require("express-async-handler");
const User = require("../models/User");
const Teacher = require("../models/Teacher");
const Student = require("../models/Student");
const Class = require("../models/Class");
const Assessment = require("../models/Assessment");
const Result = require("../models/Results");
const Submission = require("../models/Submission");

// @desc    High-level counts + recent activity for the admin dashboard
// @route   GET /api/admin/stats
// @access  Private (admin)
const getDashboardStats = asyncHandler(async (req, res) => {
  const [
    totalTeachers,
    totalStudents,
    totalClasses,
    totalAssessments,
    totalSubmissions,
    results,
    recentAssessments,
    recentUsers,
  ] = await Promise.all([
    User.countDocuments({ role: "teacher" }),
    User.countDocuments({ role: "student" }),
    Class.countDocuments(),
    Assessment.countDocuments(),
    Submission.countDocuments(),
    Result.find().select("percentage"),
    Assessment.find().sort({ createdAt: -1 }).limit(5).populate("class", "name").populate("teacher", "name"),
    User.find().sort({ createdAt: -1 }).limit(5).select("name email role createdAt"),
  ]);

  const avgPercentage = results.length
    ? Math.round((results.reduce((sum, r) => sum + (r.percentage || 0), 0) / results.length) * 100) / 100
    : 0;

  res.json({
    success: true,
    stats: {
      totalTeachers,
      totalStudents,
      totalClasses,
      totalAssessments,
      totalSubmissions,
      averageScorePercentage: avgPercentage,
    },
    recentAssessments,
    recentUsers,
  });
});

// @desc    List all users, optionally filtered by role (?role=teacher|student|admin)
// @route   GET /api/admin/users
// @access  Private (admin)
const getAllUsers = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = req.query.role;

  const users = await User.find(filter)
    .select("name email role profile gender createdAt")
    .populate({ path: "studentData", populate: { path: "className", select: "name" } })
    .populate({ path: "teacherData", populate: { path: "classes", select: "name" } })
    .sort({ createdAt: -1 });

  res.json({ success: true, count: users.length, users });
});

// @desc    Create a user of any role (admin-only shortcut around /auth/register)
// @route   POST /api/admin/users
// @access  Private (admin)
const createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, gender, classId, enrollmentNumber, subjects } = req.body;

  if (!name || !email || !password || !role) {
    res.status(400);
    throw new Error("name, email, password, and role are required");
  }

  const exists = await User.findOne({ email });
  if (exists) {
    res.status(400);
    throw new Error("A user with this email already exists");
  }

  const user = await User.create({ name, email, password, role, gender });

  if (role === "student") {
    await Student.create({
      user: user._id,
      className: classId,
      enrollmentNumber: enrollmentNumber || `STU-${user._id.toString().slice(-6).toUpperCase()}`,
    });
  }

  if (role === "teacher") {
    await Teacher.create({ user: user._id, subjects: subjects || [], classes: [] });
  }

  const fullUser = await User.findById(user._id).populate([
    { path: "studentData", populate: { path: "className", select: "name" } },
    { path: "teacherData", populate: { path: "classes", select: "name" } },
  ]);

  res.status(201).json({ success: true, user: fullUser});
});

// @desc    Update a user's core fields (name, email, gender, role)
// @route   PUT /api/admin/users/:id
// @access  Private (admin)
const updateUser = asyncHandler(async (req, res) => {
  const { name, email, gender, role } = req.body;

  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  if (name) user.name = name;
  if (email) user.email = email;
  if (gender) user.gender = gender;
  if (role) user.role = role;

  await user.save();

  res.json({ success: true, user });
});

// @desc    Delete a user (and their Student/Teacher enrollment record, if any)
// @route   DELETE /api/admin/users/:id
// @access  Private (admin)
const deleteUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    res.status(404);
    throw new Error("User not found");
  }

  if (user._id.toString() === req.user._id.toString()) {
    res.status(400);
    throw new Error("You cannot delete your own account");
  }

  await Promise.all([
    Student.deleteMany({ user: user._id }),
    Teacher.deleteMany({ user: user._id }),
    user.deleteOne(),
  ]);

  res.json({ success: true, message: "User deleted" });
});

module.exports = {
  getDashboardStats,
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
};
