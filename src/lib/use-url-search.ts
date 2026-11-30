import { useEffect, useState, useTransition } from 'react'
import { usePathname, useRouter } from 'next/navigation'

// Busca guardada na URL (?q=): digitar atualiza a URL depois de uma pausa e o servidor devolve a
// primeira página já filtrada. `navigating` fica ligado até a nova página chegar.
export function useUrlSearch(q: string) {
  const router = useRouter()
  const pathname = usePathname()
  const [navigating, startNavigation] = useTransition()
  const [query, setQuery] = useState(q)

  useEffect(() => {
    const next = query.trim()
    if (next === q) return
    const timer = setTimeout(() => {
      const url = next ? `${pathname}?${new URLSearchParams({ q: next })}` : pathname
      startNavigation(() => router.replace(url, { scroll: false }))
    }, 300)
    return () => clearTimeout(timer)
  }, [query, q, router, pathname])

  return { query, setQuery, navigating }
}
