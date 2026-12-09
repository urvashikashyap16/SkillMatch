const express = require("express");
const router = express.Router();
const { requireAuth } = require("../middleware/auth");
const { getProfile, updateProfile } = require("../controllers/profileController");

router.get("/", requireAuth, getProfile);
router.put("/", requireAuth, updateProfile);

module.exports = router;
