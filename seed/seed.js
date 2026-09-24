/**
 * Seed script for Assessly.
 *
 * Populates the database with a realistic demo dataset: 1 admin, 3 teachers,
 * 18 students spread across 3 classes, 6 assessments (a mix of upcoming,
 * active, and ended), and sample submissions/results for the ended ones so
 * the dashboards and analytics pages have something real to show.
 *
 * Usage:
 *   npm run seed          # wipes and reseeds all collections
 *
 * Reads MONGO_URI from .env, same as the app itself.
 */
require("dotenv").config();
const mongoose = require("mongoose");

const User = require("../models/User");
const Teacher = require("../models/Teacher");
const Student = require("../models/Student");
const Class = require("../models/Class");
const Assessment = require("../models/Assessment");
const Submission = require("../models/Submission");
const Result = require("../models/Results");
const { percentageToGrade } = require("../utils/grading");

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();

// Grades a single answer the same way submissionController does, so seeded
// results behave identically to a real submission.
function gradeAnswer(question, studentAnswer) {
  const norm = (s) => (s || "").trim().toLowerCase();

  if (question.type === "mcq") {
    const isCorrect = norm(studentAnswer) === norm(question.correctAnswer);
    return { marksAwarded: isCorrect ? question.marks : 0, autoGraded: true };
  }

  // short answer
  if (norm(studentAnswer) === norm(question.correctAnswer)) {
    return { marksAwarded: question.marks, autoGraded: true };
  }
  if (studentAnswer && norm(studentAnswer).includes(norm(question.correctAnswer))) {
    return { marksAwarded: Math.round(question.marks * 0.5), autoGraded: false };
  }
  return { marksAwarded: 0, autoGraded: false };
}

