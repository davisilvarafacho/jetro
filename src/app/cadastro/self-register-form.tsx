'use client'

import { startTransition, useActionState, useRef, useState } from 'react'
import { Alert, Button } from '@mantine/core'
import { IconCircleCheck } from '@tabler/icons-react'
import { MemberDataFields, emptyMemberData } from '@/components/member-data-fields'
import type { MemberDataField } from '@/lib/member-data'
import { useFocusFirstError } from '@/lib/use-focus-first-error'
import { selfRegister, type SelfRegisterState } from './actions'
import classes from './cadastro.module.css'

const initialState: SelfRegisterState = {}

export function SelfRegisterForm() {
  const [state, formAction, pending] = useActionState(selfRegister, initialState)
  const formRef = useRef<HTMLFormElement>(null)
  useFocusFirstError(formRef, state.errors)
  // Controlado: o estado é a fonte da verdade do formulário.
  const [data, setData] = useState(emptyMemberData)
  // Esconde o erro de um campo assim que ele é editado; volta a valer no próximo envio.
  const [edited, setEdited] = useState<{ state: SelfRegisterState; fields: string[] }>({ state, fields: [] })
  const errorFor = (field: MemberDataField) =>
    edited.state === state && edited.fields.includes(field) ? undefined : state.errors?.[field]
  const changeData = (field: MemberDataField, value: string) => {
    setData((d) => ({ ...d, [field]: value }))
    setEdited((e) => ({ state, fields: e.state === state ? [...e.fields, field] : [field] }))
  }
  // Depois de um cadastro feito, "Novo cadastro" volta ao formulário vazio.
  const [doneState, setDoneState] = useState<SelfRegisterState | null>(null)

  if (state.ok && doneState !== state) {
    return (
      <div className={classes.form}>
        <Alert
          role="status"
          color="floresta"
          radius="md"
          variant="light"
          icon={<IconCircleCheck size={22} />}
        >
          Cadastro feito, {state.firstName}! Seja bem-vindo(a).
        </Alert>
        <Button
          variant="default"
          fullWidth
          h={52}
          fz={17}
          onClick={() => {
            setData(emptyMemberData)
            setDoneState(state)
          }}
        >
          Novo cadastro
        </Button>
      </div>
    )
  }

  return (
    <form
      ref={formRef}
      onSubmit={(event) => {
        // Envio sem o reset automático do <form action>: ele desmarcava os rádios no DOM (o estado
        // continuava marcado) e o reenvio perdia a resposta.
        event.preventDefault()
        const formData = new FormData(event.currentTarget)
        startTransition(() => formAction(formData))
      }}
      className={classes.form}
      noValidate
    >
      <MemberDataFields values={data} onChange={changeData} errorFor={errorFor} />
      <Button type="submit" fullWidth h={52} fz={17} loading={pending}>
        Cadastrar
      </Button>
    </form>
  )
}
