const express = require("express");
const router = express.Router();
const {
  registerUser,
  loginUser,
  getMe,
  updateMe,
  googleLogin,
  completeStudentProfile
} = require("../controllers/authController");

const { protect } = require("../middlewares/authenticationMiddleware");

router.post("/login", loginUser);
router.get("/profile", protect, getMe);
router.put("/me", protect, updateMe);
router.post("/google", googleLogin);
router.post("/complete-profile", protect, completeStudentProfile);

module.exports = router;
