'use client'

import { useActionState, useState } from 'react'
import { Button, Modal, Textarea, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { DateField } from '@/components/date-field'
import { TimeField } from '@/components/time-field'
import { todayDateOnly } from '@/lib/date-only'
import { saveOccurrence, type OccurrenceFormState } from './actions'
import classes from './history.module.css'

const initialState: OccurrenceFormState = {}

function OccurrenceForm({ memberId, onClose }: { memberId: number; onClose: () => void }) {
  const [state, formAction, pending] = useActionState(
    async (prev: OccurrenceFormState, formData: FormData) => {
      const result = await saveOccurrence(prev, formData)
      if (result.ok) {
        notifications.show({ message: 'Acontecimento registrado', color: 'floresta' })
        onClose()
      }
      return result
    },
    initialState,
  )
  // Campos controlados: a ação reinicia o formulário e apagaria o que foi digitado quando há erro.
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(todayDateOnly)
  const [time, setTime] = useState('')
  const [description, setDescription] = useState('')
  // Esconde o erro de um campo assim que ele é editado; volta a valer no próximo envio.
  const [edited, setEdited] = useState<{ state: OccurrenceFormState; fields: string[] }>({
    state,
    fields: [],
  })
  const touch = (field: string) =>
    setEdited((e) => ({ state, fields: e.state === state ? [...e.fields, field] : [field] }))
  const errorFor = (field: keyof NonNullable<OccurrenceFormState['errors']>) =>
    edited.state === state && edited.fields.includes(field) ? undefined : state.errors?.[field]

  return (
    <form action={formAction} className={classes.form} noValidate>
      <input type="hidden" name="memberId" value={memberId} />
      <TextInput
        label="O que aconteceu"
        name="title"
        withAsterisk
        placeholder="Ex.: Quebrou a perna"
        value={title}
        onChange={(e) => {
          setTitle(e.currentTarget.value)
          touch('title')
        }}
        error={errorFor('title')}
        data-autofocus
      />
      <div className={classes.whenFields}>
        <DateField
          label="Data"
          name="date"
          withAsterisk
          value={date}
          onChange={(value) => {
            setDate(value)
            touch('date')
          }}
          error={errorFor('date')}
        />
        <TimeField
          label="Hora"
          name="time"
          value={time}
          onChange={(value) => {
            setTime(value)
            touch('time')
          }}
          error={errorFor('time')}
        />
      </div>
      <Textarea
        label="Descrição"
        name="description"
        autosize
        minRows={2}
        value={description}
        onChange={(e) => setDescription(e.currentTarget.value)}
      />
      <div className={classes.formActions}>
        <Button variant="default" type="button" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" loading={pending}>
          Registrar
        </Button>
      </div>
    </form>
  )
}

export function OccurrenceModal({
  opened,
  memberId,
  onClose,
}: {
  opened: boolean
  memberId: number
  onClose: () => void
}) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      centered
      radius="lg"
      padding={28}
      size={480}
      overlayProps={{ color: '#14261F', backgroundOpacity: 0.45 }}
      title="Registrar acontecimento"
      classNames={{ title: classes.modalTitle }}
    >
      {/* Montado só aberto: cada abertura começa com o formulário limpo. */}
      {opened && <OccurrenceForm memberId={memberId} onClose={onClose} />}
    </Modal>
  )
}
