const mongoose = require("mongoose");

const markingCriterionSchema = new mongoose.Schema(
  {
    criterion: {
      type: String,
      required: true,
    },
    marks: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false },
);

const questionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ["mcq", "short"],
    required: true,
  },
  question: String,
  options: [String],
  correctAnswer: String,
  // Used to guide AI when marking short-answer questions
  markingGuide: {
    type: String,
    default: "",
  },

  markingCriteria: {
    type: [markingCriterionSchema],
    default: [],
  },

  marks: Number,
});

const assessmentSchema = new mongoose.Schema(
  {
    title: String,
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    class: { type: mongoose.Schema.Types.ObjectId, ref: "Class" },
    totalMarks: Number,
    duration: Number,
    startDateTime: Date,
    endDateTime: Date,
    questions: {
      type: [questionSchema],
      validate: {
        validator: (questions) => questions.length > 0,
        message: "An assessment must contain at least one question",
      },
    },
    doneBy: [
      {
        user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        obtained: Number,
      },
    ],
  },
  { timestamps: true },
);

module.exports = mongoose.model("Assessment", assessmentSchema);
