const User = require("../models/User");
const Problem = require("../models/Problem");
const { buildQueue } = require("../algorithms/practiceQueue");
const { fullStatsFor, recordAttempt } = require("../lib/attempts");

// GET /api/code/problems -> list with a "solved" flag for this student
async function listProblems(req, res) {
  try {
    const user = await User.findById(req.user.id);
    const solved = new Set(user.solvedProblems.map(String));
    const problems = await Problem.find().select("title topic difficulty companyTag").sort({ createdAt: 1 });
    res.json({
      problems: problems.map((p) => ({
        _id: p._id,
        title: p.title,
        topic: p.topic,
        difficulty: p.difficulty,
        companyTag: p.companyTag,
        solved: solved.has(String(p._id)),
      })),
    });
  } catch (err) {
    res.status(500).json({ message: "Could not load problems", error: err.message });
  }
}

// GET /api/code/problems/:id -> everything except the solution
async function getProblem(req, res) {
  try {
    const p = await Problem.findById(req.params.id).select("-solution");
    if (!p) return res.status(404).json({ message: "Problem not found" });
    const obj = p.toObject();
    obj.tests = JSON.parse(obj.tests || "[]");
    res.json(obj);
  } catch (err) {
    res.status(500).json({ message: "Could not load the problem", error: err.message });
  }
}

// GET /api/code/problems/:id/solution
async function getSolution(req, res) {
  try {
    const p = await Problem.findById(req.params.id).select("solution");
    if (!p) return res.status(404).json({ message: "Problem not found" });
    res.json({ solution: p.solution });
  } catch (err) {
    res.status(500).json({ message: "Could not load the solution", error: err.message });
  }
}

// GET /api/code/recommend -> the Adaptive Practice Queue picks the topic, we pick an unsolved problem from it
async function recommend(req, res) {
  try {
    const user = await User.findById(req.user.id);
    const solved = new Set(user.solvedProblems.map(String));
    const all = await Problem.find().select("title topic difficulty");
    const unsolved = all.filter((p) => !solved.has(String(p._id)));
    if (all.length === 0) return res.status(404).json({ message: "No coding problems have been added yet." });

    const queue = buildQueue(await fullStatsFor(user));
    for (const row of queue.ranking) {
      const pool = unsolved.filter((p) => p.topic === row.topic);
      if (pool.length) {
        const order = { Easy: 0, Medium: 1, Hard: 2 };
        pool.sort((a, b) => order[a.difficulty] - order[b.difficulty]); // easiest unsolved first
        return res.json({ problemId: pool[0]._id, topic: row.topic, rank: row.rank, allSolved: false });
      }
    }
    const any = all[Math.floor(Math.random() * all.length)];
    res.json({ problemId: any._id, topic: any.topic, rank: null, allSolved: true });
  } catch (err) {
    res.status(500).json({ message: "Could not pick a problem", error: err.message });
  }
}

// POST /api/code/attempt   body: { problemId, passed, code }
// passed = all tests passed. Giving up (viewing the solution) is sent as passed:false.
async function submitCode(req, res) {
  try {
    const { problemId, passed, code } = req.body;
    const problem = await Problem.findById(problemId);
    if (!problem) return res.status(404).json({ message: "Problem not found" });
    if (typeof code !== "string" || code.trim() === "" || code.trim() === problem.starterCode.trim()) {
      return res.status(400).json({ message: "Write your own code before submitting." });
    }
    const user = await User.findById(req.user.id);
    if (passed && !user.solvedProblems.map(String).includes(String(problem._id))) {
      user.solvedProblems.push(problem._id);
    }
    const result = await recordAttempt(user, problem.topic, !!passed);
    res.json({ message: "Attempt recorded", ...result });
  } catch (err) {
    res.status(500).json({ message: "Could not record the attempt", error: err.message });
  }
}

module.exports = { listProblems, getProblem, getSolution, recommend, submitCode };
