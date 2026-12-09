import { prisma } from '@/lib/prisma'
import type { LoadLimits } from '@/lib/service-load'

// Parâmetros de regra de negócio: o catálogo abaixo é a fonte do seed (cria as linhas) e da validação ao salvar.
// No banco o valor é texto; quem lê converte e, se faltar ou for inválido, usa o padrão daqui.
export const PARAMETER = { LoadGoal: 'LOAD_GOAL', LoadDanger: 'LOAD_DANGER' } as const

export type ParameterCode = (typeof PARAMETER)[keyof typeof PARAMETER]

export const PARAMETERS: readonly { code: ParameterCode; description: string; defaultValue: string }[] = [
  {
    code: PARAMETER.LoadGoal,
    description:
      'Meta de carga de serviço: até quantos ministérios e células uma pessoa pode liderar ou servir sem aviso.',
    defaultValue: '2',
  },
  {
    code: PARAMETER.LoadDanger,
    description:
      'Limite de perigo da carga de serviço: a partir de quantos ministérios e células liderados ou servidos a sobrecarga é considerada perigosa.',
    defaultValue: '4',
  },
]

export type ParameterRow = { code: string; description: string; value: string }

export function isParameterCode(value: unknown): value is ParameterCode {
  return PARAMETERS.some((p) => p.code === value)
}

function defaultOf(code: ParameterCode): number {
  return Number(PARAMETERS.find((p) => p.code === code)!.defaultValue)
}

function toCount(raw: string): number | null {
  const value = raw.trim()
  // Número grande demais perderia dígitos (ou viraria "1e+23") ao ser salvo de volta como texto.
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null
}

export async function listParameters(): Promise<ParameterRow[]> {
  return prisma.parameter.findMany({ select: { code: true, description: true, value: true }, orderBy: { code: 'asc' } })
}

// Valor ausente ou inválido usa o padrão; um par incoerente (perigo ≤ meta, só possível editando o banco à mão) também.
export async function getLoadLimits(): Promise<LoadLimits> {
  const rows = await prisma.parameter.findMany({
    where: { code: { in: [PARAMETER.LoadGoal, PARAMETER.LoadDanger] } },
    select: { code: true, value: true },
  })
  const read = (code: ParameterCode) => {
    const row = rows.find((r) => r.code === code)
    return (row && toCount(row.value)) ?? defaultOf(code)
  }
  const goal = read(PARAMETER.LoadGoal)
  const danger = read(PARAMETER.LoadDanger)
  return danger > goal ? { goal, danger } : { goal: defaultOf(PARAMETER.LoadGoal), danger: defaultOf(PARAMETER.LoadDanger) }
}

// `current` são os limites em vigor: cada um dos dois é conferido contra o valor atual do outro.
export function parseParameterValue(
  code: ParameterCode,
  raw: string,
  current: LoadLimits,
): { value: string } | { error: string } {
  const count = toCount(raw)
  if (count === null) return { error: 'Informe um número inteiro maior ou igual a 0' }
  if (code === PARAMETER.LoadDanger && count <= current.goal) {
    return { error: `O limite de perigo precisa ser maior que a meta (${current.goal})` }
  }
  if (code === PARAMETER.LoadGoal && count >= current.danger) {
    return { error: `A meta precisa ser menor que o limite de perigo (${current.danger})` }
  }
  return { value: String(count) }
}
