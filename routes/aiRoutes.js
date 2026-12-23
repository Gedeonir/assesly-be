const express = require("express");

const router = express.Router();

const {
  generateAssessment,
} = require("../controllers/aiController");

const { protect } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

router.post(
  "/generate-assessment",
  protect,
  authorizeRoles("teacher", "admin"),
  generateAssessment
);

module.exports = router;