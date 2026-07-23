import { z } from "zod";
import { Rubro, TramiteStatus } from "@prisma/client";

export const createTramiteSchema = z.object({
  nombreSolicitante: z.string().trim().min(3, "Minimo 3 caracteres").max(150),
  dniCuit: z
    .string()
    .trim()
    .regex(
      /^\d{7,11}$/,
      "DNI/CUIT invalido: debe tener entre 7 y 11 digitos, sin puntos ni guiones",
    ),
  emailContacto: z.string().trim().email("Email invalido").max(180),
  telefono: z
    .string()
    .trim()
    .regex(/^[\d+()\s-]{6,20}$/, "Telefono invalido"),
  nombreComercio: z.string().trim().min(2, "Minimo 2 caracteres").max(150),
  rubro: z.nativeEnum(Rubro, {
    errorMap: () => ({ message: "Rubro invalido" }),
  }),
  direccionLocal: z.string().trim().min(5, "Minimo 5 caracteres").max(200),
  superficieM2: z.coerce
    .number({ invalid_type_error: "La superficie debe ser un numero" })
    .int("La superficie debe ser un numero entero")
    .positive("La superficie debe ser mayor a 0")
    .max(100000, "Superficie demasiado grande"),
  descripcionActividad: z
    .string()
    .trim()
    .min(20, "Minimo 20 caracteres")
    .max(2000),
});

export type CreateTramiteInput = z.infer<typeof createTramiteSchema>;

export const updateStatusSchema = z
  .object({
    toStatus: z.nativeEnum(TramiteStatus, {
      errorMap: () => ({ message: "Estado invalido" }),
    }),
    comment: z.string().trim().max(2000).optional(),
  })
  .refine(
    (data) =>
      (data.toStatus !== TramiteStatus.RECHAZADO &&
        data.toStatus !== TramiteStatus.REQUIERE_CORRECCION) ||
      (data.comment && data.comment.length > 0),
    {
      message:
        "Debe indicar un comentario explicando el motivo para este estado",
      path: ["comment"],
    },
  );

export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;

export const addCommentSchema = z.object({
  comment: z
    .string()
    .trim()
    .min(1, "El comentario no puede estar vacio")
    .max(2000),
});

export type AddCommentInput = z.infer<typeof addCommentSchema>;

export const listTramitesQuerySchema = z.object({
  status: z.nativeEnum(TramiteStatus).optional(),
  rubro: z.nativeEnum(Rubro).optional(),
  search: z.string().trim().max(150).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
  sortBy: z.enum(["createdAt", "updatedAt", "status"]).default("createdAt"),
  sortDir: z.enum(["asc", "desc"]).default("desc"),
});

export type ListTramitesQuery = z.infer<typeof listTramitesQuerySchema>;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(20),
});
