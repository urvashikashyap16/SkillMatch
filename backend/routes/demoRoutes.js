const express = require("express");
const router = express.Router();
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { addDemoStudents, clearDemoStudents, summary } = require("../controllers/demoController");

router.get("/summary", requireAuth, requireAdmin, summary);
router.post("/students", requireAuth, requireAdmin, addDemoStudents);
router.delete("/students", requireAuth, requireAdmin, clearDemoStudents);

module.exports = router;
