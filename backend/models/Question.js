const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    text: { type: String, required: true },
    topic: { type: String, required: true }, // e.g. "Arrays", "DBMS", "Operating Systems"
    difficulty: { type: String, enum: ["Easy", "Medium", "Hard"], default: "Medium" },
    idealAnswer: { type: String, default: "" },
    companyTag: { type: String, default: "" }, // optional: "TCS", "Infosys", etc.
  },
  { timestamps: true }
);

module.exports = mongoose.model("Question", questionSchema);
