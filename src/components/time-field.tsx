'use client'

import { useState } from 'react'
import { TimeInput } from '@mantine/dates'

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
  // Hora sem os minutos não é uma hora: o campo nativo devolve vazio e, num campo opcional, o que a
  // pessoa digitou sumiria sem aviso. Marca o campo e envia um valor que o servidor recusa.
  const [incomplete, setIncomplete] = useState(false)
  return (
    <>
      <TimeInput
        label={label}
        value={value}
        onChange={(event) => {
          setIncomplete(false)
          onChange(event.currentTarget.value)
        }}
        onBlur={(event) => setIncomplete(event.currentTarget.validity.badInput)}
        error={incomplete ? 'Hora incompleta: informe hora e minuto' : error}
        withAsterisk={withAsterisk}
        disabled={disabled}
      />
      <input type="hidden" name={name} value={incomplete ? INCOMPLETE : value} />
    </>
  )
}
