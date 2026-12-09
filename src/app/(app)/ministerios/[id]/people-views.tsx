'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { Loader, Tabs, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconSearch } from '@tabler/icons-react'
import { Initials } from '@/components/person'
import type { MinistryPanelPerson } from '@/lib/groups'
import { loadLevel, type LoadLevel, type LoadLimits } from '@/lib/service-load'
import { fullName } from '@/lib/person-name'
import { searchMinistryPeople } from '../../lookups'
import panel from '../../membros/[id]/member-panel.module.css'
import classes from './ministry-panel.module.css'

const ROLE = { lead: 'Lidera', serve: 'Serve', attend: 'Frequenta' }
const LEVELS: { key: LoadLevel; label: string }[] = [
  { key: 'meta', label: 'Na meta' },
  { key: 'aviso', label: 'Aviso' },
  { key: 'perigo', label: 'Perigo' },
]
const LEVEL_LABEL = Object.fromEntries(LEVELS.map((l) => [l.key, l.label])) as Record<LoadLevel, string>
// Ministérios passam de 300 pessoas: as listas desenham 25 linhas por vez, conforme a rolagem.
const STEP = 25

const groups = (n: number) => `${n} ${n === 1 ? 'grupo' : 'grupos'}`

function PersonRow({ person, children }: { person: MinistryPanelPerson; children: ReactNode }) {
  const name = fullName(person)
  return (
    <li className={panel.row}>
      <Initials name={name} />
      <span className={panel.rowName}>
        <Link href={`/membros/${person.id}`} className={classes.name}>
          {name}
        </Link>
        <span className={panel.rowDetail}>{ROLE[person.role]}</span>
      </span>
      <span className={classes.tags}>{children}</span>
    </li>
  )
}

// Caixa de altura fixa com rolagem própria. Todos já estão no cliente; a rolagem infinita só
// desenha mais linhas quando o fim da lista se aproxima. Trocar a `key` volta ao topo.
function ScrollList({
  people,
  empty,
  label,
  children,
}: {
  people: MinistryPanelPerson[]
  empty: string
  label: string
  children: (p: MinistryPanelPerson) => ReactNode
}) {
  const [visible, setVisible] = useState(STEP)
  const box = useRef<HTMLDivElement>(null)
  const sentinel = useRef<HTMLLIElement>(null)
  const hasMore = visible < people.length

  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setVisible((v) => v + STEP)
      },
      { root: box.current, rootMargin: '240px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, visible])

  return (
    <div ref={box} className={classes.scroll} tabIndex={0} role="region" aria-label={label}>
      {people.length ? (
        <ul className={classes.list}>
          {people.slice(0, visible).map((p) => (
            <PersonRow key={p.id} person={p}>
              {children(p)}
            </PersonRow>
          ))}
          {hasMore && (
            <li ref={sentinel} className={classes.sentinel}>
              <Loader size="sm" aria-label="Carregando mais pessoas" />
            </li>
          )}
        </ul>
      ) : (
        <p className={classes.scrollEmpty}>{empty}</p>
      )}
    </div>
  )
}

