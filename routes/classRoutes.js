const {createClass, getClasses, getClass, updateClass, deleteClass,addStudentToClass,removeStudentFromClass} = require('../controllers/classControllers');
const express = require('express');
const router = express.Router();
const {protect} = require("../middlewares/authenticationMiddleware");
const {authorizeRoles} = require("../middlewares/roleMiddleware");


router.use(protect);

router.post('/', authorizeRoles("admin"), createClass);
router.get('/',authorizeRoles("teacher","admin","student"),getClasses);
router.get('/:id',authorizeRoles("teacher","admin","student"), getClass);
router.put('/:id', authorizeRoles("admin"), updateClass);
router.delete('/:id', authorizeRoles("admin"), deleteClass);
router
  .route("/:classId/students/:studentId")
  .patch(authorizeRoles("teacher", "admin"), addStudentToClass);

router
  .route("/:id/students/:studentId")
  .delete(authorizeRoles("teacher", "admin"), removeStudentFromClass);

module.exports = router;