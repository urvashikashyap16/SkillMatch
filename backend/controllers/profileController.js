const User = require("../models/User");

const clip = (v, n = 400) => (typeof v === "string" ? v.slice(0, n) : "");
const list = (v, max, n) => (Array.isArray(v) ? v.slice(0, max).map((x) => clip(x, n)).filter((x) => x.trim()) : []);

function view(user) {
  return {
    name: user.name,
    email: user.email,
    profile: user.profile || {},
    education: user.education || [],
    projects: user.projects || [],
    extraSkills: user.extraSkills || [],
    achievements: user.achievements || [],
  };
}

// GET /api/profile
async function getProfile(req, res) {
  try {
    res.json(view(await User.findById(req.user.id)));
  } catch (err) {
    res.status(500).json({ message: "Could not load your profile", error: err.message });
  }
}

// PUT /api/profile - only these fields can be changed, and sizes are capped
async function updateProfile(req, res) {
  try {
    const b = req.body || {};
    const p = b.profile || {};
    const user = await User.findById(req.user.id);
    if (typeof b.name === "string" && b.name.trim()) user.name = clip(b.name, 80);
    user.profile = {
      headline: clip(p.headline, 120),
      summary: clip(p.summary, 600),
      phone: clip(p.phone, 30),
      location: clip(p.location, 80),
      college: clip(p.college, 120),
      branch: clip(p.branch, 80),
      year: clip(p.year, 20),
      targetRole: clip(p.targetRole, 80),
      github: clip(p.github, 200),
      linkedin: clip(p.linkedin, 200),
    };
    user.education = (Array.isArray(b.education) ? b.education : []).slice(0, 5).map((e) => ({
      school: clip(e.school, 120), degree: clip(e.degree, 120), years: clip(e.years, 30), score: clip(e.score, 30),
    })).filter((e) => e.school.trim());
    user.projects = (Array.isArray(b.projects) ? b.projects : []).slice(0, 6).map((x) => ({
      title: clip(x.title, 100), tech: clip(x.tech, 150), description: clip(x.description, 500),
    })).filter((x) => x.title.trim());
    user.extraSkills = list(b.extraSkills, 20, 40);
    user.achievements = list(b.achievements, 8, 200);
    await user.save();
    res.json(view(user));
  } catch (err) {
    res.status(500).json({ message: "Could not save your profile", error: err.message });
  }
}

module.exports = { getProfile, updateProfile };
