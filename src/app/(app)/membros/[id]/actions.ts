'use server'

import { revalidatePath } from 'next/cache'
import { parseDateOnly } from '@/lib/date-only'
import { OCCURRENCE_KIND } from '@/lib/occurrence-kinds'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/session'
import { parseTimeOfDay } from '@/lib/time-of-day'

type Field = 'title' | 'date' | 'time'
export type OccurrenceFormState = { ok?: boolean; errors?: Partial<Record<Field, string>> }

// Acontecimento isolado do membro ("quebrou a perna"): texto livre, data e hora opcional.
export async function saveOccurrence(
  _prev: OccurrenceFormState,
  formData: FormData,
): Promise<OccurrenceFormState> {
  await requireUser()

  const rawId = String(formData.get('memberId') ?? '')
  const memberId = /^\d+$/.test(rawId) ? Number(rawId) : NaN
  const title = String(formData.get('title') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim() || null
  const date = parseDateOnly(String(formData.get('date') ?? ''))
  const rawTime = String(formData.get('time') ?? '')
  const time = rawTime === '' ? null : parseTimeOfDay(rawTime)

  const errors: Partial<Record<Field, string>> = {}
  if (!title) errors.title = 'Informe o que aconteceu'
  if (!date) errors.date = 'Informe uma data válida'
  if (rawTime !== '' && !time) errors.time = 'Informe a hora no formato HH:MM'
  if (Object.keys(errors).length > 0 || !date) return { errors }

  const member = Number.isSafeInteger(memberId)
    ? await prisma.member.findUnique({ where: { id: memberId }, select: { id: true } })
    : null
  // Membro excluído enquanto o modal estava aberto: nada a registrar.
  if (!member) return { errors: { title: 'Este membro não existe mais' } }

  await prisma.occurrence.create({
    data: { kind: OCCURRENCE_KIND.Isolated, memberId: member.id, title, description, date, time },
  })
  revalidatePath('/membros/[id]', 'page')
  return { ok: true }
}
