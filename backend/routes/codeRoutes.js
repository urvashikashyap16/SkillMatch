const express = require("express");
const router = express.Router();
const { requireAuth } = require("../middleware/auth");
const { listProblems, getProblem, getSolution, recommend, submitCode } = require("../controllers/codeController");

router.get("/problems", requireAuth, listProblems);
router.get("/recommend", requireAuth, recommend);
router.get("/problems/:id", requireAuth, getProblem);
router.get("/problems/:id/solution", requireAuth, getSolution);
router.post("/attempt", requireAuth, submitCode);

module.exports = router;
