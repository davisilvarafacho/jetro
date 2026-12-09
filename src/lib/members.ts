import type { Prisma } from '@/generated/prisma/client'
import { onlyDigits } from '@/lib/cpf'
import { toDateOnly } from '@/lib/date-only'
import { PAGE_SIZE, type Page } from '@/lib/pagination'
import { prisma } from '@/lib/prisma'
import { fullName } from '@/lib/person-name'
import type { GroupKind } from '@/lib/group-members'
import { GROUP_ROLE, type AssignableRole } from '@/lib/group-roles'
import { isMemberPosition, MEMBER_POSITION, type MemberPosition } from '@/lib/member-positions'

// fullName vive em person-name.ts para componentes de cliente usarem sem puxar o Prisma.
export { fullName }

export type PersonRef = { id: number; firstName: string; lastName: string }

export type MemberRow = {
  id: number
  inChurchId: number | null
  cpf: string
  firstName: string
  lastName: string
  phone: string | null
  // Endereço em partes; CEP só com dígitos, estado como UF.
  cep: string | null
  state: string | null
  city: string | null
  neighborhood: string | null
  street: string | null
  number: string | null
  complement: string | null
  religion: string | null
  // `YYYY-MM-DD` (só dia).
  birthDate: string | null
  conversionDate: string | null
  married: boolean | null
  hasChildren: boolean | null
  notes: string | null
  // Cargo na igreja: 1 membro, 2 pastor, 3 presbítero (member-positions.ts).
  position: MemberPosition
  parca: PersonRef | null
  // Liderança vem de Ministry.leaderId / Cell.leaderId (fonte da verdade), não dos vínculos role=1.
  leads: { kind: GroupKind; id: number; name: string }[]
  // Vínculos como sublíder (2) ou membro (3).
  participates: { kind: GroupKind; id: number; name: string; role: AssignableRole }[]
}

export type Dependents = {
  parcaDe: { id: number; name: string }[]
  ministerios: { id: number; name: string }[]
  celulas: { id: number; name: string }[]
  // Até DEPENDENT_LESSONS aulas (mais recentes primeiro), nomeadas "<aula> (<curso>)"; aulasTotal conta todas.
  aulas: { id: number; name: string }[]
  aulasTotal: number
}

const personRef = { select: { id: true, firstName: true, lastName: true } } as const

const memberSelect = {
  id: true,
  inChurchId: true,
  cpf: true,
  firstName: true,
  lastName: true,
  phone: true,
  cep: true,
  state: true,
  city: true,
  neighborhood: true,
  street: true,
  number: true,
  complement: true,
  religion: true,
  birthDate: true,
  conversionDate: true,
  married: true,
  hasChildren: true,
  notes: true,
  position: true,
  parca: personRef,
  ministerios: { select: { id: true, name: true } },
  celulas: { select: { id: true, name: true } },
  ministryLinks: {
    where: { role: { in: [GROUP_ROLE.SubLeader, GROUP_ROLE.Member] } },
    select: { role: true, ministry: { select: { id: true, name: true } } },
  },
  cellLinks: {
    where: { role: { in: [GROUP_ROLE.SubLeader, GROUP_ROLE.Member] } },
    select: { role: true, cell: { select: { id: true, name: true } } },
  },
} satisfies Prisma.MemberSelect

type MemberRecord = Prisma.MemberGetPayload<{ select: typeof memberSelect }>

const asRole = (role: number): AssignableRole =>
  role === GROUP_ROLE.SubLeader ? GROUP_ROLE.SubLeader : GROUP_ROLE.Member

// Ministérios antes de células; dentro de cada tipo, por nome.
const collator = new Intl.Collator('pt-BR')
const sortGroups = <T extends { kind: GroupKind; name: string }>(items: T[]): T[] =>
  items.sort(
    (a, b) =>
      (a.kind === b.kind ? 0 : a.kind === 'ministry' ? -1 : 1) || collator.compare(a.name, b.name),
  )

