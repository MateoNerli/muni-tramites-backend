import { TramiteStatus } from "@prisma/client";

/**
 * Unica fuente de verdad para las transiciones validas del tramite.
 * Replicado a mano en frontend/src/lib/tramiteStateMachine.ts mantener ambos sincronizados ante cualquier cambio.
 */
export const TRAMITE_TRANSITIONS: Record<TramiteStatus, TramiteStatus[]> = {
  PENDIENTE: [TramiteStatus.EN_REVISION],
  EN_REVISION: [
    TramiteStatus.APROBADO,
    TramiteStatus.RECHAZADO,
    TramiteStatus.REQUIERE_CORRECCION,
  ],
  REQUIERE_CORRECCION: [TramiteStatus.EN_REVISION],
  APROBADO: [],
  RECHAZADO: [],
};

export const TERMINAL_STATUSES: TramiteStatus[] = [
  TramiteStatus.APROBADO,
  TramiteStatus.RECHAZADO,
];

// Estados que exigen que el admin justifique la decision con un comentario.
export const STATUSES_REQUIRING_COMMENT: TramiteStatus[] = [
  TramiteStatus.REQUIERE_CORRECCION,
  TramiteStatus.RECHAZADO,
];

export function canTransition(from: TramiteStatus, to: TramiteStatus): boolean {
  return TRAMITE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isTerminal(status: TramiteStatus): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export function requiresComment(to: TramiteStatus): boolean {
  return STATUSES_REQUIRING_COMMENT.includes(to);
}

export const STATUS_LABELS: Record<TramiteStatus, string> = {
  PENDIENTE: "Pendiente",
  EN_REVISION: "En revisión",
  REQUIERE_CORRECCION: "Requiere corrección",
  APROBADO: "Aprobado",
  RECHAZADO: "Rechazado",
};
