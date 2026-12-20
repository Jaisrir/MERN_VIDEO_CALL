import express from "express";
import User from "../models/User.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

// GET /api/users - return all users except logged-in user
router.get("/", protect, async (req, res) => {
  try {
    const users = await User.find({ _id: { $ne: req.user._id } })
      .select("-password")
      .sort({ username: 1 });

    return res.status(200).json(users);
  } catch (err) {
    console.error("Fetch users error:", err);
    return res.status(500).json({ message: "Failed to load users" });
  }
});

export default router;
