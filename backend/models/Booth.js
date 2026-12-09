const mongoose = require("mongoose");

const boothSchema = new mongoose.Schema(
  {
    recruiterName: { type: String, required: true }, // e.g. "TCS", "Infosys"
    role: { type: String, default: "" }, // e.g. "Systems Engineer"
    requiredSkills: { type: [String], required: true }, // topics this booth cares about
    capacity: { type: Number, required: true, default: 5 }, // how many students it can take

    // Filled in after runMatching() executes — kept here so the
    // admin/recruiter panel can just read the booth to see results.
    matchedStudents: { type: [mongoose.Schema.Types.ObjectId], ref: "User", default: [] },
    slotTime: { type: String, default: "" }, // e.g. "10:00 AM - 10:30 AM"
  },
  { timestamps: true }
);

module.exports = mongoose.model("Booth", boothSchema);
