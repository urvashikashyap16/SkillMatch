const express = require("express");
const router = express.Router();
const { requireAuth } = require("../middleware/auth");
const {
  getTopics,
  getQueue,
  getNextQuestion,
  getQuestionByTopic,
  submitAttempt,
  getProgress,
} = require("../controllers/practiceController");

router.get("/topics", requireAuth, getTopics);
router.get("/queue", requireAuth, getQueue);
router.get("/next", requireAuth, getNextQuestion);
router.get("/by-topic/:topic", requireAuth, getQuestionByTopic);
router.post("/attempt", requireAuth, submitAttempt);
router.get("/progress", requireAuth, getProgress);

module.exports = router;
