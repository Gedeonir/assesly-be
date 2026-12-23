const express = require("express");
const router = express.Router();



const {
  getStudents,
  getStudentById,
  updateAttendance,
} = require("../controllers/studentController");





const { protect } = require("../middlewares/authenticationMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");
const {registerUser: registerStudent} = require("../controllers/authController");
const {getMyAssessments} = require("../controllers/studentController");

router.use(protect);

router.post("/", authorizeRoles("teacher", "admin"), registerStudent);
router.get("/", authorizeRoles("teacher", "admin"), getStudents);
router.get("/:id", getStudentById);
router.put("/:id/attendance", authorizeRoles("teacher", "admin"), updateAttendance);
router.get("/get/my/assessments", authorizeRoles("student"), getMyAssessments);

module.exports = router;
