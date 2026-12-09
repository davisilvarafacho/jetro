import { countEvents, listEventsPage } from '@/lib/events'
import { EventsView } from './events-view'

type SearchParams = { q?: string | string[] }

// Só a primeira página sai do servidor; o resto vem por rolagem (loadEvents).
export default async function EventosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const q = (typeof params.q === 'string' ? params.q : '').trim().slice(0, 100)

  const [page, total] = await Promise.all([listEventsPage(q), countEvents()])
  return <EventsView initial={page.items} initialHasMore={page.hasMore} q={q} total={total} />
}
