import { countCourses, listCoursesPage } from '@/lib/courses'
import { CoursesView } from './courses-view'

type SearchParams = { q?: string | string[] }

// Só a primeira página sai do servidor; o resto vem por rolagem (loadCourses).
export default async function CursosPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const params = await searchParams
  const q = (typeof params.q === 'string' ? params.q : '').trim().slice(0, 100)

  const [page, total] = await Promise.all([listCoursesPage(q), countCourses()])
  return <CoursesView initial={page.items} initialHasMore={page.hasMore} q={q} total={total} />
}
