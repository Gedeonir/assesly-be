const express = require("express");
const router = express.Router();
const {
  getTeachers,
  getTeacherById,
  updateTeacher,
} = require("../controllers/teacherController");
const { protect } = require("../middlewares/authenticationMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

router.use(protect);

router.get("/", authorizeRoles("admin"), getTeachers);
router.get("/:id", getTeacherById);
router.put("/:id", updateTeacher);

module.exports = router;
