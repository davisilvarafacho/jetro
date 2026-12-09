'use client'

import { startTransition, useActionState, useCallback, useMemo, useRef, useState } from 'react'
import { Button, Drawer, Select, TextInput } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import {
  MemberDataFields,
  emptyMemberData,
  toYesNo,
  type MemberDataValues,
} from '@/components/member-data-fields'
import { RemoteMultiSelect, RemoteSelect } from '@/components/remote-select'
import { useResizableDrawer } from '@/components/resizable-drawer'
import { maskCep } from '@/lib/address'
import { maskCpf } from '@/lib/cpf'
import { fullName, personDetail } from '@/lib/person-name'
import type { GroupOption } from '@/lib/groups'
import type { MemberDataField } from '@/lib/member-data'
import type { MemberRow, PersonRef } from '@/lib/members'
import { MEMBER_POSITION, MEMBER_POSITIONS, positionLabel } from '@/lib/member-positions'
import { maskPhone } from '@/lib/phone'
import { useFocusFirstError } from '@/lib/use-focus-first-error'
import { searchGroups, searchMembers } from '../lookups'
import { saveMember, type MemberFormState } from './actions'
import classes from './member-drawer.module.css'

const initialState: MemberFormState = {}

function memberData(member: MemberRow | null): MemberDataValues {
  if (!member) return emptyMemberData
  return {
    cpf: maskCpf(member.cpf),
    firstName: member.firstName,
    lastName: member.lastName,
    phone: maskPhone(member.phone ?? ''),
    cep: maskCep(member.cep ?? ''),
    state: member.state ?? '',
    city: member.city ?? '',
    neighborhood: member.neighborhood ?? '',
    street: member.street ?? '',
    number: member.number ?? '',
    complement: member.complement ?? '',
    religion: member.religion ?? '',
    birthDate: member.birthDate ?? '',
    conversionDate: member.conversionDate ?? '',
    married: toYesNo(member.married),
    hasChildren: toYesNo(member.hasChildren),
    notes: member.notes ?? '',
  }
}

const personValue = (p: PersonRef) => String(p.id)
const personLabel = (p: PersonRef) => fullName(p)
const groupValue = (g: GroupOption) => String(g.id)
const groupLabel = (g: GroupOption) => g.name
const POSITION_OPTIONS = MEMBER_POSITIONS.map((p) => ({ value: String(p), label: positionLabel(p) }))

// Busca de ministérios ou células para o seletor, sem os que a pessoa (selfId) lidera.
const groupFetcher =
  (kind: 'ministry' | 'cell', selfId: number | undefined) => (q: string, last: GroupOption | null) =>
    searchGroups(kind, { q, after: last ? { name: last.name } : undefined, excludeLeaderId: selfId })

type FormProps = { member: MemberRow | null; onClose: () => void }

