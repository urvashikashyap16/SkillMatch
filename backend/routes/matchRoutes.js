const express = require("express");
const router = express.Router();
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { runBoothMatching, getLastRun, getMatchResults, getMyFit, getMyResult } = require("../controllers/matchController");

router.post("/run", requireAuth, requireAdmin, runBoothMatching);
router.get("/last", requireAuth, requireAdmin, getLastRun);
router.get("/results", requireAuth, getMatchResults);
router.get("/fit", requireAuth, getMyFit);
router.get("/mine", requireAuth, getMyResult);

module.exports = router;
