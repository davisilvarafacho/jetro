import { obscureCpf } from '@/lib/cpf'

export function fullName(m: { firstName: string; lastName: string }): string {
  return `${m.firstName} ${m.lastName}`.trim()
}

// Linha de detalhe de uma pessoa nos seletores: o CPF parcialmente oculto (distingue homônimos) e,
// se houver, o motivo de ela não poder ser escolhida. O valor já escolhido pode vir sem CPF.
export function personDetail(p: object, note?: string): string | undefined {
  const cpf = 'cpf' in p && typeof p.cpf === 'string' ? obscureCpf(p.cpf) : undefined
  return [cpf, note].filter(Boolean).join(' · ') || undefined
}
