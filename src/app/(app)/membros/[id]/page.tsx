import type { ReactNode } from 'react'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Button, Title } from '@mantine/core'
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconExternalLink,
  IconHeart,
  IconHeartHandshake,
  IconUsers,
  IconUsersGroup,
} from '@tabler/icons-react'
import { Initials, PersonPill } from '@/components/person'
import { formatCpf } from '@/lib/cpf'
import { GROUP_ROLE } from '@/lib/group-roles'
import { listMemberHistoryPage } from '@/lib/history'
import { getMemberPanel, type PanelGroup, type PanelParticipation } from '@/lib/members'
import { getLoadLimits } from '@/lib/parameters'
import { loadLevel } from '@/lib/service-load'
import { fullName } from '@/lib/person-name'
import { EditMemberButton } from './edit-member-button'
import { HistorySection } from './history-section'
import classes from './member-panel.module.css'

const people = (n: number) => `${n} ${n === 1 ? 'pessoa' : 'pessoas'}`

type Participation = PanelParticipation

// Liderar, servir (papel 2, o antigo "sublíder") e frequentar (papel 3).
const TERMS = {
  lead: { title: 'Lidera', hint: 'Lidera o ministério' },
  serve: { title: 'Serve', hint: 'Participa das responsabilidades ministeriais' },
  attend: { title: 'Frequenta', hint: 'Usufrui do ministério' },
}

function Section({
  id,
  title,
  hint,
  count,
  children,
}: {
  id: string
  title: string
  hint?: string
  count?: number
  children: ReactNode
}) {
  return (
    <section className={classes.section} aria-labelledby={id}>
      <div className={classes.sectionHead}>
        <h2 id={id}>{title}</h2>
        {count ? <span className={classes.count}>{count}</span> : null}
      </div>
      {hint && <p className={classes.sectionHint}>{hint}</p>}
      {children}
    </section>
  )
}

function Stat({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <li className={classes.stat}>
      <div className={classes.statTop}>
        <span className={classes.kind}>{icon}</span>
        {title}
      </div>
      {children}
    </li>
  )
}

function BigNumber({ value, unit }: { value: number; unit?: string }) {
  return (
    <p className={value ? classes.statNumber : `${classes.statNumber} ${classes.zero}`}>
      {value}
      {unit && <small>{unit}</small>}
    </p>
  )
}

function GroupStat({
  title,
  icon,
  led,
  serves,
  attends,
}: {
  title: string
  icon: ReactNode
  led: number
  serves: number
  attends: number
}) {
  return (
    <Stat title={title} icon={icon}>
      <BigNumber value={led + serves + attends} />
      <div className={classes.statFoot}>
        <span className={led ? `${classes.chip} ${classes.chipLead}` : `${classes.chip} ${classes.muted}`}>
          {TERMS.lead.title} {led}
        </span>
        <span className={serves ? classes.chip : `${classes.chip} ${classes.muted}`}>
          {TERMS.serve.title} {serves}
        </span>
        <span className={attends ? classes.chip : `${classes.chip} ${classes.muted}`}>
          {TERMS.attend.title} {attends}
        </span>
      </div>
    </Stat>
  )
}

type Group = { kind: 'ministry' | 'cell'; id: number; name: string }

