const User = require("../models/User");
const Booth = require("../models/Booth");
const {
  runMatching,
  runFirstComeFirstServed,
  evaluateMatching,
  computeFitScore,
} = require("../algorithms/matching");

// The most recent run is kept in memory so the admin screen can replay it
// after a page refresh. (Booth.matchedStudents in the database is the permanent record.)
let lastRun = null;

function skillMapOf(user) {
  const skills = {};
  for (const stat of user.topicStats) {
    skills[stat.topic] = stat.attempted > 0 ? stat.correct / stat.attempted : 0;
  }
  return skills;
}

// "10:00 AM" + 3 seats of 15 minutes -> "10:45 AM"
function slotFor(startLabel, index, minutes = 15) {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec((startLabel || "").trim());
  if (!m) return startLabel || "";
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === "PM") h += 12;
  let total = h * 60 + Number(m[2]) + index * minutes;
  const hh24 = Math.floor(total / 60) % 24;
  const mm = total % 60;
  const suffix = hh24 >= 12 ? "PM" : "AM";
  const hh = hh24 % 12 === 0 ? 12 : hh24 % 12;
  return `${hh}:${String(mm).padStart(2, "0")} ${suffix}`;
}

// Build the preference lists the algorithm needs.
// Student: their own saved order first, then the rest by fit.
// Booth:   students ranked by fit (best first).
function buildLists(students, booths) {
  const skills = new Map(students.map((s) => [String(s._id), skillMapOf(s)]));
  const fit = (sid, bid) => {
    const b = booths.find((x) => String(x._id) === bid);
    return computeFitScore(skills.get(sid), b.requiredSkills);
  };

  const boothsForAlgo = booths.map((b) => ({
    id: String(b._id),
    capacity: b.capacity,
    ranking: students
      .map((s) => ({ id: String(s._id), score: computeFitScore(skills.get(String(s._id)), b.requiredSkills) }))
      .sort((a, c) => c.score - a.score)
      .map((r) => r.id),
  }));

  const studentsForAlgo = students.map((s) => {
    const sid = String(s._id);
    const stated = (s.preferredBooths || []).map(String).filter((id) => booths.some((b) => String(b._id) === id));
    const byFit = booths
      .map((b) => ({ id: String(b._id), score: computeFitScore(skills.get(sid), b.requiredSkills) }))
      .sort((a, c) => c.score - a.score)
      .map((r) => r.id);
    const preferences = [...stated, ...byFit.filter((id) => !stated.includes(id))];
    return { id: sid, preferences, hasStated: stated.length > 0 };
  });

  return { studentsForAlgo, boothsForAlgo, fit };
}

// POST /api/match/run   (admin)
async function runBoothMatching(req, res) {
  try {
    const students = await User.find({ role: "student" }).sort({ createdAt: 1 });
    const booths = await Booth.find().sort({ createdAt: 1 });
    if (students.length === 0 || booths.length === 0) {
      return res.status(400).json({ message: "Add at least one booth and one student before running the match." });
    }

    const { studentsForAlgo, boothsForAlgo, fit } = buildLists(students, booths);
    const stable = runMatching(studentsForAlgo, boothsForAlgo);
    const baseline = runFirstComeFirstServed(studentsForAlgo, boothsForAlgo);

    const metrics = {
      stable: evaluateMatching(stable, studentsForAlgo, boothsForAlgo, fit),
      baseline: evaluateMatching(baseline, studentsForAlgo, boothsForAlgo, fit),
    };

    // Save the stable result and give each seat a time slot
    for (const booth of booths) {
      booth.matchedStudents = stable.matches[String(booth._id)] || [];
      await booth.save();
    }

    lastRun = {
      ranAt: new Date().toISOString(),
      students: students.map((s) => {
        const sid = String(s._id);
        const row = studentsForAlgo.find((x) => x.id === sid);
        return {
          id: sid,
          name: s.name,
          preferences: row.preferences,
          fit: Object.fromEntries(booths.map((b) => [String(b._id), Math.round(fit(sid, String(b._id)) * 100)])),
        };
      }),
      booths: booths.map((b) => ({
        id: String(b._id),
        recruiterName: b.recruiterName,
        role: b.role,
        capacity: b.capacity,
        requiredSkills: b.requiredSkills,
        slotTime: b.slotTime,
      })),
      matches: stable.matches,
      unmatched: stable.unmatched,
      baselineMatches: baseline.matches,
      baselineUnmatched: baseline.unmatched,
      trace: stable.trace,
      metrics,
    };

    res.json(lastRun);
  } catch (err) {
    res.status(500).json({ message: "Matching failed", error: err.message });
  }
}

// GET /api/match/last   (admin) - replay the latest run
async function getLastRun(req, res) {
  res.json({ run: lastRun });
}

// GET /api/match/results - booths with the students seated at each
async function getMatchResults(req, res) {
  try {
    const booths = await Booth.find().populate("matchedStudents", "name email");
    res.json({ booths });
  } catch (err) {
    res.status(500).json({ message: "Could not load results", error: err.message });
  }
}

// GET /api/match/fit   (student) - how well I fit each booth, and where each booth sits on my list
async function getMyFit(req, res) {
  try {
    const me = await User.findById(req.user.id);
    const booths = await Booth.find().sort({ createdAt: 1 });
    const skills = skillMapOf(me);
    const stated = (me.preferredBooths || []).map(String);

    const rows = booths.map((b) => {
      const fit = computeFitScore(skills, b.requiredSkills);
      return {
        id: String(b._id),
        recruiterName: b.recruiterName,
        role: b.role,
        capacity: b.capacity,
        slotTime: b.slotTime,
        requiredSkills: b.requiredSkills,
        fit: Math.round(fit * 100),
        breakdown: b.requiredSkills.map((t) => ({ topic: t, accuracy: Math.round((skills[t] || 0) * 100) })),
      };
    });

    // order: saved order first, then by fit
    rows.sort((a, c) => {
      const ia = stated.indexOf(a.id);
      const ic = stated.indexOf(c.id);
      if (ia !== -1 || ic !== -1) return (ia === -1 ? 999 : ia) - (ic === -1 ? 999 : ic);
      return c.fit - a.fit;
    });

    res.json({ booths: rows, hasSavedOrder: stated.length > 0 });
  } catch (err) {
    res.status(500).json({ message: "Could not load booth fit", error: err.message });
  }
}

// GET /api/match/mine   (student) - which booth am I seated at, if any
async function getMyResult(req, res) {
  try {
    const booths = await Booth.find().sort({ createdAt: 1 });
    const mine = String(req.user.id);
    for (const b of booths) {
      const ids = b.matchedStudents.map(String);
      const i = ids.indexOf(mine);
      if (i !== -1) {
        return res.json({
          matched: true,
          booth: { id: String(b._id), recruiterName: b.recruiterName, role: b.role },
          slot: slotFor(b.slotTime, i),
          seat: i + 1,
        });
      }
    }
    const anyRun = booths.some((b) => b.matchedStudents.length > 0);
    res.json({ matched: false, ran: anyRun });
  } catch (err) {
    res.status(500).json({ message: "Could not load your result", error: err.message });
  }
}

module.exports = { runBoothMatching, getLastRun, getMatchResults, getMyFit, getMyResult, slotFor };
