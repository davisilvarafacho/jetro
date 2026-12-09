'use client'

import { useActionState, useState } from 'react'
import { Button, Drawer, Textarea, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { DateField } from '@/components/date-field'
import { useResizableDrawer } from '@/components/resizable-drawer'
import { TimeField } from '@/components/time-field'
import type { EventRow } from '@/lib/events'
import { saveEvent, type EventFormState } from './actions'
import { EMPTY_CALL_DRAFT, EventCallField, type EventCallDraft } from './event-call-field'
import classes from './event-drawer.module.css'

const initialState: EventFormState = {}

type FormProps = { event: EventRow | null; onClose: () => void }

function EventForm({ event, onClose }: FormProps) {
  const [state, formAction, pending] = useActionState(
    async (prev: EventFormState, formData: FormData) => {
      const result = await saveEvent(prev, formData)
      if (result.ok) {
        notifications.show({ message: 'Evento salvo', color: 'floresta' })
        onClose()
      } else if (result.error) {
        notifications.show({ message: result.error, color: 'red' })
      }
      return result
    },
    initialState,
  )
  // Campos controlados: a ação reinicia o formulário e apagaria o que foi digitado quando há erro.
  const [title, setTitle] = useState(event?.title ?? '')
  const [description, setDescription] = useState(event?.description ?? '')
  // `YYYY-MM-DD` e `HH:MM`, separados, como o servidor guarda.
  const [date, setDate] = useState(event?.date ?? '')
  const [time, setTime] = useState(event?.time ?? '')
  const [draft, setDraft] = useState<EventCallDraft>(EMPTY_CALL_DRAFT)
  // Depois do início, só a chamada muda (o servidor recusa o resto).
  const locked = event?.started ?? false
  // Esconde o erro de um campo assim que ele é editado; volta a valer no próximo envio.
  const [edited, setEdited] = useState<{ state: EventFormState; fields: string[] }>({
    state,
    fields: [],
  })
  const touch = (field: string) =>
    setEdited((e) => ({ state, fields: e.state === state ? [...e.fields, field] : [field] }))
  const errorFor = (field: keyof NonNullable<EventFormState['errors']>) =>
    edited.state === state && edited.fields.includes(field) ? undefined : state.errors?.[field]

  return (
    <form action={formAction} className={classes.form} noValidate>
      {event && <input type="hidden" name="id" value={event.id} />}
      <div className={classes.fields}>
        {locked && (
          <p className={classes.locked}>
            Este evento já começou: título, descrição, data e hora ficam como estão. A chamada continua
            aberta.
          </p>
        )}
        <TextInput
          label="Título"
          name="title"
          withAsterisk
          placeholder="Ex.: Culto de Natal"
          disabled={locked}
          value={title}
          onChange={(e) => {
            setTitle(e.currentTarget.value)
            touch('title')
          }}
          error={errorFor('title')}
        />
        <Textarea
          label="Descrição"
          name="description"
          autosize
          minRows={2}
          disabled={locked}
          value={description}
          onChange={(e) => setDescription(e.currentTarget.value)}
        />
        <div className={classes.when}>
          <DateField
            label="Data de início"
            name="date"
            withAsterisk
            disabled={locked}
            value={date}
            onChange={(value) => {
              setDate(value)
              touch('date')
            }}
            error={errorFor('date')}
          />
          <TimeField
            label="Hora de início"
            name="time"
            withAsterisk
            disabled={locked}
            value={time}
            onChange={(value) => {
              setTime(value)
              touch('time')
            }}
            error={errorFor('time')}
          />
        </div>
        <EventCallField eventId={event?.id ?? null} draft={draft} onChange={setDraft} />
      </div>
      <div className={classes.footer}>
        <Button variant="default" type="button" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" loading={pending}>
          Salvar
        </Button>
      </div>
    </form>
  )
}

type DrawerProps = {
  opened: boolean
  event: EventRow | null
  onClose: () => void
}

export function EventDrawer({ opened, event, onClose }: DrawerProps) {
  const { size, handle } = useResizableDrawer('eventos')
  return (
    <Drawer.Root
      className={classes.root}
      opened={opened}
      onClose={onClose}
      position="right"
      size={size}
    >
      <Drawer.Overlay color="#14261F" backgroundOpacity={0.45} />
      <Drawer.Content>
        {handle}
        <Drawer.Header className={classes.header}>
          <div>
            <Drawer.Title className={classes.title}>
              {event ? 'Editar evento' : 'Novo evento'}
            </Drawer.Title>
            <p className={classes.subtitle}>
              {event ? event.title : 'Informe o dia e a hora, e registre quem participou e quem serviu.'}
            </p>
          </div>
          <Drawer.CloseButton aria-label="Fechar" />
        </Drawer.Header>
        <Drawer.Body className={classes.body}>
          <EventForm key={event?.id ?? 'new'} event={event} onClose={onClose} />
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  )
}
