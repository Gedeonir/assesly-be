const express = require("express");
const router = express.Router();
const {
  registerUser,
  loginUser,
  getMe,
  updateMe,
} = require("../controllers/authController");

const { protect } = require("../middlewares/authenticationMiddleware");

router.post("/register", registerUser);
router.post("/login", loginUser);
router.get("/profile", protect, getMe);
router.put("/me", protect, updateMe);

module.exports = router;
