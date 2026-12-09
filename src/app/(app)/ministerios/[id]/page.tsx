import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Title } from '@mantine/core'
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconHeart,
  IconHeartHandshake,
  IconUsers,
  IconUsersGroup,
} from '@tabler/icons-react'
import { PersonPill } from '@/components/person'
import { getMinistryPanel, type MinistryPanelPerson } from '@/lib/groups'
import { getLoadLimits } from '@/lib/parameters'
import { loadLevel } from '@/lib/service-load'
import { fullName } from '@/lib/person-name'
import panel from '../../membros/[id]/member-panel.module.css'
import { EditMinistryButton } from './edit-ministry-button'
import classes from './ministry-panel.module.css'
import { PeopleViews } from './people-views'

const people = (n: number) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`
const share = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0)
// Nomes no aviso de sobrecarga; o resto vira "+N".
const OVERLOAD_PREVIEW = 8

function Stat({ title, icon, value, unit, children }: {
  title: string
  icon: ReactNode
  value: number
  unit?: string
  children: ReactNode
}) {
  return (
    <li className={panel.stat}>
      <div className={panel.statTop}>
        <span className={panel.kind}>{icon}</span>
        {title}
      </div>
      <p className={value ? panel.statNumber : `${panel.statNumber} ${panel.zero}`}>
        {value}
        {unit && <small>{unit}</small>}
      </p>
      <div className={panel.statFoot}>{children}</div>
    </li>
  )
}

function Chip({ on, tone, children }: { on: boolean; tone?: string; children: ReactNode }) {
  return <span className={on ? `${panel.chip} ${tone ?? ''}` : `${panel.chip} ${panel.muted}`}>{children}</span>
}

export default async function MinistryPanelPage({ params }: PageProps<'/ministerios/[id]'>) {
  const { id: rawId } = await params
  const id = /^\d+$/.test(rawId) ? Number(rawId) : NaN
  if (!Number.isSafeInteger(id)) notFound()
  const [data, limits] = await Promise.all([getMinistryPanel(id), getLoadLimits()])
  if (!data) notFound()

  const { ministry } = data
  const all = data.people
  const total = all.length
  const serves = all.filter((p) => p.role === 'serve').length
  const attends = all.filter((p) => p.role === 'attend').length
  const byName = (a: MinistryPanelPerson, b: MinistryPanelPerson) => fullName(a).localeCompare(fullName(b), 'pt-BR')

  // Sobrecarga vale para todos do ministério: quem só frequenta aqui pode estar servindo demais fora.
  const overloaded = all.filter((p) => loadLevel(p.load, limits) !== 'meta').sort((a, b) => b.load - a.load || byName(a, b))
  const danger = overloaded.filter((p) => loadLevel(p.load, limits) === 'perigo').length
  const roleOrder = { lead: 0, serve: 1, attend: 2 }
  const team = all
    .filter((p) => p.role !== 'attend')
    .sort((a, b) => roleOrder[a.role] - roleOrder[b.role] || byName(a, b))
  const noCell = all.filter((p) => !p.hasCell).length
  const noParca = all.filter((p) => !p.hasParca).length
  // Quem não tem nem célula nem parça vem primeiro.
  const gaps = (p: MinistryPanelPerson) => Number(!p.hasCell) + Number(!p.hasParca)
  const participants = all
    .filter((p) => p.role === 'attend')
    .sort((a, b) => gaps(b) - gaps(a) || byName(a, b))

  return (
    <>
      <Link href="/ministerios" className={panel.back}>
        <IconArrowLeft size={18} stroke={1.75} />
        <span>
          <span className={panel.srOnly}>Voltar para </span>Ministérios
        </span>
      </Link>

      <header>
        <div className={panel.head}>
          <div className={panel.who}>
            <span className={classes.mark} aria-hidden="true">
              <IconHeart size={34} stroke={1.75} />
            </span>
            <div>
              <Title order={1} className={panel.title}>
                {ministry.name}
              </Title>
              <p className={panel.cpf}>Ministério · {people(total)}</p>
            </div>
          </div>
          <EditMinistryButton ministry={ministry} />
        </div>
        <dl className={panel.care}>
          <dt>Líder</dt>
          <dd>
            <PersonPill name={fullName(ministry.leader)} href={`/membros/${ministry.leader.id}`} />
          </dd>
        </dl>
      </header>

      {overloaded.length > 0 && (
        <div role="status" className={`${panel.load} ${danger ? panel.loadDanger : ''}`}>
          <span className={panel.loadIcon}>
            <IconAlertTriangle size={22} stroke={1.75} />
          </span>
          <div>
            <p className={panel.loadTitle}>
              {overloaded.length === 1
                ? '1 pessoa deste ministério está sobrecarregada'
                : `${overloaded.length} pessoas deste ministério estão sobrecarregadas`}
            </p>
            <p className={panel.loadText}>
              Lideram ou servem em mais de {limits.goal} grupos, entre ministérios e células. Vale conversar antes de
              pedir mais.
            </p>
            <div className={classes.loadPeople}>
              {overloaded.slice(0, OVERLOAD_PREVIEW).map((p) => (
                <PersonPill key={p.id} name={fullName(p)} href={`/membros/${p.id}`} />
              ))}
              {overloaded.length > OVERLOAD_PREVIEW && (
                <span className={panel.more}>+{overloaded.length - OVERLOAD_PREVIEW}</span>
              )}
            </div>
          </div>
        </div>
      )}

      <section aria-label={`Indicadores de ${ministry.name}`}>
        <ul className={`${panel.stats} ${classes.stats}`}>
          <Stat title="Pessoas" icon={<IconUsers size={19} stroke={1.75} />} value={total}>
            <Chip on={serves > 0} tone={panel.chipLead}>
              Servem {serves}
            </Chip>
            <Chip on={attends > 0}>Frequentam {attends}</Chip>
          </Stat>
          <Stat
            title="Sobrecarregadas"
            icon={<IconAlertTriangle size={19} stroke={1.75} />}
            value={overloaded.length}
            unit={overloaded.length === 1 ? 'pessoa' : 'pessoas'}
          >
            {overloaded.length ? (
              <>
                <Chip on={overloaded.length - danger > 0} tone={classes.aviso}>
                  Aviso {overloaded.length - danger}
                </Chip>
                <Chip on={danger > 0} tone={classes.perigo}>
                  Perigo {danger}
                </Chip>
              </>
            ) : (
              <Chip on tone={panel.chipLead}>
                Todos na meta
              </Chip>
            )}
          </Stat>
          <Stat
            title="Sem célula"
            icon={<IconUsersGroup size={19} stroke={1.75} />}
            value={noCell}
            unit={noCell === 1 ? 'pessoa' : 'pessoas'}
          >
            <Chip on={false}>{share(noCell, total)}% do ministério</Chip>
          </Stat>
          <Stat
            title="Sem parça"
            icon={<IconHeartHandshake size={19} stroke={1.75} />}
            value={noParca}
            unit={noParca === 1 ? 'pessoa' : 'pessoas'}
          >
            <Chip on={false}>{share(noParca, total)}% do ministério</Chip>
          </Stat>
        </ul>
      </section>

      <PeopleViews ministryId={ministry.id} participants={participants} team={team} limits={limits} />
    </>
  )
}
