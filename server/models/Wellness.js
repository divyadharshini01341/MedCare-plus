const mongoose = require("mongoose");

const wellnessSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true
    },

    date: {
      type: String,
      required: true
    },

    waterGoal: {
      type: Number,
      default: 2000
    },

    waterIntake: {
      type: Number,
      default: 0
    },

    mood: {
      type: String,
      enum: ["Happy", "Calm", "Okay", "Sad", "Stressed"],
      default: "Okay"
    },

    moodNote: {
      type: String,
      default: ""
    }
  },
  { timestamps: true }
);

wellnessSchema.index({ user: 1, date: 1 }, { unique: true });

module.exports = mongoose.model("Wellness", wellnessSchema);