import { countGroups, listGroupsPage } from '@/lib/groups'
import { MinistriesView } from './ministries-view'

type SearchParams = { q?: string | string[] }

// Só a primeira página sai do servidor; o resto vem por rolagem (loadGroups).
export default async function MinisteriosPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const params = await searchParams
  const q = (typeof params.q === 'string' ? params.q : '').trim().slice(0, 100)

  const [page, total] = await Promise.all([listGroupsPage('ministry', q), countGroups('ministry')])
  return <MinistriesView initial={page.items} initialHasMore={page.hasMore} q={q} total={total} />
}
