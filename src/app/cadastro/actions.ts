'use server'

import { revalidatePath } from 'next/cache'
import { Prisma } from '@/generated/prisma/client'
import { parseDateOnly, todayDateOnly } from '@/lib/date-only'
import { fieldErrors, parseMemberData, type MemberDataField } from '@/lib/member-data'
import { prisma } from '@/lib/prisma'

export type SelfRegisterState = {
  ok?: boolean
  firstName?: string
  errors?: Partial<Record<MemberDataField, string>>
}

// Sem requireUser de propósito: a própria pessoa se cadastra, sem login.
export async function selfRegister(
  _prev: SelfRegisterState,
  formData: FormData,
): Promise<SelfRegisterState> {
  const parsed = parseMemberData(formData)
  if (!parsed.success) return { errors: fieldErrors(parsed.error) }

  try {
    await prisma.member.create({
      // A data de conversão é o dia do cadastro (o culto em que a pessoa se cadastrou).
      data: { ...parsed.data, conversionDate: parseDateOnly(todayDateOnly()) },
      select: { id: true },
    })
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return { errors: { cpf: 'Este CPF já está cadastrado. Fale com um líder para atualizar seus dados.' } }
    }
    throw error
  }

  revalidatePath('/membros')
  return { ok: true, firstName: parsed.data.firstName }
}
