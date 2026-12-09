import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { PAGE_SIZE, type Page } from '@/lib/pagination'
import { toDateOnly } from '@/lib/date-only'
import type { Tx } from '@/lib/group-members'
import { EVENT_ROLE, OCCURRENCE_KIND, isEventRole, type EventRole } from '@/lib/occurrence-kinds'
import { hasStarted } from '@/lib/time-of-day'
import type { MemberCursor, PersonRef } from '@/lib/members'

// Presença em evento mora na tabela central de acontecimentos (`Occurrence`, kind = evento): a
// chamada, os totais do painel e o histórico do membro leem todos dela.

export type EventRow = {
  id: number
  title: string
  description: string | null
  // `YYYY-MM-DD` (só dia) e `HH:MM`, sempre separados.
  date: string
  time: string
  present: number
  // Já chegou a data e a hora de início: os dados do evento não mudam mais e ele não pode ser
  // excluído; a chamada continua aberta.
  started: boolean
}
// O grid principal segue o ID mais recente, como os demais.
export type EventCursor = { id: number }

const personRef = { select: { id: true, firstName: true, lastName: true } } as const
const eventSelect = { id: true, title: true, description: true, date: true, time: true } as const

type EventRecord = { id: number; title: string; description: string | null; date: Date; time: string }
function toRow(e: EventRecord, present: number): EventRow {
  const date = toDateOnly(e.date)
  return { ...e, date, present, started: hasStarted(date, e.time) }
}

// `q` filtra pelo título; o cursor continua valendo dentro do filtro (mesma ordem).
export async function listEventsPage(q: string, after?: EventCursor): Promise<Page<EventRow>> {
  const and: Prisma.EventWhereInput[] = []
  if (q.trim()) and.push({ title: { contains: q.trim() } })
  if (after) and.push({ id: { lt: after.id } })
  const rows = await prisma.event.findMany({
    where: { AND: and },
    orderBy: { id: 'desc' },
    take: PAGE_SIZE + 1,
    select: eventSelect,
  })
  const items = rows.slice(0, PAGE_SIZE)
  // Presentes só dos eventos desta página; `_count` varreria a tabela de acontecimentos inteira.
  const counts = await prisma.occurrence.groupBy({
    by: ['eventId'],
    where: { eventId: { in: items.map((e) => e.id) } },
    _count: { _all: true },
  })
  const present = new Map(counts.map((c) => [c.eventId, c._count._all]))
  return {
    items: items.map((e) => toRow(e, present.get(e.id) ?? 0)),
    hasMore: rows.length > PAGE_SIZE,
  }
}

export function countEvents(): Promise<number> {
  return prisma.event.count()
}

export async function getEventRow(id: number): Promise<EventRow | null> {
  const event = await prisma.event.findUnique({ where: { id }, select: eventSelect })
  if (!event) return null
  return toRow(event, await prisma.occurrence.count({ where: { eventId: id } }))
}

export type EventCallRow = { member: PersonRef; role: EventRole }

const asRole = (r: number | null): EventRole => (r === EVENT_ROLE.Served ? EVENT_ROLE.Served : EVENT_ROLE.Attended)

// Chamada do evento para a lista do drawer, por nome; o cursor é o mesmo dos membros.
export async function listEventCallPage(eventId: number, after?: MemberCursor): Promise<Page<EventCallRow>> {
  const afterWhere: Prisma.OccurrenceWhereInput = after
    ? {
        OR: [
          { member: { firstName: { gt: after.firstName } } },
          { member: { firstName: after.firstName, lastName: { gt: after.lastName } } },
          { member: { firstName: after.firstName, lastName: after.lastName }, memberId: { gt: after.id } },
        ],
      }
    : {}
  const asc = 'asc' as const
  const rows = await prisma.occurrence.findMany({
    where: { AND: [{ eventId }, afterWhere] },
    orderBy: [{ member: { firstName: asc } }, { member: { lastName: asc } }, { memberId: asc }],
    take: PAGE_SIZE + 1,
    select: { role: true, member: personRef },
  })
  return {
    items: rows.slice(0, PAGE_SIZE).map((r) => ({ member: r.member, role: asRole(r.role) })),
    hasMore: rows.length > PAGE_SIZE,
  }
}

