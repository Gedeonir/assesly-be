const express = require("express");
const router = express.Router();
const {
  getResultsByStudent,
  getResultsByAssessment,
  getClassAnalytics,
} = require("../controllers/resultController");
const { protect } = require("../middlewares/authenticationMiddleware");
const {authorizeRoles} = require("../middlewares/roleMiddleware");

router.use(protect);

router.get("/student/:studentId", getResultsByStudent);
router.get(
  "/assessment/:assessmentId",
  authorizeRoles("teacher", "admin"),
  getResultsByAssessment
);
router.get("/class/:classId", authorizeRoles("teacher", "admin"), getClassAnalytics);

module.exports = router;
