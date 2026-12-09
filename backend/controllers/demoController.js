// Demo helpers so the job fair can be shown with a full room of students
// without 25 people signing up. Admin only.
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Question = require("../models/Question");
const Booth = require("../models/Booth");

const FIRST = ["Aarav", "Diya", "Kabir", "Meera", "Rohan", "Ananya", "Vihaan", "Ishita", "Arjun", "Saanvi", "Reyansh", "Kiara", "Aditya", "Myra", "Krish", "Riya", "Yash", "Tara", "Dev", "Navya", "Shaurya", "Pari", "Ayaan", "Zoya"];
const LAST = ["Sharma", "Negi", "Rawat", "Bisht", "Joshi", "Thapa", "Verma", "Gupta", "Kumar", "Pant", "Rana", "Bhatt"];

function rand(n) {
  return Math.floor(Math.random() * n);
}

// A student is "strong" in a couple of topics and weak in the rest - gives the matching real variety.
function fakeStats(topics) {
  const strong = new Set();
  while (strong.size < 2 && strong.size < topics.length) strong.add(topics[rand(topics.length)]);
  return topics.map((topic) => {
    const attempted = 4 + rand(9);
    const p = strong.has(topic) ? 0.75 + Math.random() * 0.2 : 0.2 + Math.random() * 0.45;
    return {
      topic,
      attempted,
      correct: Math.min(attempted, Math.round(attempted * p)),
      lastPracticedAt: new Date(Date.now() - rand(12) * 864e5),
    };
  });
}

// POST /api/demo/students   body: { count }
async function addDemoStudents(req, res) {
  try {
    const count = Math.min(Math.max(Number(req.body.count) || 20, 1), 40);
    const topics = await Question.distinct("topic");
    const hashed = await bcrypt.hash("demo1234", 10);
    const existing = await User.countDocuments({ email: /@demo\.skillmatch\.dev$/ });
    const docs = [];
    for (let i = 0; i < count; i++) {
      const name = `${FIRST[(existing + i) % FIRST.length]} ${LAST[rand(LAST.length)]}`;
      docs.push({
        name,
        email: `student${existing + i + 1}@demo.skillmatch.dev`,
        password: hashed,
        role: "student",
        topicStats: fakeStats(topics),
      });
    }
    await User.insertMany(docs);
    res.status(201).json({ message: `Added ${count} demo students`, added: count });
  } catch (err) {
    res.status(500).json({ message: "Could not add demo students", error: err.message });
  }
}

// DELETE /api/demo/students  - remove demo students and clear seats
async function clearDemoStudents(req, res) {
  try {
    const r = await User.deleteMany({ email: /@demo\.skillmatch\.dev$/ });
    await Booth.updateMany({}, { matchedStudents: [] });
    res.json({ message: "Demo students removed", removed: r.deletedCount });
  } catch (err) {
    res.status(500).json({ message: "Could not remove demo students", error: err.message });
  }
}

// GET /api/demo/summary
async function summary(req, res) {
  try {
    const [students, booths, questions] = await Promise.all([
      User.countDocuments({ role: "student" }),
      Booth.countDocuments(),
      Question.countDocuments(),
    ]);
    const seats = (await Booth.find()).reduce((n, b) => n + b.capacity, 0);
    res.json({ students, booths, questions, seats });
  } catch (err) {
    res.status(500).json({ message: "Could not load summary", error: err.message });
  }
}

module.exports = { addDemoStudents, clearDemoStudents, summary };