// Mudanças na chamada: a lista é paginada na tela, então o formulário envia só o que mudou.
// `set` adiciona ou troca o papel; `remove` tira.
export type EventCallChanges = { set: { memberId: number; role: EventRole }[]; remove: number[] }

const positiveInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v > 0

// Lê o campo (JSON) item a item: um item inválido é descartado sem afetar os demais; JSON
// inválido ou fora do formato vira "sem mudanças".
export function parseEventCallField(raw: FormDataEntryValue | null): EventCallChanges {
  const none: EventCallChanges = { set: [], remove: [] }
  let parsed: unknown
  try {
    parsed = JSON.parse(typeof raw === 'string' ? raw : '{}')
  } catch {
    return none
  }
  if (typeof parsed !== 'object' || parsed === null) return none
  const { set, remove } = parsed as Record<string, unknown>

  const entries: EventCallChanges['set'] = []
  for (const item of Array.isArray(set) ? set : []) {
    if (typeof item !== 'object' || item === null) continue
    const { memberId, role } = item as Record<string, unknown>
    if (positiveInt(memberId) && isEventRole(role)) entries.push({ memberId, role })
  }
  return { set: entries, remove: (Array.isArray(remove) ? remove : []).filter(positiveInt) }
}

// Aplica a chamada e mantém a data e a hora de todos os acontecimentos do evento iguais às dele.
// Idempotente: ids repetidos (vale o último papel) ou de membro inexistente são ignorados; quem
// está em `set` e `remove` fica removido.
// FUTURO: módulo de logs registrará estas mudanças automaticamente.
export async function applyEventCall(
  tx: Tx,
  event: { id: number; date: Date; time: string },
  changes: EventCallChanges,
): Promise<void> {
  const toRemove = new Set(changes.remove)
  if (toRemove.size) {
    await tx.occurrence.deleteMany({ where: { eventId: event.id, memberId: { in: [...toRemove] } } })
  }

  const wanted = new Map<number, EventRole>()
  for (const { memberId, role } of changes.set) if (!toRemove.has(memberId)) wanted.set(memberId, role)
  if (wanted.size) {
    const ids = [...wanted.keys()]
    const existing = new Set(
      (await tx.member.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((m) => m.id),
    )
    const linked = new Set(
      (
        await tx.occurrence.findMany({
          where: { eventId: event.id, memberId: { in: ids } },
          select: { memberId: true },
        })
      ).map((o) => o.memberId),
    )
    const fresh = ids.filter((id) => existing.has(id) && !linked.has(id))
    if (fresh.length) {
      await tx.occurrence.createMany({
        data: fresh.map((memberId) => ({
          kind: OCCURRENCE_KIND.Event,
          memberId,
          eventId: event.id,
          role: wanted.get(memberId)!,
          date: event.date,
          time: event.time,
        })),
      })
    }
    for (const role of [EVENT_ROLE.Served, EVENT_ROLE.Attended]) {
      const memberIds = ids.filter((id) => linked.has(id) && wanted.get(id) === role)
      if (memberIds.length) {
        await tx.occurrence.updateMany({ where: { eventId: event.id, memberId: { in: memberIds } }, data: { role } })
      }
    }
  }

  await tx.occurrence.updateMany({
    where: { eventId: event.id },
    data: { date: event.date, time: event.time },
  })
}

export type EventPanelData = { event: EventRow; attended: number; served: number; servers: PersonRef[] }

// Painel do evento: quem participou conta todo mundo (quem serviu também participou).
export async function getEventPanel(id: number): Promise<EventPanelData | null> {
  const event = await getEventRow(id)
  if (!event) return null
  const asc = 'asc' as const
  const servers = await prisma.occurrence.findMany({
    where: { eventId: id, role: EVENT_ROLE.Served },
    orderBy: [{ member: { firstName: asc } }, { member: { lastName: asc } }, { memberId: asc }],
    select: { member: personRef },
  })
  return {
    event,
    attended: event.present,
    served: servers.length,
    servers: servers.map((s) => s.member),
  }
}