function MemberForm({ member, onClose }: FormProps) {
  const [state, formAction, pending] = useActionState(
    async (prev: MemberFormState, formData: FormData) => {
      const result = await saveMember(prev, formData)
      if (result.ok) {
        notifications.show({ message: 'Membro salvo', color: 'floresta' })
        onClose()
      }
      return result
    },
    initialState,
  )
  const formRef = useRef<HTMLFormElement>(null)
  useFocusFirstError(formRef, state.errors)
  // Campos controlados: o estado é a fonte da verdade do formulário.
  const [data, setData] = useState(() => memberData(member))
  const [parca, setParca] = useState<PersonRef | null>(member?.parca ?? null)
  const [position, setPosition] = useState(() => String(member?.position ?? MEMBER_POSITION.Member))
  // Participação: só os vínculos de sublíder/membro; os grupos que a pessoa lidera ficam de fora.
  const participating = (kind: 'ministry' | 'cell') =>
    member?.participates.filter((g) => g.kind === kind).map(({ id, name }) => ({ id, name })) ?? []
  const [ministries, setMinistries] = useState<GroupOption[]>(() => participating('ministry'))
  const [cells, setCells] = useState<GroupOption[]>(() => participating('cell'))
  // Esconde o erro de um campo assim que ele é editado; volta a valer no próximo envio.
  const [edited, setEdited] = useState<{ state: MemberFormState; fields: string[] }>({ state, fields: [] })
  const touch = (field: string) =>
    setEdited((e) => ({ state, fields: e.state === state ? [...e.fields, field] : [field] }))
  const errorFor = (field: keyof NonNullable<MemberFormState['errors']>) =>
    edited.state === state && edited.fields.includes(field) ? undefined : state.errors?.[field]
  const changeData = (field: MemberDataField, value: string) => {
    setData((d) => ({ ...d, [field]: value }))
    touch(field)
  }

  // Opções vêm do servidor, 25 por vez. Fora delas: a própria pessoa (não é parça de si mesma) e os
  // grupos que ela lidera.
  const selfId = member?.id
  const fetchMembers = useCallback(
    (q: string, last: PersonRef | null) =>
      searchMembers({
        q,
        after: last ? { firstName: last.firstName, lastName: last.lastName, id: last.id } : undefined,
        excludeIds: selfId ? [selfId] : undefined,
      }),
    [selfId],
  )
  const fetchMinistries = useMemo(() => groupFetcher('ministry', selfId), [selfId])
  const fetchCells = useMemo(() => groupFetcher('cell', selfId), [selfId])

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
      {member && <input type="hidden" name="id" value={member.id} />}
      <div className={classes.fields}>
        <MemberDataFields values={data} onChange={changeData} errorFor={errorFor} withConversionDate />
        <div className={classes.group}>
          <h3 className={classes.groupTitle}>Igreja</h3>
          <Select
            label="Cargo"
            name="position"
            required
            data={POSITION_OPTIONS}
            value={position}
            onChange={(value) => {
              setPosition(value ?? '')
              touch('position')
            }}
            error={errorFor('position')}
            allowDeselect={false}
          />
        </div>
        <div className={classes.group}>
          <h3 className={classes.groupTitle}>Cuidado</h3>
          <RemoteSelect
            label="Parça"
            name="parcaId"
            description="Um segundo líder, mais pessoal: sabe da vida, amigos, família, por onde anda"
            placeholder="Busque pelo nome ou CPF"
            nothingFoundMessage="Nenhum membro encontrado"
            fetchPage={fetchMembers}
            getValue={personValue}
            getLabel={personLabel}
            getDescription={personDetail}
            value={parca}
            onChange={(value) => {
              setParca(value)
              touch('parcaId')
            }}
            error={errorFor('parcaId')}
            clearable
          />
        </div>
        <div className={classes.group}>
          <h3 className={classes.groupTitle}>Participação</h3>
          <RemoteMultiSelect
            label="Ministérios"
            name="ministryIds"
            placeholder={ministries.length ? undefined : 'Busque um ministério'}
            nothingFoundMessage="Nenhum ministério encontrado"
            fetchPage={fetchMinistries}
            getValue={groupValue}
            getLabel={groupLabel}
            value={ministries}
            onChange={setMinistries}
          />
          <RemoteMultiSelect
            label="Células"
            name="cellIds"
            placeholder={cells.length ? undefined : 'Busque uma célula'}
            nothingFoundMessage="Nenhuma célula encontrada"
            fetchPage={fetchCells}
            getValue={groupValue}
            getLabel={groupLabel}
            value={cells}
            onChange={setCells}
          />
        </div>
        <div className={classes.group}>
          <h3 className={classes.groupTitle}>Integração</h3>
          <TextInput
            type="text"
            inputMode="numeric"
            label="ID do cadastro na inChurch"
            name="inChurchId"
            description="Usado para abrir a ficha correspondente no painel inChurch."
            defaultValue={member?.inChurchId ?? ''}
            onChange={() => touch('inChurchId')}
            error={errorFor('inChurchId')}
          />
        </div>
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
  member: MemberRow | null
  onClose: () => void
}

export function MemberDrawer({ opened, member, onClose }: DrawerProps) {
  const { size, handle } = useResizableDrawer('membros')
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
              {member ? 'Editar membro' : 'Novo membro'}
            </Drawer.Title>
            <p className={classes.subtitle}>
              {member ? fullName(member) : 'Cadastre uma pessoa e escolha o parça dela.'}
            </p>
          </div>
          <Drawer.CloseButton aria-label="Fechar" />
        </Drawer.Header>
        <Drawer.Body className={classes.body}>
          <MemberForm key={member?.id ?? 'new'} member={member} onClose={onClose} />
        </Drawer.Body>
      </Drawer.Content>
    </Drawer.Root>
  )
}
