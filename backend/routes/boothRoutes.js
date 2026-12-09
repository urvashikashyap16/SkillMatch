const express = require("express");
const router = express.Router();
const { requireAuth, requireAdmin } = require("../middleware/auth");
const { createBooth, listBooths, deleteBooth, savePreferences } = require("../controllers/boothController");

router.get("/", requireAuth, listBooths);
router.put("/preferences", requireAuth, savePreferences);
router.post("/", requireAuth, requireAdmin, createBooth);
router.delete("/:id", requireAuth, requireAdmin, deleteBooth);

module.exports = router;
