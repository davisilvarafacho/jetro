'use client'

import { useCallback, useMemo, type Dispatch, type SetStateAction } from 'react'
import { ActionIcon, Button, Loader, Select } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import { PersonPill } from '@/components/person'
import { RemoteSelect } from '@/components/remote-select'
import type { EventCallRow } from '@/lib/events'
import type { PersonOption, PersonRef } from '@/lib/members'
import { EVENT_ROLE, eventRoleLabel, isEventRole, type EventRole } from '@/lib/occurrence-kinds'
import { fullName, personDetail } from '@/lib/person-name'
import { useInfiniteList } from '@/lib/use-infinite-list'
import { loadEventCall, searchMembers } from '../lookups'
import classes from '@/components/group-members-field.module.css'
import own from './event-call-field.module.css'

// A chamada é paginada: o formulário nunca tem todos os presentes na mão. Por isso guarda só o
// que o usuário mudou (adicionou, trocou de papel, removeu) e envia isso no campo `callChanges`.
export type EventCallDraft = {
  // Adições e trocas de papel. Quem não estava na chamada entra com a pessoa inteira (para exibir).
  set: { person: PersonRef; role: EventRole }[]
  remove: number[]
}
export const EMPTY_CALL_DRAFT: EventCallDraft = { set: [], remove: [] }

const ROLE_OPTIONS = [EVENT_ROLE.Attended, EVENT_ROLE.Served].map((role) => ({
  value: String(role),
  label: eventRoleLabel(role),
}))

const NO_ROWS: EventCallRow[] = []
const personValue = (p: PersonRef) => String(p.id)
const personLabel = (p: PersonRef) => fullName(p)
const cursorOf = (p: PersonRef) => ({ firstName: p.firstName, lastName: p.lastName, id: p.id })

type Props = {
  // Null enquanto o evento ainda não existe: não há chamada para carregar.
  eventId: number | null
  draft: EventCallDraft
  onChange: Dispatch<SetStateAction<EventCallDraft>>
}

type Row = { person: PersonRef; role: EventRole; added: boolean }

export function EventCallField({ eventId, draft, onChange }: Props) {
  const fetchPage = useCallback(
    (last: EventCallRow | null) =>
      loadEventCall(eventId as number, last ? cursorOf(last.member) : undefined),
    [eventId],
  )
  const { items, hasMore, loading, failed, retry, sentinel } = useInfiniteList({
    initial: eventId === null ? NO_ROWS : null,
    initialHasMore: false,
    fetchPage,
    errorMessage: 'Não foi possível carregar mais pessoas da chamada.',
  })

  const rows = useMemo<Row[]>(() => {
    const loaded = new Set(items.map((r) => r.member.id))
    const removed = new Set(draft.remove)
    const roleSet = new Map(draft.set.map((s) => [s.person.id, s.role]))
    const added = draft.set
      .filter((s) => !loaded.has(s.person.id))
      .map((s) => ({ person: s.person, role: s.role, added: true }))
    const existing = items
      .filter((r) => !removed.has(r.member.id))
      .map((r) => ({ person: r.member, role: roleSet.get(r.member.id) ?? r.role, added: false }))
    return [...added, ...existing]
  }, [items, draft])

  const fetchCandidates = useCallback(
    (q: string, last: PersonRef | null) =>
      searchMembers({
        q,
        after: last ? cursorOf(last) : undefined,
        // Quem acabou de ser adicionado já aparece no formulário; quem já está na chamada vem
        // marcado pelo servidor.
        excludeIds: draft.set.map((s) => s.person.id),
        linkedTo: eventId ? { kind: 'event', id: eventId } : undefined,
      }),
    [eventId, draft.set],
  )

  function changeRole(row: Row, role: EventRole) {
    onChange((d) => {
      const set = d.set.some((s) => s.person.id === row.person.id)
        ? d.set.map((s) => (s.person.id === row.person.id ? { ...s, role } : s))
        : [...d.set, { person: row.person, role }]
      return { ...d, set }
    })
  }

  function remove(row: Row) {
    const set = draft.set.filter((s) => s.person.id !== row.person.id)
    // Quem acabou de ser adicionado só deixa de ser adicionado; quem já estava é removido.
    onChange({ set, remove: row.added ? draft.remove : [...draft.remove, row.person.id] })
  }

  // Quem já está na chamada não pode ser adicionado de novo, a não ser que tenha sido removido
  // neste rascunho: aí escolher a pessoa desfaz a remoção.
  const isLinked = (p: PersonOption) => p.linked && !draft.remove.includes(p.id)

  const payload = {
    set: draft.set.map((s) => ({ memberId: s.person.id, role: s.role })),
    remove: draft.remove,
  }
  const empty = rows.length === 0 && !hasMore && !loading

  return (
    <div className={classes.field}>
      <RemoteSelect
        label="Chamada"
        description="Quem serviu também conta como participante."
        placeholder="Busque pelo nome ou CPF"
        nothingFoundMessage="Nenhum membro encontrado"
        fetchPage={fetchCandidates}
        getValue={personValue}
        getLabel={personLabel}
        getDescription={(p) => personDetail(p, isLinked(p) ? 'já na chamada' : undefined)}
        isDisabled={isLinked}
        value={null}
        onChange={(person) => {
          if (!person) return
          if (draft.remove.includes(person.id)) {
            onChange({ ...draft, remove: draft.remove.filter((id) => id !== person.id) })
          } else {
            onChange({ ...draft, set: [...draft.set, { person, role: EVENT_ROLE.Attended }] })
          }
        }}
        clearOnSelect
      />
      {rows.length > 0 && (
        <ul className={classes.list}>
          {rows.map((row) => {
            const name = fullName(row.person)
            return (
              <li key={row.person.id} className={classes.row}>
                <PersonPill name={name} />
                <Select
                  className={own.role}
                  aria-label={`Papel de ${name}`}
                  data={ROLE_OPTIONS}
                  value={String(row.role)}
                  allowDeselect={false}
                  onChange={(role) => {
                    const next = Number(role)
                    if (isEventRole(next)) changeRole(row, next)
                  }}
                />
                <ActionIcon
                  variant="subtle"
                  className={classes.remove}
                  aria-label={`Remover ${name}`}
                  title="Remover"
                  onClick={() => remove(row)}
                >
                  <IconX size={18} stroke={1.75} />
                </ActionIcon>
              </li>
            )
          })}
        </ul>
      )}
      {empty && <p className={classes.empty}>Ninguém registrado neste evento ainda.</p>}
      {hasMore && (
        <div ref={sentinel} className={classes.more}>
          {failed ? (
            <Button variant="subtle" onClick={retry}>
              Tentar de novo
            </Button>
          ) : (
            <Loader size="sm" aria-label="Carregando mais pessoas da chamada" />
          )}
        </div>
      )}
      <input type="hidden" name="callChanges" value={JSON.stringify(payload)} />
    </div>
  )
}
