const User = require("../models/User");
const jwt = require("jsonwebtoken");
const asyncHandler = require("express-async-handler");
const { OAuth2Client } = require("google-auth-library");
const Student = require("../models/Student");
const Class = require("../models/Class");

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

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

exports.googleLogin = async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ message: "Missing Google credential" });
    }

    // Verifies signature, expiry, and that the token was issued for YOUR app
    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const { sub, email, name, picture, email_verified } = ticket.getPayload();

    if (!email_verified) {
      return res.status(401).json({ message: "Google email not verified" });
    }

    let user = await User.findOne({ $or: [{ googleId: sub }, { email }] });

    if (!user) {
      user = await User.create({
        name,
        email,
        googleId: sub,
        authProvider: "google",
        profile: picture || "",
        role: "student", // never take the role from the client
      });
    } else if (!user.googleId) {
      // Existing email/password account: link it to Google
      user.googleId = sub;
      if (!user.profile) user.profile = picture || "";
      await user.save();
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: "7d" },
    );

    // Check whether profile completion is still needed
    let profileComplete = true;
    if (user.role === "student") {
      const studentDoc = await Student.findOne({ user: user._id });
      profileComplete = !!studentDoc;
    }

    res.json({
      token,
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        profile: user.profile,
      },
      profileComplete,
    });
  } catch (err) {
    console.error(err);
    res.status(401).json({ message: "Google authentication failed" });
  }
};


// controllers/studentController.js
exports.completeStudentProfile = async (req, res) => {
  try {
    const { classCode } = req.body;
    const userId = req.user.id;

    const existing = await Student.findOne({ user: userId });
    if (existing) {
      return res.status(400).json({ message: "Profile already completed" });
    }

    const classData = await Class.findOne({ classCode });
    if (!classData) {
      return res.status(404).json({ message: "Class not found" });
    }

    const student = await Student.create({
      user: userId,
      className: classData._id,
      enrollmentNumber: generateStudentNumber(),
    });

    res.status(201).json({ student });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Failed to save student profile" });
  }
};