const Class = require("../models/Class");
const asyncHandler = require("express-async-handler");
const Student = require("../models/Student");


function generateClassCode() {
  const prefix = "CL"; // Optional prefix
  const randomDigits = Math.floor(1000 + Math.random() * 9000); // 4 random digits
  return `${prefix}${randomDigits}`;
}

// Create a new class
exports.createClass = asyncHandler(async (req, res) => {
  try {
    const classData = await Class.findOne({ name: req.body.name });
    if (classData) {
      return res.status(400).json({ message: "Class already exists" });
    }

    const newClass = await Class.create({
      ...req.body,
      classCode: generateClassCode(),
    });
    res.status(201).json(newClass);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
});

// Get all classes
exports.getClasses = asyncHandler(async (req, res) => {
  let classes = [];

  if (req.user.role === "admin") {
    classes = await Class.find();
  } else if (req.user.role === "teacher") {
    // We'll update this once we see your Teacher schema
    classes = await Class.find();
  } else {
    const student = await Student.findOne({ user: req.user._id });

    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    classes = await Class.find({
      _id: student.className,
    });
  }

  res.json(classes);
});

// Get a single class by ID
exports.getClass = asyncHandler(async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id).populate({
      path: "students",
      populate: [
        {
          path: "user",
        },
        {
          path: "className",
        },
      ],
    });
    if (!classData) return res.status(404).json({ message: "Class not found" });
    res.json(classData);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update class
exports.updateClass = asyncHandler(async (req, res) => {
  try {
    const classData = await Class.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
    });
    if (!classData) return res.status(404).json({ message: "Class not found" });
    res.json(classData);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete class
exports.deleteClass = asyncHandler(async (req, res) => {
  try {
    const classData = await Class.findByIdAndDelete(req.params.id);
    if (!classData) return res.status(404).json({ message: "Class not found" });
    res.json({ message: "Class deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// @desc    Add an existing student user to a class (creates their Student record)
// @route   POST /api/classes/:id/students
// @access  Private (teacher, admin)
exports.addStudentToClass = asyncHandler(async (req, res) => {
  const studentID = req.params.studentId;
  const classId = req.params.classId;
  try {
    const studentData = await Student.findByIdAndUpdate(
      studentID,
      { className: classId },
      {
        new: true,
      },
    );
    if (!studentData) {
      return res.json({
        message:
          "Student record not found. Please ensure the user is registered as a student.",
      });
    }

    const classExist = await Class.findById(classId);

    if (!classExist) {
      return res.json({
        message:
          "Class record not found. Please ensure the class is registered.",
      });
    }

    classExist.students?.push(studentData._id);
    await classExist.save();
    return res.json({ message: "Class assigned successfully" });
  } catch (error) {
    console.log(error);
    res.status(500).json({ message: "Server error" });
  }
});

// @desc    Remove a student from a class
// @route   DELETE /api/classes/:id/students/:studentId
// @access  Private (teacher, admin)
exports.removeStudentFromClass = asyncHandler(async (req, res) => {
  const student = await Student.findOne({
    _id: req.params.studentId,
    className: req.params.id,
  });

  if (!student) {
    res.status(404);
    throw new Error("Student not found in this class");
  }

  student.className = className;

  await student.save();
  return res.json({ message: "Class assigned successfully" });

  res.json({ success: true, message: "Student removed from class" });
});
