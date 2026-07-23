import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";
import { MulterError } from "multer";

export class ApiError extends Error {
  status: number;
  details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: { message: "Recurso no encontrado" } });
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof ApiError) {
    return res
      .status(err.status)
      .json({ error: { message: err.message, details: err.details } });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: { message: "Datos invalidos", details: err.flatten().fieldErrors },
    });
  }

  if (err instanceof MulterError) {
    return res
      .status(400)
      .json({ error: { message: `Error al subir archivo: ${err.message}` } });
  }

  console.error(err);
  return res
    .status(500)
    .json({ error: { message: "Error interno del servidor" } });
}
