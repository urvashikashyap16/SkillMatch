require("dns").setServers(["8.8.8.8", "1.1.1.1"]); // some networks block Atlas DNS lookups
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const practiceRoutes = require("./routes/practiceRoutes");
const questionRoutes = require("./routes/questionRoutes");
const boothRoutes = require("./routes/boothRoutes");
const matchRoutes = require("./routes/matchRoutes");
const demoRoutes = require("./routes/demoRoutes");
const codeRoutes = require("./routes/codeRoutes");
const profileRoutes = require("./routes/profileRoutes");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ status: "SkillMatch API is running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/practice", practiceRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/booths", boothRoutes);
app.use("/api/match", matchRoutes);
app.use("/api/demo", demoRoutes);
app.use("/api/code", codeRoutes);
app.use("/api/profile", profileRoutes);

const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => console.log(`SkillMatch backend running on http://localhost:${PORT}`));
});