function toMemberRow({
  ministerios,
  celulas,
  ministryLinks,
  cellLinks,
  birthDate,
  conversionDate,
  ...m
}: MemberRecord): MemberRow {
  return {
    ...m,
    position: isMemberPosition(m.position) ? m.position : MEMBER_POSITION.Member,
    birthDate: birthDate && toDateOnly(birthDate),
    conversionDate: conversionDate && toDateOnly(conversionDate),
    leads: sortGroups([
      ...ministerios.map((g) => ({ kind: 'ministry' as const, ...g })),
      ...celulas.map((g) => ({ kind: 'cell' as const, ...g })),
    ]),
    participates: sortGroups([
      ...ministryLinks.map((l) => ({
        kind: 'ministry' as const,
        ...l.ministry,
        role: asRole(l.role),
      })),
      ...cellLinks.map((l) => ({ kind: 'cell' as const, ...l.cell, role: asRole(l.role) })),
    ]),
  }
}

const memberGridOrder = { id: 'desc' } as const

export type MemberFilter = { q: string }
// Cursor do grid principal. A próxima página continua nos IDs menores.
export type MemberGridCursor = { id: number }

// Cursor das listas e seletores ordenados por nome.
export type MemberCursor = { firstName: string; lastName: string; id: number }
export type MembersPage = Page<MemberRow>

function membersFilter(
  { q }: MemberFilter,
  extra: Prisma.MemberWhereInput[] = [],
): Prisma.MemberWhereInput[] {
  const and: Prisma.MemberWhereInput[] = [...extra]
  // Cada palavra precisa aparecer no nome ou no sobrenome; dígitos também casam com o CPF.
  const terms = q.trim().split(/\s+/).filter(Boolean)
  if (terms.length > 0) {
    const byName: Prisma.MemberWhereInput = {
      AND: terms.map((t) => ({
        OR: [{ firstName: { contains: t } }, { lastName: { contains: t } }],
      })),
    }
    const digits = onlyDigits(q)
    and.push(digits ? { OR: [byName, { cpf: { contains: digits } }] } : byName)
  }

  return and
}

function membersGridWhere(
  filter: MemberFilter,
  after?: MemberGridCursor,
  extra: Prisma.MemberWhereInput[] = [],
): Prisma.MemberWhereInput {
  const and = membersFilter(filter, extra)
  if (after) and.push({ id: { lt: after.id } })
  return { AND: and }
}

export function membersWhere(
  filter: MemberFilter,
  after?: MemberCursor,
  extra: Prisma.MemberWhereInput[] = [],
): Prisma.MemberWhereInput {
  const and = membersFilter(filter, extra)
  if (after) {
    and.push({
      OR: [
        { firstName: { gt: after.firstName } },
        { firstName: after.firstName, lastName: { gt: after.lastName } },
        { firstName: after.firstName, lastName: after.lastName, id: { gt: after.id } },
      ],
    })
  }
  return { AND: and }
}

export async function listMembersPage(
  filter: MemberFilter,
  after?: MemberGridCursor,
): Promise<MembersPage> {
  const rows = await prisma.member.findMany({
    where: membersGridWhere(filter, after),
    orderBy: memberGridOrder,
    take: PAGE_SIZE + 1,
    select: memberSelect,
  })
  return {
    items: rows.slice(0, PAGE_SIZE).map(toMemberRow),
    hasMore: rows.length > PAGE_SIZE,
  }
}

export async function getMemberRow(id: number): Promise<MemberRow | null> {
  const row = await prisma.member.findUnique({ where: { id }, select: memberSelect })
  return row ? toMemberRow(row) : null
}

// Painel do membro: os vínculos de MemberRow mais o que só o painel precisa (tamanho dos grupos
// que ele lidera, pessoas sob sua liderança, de quem ele é parça).
export type PanelGroup = { kind: GroupKind; id: number; name: string; people: number }
export type PanelParticipation = MemberRow['participates'][number] & { leader: PersonRef }
export type MemberPanelData = {
  member: MemberRow
  leads: PanelGroup[]
  // Os mesmos vínculos de member.participates, com o líder de cada grupo.
  participates: PanelParticipation[]
  // Pessoas distintas nos grupos que ele lidera, sem contá-lo.
  peopleLed: number
  parcaOf: { total: number; preview: PersonRef[] }
}

const PARCA_PREVIEW = 8

