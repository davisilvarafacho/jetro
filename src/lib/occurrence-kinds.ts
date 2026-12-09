// Acontecimento: tudo o que se registra sobre um membro. Por ora, presença em evento ou fato isolado.
export const OCCURRENCE_KIND = { Event: 1, Isolated: 2 } as const

export type OccurrenceKind = 1 | 2

// Papel de quem esteve no evento. Quem serviu também conta como participante.
export const EVENT_ROLE = { Served: 1, Attended: 2 } as const

export type EventRole = 1 | 2

const LABELS: Record<EventRole, string> = {
  1: 'Serviu',
  2: 'Participou',
}

export function eventRoleLabel(role: EventRole): string {
  return LABELS[role]
}

export function isEventRole(value: unknown): value is EventRole {
  return value === EVENT_ROLE.Served || value === EVENT_ROLE.Attended
}
