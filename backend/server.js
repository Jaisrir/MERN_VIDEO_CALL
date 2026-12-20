import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { Server } from "socket.io";

import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import messageRoutes from "./routes/messages.js";
import Message from "./models/Message.js";
import User from "./models/User.js";
import { verifyJwtToken } from "./middleware/auth.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 5000;
const HOST = "0.0.0.0";
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

const app = express();
const server = http.createServer(app);

// Express CORS configuration
const allowedOrigins = Array.from(
  new Set(
    [
      ...CLIENT_URL.split(",").map((origin) => origin.trim()),
      process.env.RENDER_EXTERNAL_URL?.trim(),
    ].filter(Boolean)
  )
);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser requests (same-origin static assets, curl, health checks)
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Not allowed by CORS"));
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.use(express.json({ limit: "1mb" }));

// Health check
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    dbState: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
  });
});

// REST API routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/messages", messageRoutes);

// 404 handler for unknown API routes
app.use("/api/*", (_req, res) => {
  res.status(404).json({ message: "API endpoint not found" });
});

// Serve built React frontend in production (single Render Web Service)
if (process.env.NODE_ENV === "production") {
  const frontendDistPath = path.resolve(__dirname, "../frontend/dist");
  app.use(express.static(frontendDistPath));

  app.get("*", (_req, res) => {
    res.sendFile(path.join(frontendDistPath, "index.html"));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  if (err?.message === "Not allowed by CORS") {
    return res.status(403).json({ message: "CORS origin not allowed" });
  }
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ message: "Invalid JSON payload" });
  }
  console.error("Unhandled server error:", err);
  return res.status(500).json({ message: "Internal server error" });
});

// Socket.io configuration
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

// Map of userId -> socketId for online users
const onlineUsers = new Map();

const broadcastOnlineUsers = () => {
  io.emit("online-users", Array.from(onlineUsers.keys()));
};

// Authenticate socket connections via JWT
io.use(async (socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      (socket.handshake.headers?.authorization || "").replace(/^Bearer\s+/i, "");

    if (!token) {
      return next(new Error("Authentication token required"));
    }

    const decoded = verifyJwtToken(token);
    const user = await User.findById(decoded.id).select("_id username");
    if (!user) {
      return next(new Error("User not found"));
    }

    socket.userId = user._id.toString();
    socket.username = user.username;
    next();
  } catch (_err) {
    next(new Error("Invalid or expired authentication token"));
  }
});

io.on("connection", (socket) => {
  const userId = socket.userId;

  // Register user as online
  onlineUsers.set(userId, socket.id);
  broadcastOnlineUsers();

  // Real-time messaging
  socket.on("send-message", async (payload, callback) => {
    try {
      const { receiverId, text } = payload ?? {};
      const trimmedText = typeof text === "string" ? text.trim() : "";

      if (
        !receiverId ||
        !mongoose.Types.ObjectId.isValid(receiverId) ||
        !trimmedText
      ) {
        if (typeof callback === "function") {
          callback({ ok: false, error: "Invalid message payload" });
        }
        return;
      }

      const savedMessage = await Message.create({
        senderId: userId,
        receiverId,
        text: trimmedText,
      });

      const messageData = savedMessage.toObject();
      const receiverSocketId = onlineUsers.get(String(receiverId));

      if (receiverSocketId) {
        io.to(receiverSocketId).emit("receive-message", messageData);
      }

      if (typeof callback === "function") {
        callback({ ok: true, message: messageData });
      }
    } catch (err) {
      console.error("send-message error:", err);
      if (typeof callback === "function") {
        callback({ ok: false, error: "Failed to send message" });
      }
    }
  });

  // Video call signaling events
  socket.on("call-user", ({ to, from, callerName, roomId } = {}) => {
    if (!to || !roomId) return;
    const targetSocketId = onlineUsers.get(String(to));
    if (targetSocketId) {
      io.to(targetSocketId).emit("incoming-call", {
        from: from || userId,
        callerName: callerName || socket.username,
        roomId,
      });
    } else {
      socket.emit("call-unavailable", { to });
    }
  });

  socket.on("accept-call", ({ to, roomId } = {}) => {
    if (!to || !roomId) return;
    const targetSocketId = onlineUsers.get(String(to));
    if (targetSocketId) {
      io.to(targetSocketId).emit("call-accepted", {
        roomId,
        by: userId,
      });
    }
  });

  socket.on("reject-call", ({ to } = {}) => {
    if (!to) return;
    const targetSocketId = onlineUsers.get(String(to));
    if (targetSocketId) {
      io.to(targetSocketId).emit("call-rejected", { by: userId });
    }
  });

  socket.on("end-call", ({ to } = {}) => {
    if (!to) return;
    const targetSocketId = onlineUsers.get(String(to));
    if (targetSocketId) {
      io.to(targetSocketId).emit("call-ended", { by: userId });
    }
  });

  // Group video call signaling
  socket.on(
    "start-group-call",
    ({ roomId, roomName, callerId, callerName, invitedUserIds } = {}) => {
      if (!roomId || !Array.isArray(invitedUserIds)) return;

      const safeRoomName =
        typeof roomName === "string" && roomName.trim()
          ? roomName.trim().slice(0, 60)
          : "Group Video Call";

      const uniqueInvitees = new Set(
        invitedUserIds.map((id) => String(id)).filter((id) => id && id !== userId)
      );

      for (const targetUserId of uniqueInvitees) {
        const targetSocketId = onlineUsers.get(targetUserId);
        if (targetSocketId) {
          io.to(targetSocketId).emit("incoming-group-call", {
            roomId: String(roomId),
            roomName: safeRoomName,
            callerId: callerId || userId,
            callerName: callerName || socket.username,
          });
        }
      }
    }
  );

  socket.on("disconnect", () => {
    // Only remove if this socket is still the active socket for the user
    if (onlineUsers.get(userId) === socket.id) {
      onlineUsers.delete(userId);
      broadcastOnlineUsers();
    }
  });
});

// Connect to MongoDB and start server
const startServer = async () => {
  if (!process.env.MONGO_URI) {
    console.warn("WARNING: MONGO_URI is not set. Database operations will fail until configured.");
  }
  if (!process.env.JWT_SECRET) {
    console.warn("WARNING: JWT_SECRET is not set. Auth routes will fail until configured.");
  }

  try {
    if (process.env.MONGO_URI) {
      await mongoose.connect(process.env.MONGO_URI);
      console.log("MongoDB connected successfully");
    }
  } catch (err) {
    console.error("MongoDB connection error:", err.message);
    process.exit(1);
  }

  server.listen(PORT, HOST, () => {
    console.log(
      `Server running in ${process.env.NODE_ENV || "development"} mode on http://${HOST}:${PORT}`
    );
  });
};

startServer();
