import type { Server as HttpServer } from "node:http";
import { Server, type Socket } from "socket.io";
import { Role, type Tramite, type TramiteEvent } from "@prisma/client";
import { env } from "../config/env";
import { verifyToken } from "./jwt";
import { prisma } from "./prisma";

const ADMIN_ROOM = "admin:tramites";
const tramiteRoom = (id: string) => `tramite:${id}`;

let io: Server | undefined;

interface SocketData {
  userId: string;
  role: Role;
}

export function initSocket(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: { origin: env.CORS_ORIGIN, credentials: true },
  });

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(new Error("No autenticado"));

    try {
      const payload = verifyToken(token);
      (socket.data as SocketData) = { userId: payload.sub, role: payload.role };
      return next();
    } catch {
      return next(new Error("Token invalido o expirado"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const data = socket.data as SocketData;

    if (data.role === Role.ADMIN) {
      socket.join(ADMIN_ROOM);
    }

    socket.on(
      "subscribe:tramite",
      async (
        tramiteId: string,
        ack?: (res: { ok: boolean; error?: string }) => void,
      ) => {
        try {
          if (typeof tramiteId !== "string" || tramiteId.length === 0) {
            ack?.({ ok: false, error: "id invalido" });
            return;
          }

          const tramite = await prisma.tramite.findUnique({
            where: { id: tramiteId },
            select: { userId: true },
          });
          if (!tramite) {
            ack?.({ ok: false, error: "Tramite no encontrado" });
            return;
          }

          const isOwner = tramite.userId === data.userId;
          const isAdmin = data.role === Role.ADMIN;
          if (!isOwner && !isAdmin) {
            ack?.({ ok: false, error: "No autorizado" });
            return;
          }

          socket.join(tramiteRoom(tramiteId));
          ack?.({ ok: true });
        } catch {
          ack?.({ ok: false, error: "Error interno" });
        }
      },
    );
  });

  return io;
}

function getIO(): Server {
  if (!io) throw new Error("Socket.io no fue inicializado");
  return io;
}

export function emitTramiteUpdated(tramite: Tramite) {
  const server = getIO();
  server
    .to(tramiteRoom(tramite.id))
    .to(ADMIN_ROOM)
    .emit("tramite:updated", { tramite });
}

export function emitTramiteEvent(tramiteId: string, event: TramiteEvent) {
  const server = getIO();
  server
    .to(tramiteRoom(tramiteId))
    .to(ADMIN_ROOM)
    .emit("tramite:event", { tramiteId, event });
}
