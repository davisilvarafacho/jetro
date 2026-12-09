'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { Button, Loader } from '@mantine/core'
import { IconConfetti, IconNotes, IconPlus } from '@tabler/icons-react'
import { formatDateOnly } from '@/lib/date-only'
import type { HistoryItem } from '@/lib/history'
import { EVENT_ROLE, OCCURRENCE_KIND, eventRoleLabel } from '@/lib/occurrence-kinds'
import { useInfiniteList } from '@/lib/use-infinite-list'
import { loadMemberHistory } from '../../lookups'
import panel from './member-panel.module.css'
import classes from './history.module.css'
import { OccurrenceModal } from './occurrence-modal'

function when(item: HistoryItem) {
  const day = formatDateOnly(item.date)
  return item.time ? `${day} às ${item.time}` : day
}

function Item({ item }: { item: HistoryItem }) {
  const isEvent = item.kind === OCCURRENCE_KIND.Event
  return (
    <li className={classes.item}>
      <span className={panel.kind} aria-hidden="true">
        {isEvent ? <IconConfetti size={19} stroke={1.75} /> : <IconNotes size={19} stroke={1.75} />}
      </span>
      <div className={classes.body}>
        <div className={classes.line}>
          {isEvent && item.eventId ? (
            <Link href={`/eventos/${item.eventId}`} className={classes.title}>
              <span className={panel.srOnly}>Evento: </span>
              {item.title}
            </Link>
          ) : (
            <span className={classes.title}>{item.title}</span>
          )}
          {item.role && (
            <span className={item.role === EVENT_ROLE.Served ? `${classes.tag} ${classes.served}` : classes.tag}>
              {eventRoleLabel(item.role)}
            </span>
          )}
        </div>
        <p className={classes.when}>{when(item)}</p>
        {item.description && <p className={classes.description}>{item.description}</p>}
      </div>
    </li>
  )
}

// Histórico completo do membro (eventos e fatos isolados), 20 por vez conforme a página rola.
export function HistorySection({
  memberId,
  firstName,
  initial,
  initialHasMore,
}: {
  memberId: number
  firstName: string
  initial: HistoryItem[]
  initialHasMore: boolean
}) {
  const [open, setOpen] = useState(false)
  const fetchPage = useCallback(
    (last: HistoryItem | null) =>
      loadMemberHistory(memberId, last ? { date: last.date, time: last.time, id: last.id } : undefined),
    [memberId],
  )
  const { items, hasMore, failed, retry, sentinel } = useInfiniteList({
    initial,
    initialHasMore,
    fetchPage,
    errorMessage: 'Não foi possível carregar mais do histórico.',
  })

  return (
    <section className={panel.section} aria-labelledby="h-historico">
      <div className={`${panel.sectionHead} ${classes.head}`}>
        <h2 id="h-historico">Histórico</h2>
        <Button
          variant="default"
          size="sm"
          leftSection={<IconPlus size={18} stroke={1.75} />}
          onClick={() => setOpen(true)}
        >
          Registrar acontecimento
        </Button>
      </div>
      <p className={panel.sectionHint}>Eventos e acontecimentos, do mais recente para o mais antigo.</p>
      {items.length === 0 ? (
        <p className={panel.empty}>Nenhum acontecimento registrado para {firstName} ainda.</p>
      ) : (
        <ul className={classes.list}>
          {items.map((item) => (
            <Item key={item.id} item={item} />
          ))}
        </ul>
      )}
      {hasMore && (
        <div ref={sentinel} className={classes.more}>
          {failed ? (
            <Button variant="subtle" onClick={retry}>
              Tentar de novo
            </Button>
          ) : (
            <Loader size="sm" aria-label="Carregando mais do histórico" />
          )}
        </div>
      )}
      <OccurrenceModal opened={open} memberId={memberId} onClose={() => setOpen(false)} />
    </section>
  )
}
