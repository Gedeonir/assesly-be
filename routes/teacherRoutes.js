const express = require("express");
const router = express.Router();
const {
  getTeachers,
  getTeacherById,
  updateTeacher,
} = require("../controllers/teacherController");
const { protect } = require("../middlewares/authenticationMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");
const {registerUser: registerTeacher} = require("../controllers/authController");

router.use(protect);

router.post("/", authorizeRoles("admin"), registerTeacher);
router.get("/", authorizeRoles("admin"), getTeachers);
router.get("/:id", getTeacherById);
router.put("/:id", authorizeRoles("admin"), updateTeacher);

module.exports = router;
