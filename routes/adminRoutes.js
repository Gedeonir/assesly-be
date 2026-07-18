const express = require("express");
const router = express.Router();
const {
  getDashboardStats,
  getAllUsers,
  createUser,
  updateUser,
  deleteUser,
} = require("../controllers/adminController");
const { protect } = require("../middlewares/authenticationMiddleware");
const { authorizeRoles } = require("../middlewares/roleMiddleware");

router.use(protect);
router.use(authorizeRoles("admin"));

router.get("/stats", getDashboardStats);
router.get("/users", getAllUsers);
router.post("/users", createUser);
router.put("/users/:id", updateUser);
router.delete("/users/:id", deleteUser);

module.exports = router;
