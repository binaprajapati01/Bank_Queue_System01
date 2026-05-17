import { Server } from "socket.io";
import { env } from "../config/env.js";
import { getQueueSnapshot } from "../services/queueService.js";
import { SOCKET_EVENTS } from "./events.js";

export function createSocketServer(httpServer) {
  return new Server(httpServer, {
    cors: {
      origin: env.clientOrigin,
      credentials: true,
    },
    transports: ["websocket", "polling"],
  });
}

export function registerSocketHandlers(io) {
  io.on("connection", (socket) => {
    socket.emit("connected", {
      message: "Socket connected",
      socketId: socket.id,
    });

    void getQueueSnapshot()
      .then((snapshot) => {
        socket.emit(SOCKET_EVENTS.QUEUE_UPDATED, snapshot);
      })
      .catch((error) => {
        console.warn(`Failed to emit initial queue snapshot to socket ${socket.id}: ${error.message}`);
      });
  });
}
