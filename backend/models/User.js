const mongoose = require("mongoose");

const topicStatSchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    attempted: { type: Number, default: 0 },
    correct: { type: Number, default: 0 },
    lastPracticedAt: { type: Date, default: null },
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    topic: { type: String, required: true },
    correct: { type: Boolean, required: true },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true }, // stored as a bcrypt hash, never plain text
    role: { type: String, enum: ["student", "admin"], default: "student" },

    // Practice Queue Algorithm reads/writes this array
    topicStats: { type: [topicStatSchema], default: [] },

    // Coding problems this student has solved
    solvedProblems: [{ type: mongoose.Schema.Types.ObjectId, ref: "Problem" }],

    // Profile and resume details (all optional, edited on the Profile page)
    profile: {
      headline: { type: String, default: "" },
      summary: { type: String, default: "" },
      phone: { type: String, default: "" },
      location: { type: String, default: "" },
      college: { type: String, default: "" },
      branch: { type: String, default: "" },
      year: { type: String, default: "" },
      targetRole: { type: String, default: "" },
      github: { type: String, default: "" },
      linkedin: { type: String, default: "" },
    },
    education: [{ _id: false, school: String, degree: String, years: String, score: String }],
    projects: [{ _id: false, title: String, tech: String, description: String }],
    extraSkills: { type: [String], default: [] },
    achievements: { type: [String], default: [] },

    // Every attempt, newest last (capped) - powers the activity strip on the dashboard
    history: { type: [historySchema], default: [] },

    // Matching Algorithm reads this once a booth match is being computed
    preferredBooths: { type: [mongoose.Schema.Types.ObjectId], ref: "Booth", default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);
