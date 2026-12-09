const express = require("express");
const router = express.Router();
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { createQuestion, listQuestions } = require("../controllers/questionController");

router.get("/", requireAuth, listQuestions);
router.post("/", requireAuth, requireAdmin, createQuestion);

module.exports = router;
