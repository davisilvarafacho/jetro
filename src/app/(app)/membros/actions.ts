'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { Prisma } from '@/generated/prisma/client'
import { setMemberGroups, type GroupKind } from '@/lib/group-members'
import type { AssignableRole } from '@/lib/group-roles'
import {
  blockedDeleteMessage,
  getDependents,
  getMemberRow,
  getMemberships,
  listMembersPage,
  type Dependents,
  type MemberRow,
  type MembersPage,
} from '@/lib/members'
import { fieldErrors, parseMemberData, type MemberDataField } from '@/lib/member-data'
import { isMemberPosition } from '@/lib/member-positions'
import { fullName } from '@/lib/person-name'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/session'

type Field = MemberDataField | 'parcaId' | 'position' | 'inChurchId'
export type MemberFormState = { ok?: boolean; errors?: Partial<Record<Field, string>> }

function optionalId(value: FormDataEntryValue | null): number | null {
  const n = Number(value)
  return typeof value === 'string' && value !== '' && Number.isInteger(n) ? n : null
}

function optionalPositiveSafeInteger(value: FormDataEntryValue | null): number | null | undefined {
  if (value === null) return null
  if (typeof value !== 'string') return undefined
  const raw = value.trim()
  if (raw === '') return null
  if (!/^[1-9]\d*$/.test(raw)) return undefined
  const number = Number(raw)
  return Number.isSafeInteger(number) ? number : undefined
}

// Lê a lista separada por vírgula do MultiSelect: só inteiros positivos, sem repetição.
function parseIds(value: FormDataEntryValue | null): number[] {
  if (typeof value !== 'string') return []
  const ids = value
    .split(',')
    .map((part) => part.trim())
    .filter((part) => /^\d+$/.test(part))
    .map(Number)
    .filter((n) => Number.isSafeInteger(n) && n > 0)
  return [...new Set(ids)]
}

// Descarta ids inexistentes (a FK falharia) e grupos que a própria pessoa lidera: a liderança
// vem do cadastro do grupo e não se altera por aqui.
async function existingGroupIds(
  tx: Prisma.TransactionClient,
  kind: GroupKind,
  ids: number[],
  memberId: number,
): Promise<number[]> {
  if (!ids.length) return []
  const where = { id: { in: ids } }
  const rows =
    kind === 'ministry'
      ? await tx.ministry.findMany({ where, select: { id: true, leaderId: true } })
      : await tx.cell.findMany({ where, select: { id: true, leaderId: true } })
  return rows.filter((g) => g.leaderId !== memberId).map((g) => g.id)
}

// Os drawers de ministérios e células listam membros, então também dependem do cadastro.
function revalidateMemberPages() {
  revalidatePath('/membros')
  revalidatePath('/membros/[id]', 'page')
  revalidatePath('/ministerios')
  revalidatePath('/celulas')
  revalidatePath('/cursos')
  revalidatePath('/aulas')
}

