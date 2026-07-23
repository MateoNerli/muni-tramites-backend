import type { Request, Response } from "express";
import { ApiError } from "../../middleware/errorHandler";
import { emitTramiteEvent, emitTramiteUpdated } from "../../lib/socket";
import * as tramitesService from "./tramites.service";
import {
  addCommentSchema,
  createTramiteSchema,
  listTramitesQuerySchema,
  paginationQuerySchema,
  updateStatusSchema,
} from "./tramites.schemas";

function requireUser(req: Request) {
  if (!req.user) throw new ApiError(401, "No autenticado");
  return req.user;
}

export async function createTramiteHandler(req: Request, res: Response) {
  const user = requireUser(req);
  if (!req.file)
    throw new ApiError(400, "Debe adjuntar un archivo (PDF, PNG o JPG)");

  const input = createTramiteSchema.parse(req.body);
  const tramite = await tramitesService.createTramite(user.id, input, req.file);
  res.status(201).json({ tramite });
}

export async function getMineHandler(req: Request, res: Response) {
  const user = requireUser(req);
  const { page, pageSize } = paginationQuerySchema.parse(req.query);
  const result = await tramitesService.getMine(user.id, page, pageSize);
  res.json(result);
}

export async function getByIdHandler(req: Request, res: Response) {
  const user = requireUser(req);
  const tramite = await tramitesService.getById(req.params.id, user);
  res.json({ tramite });
}

export async function getHistoryHandler(req: Request, res: Response) {
  const user = requireUser(req);
  const events = await tramitesService.getHistory(req.params.id, user);
  res.json({ events });
}

export async function getFileUrlHandler(req: Request, res: Response) {
  const user = requireUser(req);
  const result = await tramitesService.getFileUrl(req.params.id, user);
  res.json(result);
}

export async function listAllHandler(req: Request, res: Response) {
  const query = listTramitesQuerySchema.parse(req.query);
  const result = await tramitesService.listAll(query);
  res.json(result);
}

export async function updateStatusHandler(req: Request, res: Response) {
  const user = requireUser(req);
  const input = updateStatusSchema.parse(req.body);

  const tramite = await tramitesService.updateStatus(
    req.params.id,
    user.id,
    input.toStatus,
    input.comment,
  );
  emitTramiteUpdated(tramite);

  res.json({ tramite });
}

export async function addCommentHandler(req: Request, res: Response) {
  const user = requireUser(req);
  const input = addCommentSchema.parse(req.body);

  const event = await tramitesService.addComment(
    req.params.id,
    user.id,
    input.comment,
  );
  emitTramiteEvent(req.params.id, event);

  res.status(201).json({ event });
}
