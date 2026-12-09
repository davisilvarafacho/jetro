import type { Prisma } from '@/generated/prisma/client'
import { prisma } from '@/lib/prisma'
import { GROUP_ROLE, type AssignableRole } from '@/lib/group-roles'
import type { GroupKind } from '@/lib/group-members'
import { PAGE_SIZE, type Page } from '@/lib/pagination'
import { membersWhere, type MemberCursor, type PersonRef } from '@/lib/members'

// Ministério e célula têm a mesma forma: nome único, líder e vínculos com papel. As consultas abaixo
// servem aos dois; só muda a tabela.
export type GroupRow = { id: number; name: string; leader: PersonRef }
export type GroupOption = { id: number; name: string }
// Cursor das buscas e seletores ordenados por nome.
export type GroupCursor = { name: string }
// Cursor dos grids principais, ordenados pelo ID mais recente.
export type GroupGridCursor = { id: number }

const personRef = { select: { id: true, firstName: true, lastName: true } } as const

// `q` filtra pelo nome; o cursor continua valendo dentro do filtro (mesma ordem).
export async function listGroupsPage(
  kind: GroupKind,
  q: string,
  after?: GroupGridCursor,
): Promise<Page<GroupRow>> {
  const and: (Prisma.MinistryWhereInput & Prisma.CellWhereInput)[] = []
  if (q.trim()) and.push({ name: { contains: q.trim() } })
  if (after) and.push({ id: { lt: after.id } })
  const args = {
    where: { AND: and },
    orderBy: { id: 'desc' as const },
    take: PAGE_SIZE + 1,
    select: { id: true, name: true, leader: personRef },
  }
  const rows = await (kind === 'ministry' ? prisma.ministry.findMany(args) : prisma.cell.findMany(args))
  return { items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE }
}

export function countGroups(kind: GroupKind): Promise<number> {
  return kind === 'ministry' ? prisma.ministry.count() : prisma.cell.count()
}

// Seletor "Ministérios"/"Células" do cadastro de membro: busca por nome, sem os grupos que a pessoa
// já lidera (ela os lidera; não se escolhe como participação).
export async function searchGroupOptions(
  kind: GroupKind,
  { q, after, excludeLeaderId }: { q: string; after?: GroupCursor; excludeLeaderId?: number },
): Promise<Page<GroupOption>> {
  const and: (Prisma.MinistryWhereInput & Prisma.CellWhereInput)[] = []
  if (q.trim()) and.push({ name: { contains: q.trim() } })
  if (after) and.push({ name: { gt: after.name } })
  if (excludeLeaderId) and.push({ leaderId: { not: excludeLeaderId } })
  const args = {
    where: { AND: and },
    orderBy: { name: 'asc' as const },
    take: PAGE_SIZE + 1,
    select: { id: true, name: true },
  }
  const rows = await (kind === 'ministry' ? prisma.ministry.findMany(args) : prisma.cell.findMany(args))
  return { items: rows.slice(0, PAGE_SIZE), hasMore: rows.length > PAGE_SIZE }
}

// Carga de uma pessoa: ministérios e células que ela lidera ou em que serve (papel 2). Frequentar
// não conta. `except` tira o grupo em edição, para não contá-lo duas vezes.
export type ServiceLoadItem = { kind: GroupKind; id: number; name: string; leads: boolean }

export async function getServiceLoad(
  memberId: number,
  except?: { kind: GroupKind; id: number },
): Promise<ServiceLoadItem[]> {
  const args = (kind: GroupKind) => ({
    where: {
      ...(except?.kind === kind ? { id: { not: except.id } } : {}),
      OR: [{ leaderId: memberId }, { members: { some: { memberId, role: GROUP_ROLE.SubLeader } } }],
    },
    orderBy: { name: 'asc' as const },
    select: { id: true, name: true, leaderId: true },
  })
  const [ministries, cells] = await Promise.all([
    prisma.ministry.findMany(args('ministry')),
    prisma.cell.findMany(args('cell')),
  ])
  const item = (kind: GroupKind) => (r: { id: number; name: string; leaderId: number }) => ({
    kind,
    id: r.id,
    name: r.name,
    leads: r.leaderId === memberId,
  })
  return [...ministries.map(item('ministry')), ...cells.map(item('cell'))]
}

export type GroupMemberRow = { member: PersonRef; role: AssignableRole }

