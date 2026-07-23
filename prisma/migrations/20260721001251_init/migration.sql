-- CreateEnum
CREATE TYPE "Role" AS ENUM ('CIUDADANO', 'ADMIN');

-- CreateEnum
CREATE TYPE "TramiteStatus" AS ENUM ('PENDIENTE', 'EN_REVISION', 'REQUIERE_CORRECCION', 'APROBADO', 'RECHAZADO');

-- CreateEnum
CREATE TYPE "Rubro" AS ENUM ('COMERCIO_MINORISTA', 'COMERCIO_MAYORISTA', 'GASTRONOMIA', 'SERVICIOS', 'INDUSTRIA', 'OTRO');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('CREATED', 'STATUS_CHANGE', 'COMMENT');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tramites" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "TramiteStatus" NOT NULL DEFAULT 'PENDIENTE',
    "nombreSolicitante" TEXT NOT NULL,
    "dniCuit" TEXT NOT NULL,
    "emailContacto" TEXT NOT NULL,
    "telefono" TEXT NOT NULL,
    "nombreComercio" TEXT NOT NULL,
    "rubro" "Rubro" NOT NULL,
    "direccionLocal" TEXT NOT NULL,
    "superficieM2" INTEGER NOT NULL,
    "descripcionActividad" TEXT NOT NULL,
    "fileKey" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileMimeType" TEXT NOT NULL,
    "fileSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "tramites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tramite_events" (
    "id" TEXT NOT NULL,
    "tramiteId" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "type" "EventType" NOT NULL,
    "fromStatus" "TramiteStatus",
    "toStatus" "TramiteStatus",
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tramite_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users" ("email");

-- CreateIndex
CREATE INDEX "tramites_status_idx" ON "tramites" ("status");

-- CreateIndex
CREATE INDEX "tramites_createdAt_idx" ON "tramites" ("createdAt");

-- CreateIndex
CREATE INDEX "tramites_userId_idx" ON "tramites" ("userId");

-- CreateIndex
CREATE INDEX "tramites_status_createdAt_idx" ON "tramites" ("status", "createdAt");

-- CreateIndex
CREATE INDEX "tramite_events_tramiteId_createdAt_idx" ON "tramite_events" ("tramiteId", "createdAt");

-- AddForeignKey
ALTER TABLE "tramites"
ADD CONSTRAINT "tramites_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tramite_events"
ADD CONSTRAINT "tramite_events_tramiteId_fkey" FOREIGN KEY ("tramiteId") REFERENCES "tramites" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tramite_events"
ADD CONSTRAINT "tramite_events_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;