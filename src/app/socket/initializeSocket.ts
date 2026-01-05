import { Server as HTTPServer } from "http";
import { Server, Socket } from "socket.io";
import jwt from "jsonwebtoken";
import config from "../config";
import prisma from "../config/prisma";

export interface AuthenticatedSocket extends Socket {
  userId?: string;
  user?: {
    id: string;
    email: string;
    name: string;
    profileImage?: string | null;
  };
}

// Store active user connections
export const activeUsers = new Map<string, string>(); // userId -> socketId

export const initializeSocket = (httpServer: HTTPServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin:  "*",
      credentials: true,
      methods: ["GET", "POST", "PUT", "DELETE", "PATCH"],
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Authentication middleware - Only runs once on connection
  io.use(async (socket: AuthenticatedSocket, next) => {
    try {
      // console.log("Socket handshake auth data:", socket.handshake);
      const token = socket?.handshake?.query?.token as string;

      if (!token) {
        return next(new Error("Authentication token required"));
      }

      const decoded = jwt.verify(token, config.jwt.access_secret as string) as any;
      // console.log("Decoded token:", decoded);
      const user = await prisma.user.findUnique({
        where: { id: decoded?.userId },
        select: {
          id: true,
          email: true,
          name: true,
          profileImage: true,
          isActive: true,
          isDeleted: true,
        },
      });

      // console.log("Authenticated user:", user);
      if (!user || !user.isActive || user.isDeleted) {
        return next(new Error("User not found or inactive"));
      }

      // Store user data on socket for future use
      socket.userId = user.id;
      socket.user = user;
      next();
    } catch (error) {
      next(new Error("Invalid token"));
    }
  });

  return io;
};