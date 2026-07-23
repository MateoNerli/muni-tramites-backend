import { EventType, Role, TramiteStatus, type Prisma } from "@prisma/client";
import { prisma } from "../../lib/prisma";
import { getPresignedDownloadUrl, uploadTramiteAttachment } from "../../lib/s3";
import { ApiError } from "../../middleware/errorHandler";
import { canTransition, isTerminal } from "../../domain/tramiteStateMachine";
import type { CreateTramiteInput, ListTramitesQuery } from "./tramites.schemas";

interface Actor {
  id: string;
  role: Role;
}

function assertCanView(tramite: { userId: string }, actor: Actor) {
  if (actor.role !== Role.ADMIN && tramite.userId !== actor.id) {
    throw new ApiError(403, "No tenes permiso para ver este tramite");
  }
}

export async function createTramite(
  userId: string,
  input: CreateTramiteInput,
  file: Express.Multer.File,
) {
  const fileKey = await uploadTramiteAttachment({
    buffer: file.buffer,
    mimeType: file.mimetype,
    originalName: file.originalname,
  });

  const tramite = await prisma.$transaction(async (tx) => {
    const created = await tx.tramite.create({
      data: {
        userId,
        status: TramiteStatus.PENDIENTE,
        nombreSolicitante: input.nombreSolicitante,
        dniCuit: input.dniCuit,
        emailContacto: input.emailContacto,
        telefono: input.telefono,
        nombreComercio: input.nombreComercio,
        rubro: input.rubro,
        direccionLocal: input.direccionLocal,
        superficieM2: input.superficieM2,
        descripcionActividad: input.descripcionActividad,
        fileKey,
        fileName: file.originalname,
        fileMimeType: file.mimetype,
        fileSize: file.size,
      },
    });

    await tx.tramiteEvent.create({
      data: {
        tramiteId: created.id,
        actorUserId: userId,
        type: EventType.CREATED,
        toStatus: TramiteStatus.PENDIENTE,
      },
    });

    return created;
  });

  return tramite;
}

export async function getMine(userId: string, page: number, pageSize: number) {
  const [items, total] = await Promise.all([
    prisma.tramite.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.tramite.count({ where: { userId } }),
  ]);

  return { items, total, page, pageSize };
}

export async function getById(id: string, actor: Actor) {
  const tramite = await prisma.tramite.findUnique({ where: { id } });
  if (!tramite) throw new ApiError(404, "Tramite no encontrado");
  assertCanView(tramite, actor);
  return tramite;
}

export async function getHistory(id: string, actor: Actor) {
  const tramite = await prisma.tramite.findUnique({ where: { id } });
  if (!tramite) throw new ApiError(404, "Tramite no encontrado");
  assertCanView(tramite, actor);

  const events = await prisma.tramiteEvent.findMany({
    where: { tramiteId: id },
    orderBy: { createdAt: "asc" },
    include: { actor: { select: { id: true, name: true, role: true } } },
  });

  return events;
}

export async function getFileUrl(id: string, actor: Actor) {
  const tramite = await prisma.tramite.findUnique({ where: { id } });
  if (!tramite) throw new ApiError(404, "Tramite no encontrado");
  assertCanView(tramite, actor);

  const url = await getPresignedDownloadUrl(tramite.fileKey, tramite.fileName);
  return { url, fileName: tramite.fileName };
}

export async function listAll(query: ListTramitesQuery) {
  const where: Prisma.TramiteWhereInput = {};

  if (query.status) where.status = query.status;
  if (query.rubro) where.rubro = query.rubro;

  if (query.dateFrom || query.dateTo) {
    where.createdAt = {};
    if (query.dateFrom) where.createdAt.gte = query.dateFrom;
    if (query.dateTo) where.createdAt.lte = query.dateTo;
  }

  if (query.search) {
    where.OR = [
      { nombreSolicitante: { contains: query.search, mode: "insensitive" } },
      { dniCuit: { contains: query.search, mode: "insensitive" } },
      { nombreComercio: { contains: query.search, mode: "insensitive" } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.tramite.findMany({
      where,
      orderBy: { [query.sortBy]: query.sortDir },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
    prisma.tramite.count({ where }),
  ]);

  return { items, total, page: query.page, pageSize: query.pageSize };
}

export async function updateStatus(
  id: string,
  adminId: string,
  toStatus: TramiteStatus,
  comment: string | undefined,
) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.tramite.findUnique({ where: { id } });
    if (!current) throw new ApiError(404, "Tramite no encontrado");

    if (!canTransition(current.status, toStatus)) {
      throw new ApiError(
        409,
        `No se puede pasar de "${current.status}" a "${toStatus}"`,
      );
    }

    // Compare-and-swap: evita condiciones de carrera entre dos admins actuando
    // sobre el mismo tramite al mismo tiempo.
    const result = await tx.tramite.updateMany({
      where: { id, status: current.status },
      data: { status: toStatus },
    });

    if (result.count === 0) {
      throw new ApiError(
        409,
        "El tramite fue modificado por otro usuario, actualiza la pagina e intenta de nuevo",
      );
    }

    await tx.tramiteEvent.create({
      data: {
        tramiteId: id,
        actorUserId: adminId,
        type: EventType.STATUS_CHANGE,
        fromStatus: current.status,
        toStatus,
        comment: comment && comment.length > 0 ? comment : null,
      },
    });

    return tx.tramite.findUniqueOrThrow({ where: { id } });
  });
}

export async function addComment(id: string, adminId: string, comment: string) {
  const tramite = await prisma.tramite.findUnique({ where: { id } });
  if (!tramite) throw new ApiError(404, "Tramite no encontrado");

  if (isTerminal(tramite.status)) {
    throw new ApiError(
      409,
      "No se pueden agregar comentarios a un tramite en estado terminal",
    );
  }

  const event = await prisma.tramiteEvent.create({
    data: {
      tramiteId: id,
      actorUserId: adminId,
      type: EventType.COMMENT,
      comment,
    },
    include: { actor: { select: { id: true, name: true, role: true } } },
  });

  return event;
}
