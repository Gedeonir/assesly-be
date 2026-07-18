const User = require("../models/User");
const jwt = require("jsonwebtoken");
const asyncHandler = require("express-async-handler");

// Generate JWT
const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: "1d",
  });
};

function generateStudentNumber() {
  const prefix = "ST"; // Optional prefix
  const year = new Date().getFullYear(); // e.g., 2026
  const randomDigits = Math.floor(1000 + Math.random() * 9000); // 4 random digits
  return `${prefix}${year}${randomDigits}`;
}

// @desc    Register a new user (student, teacher, or admin)
// @route   POST /api/auth/register
// @access  Public
exports.registerUser = asyncHandler(async (req, res) => {
  const {
    name,
    email,
    password,
    role,
    gender,
    profile,
    // student-specific
    classId,
    enrollmentNumber,
    // teacher-specific
    subjects,
  } = req.body;

  if (!name || !email || !password || !role) {
    res.status(400);
    throw new Error("Name, email, password, and role are required");
  }

  const userExists = await User.findOne({ email });
  if (userExists) {
    res.status(400);
    throw new Error("A user with this email already exists");
  }

  const user = await User.create({
    name,
    email,
    password,
    role,
    gender,
    profile,
  });

  if (role === "student") {
    await Student.create({
      user: user._id,
      className: classId,
      enrollmentNumber: generateStudentNumber(),
    });
  }

  if (role === "teacher") {
    await Teacher.create({
      user: user._id,
      subjects: subjects || [],
      classes: [],
    });
  }

  const fullUser = await User.findById(user._id).populate(
    "studentData teacherData",
  );

  res.status(201).json({
    success: true,
    user: fullUser,
    token: generateToken(user._id),
  });
});

// @desc Login user
// @route POST /api/auth/login
// @access Public
exports.loginUser = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await User.findOne({ email }).select("+password");

    if (user && (await user.matchPassword(password))) {
      res.json({
        success: true,
        user: user,
        token: generateToken(user._id),
      });
    } else {
      res.status(401).json({ message: "Invalid email or password" });
    }
  } catch (error) {
    console.log(error);
    
    res.status(500).json({ message: "Server error" });
  }
});

// @desc    Get current logged-in user's profile
// @route   GET /api/auth/me
// @access  Private
exports.getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id)
    .populate({
      path: "studentData",
      populate: { path: "className", select: "name" },
    })
    .populate("teacherData");

  res.json({ success: true, user });
});

// @desc    Update own profile (name, profile picture URL, gender)
// @route   PUT /api/auth/me
// @access  Private
exports.updateMe = asyncHandler(async (req, res) => {
  const { name, profile, gender, password } = req.body;

  const user = await User.findById(req.user._id);

  if (name) user.name = name;
  if (profile !== undefined) user.profile = profile;
  if (gender) user.gender = gender;
  if (password) user.password = password; // will be hashed by pre-save hook

  await user.save();

  res.json({ success: true, user });
});
