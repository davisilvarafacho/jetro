'use client'

import { useState } from 'react'
import { MaskedDateInput } from '@mantine/dates'
// O locale do dayjs precisa ser registrado no navegador, então o import fica num módulo de cliente.
import 'dayjs/locale/pt-br'
import classes from './date-field.module.css'

// Campo de data "só dia" do sistema: dia, mês e ano digitados com teclado numérico (as barras já
// ficam no lugar e o cursor pula sozinho), ou escolhidos no calendário: clicar no título do mês
// sobe para os meses do ano e, de novo, para os anos da década.
// Trabalha com `YYYY-MM-DD`, como as datas do servidor; vazio é ''.

const INCOMPLETE = 'incompleta'

type Props = {
  label: string
  name: string
  value: string
  onChange: (value: string) => void
  error?: string
  withAsterisk?: boolean
  disabled?: boolean
  // `YYYY-MM-DD`
  minDate?: string
  maxDate?: string
}

export function DateField({ label, name, value, onChange, error, withAsterisk, disabled, minDate, maxDate }: Props) {
  // Dia e mês digitados sem o ano não formam uma data: o componente devolve vazio e, num campo
  // opcional, o que a pessoa digitou sumiria sem aviso. Marca o campo e envia um valor que o
  // servidor recusa como data inválida.
  const [incomplete, setIncomplete] = useState(false)
  // O calendário abre ao entrar no campo e fecha assim que a pessoa digita, escolhe ou limpa: aberto,
  // ele cobriria o que vem abaixo (no drawer, o botão Salvar). Clicar no campo (fora do botão de
  // limpar) abre de novo; sair do campo rearma para a próxima entrada.
  const [calendarDismissed, setCalendarDismissed] = useState(false)

  return (
    <MaskedDateInput
      label={label}
      name={name}
      withAsterisk={withAsterisk}
      disabled={disabled}
      value={value || null}
      onChange={(next) => {
        setIncomplete(false)
        setCalendarDismissed(true)
        onChange(next ?? '')
      }}
      onClick={(event) => {
        if (!(event.target as Element).closest('button')) setCalendarDismissed(false)
      }}
      popoverProps={calendarDismissed ? { opened: false } : undefined}
      onBlur={(event) => {
        setCalendarDismissed(false)
        const typed = Array.from(
          event.currentTarget.querySelectorAll<HTMLInputElement>('input:not([type="hidden"])'),
        ).some((input) => input.value !== '')
        setIncomplete(typed && !value)
      }}
      error={incomplete ? 'Data incompleta: informe dia, mês e ano' : error}
      hiddenInputProps={incomplete ? { value: INCOMPLETE } : undefined}
      minDate={minDate}
      maxDate={maxDate}
      clearable={!withAsterisk}
      clearButtonProps={{ 'aria-label': `Limpar ${label.toLowerCase()}` }}
      classNames={{ field: classes.field }}
      dayPlaceholder="dd"
      monthPlaceholder="mm"
      yearPlaceholder="aaaa"
      dayInputLabel="Dia"
      monthInputLabel="Mês"
      yearInputLabel="Ano"
      // O Mantine reserva exatamente 2ch/4ch por campo; com a Figtree o placeholder "mm" e o último
      // dígito do ano saíam cortados.
      dayInputProps={{ style: { width: 'calc(3ch + 0.3em)' } }}
      monthInputProps={{ style: { width: 'calc(3ch + 0.3em)' } }}
      yearInputProps={{ style: { width: 'calc(4ch + 0.6em)' } }}
      // Sem `withNativeLevelSelect`: o dropdown do MaskedDateInput cancela o mousedown para manter o
      // foco nos campos, e com isso os selects nativos de mês e ano nunca abriam.
      highlightToday
    />
  )
}
