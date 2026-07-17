const {createClass, getClasses, getClass, updateClass, deleteClass,addStudentToClass,removeStudentFromClass} = require('../controllers/classControllers');
const express = require('express');
const router = express.Router();
const {protect} = require("../middlewares/authenticationMiddleware");
const {authorizeRoles} = require("../middlewares/roleMiddleware");


router.use(protect);
router.use(authorizeRoles("teacher"));

router.post('/', createClass);
router.get('/', getClasses);
router.get('/:id', getClass);
router.put('/:id', updateClass);
router.delete('/:id', deleteClass);
router
  .route("/:id/students")
  .post(authorizeRoles("teacher", "admin"), addStudentToClass);

router
  .route("/:id/students/:studentId")
  .delete(authorizeRoles("teacher", "admin"), removeStudentFromClass);

module.exports = router;