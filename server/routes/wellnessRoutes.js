const express = require("express");
const jwt = require("jsonwebtoken");
const Wellness = require("../models/Wellness");

const router = express.Router();

// Authentication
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

// Get daily wellness details
router.get("/", protect, async (req, res) => {
  try {
    const date = req.query.date;

    if (!date) {
      return res.status(400).json({ message: "Date is required" });
    }

    const wellness = await Wellness.findOne({
      user: req.userId,
      date
    });

    res.json(wellness || {
      date,
      waterGoal: 2000,
      waterIntake: 0,
      mood: "Okay",
      moodNote: ""
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Save or update daily wellness details
router.put("/", protect, async (req, res) => {
  try {
    const { date, waterGoal, waterIntake, mood, moodNote } = req.body;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ message: "Valid date is required" });
    }

    if (
      waterGoal !== undefined &&
      (!Number.isFinite(waterGoal) || waterGoal < 1)
    ) {
      return res.status(400).json({ message: "Invalid water goal" });
    }

    if (
      waterIntake !== undefined &&
      (!Number.isFinite(waterIntake) || waterIntake < 0)
    ) {
      return res.status(400).json({ message: "Invalid water intake" });
    }

    const allowedMoods = ["Happy", "Calm", "Okay", "Sad", "Stressed"];

    if (mood !== undefined && !allowedMoods.includes(mood)) {
      return res.status(400).json({ message: "Invalid mood" });
    }

    const updates = {};

    if (waterGoal !== undefined) updates.waterGoal = waterGoal;
    if (waterIntake !== undefined) updates.waterIntake = waterIntake;
    if (mood !== undefined) updates.mood = mood;
    if (moodNote !== undefined) updates.moodNote = moodNote;

    const wellness = await Wellness.findOneAndUpdate(
      { user: req.userId, date },
      { $set: updates, $setOnInsert: { user: req.userId, date } },
      { new: true, upsert: true, runValidators: true }
    );

    res.json(wellness);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;