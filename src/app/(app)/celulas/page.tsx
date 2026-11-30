import { countGroups, listGroupsPage } from '@/lib/groups'
import { CellsView } from './cells-view'

type SearchParams = { q?: string | string[] }

// Só a primeira página sai do servidor; o resto vem por rolagem (loadGroups).
export default async function CelulasPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const q = (typeof params.q === 'string' ? params.q : '').trim().slice(0, 100)

  const [page, total] = await Promise.all([listGroupsPage('cell', q), countGroups('cell')])
  return <CellsView initial={page.items} initialHasMore={page.hasMore} q={q} total={total} />
}
