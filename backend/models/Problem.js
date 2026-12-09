const mongoose = require("mongoose");

// A coding problem. The student writes a JavaScript function; the browser runs it
// against `tests` (args in, expected value out).
const problemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    topic: { type: String, required: true },
    difficulty: { type: String, enum: ["Easy", "Medium", "Hard"], default: "Easy" },
    companyTag: { type: String, default: "" },
    statement: { type: String, required: true },
    functionName: { type: String, required: true },
    starterCode: { type: String, required: true },
    // JSON text: [{ "args": [...], "expected": ... }]. Stored as text so any database handles nested arrays.
    tests: { type: String, default: "[]" },
    hint: { type: String, default: "" },
    solution: { type: String, default: "" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Problem", problemSchema);