// Membros de um grupo para a lista do drawer: sublíderes e membros, por nome. O líder fica de fora
// (aparece no campo Líder) e o cursor é o mesmo dos membros (nome, sobrenome, id).
export async function listGroupMembersPage(
  kind: GroupKind,
  groupId: number,
  after?: MemberCursor,
): Promise<Page<GroupMemberRow>> {
  const afterWhere: Prisma.MinistryMemberWhereInput & Prisma.CellMemberWhereInput = after
    ? {
        OR: [
          { member: { firstName: { gt: after.firstName } } },
          { member: { firstName: after.firstName, lastName: { gt: after.lastName } } },
          { member: { firstName: after.firstName, lastName: after.lastName }, memberId: { gt: after.id } },
        ],
      }
    : {}
  const asc = 'asc' as const
  const common = {
    orderBy: [{ member: { firstName: asc } }, { member: { lastName: asc } }, { memberId: asc }],
    take: PAGE_SIZE + 1,
    select: { role: true, member: personRef },
  }
  const roles = { in: [GROUP_ROLE.SubLeader, GROUP_ROLE.Member] }
  const rows =
    kind === 'ministry'
      ? await prisma.ministryMember.findMany({
          ...common,
          where: { AND: [{ ministryId: groupId, role: roles }, afterWhere] },
        })
      : await prisma.cellMember.findMany({
          ...common,
          where: { AND: [{ cellId: groupId, role: roles }, afterWhere] },
        })
  const asRole = (r: number): AssignableRole =>
    r === GROUP_ROLE.SubLeader ? GROUP_ROLE.SubLeader : GROUP_ROLE.Member
  return {
    items: rows.slice(0, PAGE_SIZE).map((r) => ({ member: r.member, role: asRole(r.role) })),
    hasMore: rows.length > PAGE_SIZE,
  }
}

// Painel do ministério: cada pessoa com o papel aqui, a carga (mesma conta de getServiceLoad) e se
// tem célula e parça.
export type MinistryPanelPerson = PersonRef & {
  role: 'lead' | 'serve' | 'attend'
  load: number
  hasCell: boolean
  hasParca: boolean
}
export type MinistryPanelData = { ministry: GroupRow; people: MinistryPanelPerson[] }

const careSelect = {
  ...personRef.select,
  parcaId: true,
  cellLinks: { take: 1, select: { cellId: true } },
  _count: {
    select: {
      ministerios: true,
      celulas: true,
      ministryLinks: { where: { role: GROUP_ROLE.SubLeader } },
      cellLinks: { where: { role: GROUP_ROLE.SubLeader } },
    },
  },
} as const

export async function getMinistryPanel(id: number): Promise<MinistryPanelData | null> {
  const ministry = await prisma.ministry.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      leader: { select: careSelect },
      members: { select: { role: true, member: { select: careSelect } } },
    },
  })
  if (!ministry) return null
  type Row = typeof ministry.leader
  const person = (m: Row, role: MinistryPanelPerson['role']): MinistryPanelPerson => ({
    id: m.id,
    firstName: m.firstName,
    lastName: m.lastName,
    role,
    load: m._count.ministerios + m._count.celulas + m._count.ministryLinks + m._count.cellLinks,
    hasCell: m.cellLinks.length > 0 || m._count.celulas > 0,
    hasParca: m.parcaId !== null,
  })
  const { leader } = ministry
  return {
    ministry: {
      id: ministry.id,
      name: ministry.name,
      leader: { id: leader.id, firstName: leader.firstName, lastName: leader.lastName },
    },
    // O líder também tem vínculo (role=1) no próprio grupo; entra uma vez só, como líder.
    people: [
      person(leader, 'lead'),
      ...ministry.members
        .filter((l) => l.member.id !== leader.id)
        .map((l) => person(l.member, l.role === GROUP_ROLE.SubLeader ? 'serve' : 'attend')),
    ],
  }
}

// Busca do painel do ministério: ids de quem está no ministério e casa com `q` (nome, sobrenome ou
// dígitos do CPF). Só os ids saem do servidor; o CPF nunca vai para a tela.
export async function searchMinistryPeopleIds(ministryId: number, q: string): Promise<number[]> {
  const rows = await prisma.member.findMany({
    where: membersWhere({ q }, undefined, [
      { OR: [{ ministryLinks: { some: { ministryId } } }, { ministerios: { some: { id: ministryId } } }] },
    ]),
    select: { id: true },
  })
  return rows.map((r) => r.id)
}
