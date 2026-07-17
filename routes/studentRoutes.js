const express = require("express");
const router = express.Router();
const {
  getStudents,
  getStudentById,
  updateAttendance,
} = require("../controllers/studentController");
const { protect } = require("../middlewares/authenticationMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

router.use(protect);

router.get("/", authorizeRoles("teacher", "admin"), getStudents);
router.get("/:id", getStudentById);
router.put("/:id/attendance", authorizeRoles("teacher", "admin"), updateAttendance);

module.exports = router;
