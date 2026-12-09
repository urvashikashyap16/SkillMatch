const User = require("../models/User");
const Question = require("../models/Question");
const { buildQueue } = require("../algorithms/practiceQueue");
const { fullStatsFor, recordAttempt } = require("../lib/attempts");

async function pickQuestion(topic, { difficulty, exclude } = {}) {
  const filter = { topic };
  if (difficulty && difficulty !== "Any") filter.difficulty = difficulty;
  if (exclude) filter._id = { $ne: exclude };
  let count = await Question.countDocuments(filter);
  if (count === 0) {
    delete filter.difficulty; // fall back to any difficulty rather than show nothing
    count = await Question.countDocuments(filter);
  }
  if (count === 0) return null;
  return Question.findOne(filter).skip(Math.floor(Math.random() * count));
}

// GET /api/practice/topics
async function getTopics(req, res) {
  try {
    res.json({ topics: await Question.distinct("topic") });
  } catch (err) {
    res.status(500).json({ message: "Could not load topics", error: err.message });
  }
}

// GET /api/practice/queue  -> the live priority queue for this student
async function getQueue(req, res) {
  try {
    const user = await User.findById(req.user.id);
    res.json(buildQueue(await fullStatsFor(user)));
  } catch (err) {
    res.status(500).json({ message: "Could not build queue", error: err.message });
  }
}

// GET /api/practice/next?difficulty=Easy&exclude=<questionId>
// The Adaptive Practice Queue picks the topic, then a question from it.
async function getNextQuestion(req, res) {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    const queue = buildQueue(await fullStatsFor(user));
    const next = queue.ranking[0];
    if (!next) return res.status(404).json({ message: "No topics yet. Ask an admin to load the question bank." });

    const question = await pickQuestion(next.topic, req.query);
    if (!question) return res.status(404).json({ message: `No questions found for ${next.topic}` });

    res.json({ question, chosenTopic: next.topic, why: next, queue, mode: "adaptive" });
  } catch (err) {
    res.status(500).json({ message: "Could not get the next question", error: err.message });
  }
}

// GET /api/practice/by-topic/:topic
async function getQuestionByTopic(req, res) {
  try {
    const user = await User.findById(req.user.id);
    const { topic } = req.params;
    const question = await pickQuestion(topic, req.query);
    if (!question) return res.status(404).json({ message: `No questions found for ${topic}` });
    const queue = buildQueue(await fullStatsFor(user));
    res.json({ question, chosenTopic: topic, why: queue.ranking.find((r) => r.topic === topic), queue, mode: "manual" });
  } catch (err) {
    res.status(500).json({ message: "Could not get a question", error: err.message });
  }
}

// POST /api/practice/attempt   body: { questionId, wasCorrect, answer }
// The student must have written something before they can grade themselves.
async function submitAttempt(req, res) {
  try {
    const { questionId, wasCorrect, answer } = req.body;
    if (typeof answer !== "string" || !/[\p{L}\p{N}]/u.test(answer)) {
      return res.status(400).json({ message: "Write your own answer before checking the ideal one." });
    }
    const question = await Question.findById(questionId);
    if (!question) return res.status(404).json({ message: "Question not found" });

    const user = await User.findById(req.user.id);
    const result = await recordAttempt(user, question.topic, wasCorrect);
    res.json({ message: "Attempt recorded", ...result });
  } catch (err) {
    res.status(500).json({ message: "Could not record the attempt", error: err.message });
  }
}

// GET /api/practice/progress  -> everything the dashboard needs in one call
async function getProgress(req, res) {
  try {
    const user = await User.findById(req.user.id);
    const stats = await fullStatsFor(user);
    const queue = buildQueue(stats);

    // attempts per day for the last 14 days
    const days = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      days.push({ date: d.toISOString().slice(0, 10), attempted: 0, correct: 0 });
    }
    for (const h of user.history) {
      const key = new Date(h.at).toISOString().slice(0, 10);
      const slot = days.find((d) => d.date === key);
      if (slot) {
        slot.attempted += 1;
        if (h.correct) slot.correct += 1;
      }
    }

    // current streak = consecutive days (ending today or yesterday) with practice
    let streak = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].attempted > 0) streak += 1;
      else if (i === days.length - 1) continue;
      else break;
    }

    res.json({ topicStats: stats, queue, days, streak, solvedCount: user.solvedProblems.length });
  } catch (err) {
    res.status(500).json({ message: "Could not load progress", error: err.message });
  }
}

module.exports = { getTopics, getQueue, getNextQuestion, getQuestionByTopic, submitAttempt, getProgress };
