'use client'

import { useActionState, useState } from 'react'
import { Button, Drawer, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { useResizableDrawer } from '@/components/resizable-drawer'
import type { ParameterRow } from '@/lib/parameters'
import { saveParameter, type ParameterFormState } from './actions'
import classes from './parameter-drawer.module.css'

const initialState: ParameterFormState = {}

function ParameterForm({ parameter, onClose }: { parameter: ParameterRow; onClose: () => void }) {
  const [state, formAction, pending] = useActionState(
    async (prev: ParameterFormState, formData: FormData) => {
      const result = await saveParameter(prev, formData)
      if (result.ok) {
        notifications.show({ message: 'Parâmetro salvo', color: 'floresta' })
        onClose()
      }
      return result
    },
    initialState,
  )
  // Campo controlado: a ação reinicia o formulário e apagaria o que foi digitado quando há erro.
  const [value, setValue] = useState(parameter.value)
  // Esconde o erro assim que o campo é editado; volta a valer no próximo envio.
  const [editedFor, setEditedFor] = useState<ParameterFormState | null>(null)
  const error = editedFor === state ? undefined : state.errors?.value

  return (
    <form action={formAction} className={classes.form} noValidate>
      <input type="hidden" name="code" value={parameter.code} />
      <div className={classes.fields}>
        <dl className={classes.info}>
          <dt>Descrição</dt>
          <dd>{parameter.description}</dd>
        </dl>
        <TextInput
          label="Valor"
          name="value"
          withAsterisk
          inputMode="numeric"
          value={value}
          onChange={(event) => {
            setValue(event.currentTarget.value)
            setEditedFor(state)
          }}
          error={error}
          data-autofocus
        />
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
  parameter: ParameterRow | null
  onClose: () => void
}

export function ParameterDrawer({ opened, parameter, onClose }: DrawerProps) {
  const { size, handle } = useResizableDrawer('configuracoes')

  return (
    <Drawer.Root className={classes.root} opened={opened} onClose={onClose} position="right" size={size}>
      <Drawer.Overlay color="#14261F" backgroundOpacity={0.45} />
      <Drawer.Content>
        {handle}
        <Drawer.Header className={classes.header}>
          <div>
            <Drawer.Title className={classes.title}>Editar parâmetro</Drawer.Title>
            <p className={`${classes.subtitle} ${classes.code}`}>{parameter?.code}</p>
          </div>
          <Drawer.CloseButton aria-label="Fechar" />
        </Drawer.Header>
        <Drawer.Body className={classes.body}>
          {parameter && <ParameterForm key={parameter.code} parameter={parameter} onClose={onClose} />}
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  )
}
