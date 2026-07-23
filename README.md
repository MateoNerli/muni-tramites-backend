# Trámites Ciudadanos — Backend

API de la plataforma de **Trámites Ciudadanos** de la Municipalidad de San Nicolás: una base pensada para alojar múltiples trámites municipales, con **Habilitación comercial** implementado como el primer trámite completo. Desarrollada como desafío técnico para la Secretaría de Innovación y Ciudad Inteligente.

## Stack

- Node.js + TypeScript + Express
- PostgreSQL vía Prisma ORM
- Almacenamiento de archivos: protocolo **S3** contra MinIO
- Autenticación: JWT (jsonwebtoken + bcryptjs)
- Tiempo real: Socket.IO
- Validación: Zod

## Requisitos

- Node.js 20+
- Docker Desktop (para levantar Postgres y MinIO localmente)

## Puesta en marcha

```bash
npm install
cp .env.example .env        # valores por defecto ya funcionan con el docker-compose incluido
docker compose up -d        # levanta Postgres + MinIO + crea el bucket automáticamente
npx prisma migrate dev      # crea las tablas
npm run prisma:seed         # crea un admin y un vecino de prueba
npm run dev                 # http://localhost:4000
```

Consola web de MinIO (para ver los archivos subidos): http://localhost:9001 (usuario/clave: `muniadmin` / `muniadmin123`).

Prisma Studio, si querés inspeccionar la base visualmente: `npm run prisma:studio`.

### Credenciales de prueba (creadas por el seed)

| Rol      | Email                        | Contraseña   |
|----------|-------------------------------|--------------|
| Admin    | admin@sannicolas.gob.ar       | Admin123!    |
| Vecino   | vecino@example.com            | Vecino123!   |

(configurables vía `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` / `SEED_CITIZEN_EMAIL` / `SEED_CITIZEN_PASSWORD` en `.env`)


## Arquitectura y decisiones de diseño

### Modelo de datos

Tres tablas: `users`, `tramites`, `tramite_events`. `tramite_events` es un log de eventos unificado (creación, cambios de estado, comentarios) en vez de tablas separadas — funciona como auditoría append-only y alimenta el timeline que ve tanto el vecino como el admin. Índices en `status`, `createdAt` y el compuesto `[status, createdAt]` para que el listado admin filtrado/ordenado no escanee toda la tabla.

Ver `prisma/schema.prisma` para el detalle completo.

### Máquina de estados

```
PENDIENTE ──────────────▶ EN_REVISION ──┬──▶ APROBADO   (terminal)
                               ▲          ├──▶ RECHAZADO   (terminal, requiere comentario)
                               │          └──▶ REQUIERE_CORRECCION (requiere comentario)
                               └──────────────────┘
```

### Concurrencia en cambios de estado

Cada cambio de estado corre en una única transacción:

Si `count === 0`, otro admin ya modificó el trámite entre la lectura y la escritura → se responde `409` en vez de pisar el cambio ajeno silenciosamente. El evento de historial se inserta en la misma transacción, así que estado e historial nunca quedan desincronizados. El `emit` de Socket.IO ocurre recién **después** de que la transacción resuelve — nunca dentro del callback — para no notificar cambios que terminan revertidos por un rollback.

### Almacenamiento de archivos (MinIO / S3)

`docker-compose.yml` levanta MinIO (implementación real del protocolo S3, no un simulacro) y crea el bucket automáticamente. La subida es **mediada por el backend**: el archivo llega por `multipart/form-data` (Multer, buffer en memoria, tope 5MB, allowlist `pdf/png/jpg`), se valida, y recién ahí se sube a S3 vía `@aws-sdk/client-s3` — así se evita exponer credenciales al browser o configurar CORS en MinIO para un presigned PUT. La descarga sí es directa: un endpoint protegido verifica ownership y devuelve una URL presignada de **60 segundos** (`GetObjectCommand` + `getSignedUrl`), nunca se expone el bucket como público.

Toda la config de S3 es por variables de entorno (`endpoint`, `forcePathStyle`, credenciales) — apuntar a AWS S3 real en producción es un cambio de config, no de código.

### Tiempo real (Socket.IO)

