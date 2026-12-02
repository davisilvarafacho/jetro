'use client'

import { useActionState, useState } from 'react'
import { Button, Drawer, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { EMPTY_DRAFT, GroupMembersField, type GroupMemberDraft } from '@/components/group-members-field'
import { useServiceLoadWarning } from '@/components/service-load-warning'
import { RemoteSelect } from '@/components/remote-select'
import { useResizableDrawer } from '@/components/resizable-drawer'
import type { GroupRow } from '@/lib/groups'
import type { PersonRef } from '@/lib/members'
import { fullName, personDetail } from '@/lib/person-name'
import { searchMembers } from '../lookups'
import { saveCell, type CellFormState } from './actions'
import classes from './cell-drawer.module.css'

export type CellRow = GroupRow

const personValue = (p: PersonRef) => String(p.id)
const personLabel = (p: PersonRef) => fullName(p)

// Busca de líder: 25 membros por vez, com busca no servidor.
const fetchMembers = (q: string, last: PersonRef | null) =>
  searchMembers({
    q,
    after: last ? { firstName: last.firstName, lastName: last.lastName, id: last.id } : undefined,
  })

const initialState: CellFormState = {}

type FormProps = { cell: CellRow | null; onClose: () => void }

function CellForm({ cell, onClose }: FormProps) {
  const [state, formAction, pending] = useActionState(
    async (prev: CellFormState, formData: FormData) => {
      const result = await saveCell(prev, formData)
      if (result.ok) {
        notifications.show({ message: 'Célula salva', color: 'floresta' })
        onClose()
      }
      return result
    },
    initialState,
  )
  // Campos controlados: a ação reinicia o formulário e apagaria o que foi digitado quando há erro.
  const [name, setName] = useState(cell?.name ?? '')
  const [leader, setLeader] = useState<PersonRef | null>(cell?.leader ?? null)
  // A lista de membros é paginada: o formulário guarda só o que foi mudado nela.
  const [draft, setDraft] = useState<GroupMemberDraft>(EMPTY_DRAFT)
  // Aviso de sobrecarga ao pôr alguém para liderar ou servir em mais um grupo.
  const loadWarning = useServiceLoadWarning('cell', cell?.id ?? null)
  // Esconde o erro de um campo assim que ele é editado; volta a valer no próximo envio.
  const [edited, setEdited] = useState<{ state: CellFormState; fields: string[] }>({
    state,
    fields: [],
  })
  const touch = (field: string) =>
    setEdited((e) => ({ state, fields: e.state === state ? [...e.fields, field] : [field] }))
  const errorFor = (field: keyof NonNullable<CellFormState['errors']>) =>
    edited.state === state && edited.fields.includes(field) ? undefined : state.errors?.[field]

  return (
    <form action={formAction} className={classes.form} noValidate>
      {cell && <input type="hidden" name="id" value={cell.id} />}
      <div className={classes.fields}>
        <TextInput
          label="Nome"
          name="name"
          withAsterisk
          placeholder="Ex.: Jovens"
          value={name}
          onChange={(event) => {
            setName(event.currentTarget.value)
            touch('name')
          }}
          error={errorFor('name')}
        />
        <RemoteSelect
          label="Líder"
          name="leaderId"
          withAsterisk
          description="Escolha entre os membros cadastrados."
          placeholder="Busque pelo nome ou CPF"
          nothingFoundMessage="Nenhum membro encontrado"
          fetchPage={fetchMembers}
          getValue={personValue}
          getLabel={personLabel}
          getDescription={personDetail}
          value={leader}
          onChange={(value) => {
            const apply = () => {
              setLeader(value)
              touch('leaderId')
            }
            // Quem já lidera esta célula não ganha uma a mais.
            if (value && value.id !== cell?.leader.id) loadWarning.confirm(value, 'lead', apply)
            else apply()
          }}
          error={errorFor('leaderId')}
        />
        <GroupMembersField
          kind="cell"
          groupId={cell?.id ?? null}
          leader={leader}
          draft={draft}
          onChange={setDraft}
          confirmServe={(person, apply) => loadWarning.confirm(person, 'serve', apply)}
        />
      </div>
      {loadWarning.modal}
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
  cell: CellRow | null
  onClose: () => void
}

export function CellDrawer({ opened, cell, onClose }: DrawerProps) {
  const { size, handle } = useResizableDrawer('celulas')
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
              {cell ? 'Editar célula' : 'Nova célula'}
            </Drawer.Title>
            <p className={classes.subtitle}>
              {cell ? cell.name : 'Dê um nome à célula e escolha quem a lidera.'}
            </p>
          </div>
          <Drawer.CloseButton aria-label="Fechar" />
        </Drawer.Header>
        <Drawer.Body className={classes.body}>
          <CellForm
            key={cell?.id ?? 'new'}
            cell={cell}
            onClose={onClose}
          />
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  )
}
