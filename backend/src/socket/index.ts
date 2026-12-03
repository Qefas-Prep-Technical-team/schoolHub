import { Server } from "socket.io";
import http from "http";
import jwt from "jsonwebtoken";
import prisma from "../config/database";
import { verifyPreAuthToken } from "../modules/device-verification/services/school-verification.service";
import { resolveAuthorizedAdminSchool } from "../modules/device-verification/services/admin-verification.service";

let io: Server;

export const initSocket = (server: http.Server) => {
  io = new Server(server, {
    cors: {
      origin: [
        "http://localhost:3000",
        "http://localhost:3001",
        "https://qefashub.flexitistudio.com",
        "https://www.qefashub.flexitistudio.com",
        "https://schoolhub.flexitistudio.com",
        "https://www.schoolhub.flexitistudio.com",
        "https://qefashub.com",
        "https://www.qefashub.com",
        "https://tracker.qefashub.com"
      ],
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join:user", (userId: string) => {
      socket.join(`user:${userId}`);
      console.log(`Socket ${socket.id} joined room user:${userId}`);
    });

    socket.on("join:ticket", (ticketId: string) => {
      socket.join(`ticket:${ticketId}`);
      console.log(`Socket ${socket.id} joined room ticket:${ticketId}`);
    });

    socket.on("leave:ticket", (ticketId: string) => {
      socket.leave(`ticket:${ticketId}`);
      console.log(`Socket ${socket.id} left room ticket:${ticketId}`);
    });

    // Generic room join/leave for platform rooms (e.g. platform:support)
    socket.on("join:room", (room: string) => {
      socket.join(room);
      console.log(`Socket ${socket.id} joined room ${room}`);
    });

    socket.on("leave:room", (room: string) => {
      socket.leave(room);
      console.log(`Socket ${socket.id} left room ${room}`);
    });

    // Scoped room for a student waiting on school admin device verification
    socket.on(
      "join:device-verification",
      async (payload: { requestId?: string; token?: string }) => {
        try {
          if (!payload?.requestId || !payload?.token) return;
          const verified = verifyPreAuthToken(payload.token);
          if (!verified) return;
          const reqRow = await prisma.schoolDeviceVerificationRequest.findUnique({
            where: { id: payload.requestId },
            select: { id: true, studentId: true },
          });
          if (!reqRow || reqRow.studentId !== verified.userId) return;
          socket.join(`device-verification:${reqRow.id}`);
        } catch (err) {
          console.error("[Socket] join:device-verification error:", err);
        }
      }
    );

    socket.on("leave:device-verification", (requestId: string) => {
      if (requestId) socket.leave(`device-verification:${requestId}`);
    });

    // Authenticated room for school admins listening to live student device verification requests
    socket.on(
      "join:school-admins",
      async (payload: { schoolId?: string; token?: string }) => {
        try {
          if (!payload?.token) return;
          const decoded = jwt.verify(
            payload.token,
            process.env.JWT_SECRET || "default_secret"
          ) as { id?: string; userType?: string };
          if (!decoded?.id) return;
          const ctx = await resolveAuthorizedAdminSchool(decoded.id);
          if (!ctx) return;
          if (payload.schoolId && payload.schoolId !== ctx.schoolId) return;
          socket.join(`school:${ctx.schoolId}:admins`);
        } catch (err) {
          console.error("[Socket] join:school-admins error:", err);
        }
      }
    );

    socket.on("leave:school-admins", (schoolId: string) => {
      if (schoolId) socket.leave(`school:${schoolId}:admins`);
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  return io;
};

export const getIO = () => {
  if (!io) {
    throw new Error("Socket.io not initialized");
  }
  return io;
};