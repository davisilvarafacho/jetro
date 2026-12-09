'use client'

import { useState } from 'react'
import { TimePicker } from '@mantine/dates'
import classes from './date-field.module.css'

// Campo de hora do sistema: `HH:MM` de 24h, sempre separado da data. Vazio é ''.

const INCOMPLETE = 'incompleta'

type Props = {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  error?: string
  withAsterisk?: boolean
  disabled?: boolean
}

export function TimeField({ label, name, value, onChange, error, withAsterisk, disabled }: Props) {
  // Hora sem os minutos não é uma hora: o TimePicker devolve vazio e, num campo opcional, o que a
  // pessoa digitou sumiria sem aviso. Marca o campo e envia um valor que o servidor recusa.
  const [incomplete, setIncomplete] = useState(false)
  return (
    <TimePicker
      label={label}
      name={name}
      value={value}
      onChange={(next) => {
        setIncomplete(false)
        onChange(next)
      }}
      onBlur={(event) => {
        const typed = Array.from(event.currentTarget.querySelectorAll<HTMLInputElement>('input')).some(
          (input) => input.value !== '',
        )
        setIncomplete(typed && !value)
      }}
      error={incomplete ? 'Hora incompleta: informe hora e minuto' : error}
      hiddenInputProps={incomplete ? { value: INCOMPLETE } : undefined}
      withAsterisk={withAsterisk}
      disabled={disabled}
      clearable={!withAsterisk}
      clearButtonProps={{ 'aria-label': `Limpar ${label.toLowerCase()}` }}
      classNames={{ field: classes.field }}
      hoursPlaceholder="hh"
      minutesPlaceholder="mm"
      hoursInputLabel="Horas"
      minutesInputLabel="Minutos"
      // Como no campo de data: com os 2ch que o Mantine reserva, o "mm" saía cortado na Figtree.
      hoursInputProps={{ style: { width: 'calc(3ch + 0.3em)' } }}
      minutesInputProps={{ style: { width: 'calc(3ch + 0.3em)' } }}
    />
  )
}