export function PeopleViews({
  ministryId,
  participants,
  team,
  limits,
}: {
  ministryId: number
  participants: MinistryPanelPerson[]
  team: MinistryPanelPerson[]
  limits: LoadLimits
}) {
  const [query, setQuery] = useState('')
  // Ids que casaram com a última busca respondida pelo servidor (o CPF não vem para a tela).
  const [match, setMatch] = useState<{ q: string; ids: Set<number> } | null>(null)
  const [levels, setLevels] = useState<LoadLevel[]>([])
  const q = query.trim()

  useEffect(() => {
    if (!q) return
    let current = true
    const timer = setTimeout(() => {
      searchMinistryPeople(ministryId, q)
        .then((ids) => {
          if (current) setMatch({ q, ids: new Set(ids) })
        })
        .catch(() => {
          if (current) notifications.show({ message: 'Não foi possível buscar.', color: 'red' })
        })
    }, 250)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [q, ministryId])

  // Enquanto a resposta não chega, vale o resultado da busca anterior.
  const active = q ? match : null
  const searching = q !== '' && match?.q !== q
  const shownParticipants = useMemo(
    () => (active ? participants.filter((p) => active.ids.has(p.id)) : participants),
    [active, participants],
  )
  const foundTeam = useMemo(() => (active ? team.filter((p) => active.ids.has(p.id)) : team), [active, team])
  const shownTeam = useMemo(
    () => (levels.length ? foundTeam.filter((p) => levels.includes(loadLevel(p.load, limits))) : foundTeam),
    [foundTeam, levels, limits],
  )
  const count = (key: LoadLevel) => foundTeam.filter((p) => loadLevel(p.load, limits) === key).length
  const toggle = (key: LoadLevel) =>
    setLevels((ls) => (ls.includes(key) ? ls.filter((l) => l !== key) : [...ls, key]))
  const searchKey = active?.q ?? ''
  const noMatch = active ? `Ninguém encontrado para “${active.q}”.` : null

  return (
    <Tabs defaultValue="participantes" variant="unstyled" className={classes.views}>
      <div className={classes.viewsHead}>
        <Tabs.List className={classes.tabs} aria-label="Visões do ministério">
          <Tabs.Tab value="participantes" className={classes.tab}>
            Participantes <span className={classes.tabCount}>{shownParticipants.length}</span>
          </Tabs.Tab>
          <Tabs.Tab value="equipe" className={classes.tab}>
            Equipe <span className={classes.tabCount}>{foundTeam.length}</span>
          </Tabs.Tab>
        </Tabs.List>
        <TextInput
          className={classes.search}
          type="search"
          radius="xl"
          placeholder="Buscar por nome ou CPF"
          aria-label="Buscar pessoa do ministério por nome ou CPF"
          maxLength={100}
          leftSection={<IconSearch size={20} stroke={1.75} />}
          rightSection={searching ? <Loader size={18} aria-label="Buscando" /> : null}
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
        />
      </div>

      <Tabs.Panel value="participantes" className={classes.panelBody}>
        <div className={classes.toolbar}>
          <p className={classes.hint}>Quem frequenta o ministério. Quem ainda não tem célula ou parça aparece primeiro.</p>
        </div>
        <ScrollList
          key={searchKey}
          people={shownParticipants}
          label="Lista de participantes"
          empty={noMatch ?? 'Ninguém frequenta este ministério ainda.'}
        >
          {(p) => (
            <>
              {!p.hasCell && <span className={classes.tag}>Sem célula</span>}
              {!p.hasParca && <span className={classes.tag}>Sem parça</span>}
            </>
          )}
        </ScrollList>
      </Tabs.Panel>

      <Tabs.Panel value="equipe" className={classes.panelBody}>
        <div className={classes.toolbar}>
          <p className={classes.hint}>Quantos grupos cada um lidera ou serve no total. A meta é até {limits.goal}.</p>
          <div className={classes.filters} role="group" aria-label="Filtrar equipe por carga">
            {LEVELS.map((l) => (
              <button
                key={l.key}
                type="button"
                aria-pressed={levels.includes(l.key)}
                className={`${classes.filter} ${classes[l.key]}`}
                onClick={() => toggle(l.key)}
              >
                <i className={classes.dot} aria-hidden="true" />
                {l.label}
                <span className={classes.filterCount}>{count(l.key)}</span>
              </button>
            ))}
          </div>
        </div>
        <ScrollList
          key={`${searchKey}|${levels.join()}`}
          people={shownTeam}
          label="Lista da equipe"
          empty={(!foundTeam.length && noMatch) || 'Ninguém da equipe neste nível de carga.'}
        >
          {(p) => {
            const level = loadLevel(p.load, limits)
            return (
              <>
                <span className={panel.num}>{groups(p.load)}</span>
                <span className={`${classes.tag} ${classes[level]}`}>{LEVEL_LABEL[level]}</span>
              </>
            )
          }}
        </ScrollList>
      </Tabs.Panel>
    </Tabs>
  )
}
