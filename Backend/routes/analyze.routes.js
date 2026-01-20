const express = require("express");
const multer = require("multer");
const { analyzeWhatsAppText } = require("../services/whatsappParser");

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.post("/", upload.single("chatFile"), (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "chatFile is required" });
    const text = req.file.buffer.toString("utf-8");
    return res.json(analyzeWhatsAppText(text));
  } catch (e) {
    return res.status(500).json({ error: "Failed to analyze chat", details: String(e.message || e) });
  }
});

module.exports = router;