export async function getMemberPanel(id: number): Promise<MemberPanelData | null> {
  const member = await getMemberRow(id)
  if (!member) return null
  // O líder também tem vínculo (role=1) no próprio grupo; "pessoas" são os outros.
  const people = { select: { members: { where: { memberId: { not: id } } } } }
  const joined = (kind: GroupKind) => ({
    where: { id: { in: member.participates.filter((g) => g.kind === kind).map((g) => g.id) } },
    select: { id: true, leader: personRef },
  })
  const [ministries, cells, peopleLed, parcaTotal, parcaPreview, joinedMinistries, joinedCells] = await Promise.all([
    prisma.ministry.findMany({
      where: { leaderId: id },
      select: { id: true, name: true, _count: people },
    }),
    prisma.cell.findMany({
      where: { leaderId: id },
      select: { id: true, name: true, _count: people },
    }),
    prisma.member.count({
      where: {
        id: { not: id },
        OR: [
          { ministryLinks: { some: { ministry: { leaderId: id } } } },
          { cellLinks: { some: { cell: { leaderId: id } } } },
        ],
      },
    }),
    prisma.member.count({ where: { parcaId: id } }),
    prisma.member.findMany({
      where: { parcaId: id },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }, { id: 'asc' }],
      take: PARCA_PREVIEW,
      select: personRef.select,
    }),
    prisma.ministry.findMany(joined('ministry')),
    prisma.cell.findMany(joined('cell')),
  ])
  const leaderOf = {
    ministry: new Map(joinedMinistries.map((g) => [g.id, g.leader])),
    cell: new Map(joinedCells.map((g) => [g.id, g.leader])),
  }
  return {
    member,
    leads: sortGroups([
      ...ministries.map((g) => ({ kind: 'ministry' as const, id: g.id, name: g.name, people: g._count.members })),
      ...cells.map((g) => ({ kind: 'cell' as const, id: g.id, name: g.name, people: g._count.members })),
    ]),
    participates: member.participates.map((g) => ({ ...g, leader: leaderOf[g.kind].get(g.id)! })),
    peopleLed,
    parcaOf: { total: parcaTotal, preview: parcaPreview },
  }
}

export function countMembers(): Promise<number> {
  return prisma.member.count()
}

// Onde o seletor procura quem já está vinculado: membros de um grupo, inscritos num curso ou
// presentes numa aula ou num evento.
export type LinkTarget = { kind: GroupKind | 'enrollment' | 'attendance' | 'event'; id: number }

export type MemberOptionQuery = {
  q: string
  after?: MemberCursor
  // Fora da lista: o próprio membro (parça de si mesmo não faz sentido), quem já foi escolhido…
  excludeIds?: number[]
  // Quem já está vinculado continua na lista, marcado (linked), para o seletor mostrar o porquê de
  // não poder ser adicionado em vez de sumir com a pessoa.
  linkedTo?: LinkTarget
}

// Opção dos seletores de membro: o CPF distingue homônimos e também é buscável.
export type PersonOption = PersonRef & { cpf: string; linked: boolean }

// Quais dos membros `ids` já estão vinculados ao alvo. Só olha a página, não o conjunto inteiro.
async function linkedAmong(ids: number[], target: LinkTarget): Promise<Set<number>> {
  const memberId = { in: ids }
  const select = { memberId: true } as const
  const rows =
    target.kind === 'ministry'
      ? await prisma.ministryMember.findMany({ where: { ministryId: target.id, memberId }, select })
      : target.kind === 'cell'
        ? await prisma.cellMember.findMany({ where: { cellId: target.id, memberId }, select })
        : target.kind === 'enrollment'
          ? await prisma.courseEnrollment.findMany({ where: { courseId: target.id, memberId }, select })
          : target.kind === 'attendance'
            ? await prisma.lessonAttendance.findMany({ where: { lessonId: target.id, memberId }, select })
            : await prisma.occurrence.findMany({ where: { eventId: target.id, memberId }, select })
  return new Set(rows.map((r) => r.memberId))
}

