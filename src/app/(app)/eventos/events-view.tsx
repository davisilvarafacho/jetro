'use client'

import { useCallback, useState } from 'react'
import Link from 'next/link'
import { ActionIcon, Button, Loader, Table, Title, VisuallyHidden } from '@mantine/core'
import { IconConfetti, IconLayoutDashboard, IconPencil, IconPlus } from '@tabler/icons-react'
import { ListSearch } from '@/components/list-search'
import { formatDateOnly } from '@/lib/date-only'
import type { EventRow } from '@/lib/events'
import { useInfiniteList } from '@/lib/use-infinite-list'
import { useUrlSearch } from '@/lib/use-url-search'
import { loadEvents } from '../lookups'
import { DeleteEvent } from './delete-event'
import { EventDrawer } from './event-drawer'
import classes from './events.module.css'

type Drawer = { open: boolean; event: EventRow | null }

export function EventsView({
  initial,
  initialHasMore,
  q,
  total,
}: {
  initial: EventRow[]
  initialHasMore: boolean
  q: string
  total: number
}) {
  const { query, setQuery, navigating } = useUrlSearch(q)
  const [drawer, setDrawer] = useState<Drawer>({ open: false, event: null })

  // Rolagem infinita: o próximo lote vem do servidor, 25 por vez, a partir do ID do último evento.
  const fetchPage = useCallback(
    (last: EventRow | null) => loadEvents(q, last ? { id: last.id } : undefined),
    [q],
  )
  const { items, hasMore, failed, retry, sentinel } = useInfiniteList({
    initial,
    initialHasMore,
    fetchPage,
    errorMessage: 'Não foi possível carregar mais eventos.',
  })

  const subtitle =
    total === 0 ? 'Nenhum evento cadastrado ainda' : `${total} ${total === 1 ? 'evento' : 'eventos'}`

  return (
    <>
      <header className={classes.head}>
        <div>
          <Title order={1} className={classes.title}>
            Eventos
          </Title>
          <p className={classes.subtitle}>{subtitle}</p>
        </div>
        <Button
          leftSection={<IconPlus size={20} stroke={1.75} />}
          onClick={() => setDrawer({ open: true, event: null })}
        >
          Novo evento
        </Button>
      </header>

      <ListSearch
        placeholder="Buscar evento por título"
        label="Buscar evento"
        value={query}
        onChange={setQuery}
      />

      <div className={navigating ? `${classes.card} ${classes.pending}` : classes.card}>
        {items.length === 0 ? (
          <p className={classes.empty}>
            {total === 0 ? 'Nenhum evento cadastrado ainda.' : 'Nenhum evento encontrado.'}
          </p>
        ) : (
          <Table className={classes.table} verticalSpacing={0} horizontalSpacing={0}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Data</Table.Th>
                <Table.Th>Hora</Table.Th>
                <Table.Th>Evento</Table.Th>
                <Table.Th>Presentes</Table.Th>
                <Table.Th>
                  <VisuallyHidden>Ações</VisuallyHidden>
                </Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {items.map((e) => (
                <Table.Tr key={e.id} className={classes.row}>
                  <Table.Td className={classes.date}>{formatDateOnly(e.date)}</Table.Td>
                  <Table.Td className={classes.date}>{e.time}</Table.Td>
                  <Table.Td>
                    <div className={classes.who}>
                      <span className={classes.icon} aria-hidden="true">
                        <IconConfetti size={20} stroke={1.75} />
                      </span>
                      <span className={classes.name}>{e.title}</span>
                    </div>
                  </Table.Td>
                  <Table.Td className={classes.count}>{e.present}</Table.Td>
                  <Table.Td className={classes.actions}>
                    <ActionIcon
                      component={Link}
                      href={`/eventos/${e.id}`}
                      variant="subtle"
                      className={classes.actionIcon}
                      aria-label={`Ver painel de ${e.title}`}
                      title="Painel"
                    >
                      <IconLayoutDashboard size={18} stroke={1.75} />
                    </ActionIcon>
                    <ActionIcon
                      variant="subtle"
                      className={classes.actionIcon}
                      aria-label={`Editar ${e.title}`}
                      title="Editar"
                      onClick={() => setDrawer({ open: true, event: e })}
                    >
                      <IconPencil size={18} stroke={1.75} />
                    </ActionIcon>
                    <DeleteEvent
                      id={e.id}
                      title={e.title}
                      iconClassName={`${classes.actionIcon} ${classes.actionDanger}`}
                      disabled={e.started}
                    />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
        {hasMore && (
          <div ref={sentinel} className={classes.more}>
            {failed ? (
              <Button variant="subtle" onClick={retry}>
                Tentar de novo
              </Button>
            ) : (
              <Loader size="sm" aria-label="Carregando mais eventos" />
            )}
          </div>
        )}
      </div>

      <EventDrawer
        opened={drawer.open}
        event={drawer.event}
        onClose={() => setDrawer((d) => ({ ...d, open: false }))}
      />
    </>
  )
}