async function run() {
  if (!process.env.MONGO_URI) {
    console.error("MONGO_URI is not set. Copy .env.example to .env and fill it in first.");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected to ${mongoose.connection.host}/${mongoose.connection.name}`);

  console.log("Clearing existing data…");
  await Promise.all([
    User.deleteMany({}),
    Teacher.deleteMany({}),
    Student.deleteMany({}),
    Class.deleteMany({}),
    Assessment.deleteMany({}),
    Submission.deleteMany({}),
    Result.deleteMany({}),
  ]);

  const PASSWORD = "Password@123";

  // ── Admin ──────────────────────────────────────────────────────────────
  const admin = await User.create({
    name: "School Admin",
    email: "admin@assessly.com",
    password: PASSWORD,
    role: "admin",
    gender: "Female",
  });
  console.log(`Admin: ${admin.email}`);

  // ── Classes (created first, teacher attached after) ──────────────────────
  const [classA, classB, classC] = await Class.create([
    { name: "Grade 9 - A" },
    { name: "Grade 10 - B" },
    { name: "Grade 11 - Science" },
  ]);

  // ── Teachers ───────────────────────────────────────────────────────────
  const teacherDefs = [
    { name: "Sarah Johnson", email: "sarah.johnson@assessly.com", gender: "Female", subjects: ["Mathematics", "Algebra"], classDoc: classA },
    { name: "Michael Chen",  email: "michael.chen@assessly.com",  gender: "Male",   subjects: ["English", "Literature"],  classDoc: classB },
    { name: "Priya Patel",   email: "priya.patel@assessly.com",   gender: "Female", subjects: ["Biology", "Chemistry"],   classDoc: classC },
  ];

  const teachers = {};
  for (const def of teacherDefs) {
    const user = await User.create({
      name: def.name, email: def.email, password: PASSWORD, role: "teacher", gender: def.gender,
    });
    const teacherDoc = await Teacher.create({
      user: user._id, subjects: def.subjects, classes: [def.classDoc._id],
    });
    def.classDoc.teacher = user._id;
    await def.classDoc.save();
    teachers[def.classDoc._id] = { user, teacherDoc };
    console.log(`Teacher: ${user.email}  (${def.classDoc.name})`);
  }

  // ── Students (6 per class, 18 total) ──────────────────────────────────────
  const studentNames = [
    "Liam Carter", "Emma Rodriguez", "Noah Kim", "Olivia Bennett", "Ethan Wright", "Ava Thompson",
    "Mason Lee", "Sophia Martinez", "Lucas Turner", "Isabella Scott", "James Anderson", "Mia Robinson",
    "Benjamin Clark", "Charlotte Lewis", "Henry Walker", "Amelia Hall", "Alexander Young", "Harper King",
  ];

  const classes = [classA, classB, classC];
  const studentsByClass = { [classA._id]: [], [classB._id]: [], [classC._id]: [] };
  let nameIdx = 0;

  for (const cls of classes) {
    for (let i = 0; i < 6; i++) {
      const name = studentNames[nameIdx];
      const emailSlug = name.toLowerCase().replace(/\s+/g, ".");
      const user = await User.create({
        name,
        email: `${emailSlug}@assessly.com`,
        password: PASSWORD,
        role: "student",
        gender: nameIdx % 2 === 0 ? "Male" : "Female",
      });
      const studentDoc = await Student.create({
        user: user._id,
        className: cls._id,
        enrollmentNumber: `STU-${new Date().getFullYear()}-${String(nameIdx + 1).padStart(3, "0")}`,
        attendancePercentage: 80 + Math.floor(Math.random() * 20),
      });
      studentsByClass[cls._id].push({ user, studentDoc });
      nameIdx++;
    }
    console.log(`${studentsByClass[cls._id].length} students enrolled in ${cls.name}`);
  }

  // ── Assessments ────────────────────────────────────────────────────────
  // One ended, one upcoming per class (Grade 10 - B gets a live/active one too).
  const assessmentDefs = [
    {
      classDoc: classA,
      teacherUser: teachers[classA._id].user,
      title: "Algebra Basics Quiz",
      status: "ended",
      duration: 20,
      questions: [
        { type: "mcq", question: "What is the value of x in 2x + 4 = 10?", options: ["2", "3", "4", "5"], correctAnswer: "3", marks: 5 },
        { type: "mcq", question: "Which of these is a prime number?", options: ["9", "15", "17", "21"], correctAnswer: "17", marks: 5 },
        { type: "short", question: "Simplify: 3(x + 2) - 2x", correctAnswer: "x + 6", marks: 10 },
      ],
    },
    {
      classDoc: classA,
      teacherUser: teachers[classA._id].user,
      title: "Geometry Mid-Term",
      status: "upcoming",
      duration: 45,
      questions: [
        { type: "mcq", question: "How many degrees are in a triangle?", options: ["90", "180", "270", "360"], correctAnswer: "180", marks: 10 },
        { type: "mcq", question: "What is the formula for the area of a circle?", options: ["πr", "πr²", "2πr", "πd"], correctAnswer: "πr²", marks: 10 },
        { type: "short", question: "Define the Pythagorean theorem.", correctAnswer: "a squared plus b squared equals c squared", marks: 15 },
      ],
    },
    {
      classDoc: classB,
      teacherUser: teachers[classB._id].user,
      title: "Grammar & Vocabulary Test",
      status: "active",
      duration: 30,
      questions: [
        { type: "mcq", question: "Choose the correctly punctuated sentence.", options: ["Its raining today.", "It's raining today.", "Its' raining today.", "Its raining, today."], correctAnswer: "It's raining today.", marks: 5 },
        { type: "mcq", question: "What is the synonym of 'happy'?", options: ["Sad", "Joyful", "Angry", "Tired"], correctAnswer: "Joyful", marks: 5 },
        { type: "short", question: "Use the word 'meticulous' in a sentence.", correctAnswer: "showing great attention to detail", marks: 10 },
      ],
    },
    {
      classDoc: classB,
      teacherUser: teachers[classB._id].user,
      title: "Essay Writing Fundamentals",
      status: "ended",
      duration: 40,
      questions: [
        { type: "mcq", question: "What is the first part of a five-paragraph essay?", options: ["Conclusion", "Body paragraph", "Introduction", "Thesis citation"], correctAnswer: "Introduction", marks: 5 },
        { type: "short", question: "What is a thesis statement?", correctAnswer: "a sentence that states the main point of an essay", marks: 15 },
      ],
    },
    {
      classDoc: classC,
      teacherUser: teachers[classC._id].user,
      title: "Cell Biology Quiz",
      status: "ended",
      duration: 25,
      questions: [
        { type: "mcq", question: "What is the powerhouse of the cell?", options: ["Nucleus", "Ribosome", "Mitochondria", "Golgi body"], correctAnswer: "Mitochondria", marks: 5 },
        { type: "mcq", question: "Which organelle controls the cell's activities?", options: ["Nucleus", "Vacuole", "Lysosome", "Cytoplasm"], correctAnswer: "Nucleus", marks: 5 },
        { type: "short", question: "What is the function of the cell membrane?", correctAnswer: "controls what enters and leaves the cell", marks: 10 },
      ],
    },
    {
      classDoc: classC,
      teacherUser: teachers[classC._id].user,
      title: "Chemical Reactions Test",
      status: "upcoming",
      duration: 35,
      questions: [
        { type: "mcq", question: "What type of reaction releases energy?", options: ["Endothermic", "Exothermic", "Neutral", "Catalytic"], correctAnswer: "Exothermic", marks: 10 },
        { type: "short", question: "What is a catalyst?", correctAnswer: "a substance that speeds up a reaction without being consumed", marks: 15 },
      ],
    },
  ];

  const statusWindow = {
    ended:    { start: now - 10 * DAY, end: now - 8 * DAY },
    active:   { start: now - 1 * DAY,  end: now + 2 * DAY },
    upcoming: { start: now + 5 * DAY,  end: now + 6 * DAY },
  };

  // A few sample answers per question type, used to simulate varied student performance
  const sampleAnswerPool = {
    correct: (q) => q.correctAnswer,
    wrong: (q) => (q.type === "mcq" ? (q.options.find((o) => o !== q.correctAnswer) || "") : "not sure"),
    partial: (q) => (q.type === "short" ? q.correctAnswer.split(" ").slice(0, 2).join(" ") : q.correctAnswer),
    blank: () => "",
  };

  for (const def of assessmentDefs) {
    const window = statusWindow[def.status];
    const totalMarks = def.questions.reduce((sum, q) => sum + q.marks, 0);

    const assessment = await Assessment.create({
      title: def.title,
      teacher: def.teacherUser._id,
      class: def.classDoc._id,
      totalMarks,
      duration: def.duration,
      startDateTime: new Date(window.start),
      endDateTime: new Date(window.end),
      questions: def.questions,
      doneBy: [],
    });

    console.log(`Assessment: "${def.title}" (${def.status}) — ${def.classDoc.name}`);

    if (def.status !== "ended") continue;

    // Simulate submissions from 4 of the 6 enrolled students with mixed performance.
    const roster = studentsByClass[def.classDoc._id];
    const performancePattern = ["correct", "correct", "wrong", "partial"]; // per student, applied per question in rotation

    for (let s = 0; s < 4; s++) {
      const { user: studentUser } = roster[s];
      const pattern = performancePattern[s];

      const answers = assessment.questions.map((q, qi) => {
        // Vary answers a bit so not every question is identical across students
        const variant = (qi + s) % 4 === 0 ? "correct" : pattern;
        const studentAnswer = sampleAnswerPool[variant](q);
        const { marksAwarded, autoGraded } = gradeAnswer(q, studentAnswer);
        return {
          question: q._id,
          type: q.type,
          studentAnswer,
          marksAwarded,
          maxMarks: q.marks,
          autoGraded,
        };
      });

      const totalObtained = answers.reduce((sum, a) => sum + a.marksAwarded, 0);
      const fullyGraded = answers.every((a) => a.autoGraded);

      await Submission.create({
        student: studentUser._id,
        assessment: assessment._id,
        answers,
        totalObtained,
        fullyGraded,
        submittedAt: new Date(window.end - Math.floor(Math.random() * 3600 * 1000)),
      });

      const percentage = totalMarks > 0 ? Math.round((totalObtained / totalMarks) * 10000) / 100 : 0;

      await Result.create({
        student: studentUser._id,
        assessment: assessment._id,
        score: totalObtained,
        percentage,
        grade: percentageToGrade(percentage),
      });

      assessment.doneBy.push({ user: studentUser._id, obtained: totalObtained });
    }

    await assessment.save();
  }

  console.log("\nSeed complete.");
  console.log("──────────────────────────────────────────");
  console.log(`All accounts use the password: ${PASSWORD}`);
  console.log(`Admin login:   ${admin.email}`);
  console.log(`Teacher login: ${teacherDefs[0].email}  (or any teacher above)`);
  console.log(`Student login: ${studentNames[0].toLowerCase().replace(/\s+/g, ".")}@assessly.com  (or any student above)`);
  console.log("──────────────────────────────────────────");

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