// Página de membros para os selects: só o necessário para escolher uma pessoa, com busca no servidor.
export async function searchMemberOptions({
  q,
  after,
  excludeIds = [],
  linkedTo,
}: MemberOptionQuery): Promise<Page<PersonOption>> {
  const extra: Prisma.MemberWhereInput[] = []
  if (excludeIds.length) extra.push({ id: { notIn: excludeIds } })
  const rows = await prisma.member.findMany({
    where: membersWhere({ q }, after, extra),
    orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }, { id: 'asc' }],
    take: PAGE_SIZE + 1,
    select: { id: true, firstName: true, lastName: true, cpf: true },
  })
  const page = rows.slice(0, PAGE_SIZE)
  const linked =
    linkedTo && page.length ? await linkedAmong(page.map((m) => m.id), linkedTo) : new Set<number>()
  return {
    items: page.map((m) => ({ ...m, linked: linked.has(m.id) })),
    hasMore: rows.length > PAGE_SIZE,
  }
}

const DEPENDENT_LESSONS = 20

export async function getDependents(id: number): Promise<Dependents> {
  const [parcaDe, ministerios, celulas, aulas, aulasTotal] = await Promise.all([
    prisma.member.findMany({
      where: { parcaId: id },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }],
      select: { id: true, firstName: true, lastName: true },
    }),
    prisma.ministry.findMany({
      where: { leaderId: id },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.cell.findMany({
      where: { leaderId: id },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    prisma.lesson.findMany({
      where: { teacherId: id },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: DEPENDENT_LESSONS,
      select: { id: true, name: true, course: { select: { name: true } } },
    }),
    prisma.lesson.count({ where: { teacherId: id } }),
  ])
  return {
    parcaDe: parcaDe.map((m) => ({ id: m.id, name: fullName(m) })),
    ministerios,
    celulas,
    aulas: aulas.map((l) => ({ id: l.id, name: `${l.name} (${l.course.name})` })),
    aulasTotal,
  }
}

// Vínculos de participação (sublíder/membro) que somem junto com o membro. Só consulta.
export async function getMemberships(
  id: number,
): Promise<{ kind: GroupKind; id: number; name: string; role: AssignableRole }[]> {
  const roles = [GROUP_ROLE.SubLeader, GROUP_ROLE.Member]
  const [ministryLinks, cellLinks] = await Promise.all([
    prisma.ministryMember.findMany({
      where: { memberId: id, role: { in: roles } },
      select: { role: true, ministry: { select: { id: true, name: true } } },
    }),
    prisma.cellMember.findMany({
      where: { memberId: id, role: { in: roles } },
      select: { role: true, cell: { select: { id: true, name: true } } },
    }),
  ])
  const asRole = (role: number): AssignableRole =>
    role === GROUP_ROLE.SubLeader ? GROUP_ROLE.SubLeader : GROUP_ROLE.Member
  const collator = new Intl.Collator('pt-BR')
  const byName = (a: { name: string }, b: { name: string }) => collator.compare(a.name, b.name)
  // Ministérios antes de células; dentro de cada tipo, por nome.
  return [
    ...ministryLinks
      .map((l) => ({ kind: 'ministry' as const, ...l.ministry, role: asRole(l.role) }))
      .sort(byName),
    ...cellLinks
      .map((l) => ({ kind: 'cell' as const, ...l.cell, role: asRole(l.role) }))
      .sort(byName),
  ]
}

export function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`
}

export function blockedDeleteMessage(name: string, deps: Dependents): string | null {
  const parts: string[] = []
  if (deps.parcaDe.length) parts.push(`parça de ${joinPt(deps.parcaDe.map((d) => d.name))}`)
  if (deps.ministerios.length) {
    const label = deps.ministerios.length > 1 ? 'líder dos ministérios' : 'líder do ministério'
    parts.push(`${label} ${joinPt(deps.ministerios.map((d) => d.name))}`)
  }
  if (deps.celulas.length) {
    const label = deps.celulas.length > 1 ? 'líder das células' : 'líder da célula'
    parts.push(`${label} ${joinPt(deps.celulas.map((d) => d.name))}`)
  }
  if (deps.aulasTotal) {
    parts.push(deps.aulasTotal > 1 ? `professor de ${deps.aulasTotal} aulas` : 'professor da aula')
  }
  if (!parts.length) return null
  return `Não é possível excluir ${name}: ${name} é ${joinPt(parts)}. Troque esses vínculos antes de excluir.`
}
