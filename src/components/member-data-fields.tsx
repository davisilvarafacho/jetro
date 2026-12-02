'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Autocomplete,
  Group,
  Loader,
  Radio,
  Select,
  Textarea,
  TextInput,
  type ComboboxItem,
  type OptionsFilter,
} from '@mantine/core'
import { useHotkeys } from '@mantine/hooks'
import { notifications } from '@mantine/notifications'
import { DateField } from '@/components/date-field'
import { lookupCep, maskCep, UFS, type CepAddress } from '@/lib/address'
import { maskCpf, onlyDigits, randomCpf } from '@/lib/cpf'
import { todayDateOnly } from '@/lib/date-only'
import type { MemberDataField } from '@/lib/member-data'
import { maskPhone } from '@/lib/phone'
import classes from './member-data-fields.module.css'

// Tudo como texto, do jeito que o formulário envia: datas `YYYY-MM-DD`, Sim/Não como 'sim' | 'nao' | ''.
export type MemberDataValues = Record<MemberDataField, string>

export const emptyMemberData: MemberDataValues = {
  cpf: '',
  firstName: '',
  lastName: '',
  phone: '',
  cep: '',
  state: '',
  city: '',
  neighborhood: '',
  street: '',
  number: '',
  complement: '',
  religion: '',
  birthDate: '',
  conversionDate: '',
  married: '',
  hasChildren: '',
  notes: '',
}

// "Minas Gerais (MG)": a busca acha pelo nome ou pela sigla.
const UF_OPTIONS = UFS.map(([value, name]) => ({ value, label: `${name} (${value})` }))

// Só sugestões: o campo de religião continua aceitando qualquer texto.
const RELIGIONS = [
  'Católica',
  'Evangélica',
  'Presbiteriana',
  'Batista',
  'Assembleia de Deus',
  'Metodista',
  'Luterana',
  'Adventista',
  'Pentecostal',
  'Espírita',
  'Umbanda',
  'Candomblé',
  'Testemunha de Jeová',
  'Mórmon',
  'Judaica',
  'Islâmica',
  'Budista',
  'Sem religião',
  'Ateu',
  'Agnóstico',
]

// Busca sem acento e sem diferenciar maiúsculas: "catolica" acha "Católica".
const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
const religionFilter: OptionsFilter = ({ options, search }) => {
  const term = fold(search.trim())
  return (options as ComboboxItem[]).filter((option) => fold(option.label).includes(term))
}

// Atalho de desenvolvimento: F9 preenche o formulário com estes dados (o CPF é sorteado a cada vez,
// porque precisa ser único no banco).
const DEV_SAMPLE: Omit<MemberDataValues, 'cpf' | 'conversionDate'> = {
  firstName: 'Maria',
  lastName: 'Teste da Silva',
  phone: '(31) 98765-4321',
  birthDate: '1990-05-15',
  religion: 'Católica',
  married: 'sim',
  hasChildren: 'nao',
  cep: '30130-010',
  state: 'MG',
  city: 'Belo Horizonte',
  neighborhood: 'Centro',
  street: 'Praça Sete de Setembro',
  number: '100',
  complement: 'Apto 201',
  notes: 'Cadastro de teste preenchido pelo atalho F9.',
}

export const toYesNo = (value: boolean | null) => (value === null ? '' : value ? 'sim' : 'nao')

type Props = {
  values: MemberDataValues
  onChange: (field: MemberDataField, value: string) => void
  errorFor: (field: MemberDataField) => string | undefined
  // A data de conversão só se edita no cadastro interno; o auto-cadastro grava o dia de hoje.
  withConversionDate?: boolean
}

