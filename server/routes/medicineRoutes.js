const express = require("express");
const Medicine = require("../models/Medicine");
const jwt = require("jsonwebtoken");

const router = express.Router();

// Authentication middleware
const protect = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Login required" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Invalid or expired token" });
  }
};

// Add medicine
router.post("/", protect, async (req, res) => {
  try {
    const medicine = await Medicine.create({
      ...req.body,
      user: req.userId
    });

    res.status(201).json(medicine);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// View medicines
router.get("/", protect, async (req, res) => {
  try {
    const medicines = await Medicine.find({ user: req.userId })
      .sort({ date: 1, time: 1 });

    res.json(medicines);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Edit medicine
router.put("/:id", protect, async (req, res) => {
  try {
    const medicine = await Medicine.findOneAndUpdate(
      { _id: req.params.id, user: req.userId },
      req.body,
      { new: true, runValidators: true }
    );

    if (!medicine) {
      return res.status(404).json({ message: "Medicine not found" });
    }

    res.json(medicine);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete medicine
router.delete("/:id", protect, async (req, res) => {
  try {
    const medicine = await Medicine.findOneAndDelete({
      _id: req.params.id,
      user: req.userId
    });

    if (!medicine) {
      return res.status(404).json({ message: "Medicine not found" });
    }

    res.json({ message: "Medicine deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;