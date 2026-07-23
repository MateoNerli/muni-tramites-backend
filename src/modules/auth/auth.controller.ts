import type { Request, Response } from "express";
import { loginSchema, registerSchema } from "./auth.schemas";
import * as authService from "./auth.service";
import { ApiError } from "../../middleware/errorHandler";

export async function registerHandler(req: Request, res: Response) {
  const input = registerSchema.parse(req.body);
  const result = await authService.register(input);
  res.status(201).json(result);
}

export async function loginHandler(req: Request, res: Response) {
  const input = loginSchema.parse(req.body);
  const result = await authService.login(input);
  res.json(result);
}

export async function meHandler(req: Request, res: Response) {
  if (!req.user) throw new ApiError(401, "No autenticado");
  const user = await authService.getMe(req.user.id);
  res.json({ user });
}