export function MemberDataFields({ values, onChange, errorFor, withConversionDate = false }: Props) {
  // Consulta de CEP no ViaCEP: com os 8 números, preenche rua, bairro, cidade e estado.
  const [cepLookup, setCepLookup] = useState<{ loading: boolean; notFound?: boolean; failed?: boolean }>({
    loading: false,
  })
  const cepRequest = useRef<AbortController | null>(null)
  const streetRef = useRef<HTMLInputElement>(null)
  const numberRef = useRef<HTMLInputElement>(null)
  // O que a última consulta preencheu, para saber o que a pessoa não mexeu depois.
  const autofilled = useRef<Partial<CepAddress>>({})
  useEffect(() => () => cepRequest.current?.abort(), [])

  // Só em desenvolvimento; vale mesmo com o cursor dentro de um campo (lista de tags ignoradas vazia).
  useHotkeys(
    [
      [
        'F9',
        () => {
          if (process.env.NODE_ENV !== 'development') return
          const sample: Partial<MemberDataValues> = { ...DEV_SAMPLE, cpf: maskCpf(randomCpf()) }
          if (withConversionDate) sample.conversionDate = todayDateOnly()
          for (const [field, value] of Object.entries(sample)) onChange(field as MemberDataField, value)
          notifications.show({ message: 'Formulário preenchido com dados de teste (F9)', color: 'floresta' })
        },
      ],
    ],
    [],
  )

  function changeCep(masked: string) {
    onChange('cep', masked)
    // Só vale a resposta do último CEP digitado.
    cepRequest.current?.abort()
    const digits = onlyDigits(masked)
    if (digits.length !== 8) {
      setCepLookup({ loading: false })
      return
    }
    const request = new AbortController()
    cepRequest.current = request
    setCepLookup({ loading: true })
    lookupCep(digits, request.signal)
      .then((address) => {
        if (!address) {
          setCepLookup({ loading: false, notFound: true })
          return
        }
        // CEP de cidade inteira vem sem rua e bairro: o campo vazio é limpo só se ainda tiver o que a
        // consulta anterior preencheu; o que a pessoa digitou à mão fica.
        for (const key of ['street', 'neighborhood', 'city', 'state'] as const) {
          if (address[key]) onChange(key, address[key])
          else if (values[key] && values[key] === autofilled.current[key]) onChange(key, '')
        }
        autofilled.current = address
        setCepLookup({ loading: false })
        // Próximo campo a preencher: o número, ou a rua quando o CEP não a trouxe.
        ;(address.street ? numberRef : streetRef).current?.focus()
      })
      .catch(() => {
        if (!request.signal.aborted) setCepLookup({ loading: false, failed: true })
      })
  }

  const field = (name: MemberDataField, mask: (v: string) => string = (v) => v) => ({
    name,
    value: values[name],
    onChange: (event: { currentTarget: { value: string } }) =>
      onChange(name, mask(event.currentTarget.value)),
    error: errorFor(name),
  })
  const date = (name: MemberDataField, label: string, minDate?: string) => (
    <DateField
      label={label}
      name={name}
      value={values[name]}
      onChange={(value) => onChange(name, value)}
      error={errorFor(name)}
      minDate={minDate}
      maxDate={todayDateOnly()}
    />
  )
  const yesNo = (name: MemberDataField, label: string) => (
    <Radio.Group
      label={label}
      name={name}
      value={values[name] || null}
      onChange={(value) => onChange(name, value)}
      error={errorFor(name)}
    >
      <Group gap="lg" mt={8}>
        <Radio value="sim" label="Sim" />
        <Radio value="nao" label="Não" />
      </Group>
    </Radio.Group>
  )

  const religion = (
    <Autocomplete
      label="Religião"
      name="religion"
      data={RELIGIONS}
      filter={religionFilter}
      value={values.religion}
      onChange={(value) => onChange('religion', value)}
      error={errorFor('religion')}
      placeholder="Escolha uma sugestão ou escreva"
    />
  )

  return (
    <>
      <TextInput
        label="CPF"
        withAsterisk
        inputMode="numeric"
        placeholder="000.000.000-00"
        classNames={{ input: classes.digits }}
        {...field('cpf', maskCpf)}
      />
      <div className={classes.row2}>
        <TextInput label="Nome" withAsterisk autoComplete="given-name" {...field('firstName')} />
        <TextInput label="Sobrenome" withAsterisk autoComplete="family-name" {...field('lastName')} />
      </div>
      <div className={classes.row2}>
        <TextInput
          label="Telefone"
          withAsterisk
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="(00) 00000-0000"
          classNames={{ input: classes.digits }}
          {...field('phone', maskPhone)}
        />
        {date('birthDate', 'Data de nascimento', '1900-01-01')}
      </div>
      {withConversionDate ? (
        <div className={classes.row2}>
          {religion}
          {date('conversionDate', 'Data de conversão')}
        </div>
      ) : (
        religion
      )}
      <div className={classes.row2}>
        {yesNo('married', 'É casado(a)?')}
        {yesNo('hasChildren', 'Tem filhos?')}
      </div>
      <div className={classes.group}>
        <h3 className={classes.groupTitle}>Endereço</h3>
        <div className={classes.row2}>
          <TextInput
            label="CEP"
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="00000-000"
            classNames={{ input: classes.digits }}
            {...field('cep')}
            onChange={(event) => changeCep(maskCep(event.currentTarget.value))}
            rightSection={cepLookup.loading ? <Loader size="xs" aria-label="Buscando endereço" /> : undefined}
            aria-busy={cepLookup.loading}
            error={
              errorFor('cep') ??
              (cepLookup.notFound ? 'CEP não encontrado. Confira os números ou preencha o endereço.' : undefined)
            }
            description={
              cepLookup.failed ? 'Não foi possível buscar o endereço agora. Preencha os campos abaixo.' : undefined
            }
          />
          <Select
            label="Estado"
            name="state"
            data={UF_OPTIONS}
            value={values.state || null}
            onChange={(value) => onChange('state', value ?? '')}
            error={errorFor('state')}
            placeholder="Escolha o estado"
            nothingFoundMessage="Nenhum estado encontrado"
            autoComplete="address-level1"
            searchable
            clearable
          />
        </div>
        <div className={classes.row2}>
          <TextInput label="Cidade" autoComplete="address-level2" {...field('city')} />
          <TextInput label="Bairro" autoComplete="address-level3" {...field('neighborhood')} />
        </div>
        <TextInput label="Rua" autoComplete="address-line1" ref={streetRef} {...field('street')} />
        <div className={classes.row2}>
          <TextInput label="Número" ref={numberRef} {...field('number')} />
          <TextInput label="Complemento" autoComplete="address-line2" placeholder="Apto, bloco, casa…" {...field('complement')} />
        </div>
      </div>
      <Textarea label="Observações" autosize minRows={3} {...field('notes')} />
    </>
  )
}