El handshake exige el JWT en `socket.handshake.auth.token` (no en query string, para no dejarlo en logs de acceso). Un admin se une automáticamente a la room `admin:tramites` al conectar — decisión tomada por el servidor, nunca por el cliente. Un vecino que quiere seguir un trámite puntual emite `subscribe:tramite` con el id; el servidor **valida ownership contra la base antes de unirlo a la room** (`tramite:{id}`) — un vecino nunca puede suscribirse a la room de otro vecino simplemente mandando un id ajeno. Tras cada cambio de estado o comentario, el servidor emite a `tramite:{id}` y `admin:tramites` para que ambas vistas se actualicen sin refrescar.

### Validación

Zod en cada input (auth, creación de trámite, cambio de estado, comentarios, filtros de listado). Los mismos límites (longitudes, regex de DNI/CUIT, tipos de archivo, etc.) están duplicados en el frontend para dar feedback inmediato, pero el backend es la autoridad final — nunca confiar solo en la validación de UI.

### Búsqueda y filtros

`GET /api/tramites` (solo admin) acepta `status`, `rubro`, `search` (ILIKE sobre nombre/DNI-CUIT/comercio), `dateFrom`/`dateTo`, paginación y orden. Para el volumen de datos de un desafío técnico, `ILIKE` es suficiente; `pg_trgm` quedaría como optimización futura si el dataset creciera.

## API

```
POST   /api/auth/register        {email,password,name} -> siempre crea rol CIUDADANO
POST   /api/auth/login
GET    /api/auth/me

POST   /api/tramites             CIUDADANO, multipart -> crea PENDIENTE + evento CREATED
GET    /api/tramites/mine        CIUDADANO, paginado
GET    /api/tramites             ADMIN -> ?status&rubro&search&dateFrom&dateTo&page&pageSize&sortBy&sortDir
GET    /api/tramites/:id         dueño u ADMIN
GET    /api/tramites/:id/history dueño u ADMIN
GET    /api/tramites/:id/file    dueño u ADMIN -> { url, fileName } (presigned, 60s)
PATCH  /api/tramites/:id/status  ADMIN -> {toStatus, comment?} (409 en transición inválida o conflicto de concurrencia)
POST   /api/tramites/:id/comments ADMIN -> {comment}

GET    /api/health
```

## Simplificaciones deliberadas

Documentadas para que quede claro qué quedó fuera de alcance a propósito, no por omisión:

1. JWT plano (~8h de expiración) + bcryptjs, sin refresh tokens ni recuperación de contraseña.
2. Sin auto-registro de administradores — se siembran vía `prisma/seed.ts`.
3. Sin flujo de edición/reenvío del vecino tras `REQUIERE_CORRECCION` — el admin lo vuelve a `EN_REVISION` manualmente. El brief pide ver estado/historial, no editar el trámite ya enviado.
4. Un solo campo de archivo por trámite (satisface el mínimo pedido sin duplicar el flujo de upload).
5. Upload mediado por backend + solo presigned GET para descarga (sin presigned PUT directo ni configuración CORS en MinIO).
6. Búsqueda `ILIKE` simple, sin `pg_trgm`.
7. Comentarios no editables ni borrables (el historial es append-only por diseño).
8. Sin suite de tests automatizados (fuera de alcance para este desafío).
9. Solo la infraestructura (Postgres+MinIO) está en Docker; la API corre nativamente con `npm run dev` para iterar más rápido.
10. Sin rate limiting ni WAF — razonable para un desafío técnico, se mencionaría como próximo paso en un entorno productivo real.

## Scripts

| Comando                | Descripción                                  |
|-------------------------|-----------------------------------------------|
| `npm run dev`           | Servidor de desarrollo con recarga (tsx)      |
| `npm run build`         | Compila TypeScript a `dist/`                  |
| `npm start`             | Corre el build compilado                      |
| `npm run typecheck`     | Chequeo de tipos sin emitir archivos          |
| `npm run prisma:migrate`| Crea/aplica migraciones                       |
| `npm run prisma:seed`   | Carga usuarios de prueba                      |
| `npm run prisma:studio` | Explorador visual de la base de datos         |
