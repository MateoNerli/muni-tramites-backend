import { Router } from "express";
import { Role } from "@prisma/client";
import { requireAuth, requireRole } from "../../middleware/auth";
import { uploadTramiteFile } from "../../middleware/upload";
import { asyncHandler } from "../../lib/asyncHandler";
import {
  addCommentHandler,
  createTramiteHandler,
  getByIdHandler,
  getFileUrlHandler,
  getHistoryHandler,
  getMineHandler,
  listAllHandler,
  updateStatusHandler,
} from "./tramites.controller";

export const tramitesRouter = Router();

tramitesRouter.use(requireAuth);

tramitesRouter.post(
  "/",
  requireRole(Role.CIUDADANO),
  uploadTramiteFile,
  asyncHandler(createTramiteHandler),
);

tramitesRouter.get(
  "/mine",
  requireRole(Role.CIUDADANO),
  asyncHandler(getMineHandler),
);

tramitesRouter.get("/", requireRole(Role.ADMIN), asyncHandler(listAllHandler));

tramitesRouter.get("/:id", asyncHandler(getByIdHandler));
tramitesRouter.get("/:id/history", asyncHandler(getHistoryHandler));
tramitesRouter.get("/:id/file", asyncHandler(getFileUrlHandler));

tramitesRouter.patch(
  "/:id/status",
  requireRole(Role.ADMIN),
  asyncHandler(updateStatusHandler),
);
tramitesRouter.post(
  "/:id/comments",
  requireRole(Role.ADMIN),
  asyncHandler(addCommentHandler),
);
