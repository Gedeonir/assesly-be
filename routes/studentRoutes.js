const express = require("express");
const router = express.Router();
const { getProfile, updateProfile, getAssessments, submitAssessment, getResults, getOneAssessment } = require("../controllers/performanceController");
const {protect} = require("../middlewares/authenticationMiddleware");
const {authorizeRoles} = require("../middlewares/roleMiddleware");

router.use(protect);
router.use(authorizeRoles("student"));


router.put("/profile", updateProfile);

router.get("/assessments", getAssessments);
router.get("/assessments/:id",getOneAssessment);
router.post("/assessments/:id/submit", submitAssessment);

router.get("/results", getResults);

module.exports = router;
