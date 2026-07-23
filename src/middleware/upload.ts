import multer from "multer";
import { ApiError } from "./errorHandler";

export const ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
];
export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export const uploadTramiteFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(
        new ApiError(
          400,
          "Tipo de archivo no permitido. Solo se aceptan PDF, PNG o JPG.",
        ),
      );
      return;
    }
    cb(null, true);
  },
}).single("archivo");
