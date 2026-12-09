// Hora "do dia", sempre separada da data (regra do sistema): texto `HH:MM` de 24h, que ordena
// certo como texto e não passa por fuso.

const TIME_OF_DAY = /^([01]\d|2[0-3]):[0-5]\d$/

// `HH:MM` válido devolve o próprio texto; qualquer outra coisa (inclusive vazio) vira `null`.
export function parseTimeOfDay(value: string): string | null {
  return TIME_OF_DAY.test(value) ? value : null
}

// Agora no fuso de Brasília, que é o "agora" da igreja (o servidor roda em UTC).
const BRASILIA = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

type Moment = { date: string; time: string }

function nowInBrasilia(at: Date = new Date()): Moment {
  const part = Object.fromEntries(BRASILIA.formatToParts(at).map((p) => [p.type, p.value]))
  return { date: `${part.year}-${part.month}-${part.day}`, time: `${part.hour}:${part.minute}` }
}

export function nowTimeOfDay(at: Date = new Date()): string {
  return nowInBrasilia(at).time
}

// Já chegou a data e a hora de início (`YYYY-MM-DD` e `HH:MM`)? Texto nesses formatos compara na ordem.
export function hasStarted(date: string, time: string, now: Moment = nowInBrasilia()): boolean {
  return date < now.date || (date === now.date && time <= now.time)
}
