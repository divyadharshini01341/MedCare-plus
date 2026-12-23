const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./db");

const userRoutes = require("./routes/userRoutes");
const medicineRoutes = require("./routes/medicineRoutes");
const wellnessRoutes = require("./routes/wellnessRoutes");

const app = express();

app.use(cors());
app.use(express.json());

// API Routes
app.use("/api/users", userRoutes);
app.use("/api/medicines", medicineRoutes);
app.use("/api/wellness", wellnessRoutes);

app.get("/", (req, res) => {
  res.send("Welcome to MedCare+ API!");
});

const PORT = process.env.PORT || 5000;

connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`MedCare+ server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Database connection error:", error.message);
    process.exit(1);
  });