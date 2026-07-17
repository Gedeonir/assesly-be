const mongoose = require("mongoose");

const answerSchema = new mongoose.Schema(
  {
    question: {
      type: mongoose.Schema.Types.ObjectId, // subdocument _id of the question inside Assessment.questions
      required: true,
    },
    type: {
      type: String,
      enum: ["mcq", "short"],
      required: true,
    },
    studentAnswer: {
      type: String,
      default: "",
    },
    marksAwarded: {
      type: Number,
      default: 0,
    },
    maxMarks: {
      type: Number,
      required: true,
    },
    autoGraded: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const submissionSchema = new mongoose.Schema(
  {
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assessment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assessment",
      required: true,
    },
    answers: [answerSchema],
    totalObtained: {
      type: Number,
      default: 0,
    },
    fullyGraded: {
      // false while any short-answer question is still awaiting manual grading
      type: Boolean,
      default: true,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// A student can only submit a given assessment once
submissionSchema.index({ student: 1, assessment: 1 }, { unique: true });

module.exports = mongoose.model("Submission", submissionSchema);
