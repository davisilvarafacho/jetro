import { countLessons, listLessonsPage } from '@/lib/lessons'
import { LessonsView } from './lessons-view'

type SearchParams = { q?: string | string[] }

// Só a primeira página sai do servidor; o resto vem por rolagem (loadLessons).
export default async function AulasPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const q = (typeof params.q === 'string' ? params.q : '').trim().slice(0, 100)

  const [page, total] = await Promise.all([listLessonsPage(q), countLessons()])
  return <LessonsView initial={page.items} initialHasMore={page.hasMore} q={q} total={total} />
}
