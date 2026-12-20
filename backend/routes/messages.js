import express from "express";
import mongoose from "mongoose";
import Message from "../models/Message.js";
import { protect } from "../middleware/auth.js";

const router = express.Router();

// GET /api/messages/:otherUserId - return chat history between current user and otherUserId
router.get("/:otherUserId", protect, async (req, res) => {
  try {
    const { otherUserId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(otherUserId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const currentUserId = req.user._id;

    const messages = await Message.find({
      $or: [
        { senderId: currentUserId, receiverId: otherUserId },
        { senderId: otherUserId, receiverId: currentUserId },
      ],
    }).sort({ createdAt: 1 });

    return res.status(200).json(messages);
  } catch (err) {
    console.error("Fetch messages error:", err);
    return res.status(500).json({ message: "Failed to load messages" });
  }
});

export default router;
