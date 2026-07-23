import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  PORT: z.coerce.number().default(4000),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
  CORS_ORIGIN: z.string().default("http://localhost:5173"),

  DATABASE_URL: z.string().min(1, "DATABASE_URL es requerido"),

  JWT_SECRET: z.string().min(1, "JWT_SECRET es requerido"),
  JWT_EXPIRES_IN: z.string().default("8h"),

  S3_ENDPOINT: z.string().min(1),
  S3_REGION: z.string().default("us-east-1"),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_FORCE_PATH_STYLE: z
    .string()
    .default("true")
    .transform((v) => v === "true"),

  SEED_ADMIN_EMAIL: z.string().email().default("admin@sannicolas.gob.ar"),
  SEED_ADMIN_PASSWORD: z.string().default("Admin123!"),
  SEED_CITIZEN_EMAIL: z.string().email().default("vecino@example.com"),
  SEED_CITIZEN_PASSWORD: z.string().default("Vecino123!"),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error(
    "Variables de entorno invalidas:",
    parsed.error.flatten().fieldErrors,
  );
  throw new Error(
    "Configuracion de entorno invalida. Revisa tu archivo .env contra .env.example",
  );
}

export const env = parsed.data;
