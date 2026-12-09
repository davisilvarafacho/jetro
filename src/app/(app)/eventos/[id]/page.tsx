import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Title } from '@mantine/core'
import { IconArrowLeft, IconConfetti, IconHeartHandshake, IconUsers } from '@tabler/icons-react'
import { PersonPill } from '@/components/person'
import { formatDateOnly } from '@/lib/date-only'
import { getEventPanel } from '@/lib/events'
import { fullName } from '@/lib/person-name'
import panel from '../../membros/[id]/member-panel.module.css'
import { EditEventButton } from './edit-event-button'
import classes from './event-panel.module.css'

const people = (n: number) => (n === 1 ? 'pessoa' : 'pessoas')

function Stat({ title, icon, value, children }: { title: string; icon: ReactNode; value: number; children: ReactNode }) {
  return (
    <li className={panel.stat}>
      <div className={panel.statTop}>
        <span className={panel.kind}>{icon}</span>
        {title}
      </div>
      <p className={value ? panel.statNumber : `${panel.statNumber} ${panel.zero}`}>
        {value}
        <small>{people(value)}</small>
      </p>
      <div className={panel.statFoot}>{children}</div>
    </li>
  )
}

// Painel do evento: os números saem da tabela de acontecimentos (quem serviu também participou).
export default async function EventPanelPage({ params }: PageProps<'/eventos/[id]'>) {
  const { id: rawId } = await params
  const id = /^\d+$/.test(rawId) ? Number(rawId) : NaN
  if (!Number.isSafeInteger(id)) notFound()
  const data = await getEventPanel(id)
  if (!data) notFound()

  const { event, attended, served, servers } = data
  const onlyAttended = attended - served

  return (
    <>
      <Link href="/eventos" className={panel.back}>
        <IconArrowLeft size={18} stroke={1.75} />
        <span>
          <span className={panel.srOnly}>Voltar para </span>Eventos
        </span>
      </Link>

      <header>
        <div className={panel.head}>
          <div className={panel.who}>
            <span className={classes.mark} aria-hidden="true">
              <IconConfetti size={34} stroke={1.75} />
            </span>
            <div>
              <Title order={1} className={panel.title}>
                {event.title}
              </Title>
              <p className={panel.cpf}>
                {formatDateOnly(event.date)} às {event.time}
              </p>
            </div>
          </div>
          <EditEventButton event={event} />
        </div>
        {event.description && <p className={classes.description}>{event.description}</p>}
      </header>

      <section aria-label={`Indicadores de ${event.title}`}>
        <ul className={`${panel.stats} ${classes.stats}`}>
          <Stat title="Participaram" icon={<IconUsers size={19} stroke={1.75} />} value={attended}>
            <span className={onlyAttended ? panel.chip : `${panel.chip} ${panel.muted}`}>
              Só participaram {onlyAttended}
            </span>
          </Stat>
          <Stat title="Serviram" icon={<IconHeartHandshake size={19} stroke={1.75} />} value={served}>
            <span className={served ? `${panel.chip} ${panel.chipLead}` : `${panel.chip} ${panel.muted}`}>
              {attended ? `${Math.round((served / attended) * 100)}% dos presentes` : 'Sem presentes'}
            </span>
          </Stat>
        </ul>
      </section>

      <section className={panel.section} aria-labelledby="h-serviram">
        <div className={panel.sectionHead}>
          <h2 id="h-serviram">Quem serviu</h2>
          {served ? <span className={panel.count}>{served}</span> : null}
        </div>
        {served ? (
          <div className={panel.pills}>
            {servers.map((p) => (
              <PersonPill key={p.id} name={fullName(p)} href={`/membros/${p.id}`} />
            ))}
          </div>
        ) : (
          <p className={panel.empty}>Ninguém serviu neste evento.</p>
        )}
      </section>
    </>
  )
}