function GroupList<T extends Group>({
  groups,
  aside,
  detail,
}: {
  groups: T[]
  aside?: (g: T) => ReactNode
  detail?: (g: T) => ReactNode
}) {
  const column = (title: string, kind: 'ministry' | 'cell') => {
    const items = groups.filter((g) => g.kind === kind)
    if (!items.length) return null
    return (
      <div className={classes.column}>
        <h3>{title}</h3>
        <ul>
          {items.map((g) => (
            <li key={g.id} className={classes.row}>
              <span className={classes.kind}>
                {g.kind === 'ministry' ? <IconHeart size={19} stroke={1.75} /> : <IconUsersGroup size={19} stroke={1.75} />}
              </span>
              <span className={classes.rowName}>
                <span className={classes.srOnly}>{g.kind === 'ministry' ? 'Ministério' : 'Célula'}: </span>
                {g.name}
                {detail && <span className={classes.rowDetail}>{detail(g)}</span>}
              </span>
              {aside && <span className={classes.rowAside}>{aside(g)}</span>}
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <div className={classes.list}>
      {column('Ministérios', 'ministry')}
      {column('Células', 'cell')}
    </div>
  )
}

export default async function MemberPanelPage({ params }: PageProps<'/membros/[id]'>) {
  const { id: rawId } = await params
  const id = /^\d+$/.test(rawId) ? Number(rawId) : NaN
  if (!Number.isSafeInteger(id)) notFound()
  const [panel, history, limits] = await Promise.all([getMemberPanel(id), listMemberHistoryPage(id), getLoadLimits()])
  if (!panel) notFound()

  const { member, leads, peopleLed, parcaOf } = panel
  const name = fullName(member)
  const serves = panel.participates.filter((g) => g.role === GROUP_ROLE.SubLeader)
  const attends = panel.participates.filter((g) => g.role === GROUP_ROLE.Member)
  const count = (items: { kind: string }[], kind: string) => items.filter((g) => g.kind === kind).length
  const roles = [
    { label: TERMS.lead.title, value: leads.length, tone: classes.toneLeader },
    { label: TERMS.serve.title, value: serves.length, tone: classes.toneSub },
    { label: TERMS.attend.title, value: attends.length, tone: classes.toneMember },
  ]
  const links = leads.length + serves.length + attends.length
  const serviceLoad = leads.length + serves.length
  const level = loadLevel(serviceLoad, limits)
  const leaderDetail = (g: Participation) => (
    <>
      Líder
      <PersonPill name={fullName(g.leader)} href={`/membros/${g.leader.id}`} />
    </>
  )
  const hiddenParca = parcaOf.total - parcaOf.preview.length

  return (
    <>
      <Link href="/membros" className={classes.back}>
        <IconArrowLeft size={18} stroke={1.75} />
        <span>
          <span className={classes.srOnly}>Voltar para </span>Membros
        </span>
      </Link>

      <header>
        <div className={classes.head}>
          <div className={classes.who}>
            <Initials name={name} size={72} />
            <div>
              <Title order={1} className={classes.title}>
                {name}
              </Title>
              <p className={classes.cpf}>
                CPF <span className={classes.num}>{formatCpf(member.cpf)}</span>
              </p>
            </div>
          </div>
          <div className={classes.headActions}>
            {member.inChurchId ? (
              <Button
                component="a"
                href={`https://admin.inchurch.com.br/pessoas/membros/detalhe/${member.inChurchId}`}
                target="_blank"
                rel="noopener noreferrer"
                leftSection={<IconExternalLink size={20} stroke={1.75} />}
              >
                Abrir na inChurch
              </Button>
            ) : (
              <div className={classes.inChurchAction}>
                <Button
                  disabled
                  aria-describedby="inchurch-link-hint"
                  leftSection={<IconExternalLink size={20} stroke={1.75} />}
                >
                  Abrir na inChurch
                </Button>
                <p id="inchurch-link-hint" className={classes.inChurchHint}>
                  Informe o ID no formulário do membro para ativar este atalho.
                </p>
              </div>
            )}
            <EditMemberButton member={member} />
          </div>
        </div>
        <dl className={classes.care}>
          <dt>Parça</dt>
          <dd>
            {member.parca ? (
              <PersonPill name={fullName(member.parca)} href={`/membros/${member.parca.id}`} />
            ) : (
              <>
                <span className={classes.dash} aria-hidden="true">
                  —
                </span>
                <span className={classes.srOnly}>Sem parça</span>
              </>
            )}
          </dd>
        </dl>
      </header>

      {level !== 'meta' && (
        <div role="status" className={`${classes.load} ${level === 'perigo' ? classes.loadDanger : ''}`}>
          <span className={classes.loadIcon}>
            <IconAlertTriangle size={22} stroke={1.75} />
          </span>
          <div>
            <p className={classes.loadTitle}>
              {level === 'perigo' ? 'Muito sobrecarregado' : 'Começando a ficar sobrecarregado'}
            </p>
            <p className={classes.loadText}>
              {member.firstName} lidera ou serve em <b>{serviceLoad} grupos</b>, entre ministérios e células. A
              meta é até {limits.goal}.
            </p>
          </div>
        </div>
      )}

      <section aria-label={`Indicadores de ${name}`}>
        <ul className={classes.stats}>
          <GroupStat
            title="Ministérios"
            icon={<IconHeart size={19} stroke={1.75} />}
            led={count(leads, 'ministry')}
            serves={count(serves, 'ministry')}
            attends={count(attends, 'ministry')}
          />
          <GroupStat
            title="Células"
            icon={<IconUsersGroup size={19} stroke={1.75} />}
            led={count(leads, 'cell')}
            serves={count(serves, 'cell')}
            attends={count(attends, 'cell')}
          />
          <Stat title="Sob sua liderança" icon={<IconUsers size={19} stroke={1.75} />}>
            <BigNumber value={peopleLed} unit={peopleLed === 1 ? 'pessoa' : 'pessoas'} />
            <div className={classes.statFoot}>
              <span className={leads.length ? `${classes.chip} ${classes.chipLead}` : `${classes.chip} ${classes.muted}`}>
                em {leads.length} {leads.length === 1 ? 'grupo' : 'grupos'}
              </span>
            </div>
          </Stat>
          <Stat title="É parça de" icon={<IconHeartHandshake size={19} stroke={1.75} />}>
            <BigNumber value={parcaOf.total} unit={parcaOf.total === 1 ? 'pessoa' : 'pessoas'} />
            <div className={classes.statFoot}>
              {parcaOf.total ? (
                <span className={classes.stack} aria-hidden="true">
                  {parcaOf.preview.slice(0, 4).map((p) => (
                    <Initials key={p.id} name={fullName(p)} size={28} />
                  ))}
                </span>
              ) : (
                <span className={`${classes.chip} ${classes.muted}`}>Ninguém ainda</span>
              )}
            </div>
          </Stat>
        </ul>

        <div className={classes.roles}>
          <div className={classes.rolesHead}>
            <b>Papéis nos vínculos</b>
            <span className={classes.num}>
              {links} {links === 1 ? 'vínculo' : 'vínculos'} no total
            </span>
          </div>
          {links ? (
            <>
              <div className={classes.bar} aria-hidden="true">
                {roles
                  .filter((r) => r.value)
                  .map((r) => (
                    <i key={r.label} className={r.tone} style={{ flex: r.value }} />
                  ))}
              </div>
              <ul className={classes.legend}>
                {roles.map((r) => (
                  <li key={r.label}>
                    <i className={r.tone} aria-hidden="true" />
                    {r.label} <b>{r.value}</b>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className={classes.rolesEmpty}>Nenhum vínculo ainda, então não há papéis para distribuir.</p>
          )}
        </div>
      </section>

      <Section id="h-lidera" title={TERMS.lead.title} hint={TERMS.lead.hint} count={leads.length}>
        {leads.length ? (
          <GroupList groups={leads} aside={(g: PanelGroup) => <span className={classes.num}>{people(g.people)}</span>} />
        ) : (
          <p className={classes.empty}>{name} ainda não lidera nenhum ministério nem célula.</p>
        )}
      </Section>

      <Section id="h-serve" title={TERMS.serve.title} hint={TERMS.serve.hint} count={serves.length}>
        {serves.length ? (
          <GroupList groups={serves} detail={leaderDetail} />
        ) : (
          <p className={classes.empty}>{name} ainda não serve em nenhum ministério nem célula.</p>
        )}
      </Section>

      <Section id="h-frequenta" title={TERMS.attend.title} hint={TERMS.attend.hint} count={attends.length}>
        {attends.length ? (
          <GroupList groups={attends} detail={leaderDetail} />
        ) : (
          <p className={classes.empty}>{name} ainda não frequenta nenhum ministério nem célula.</p>
        )}
      </Section>

      <Section id="h-parca" title="É parça de" count={parcaOf.total}>
        {parcaOf.total ? (
          <div className={classes.pills}>
            {parcaOf.preview.map((p) => (
              <PersonPill key={p.id} name={fullName(p)} href={`/membros/${p.id}`} />
            ))}
            {hiddenParca > 0 && (
              <span className={classes.more}>
                +{hiddenParca} {hiddenParca === 1 ? 'outra' : 'outras'}
              </span>
            )}
          </div>
        ) : (
          <p className={classes.empty}>Ninguém tem {member.firstName} como parça ainda.</p>
        )}
      </Section>

      <HistorySection
        memberId={member.id}
        firstName={member.firstName}
        initial={history.items}
        initialHasMore={history.hasMore}
      />
    </>
  )
}
