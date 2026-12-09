const Booth = require("../models/Booth");
const User = require("../models/User");

async function createBooth(req, res) {
  try {
    const { recruiterName, role, requiredSkills, capacity, slotTime } = req.body;
    if (!recruiterName || !Array.isArray(requiredSkills) || requiredSkills.length === 0) {
      return res.status(400).json({ message: "Add a company name and at least one required skill." });
    }
    const booth = await Booth.create({ recruiterName, role, requiredSkills, capacity: Number(capacity) || 3, slotTime });
    res.status(201).json(booth);
  } catch (err) {
    res.status(500).json({ message: "Could not create the booth", error: err.message });
  }
}

async function listBooths(req, res) {
  try {
    res.json(await Booth.find().sort({ createdAt: 1 }));
  } catch (err) {
    res.status(500).json({ message: "Could not load booths", error: err.message });
  }
}

async function deleteBooth(req, res) {
  try {
    await Booth.findByIdAndDelete(req.params.id);
    res.json({ message: "Booth removed" });
  } catch (err) {
    res.status(500).json({ message: "Could not remove the booth", error: err.message });
  }
}

// PUT /api/booths/preferences   body: { order: [boothId, ...] }
async function savePreferences(req, res) {
  try {
    const { order } = req.body;
    if (!Array.isArray(order)) return res.status(400).json({ message: "order must be a list of booth ids" });
    await User.findByIdAndUpdate(req.user.id, { preferredBooths: order });
    res.json({ message: "Preferences saved" });
  } catch (err) {
    res.status(500).json({ message: "Could not save preferences", error: err.message });
  }
}

module.exports = { createBooth, listBooths, deleteBooth, savePreferences };
