const Question = require("../models/Question");

async function createQuestion(req, res) {
  try {
    const question = await Question.create(req.body);
    res.status(201).json(question);
  } catch (err) {
    res.status(500).json({ message: "Failed to create question", error: err.message });
  }
}

async function listQuestions(req, res) {
  try {
    const { topic } = req.query;
    const filter = topic ? { topic } : {};
    const questions = await Question.find(filter);
    res.json(questions);
  } catch (err) {
    res.status(500).json({ message: "Failed to fetch questions", error: err.message });
  }
}

module.exports = { createQuestion, listQuestions };
