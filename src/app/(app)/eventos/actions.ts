'use server'

import { revalidatePath } from 'next/cache'
import { parseDateOnly, toDateOnly } from '@/lib/date-only'
import { applyEventCall, parseEventCallField } from '@/lib/events'
import { prisma } from '@/lib/prisma'
import { requireUser } from '@/lib/session'
import { hasStarted, parseTimeOfDay } from '@/lib/time-of-day'

type Field = 'title' | 'date' | 'time'
// `error` é a recusa do evento inteiro (já começou), mostrada fora dos campos.
export type EventFormState = { ok?: boolean; error?: string; errors?: Partial<Record<Field, string>> }
export type DeleteEventResult = { ok: true } | { ok: false; message: string }

const LOCKED = 'Este evento já começou: título, descrição, data e hora não podem mais ser alterados.'

function positiveId(value: FormDataEntryValue | null): number | null {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN
  return Number.isInteger(n) && n > 0 ? n : null
}

function revalidateEvents() {
  revalidatePath('/eventos')
  revalidatePath('/eventos/[id]', 'page')
  // O histórico do membro mostra o título, a data e a hora do evento.
  revalidatePath('/membros/[id]', 'page')
}

const text = (formData: FormData, field: string) => {
  const value = formData.get(field)
  return value === null ? null : String(value).trim()
}

export async function saveEvent(_prev: EventFormState, formData: FormData): Promise<EventFormState> {
  await requireUser()

  const id = positiveId(formData.get('id'))
  const changes = parseEventCallField(formData.get('callChanges'))

  // Evento que já começou: só a chamada muda. Os campos de dados chegam desabilitados (ausentes) ou
  // com o valor atual; qualquer diferença é recusada.
  const current =
    id === null
      ? null
      : await prisma.event.findUnique({
          where: { id },
          select: { id: true, title: true, description: true, date: true, time: true },
        })
  if (current && hasStarted(toDateOnly(current.date), current.time)) {
    const title = text(formData, 'title')
    const description = text(formData, 'description')
    const date = text(formData, 'date')
    const time = text(formData, 'time')
    const changed =
      (title !== null && title !== current.title) ||
      (description !== null && (description || null) !== current.description) ||
      (date !== null && date !== toDateOnly(current.date)) ||
      (time !== null && time !== current.time)
    if (changed) return { error: LOCKED }
    await prisma.$transaction((tx) => applyEventCall(tx, current, changes))
    revalidateEvents()
    return { ok: true }
  }

  const title = text(formData, 'title') ?? ''
  const description = text(formData, 'description') || null
  const date = parseDateOnly(text(formData, 'date') ?? '')
  const time = parseTimeOfDay(text(formData, 'time') ?? '')

  const errors: Partial<Record<Field, string>> = {}
  if (!title) errors.title = 'Informe o título'
  if (!date) errors.date = 'Informe uma data válida'
  if (!time) errors.time = 'Informe a hora no formato HH:MM'
  if (Object.keys(errors).length > 0 || !date || !time) return { errors }

  const data = { title, description, date, time }
  await prisma.$transaction(async (tx) => {
    const saved =
      id === null ? await tx.event.create({ data }) : await tx.event.update({ where: { id }, data })
    await applyEventCall(tx, saved, changes)
  })

  revalidateEvents()
  return { ok: true }
}

export async function deleteEvent(id: number): Promise<DeleteEventResult> {
  await requireUser()
  // A action pode ser chamada com qualquer argumento: sem id, o deleteMany apagaria todos os eventos.
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: true }

  const event = await prisma.event.findUnique({ where: { id }, select: { date: true, time: true } })
  if (event && hasStarted(toDateOnly(event.date), event.time)) {
    return { ok: false, message: 'Este evento já começou e não pode mais ser excluído.' }
  }
  // deleteMany: excluir um evento que já não existe não é erro. A chamada vai junto (cascade).
  await prisma.event.deleteMany({ where: { id } })
  revalidateEvents()
  return { ok: true }
}
