const express = require("express");
const router = express.Router();
const {
  createAssessment,
  getAssessments,
  getAssessment,
  updateAssessment,
    deleteAssessment,
} = require("../controllers/assesmentController");
const { protect } = require("../middlewares/authenticationMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");
const {
  submitAssessment,
  getSubmission,
  getSubmissionsForAssessment,
  gradeSubmissionAnswer,
} = require("../controllers/submissionController");

router.use(protect);
router
  .route("/")
  .get(getAssessments)
  .post(authorizeRoles("teacher", "admin"), createAssessment);



router
  .route("/:id")
  .get(getAssessment)
  .put(authorizeRoles("teacher", "admin"), updateAssessment)
  .delete(authorizeRoles("teacher", "admin"), deleteAssessment);

router.post("/:id/submit", authorizeRoles("student"), submitAssessment);
router.get("/:id/submission", getSubmission);
router.get(
  "/:id/submissions",
  authorizeRoles("teacher", "admin"),
  getSubmissionsForAssessment,
);
router.put(
  "/:id/submissions/:submissionId/grade",
  authorizeRoles("teacher", "admin"),
  gradeSubmissionAnswer,
);

module.exports = router;
