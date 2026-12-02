import { onlyDigits } from '@/lib/cpf'

// Telefone brasileiro com DDD: fixo (10 dígitos) ou celular (11). Guardado só com dígitos.
export function isValidPhone(digits: string): boolean {
  return /^\d{10,11}$/.test(digits)
}

// Máscara progressiva enquanto digita: (00) 0000-0000 ou (00) 00000-0000. Nunca termina num
// separador, para o backspace apagar dígitos em vez de travar na pontuação.
export function maskPhone(value: string): string {
  const d = onlyDigits(value).slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  const ddd = d.slice(0, 2)
  const rest = d.slice(2)
  if (rest.length <= 4) return `(${ddd}) ${rest}`
  const split = rest.length === 9 ? 5 : 4
  return `(${ddd}) ${rest.slice(0, split)}-${rest.slice(split)}`
}
