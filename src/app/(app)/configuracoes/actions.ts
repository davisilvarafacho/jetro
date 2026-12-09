'use server'

import { revalidatePath } from 'next/cache'
import { getLoadLimits, isParameterCode, parseParameterValue } from '@/lib/parameters'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/session'

export type ParameterFormState = { ok?: boolean; errors?: { value?: string } }

// Só o valor é editável; código e descrição vêm do seed.
export async function saveParameter(_prev: ParameterFormState, formData: FormData): Promise<ParameterFormState> {
  await requireUser()

  const code = formData.get('code')
  if (!isParameterCode(code)) return { errors: { value: 'Parâmetro desconhecido' } }

  const parsed = parseParameterValue(code, String(formData.get('value') ?? ''), await getLoadLimits())
  if ('error' in parsed) return { errors: { value: parsed.error } }

  // updateMany: se a linha ainda não existe (seed não rodou), não cria nada.
  const { count } = await prisma.parameter.updateMany({ where: { code }, data: { value: parsed.value } })
  if (count === 0) return { errors: { value: 'Parâmetro desconhecido' } }

  revalidatePath('/configuracoes')
  return { ok: true }
}
