import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import type { Page } from '@/lib/pagination'
import { parseDateOnly, toDateOnly } from '@/lib/date-only'
import { OCCURRENCE_KIND, isEventRole, type EventRole, type OccurrenceKind } from '@/lib/occurrence-kinds'

// Histórico do membro: todos os acontecimentos dele (eventos e fatos isolados) numa lista só, do
// mais recente para o mais antigo. Carrega em lotes menores que as demais listas.
export const HISTORY_PAGE_SIZE = 20

export type HistoryItem = {
  id: number
  kind: OccurrenceKind
  // `YYYY-MM-DD` (só dia) e `HH:MM` (ou null), sempre separados.
  date: string
  time: string | null
  // No acontecimento de evento, título e descrição são os do evento.
  title: string
  description: string | null
  role: EventRole | null
  eventId: number | null
}

export type HistoryCursor = { date: string; time: string | null; id: number }

// Depois de (data, hora, id) na ordem data desc, hora desc (sem hora por último no dia), id desc.
function afterWhere(after: HistoryCursor): Prisma.OccurrenceWhereInput {
  const date = parseDateOnly(after.date)
  if (!date) return {}
  const sameDay: Prisma.OccurrenceWhereInput =
    after.time === null
      ? { time: null, id: { lt: after.id } }
      : {
          OR: [
            { time: { lt: after.time } },
            { time: null },
            { time: after.time, id: { lt: after.id } },
          ],
        }
  return { OR: [{ date: { lt: date } }, { AND: [{ date }, sameDay] }] }
}

export async function listMemberHistoryPage(memberId: number, after?: HistoryCursor): Promise<Page<HistoryItem>> {
  const rows = await prisma.occurrence.findMany({
    where: { AND: [{ memberId }, after ? afterWhere(after) : {}] },
    orderBy: [{ date: 'desc' }, { time: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
    take: HISTORY_PAGE_SIZE + 1,
    select: {
      id: true,
      kind: true,
      date: true,
      time: true,
      title: true,
      description: true,
      role: true,
      eventId: true,
      event: { select: { title: true, description: true } },
    },
  })
  return {
    items: rows.slice(0, HISTORY_PAGE_SIZE).map((r) => ({
      id: r.id,
      kind: r.kind === OCCURRENCE_KIND.Event ? OCCURRENCE_KIND.Event : OCCURRENCE_KIND.Isolated,
      date: toDateOnly(r.date),
      time: r.time,
      title: r.event?.title ?? r.title ?? '',
      description: r.event ? r.event.description : r.description,
      role: isEventRole(r.role) ? r.role : null,
      eventId: r.eventId,
    })),
    hasMore: rows.length > HISTORY_PAGE_SIZE,
  }
}