export async function saveMember(
  _prev: MemberFormState,
  formData: FormData,
): Promise<MemberFormState> {
  await requireUser()

  const id = optionalId(formData.get('id'))
  const parcaId = optionalId(formData.get('parcaId'))
  const position = Number(formData.get('position'))
  const parsedInChurchId = optionalPositiveSafeInteger(formData.get('inChurchId'))
  const inChurchId = parsedInChurchId ?? null
  const ministryIds = parseIds(formData.get('ministryIds'))
  const cellIds = parseIds(formData.get('cellIds'))

  const parsed = parseMemberData(formData)
  const errors: Partial<Record<Field, string>> = parsed.success ? {} : fieldErrors(parsed.error)

  if (id !== null && parcaId === id) errors.parcaId = 'Um membro não pode ser parça de si mesmo'
  if (!isMemberPosition(position)) errors.position = 'Escolha o cargo'
  if (parsedInChurchId === undefined) errors.inChurchId = 'Informe um ID numérico positivo'

  if (parsed.success && !errors.cpf) {
    const other = await prisma.member.findUnique({
      where: { cpf: parsed.data.cpf },
      select: { id: true },
    })
    if (other && other.id !== id) errors.cpf = 'Este CPF já está cadastrado'
  }

  if (inChurchId !== null && !errors.inChurchId) {
    const other = await prisma.member.findUnique({
      where: { inChurchId },
      select: { id: true },
    })
    if (other && other.id !== id) errors.inChurchId = 'Este ID da inChurch já está vinculado a outro membro'
  }

  if (Object.keys(errors).length > 0 || !parsed.success) return { errors }

  const data = { ...parsed.data, parcaId, position, inChurchId }
  try {
    await prisma.$transaction(async (tx) => {
      const saved =
        id !== null
          ? await tx.member.update({ where: { id }, data, select: { id: true } })
          : await tx.member.create({ data, select: { id: true } })
      await setMemberGroups(
        tx,
        'ministry',
        saved.id,
        await existingGroupIds(tx, 'ministry', ministryIds, saved.id),
      )
      await setMemberGroups(
        tx,
        'cell',
        saved.id,
        await existingGroupIds(tx, 'cell', cellIds, saved.id),
      )
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      // Uma gravação concorrente pode vencer depois das verificações acima. Consulte
      // novamente os campos únicos para devolver o erro no campo que realmente colidiu.
      const [otherByCpf, otherByInChurchId] = await Promise.all([
        prisma.member.findUnique({ where: { cpf: parsed.data.cpf }, select: { id: true } }),
        inChurchId === null
          ? Promise.resolve(null)
          : prisma.member.findUnique({ where: { inChurchId }, select: { id: true } }),
      ])
      const conflictErrors: Partial<Record<Field, string>> = {}
      if (otherByCpf && otherByCpf.id !== id) conflictErrors.cpf = 'Este CPF já está cadastrado'
      if (otherByInChurchId && otherByInChurchId.id !== id) {
        conflictErrors.inChurchId = 'Este ID da inChurch já está vinculado a outro membro'
      }
      if (Object.keys(conflictErrors).length > 0) return { errors: conflictErrors }

      // Mantém uma resposta visível para uma colisão P2002 não classificada acima.
      return { errors: { cpf: 'Não foi possível salvar: um dos dados únicos já está em uso' } }
    }
    throw error
  }

  revalidateMemberPages()
  return { ok: true }
}

export type DeleteMemberResult =
  | { ok: true }
  | {
      ok: false
      message: string
      dependents: { id: number; name: string; kind: 'parca' | 'ministerio' | 'celula' | 'aula' }[]
      // Quantas aulas ele leciona no total; a lista traz só as mais recentes.
      aulasTotal: number
    }

function toDependentList(deps: Dependents) {
  return [
    ...deps.parcaDe.map((d) => ({ ...d, kind: 'parca' as const })),
    ...deps.ministerios.map((d) => ({ ...d, kind: 'ministerio' as const })),
    ...deps.celulas.map((d) => ({ ...d, kind: 'celula' as const })),
    ...deps.aulas.map((d) => ({ ...d, kind: 'aula' as const })),
  ]
}

export async function deleteMember(id: number): Promise<DeleteMemberResult> {
  await requireUser()

  const member = await prisma.member.findUnique({
    where: { id },
    select: { firstName: true, lastName: true },
  })
  if (!member) {
    revalidateMemberPages()
    return { ok: true }
  }

  const deps = await getDependents(id)
  const message = blockedDeleteMessage(fullName(member), deps)
  if (message) {
    return { ok: false, message, dependents: toDependentList(deps), aulasTotal: deps.aulasTotal }
  }

  await prisma.member.delete({ where: { id } })
  revalidateMemberPages()
  return { ok: true }
}

export type DeleteImpact =
  | {
      blocked: true
      message: string
      dependents: Extract<DeleteMemberResult, { ok: false }>['dependents']
      aulasTotal: number
    }
  | {
      blocked: false
      memberships: { kind: GroupKind; id: number; name: string; role: AssignableRole }[]
    }

// Só consulta, nunca apaga: a confirmação mostra o que sairá junto. O bloqueio é conferido de novo
// em deleteMember, porque o membro pode virar líder entre abrir a confirmação e confirmar.
export async function getDeleteImpact(id: number): Promise<DeleteImpact> {
  await requireUser()

  const member = await prisma.member.findUnique({
    where: { id },
    select: { firstName: true, lastName: true },
  })
  if (!member) return { blocked: false, memberships: [] }

  const deps = await getDependents(id)
  const message = blockedDeleteMessage(fullName(member), deps)
  if (message) {
    return {
      blocked: true,
      message,
      dependents: toDependentList(deps),
      aulasTotal: deps.aulasTotal,
    }
  }

  return { blocked: false, memberships: await getMemberships(id) }
}

const loadMoreSchema = z.object({
  q: z.string().max(100),
  after: z.object({ id: z.number().int().positive() }).optional(),
})

// Próxima página da rolagem infinita, com o mesmo filtro da página que o usuário está vendo.
export async function loadMoreMembers(params: z.input<typeof loadMoreSchema>): Promise<MembersPage> {
  await requireUser()
  const { after, ...filter } = loadMoreSchema.parse(params)
  return listMembersPage(filter, after)
}

// Um membro que pode não estar na lista carregada (ex.: parça citado no bloqueio de exclusão).
export async function loadMember(id: number): Promise<MemberRow | null> {
  await requireUser()
  return getMemberRow(z.number().int().positive().parse(id))
}
