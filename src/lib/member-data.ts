import { z } from 'zod'
import { isValidCep, UF_CODES } from '@/lib/address'
import { isValidCpf, onlyDigits } from '@/lib/cpf'
import { parseDateOnly } from '@/lib/date-only'
import { isValidPhone } from '@/lib/phone'

// Dados pessoais do membro, lidos do cadastro (drawer) e do auto-cadastro público.

const optionalText = z
  .string()
  .trim()
  .transform((v) => v || null)

// `YYYY-MM-DD` do campo de data; vazio vira `null`.
const optionalDate = z.string().transform((v, ctx) => {
  if (!v) return null
  const date = parseDateOnly(v)
  if (!date) {
    ctx.addIssue({ code: 'custom', message: 'Data inválida' })
    return z.NEVER
  }
  return date
})

// Sim/Não opcional: sem resposta vira `null`.
const yesNo = z.enum(['', 'sim', 'nao']).transform((v) => (v === '' ? null : v === 'sim'))

const memberDataSchema = z.object({
  cpf: z
    .string()
    .transform(onlyDigits)
    .pipe(z.string().min(1, 'Informe o CPF').refine(isValidCpf, 'CPF inválido')),
  firstName: z.string().trim().min(1, 'Informe o nome'),
  lastName: z.string().trim().min(1, 'Informe o sobrenome'),
  phone: z
    .string()
    .transform(onlyDigits)
    .pipe(z.string().min(1, 'Informe o telefone').refine(isValidPhone, 'Informe o DDD e o número')),
  cep: z
    .string()
    .transform(onlyDigits)
    .refine((v) => v === '' || isValidCep(v), 'CEP deve ter 8 números')
    .transform((v) => v || null),
  state: z
    .string()
    .refine((v) => v === '' || UF_CODES.includes(v), 'Estado inválido')
    .transform((v) => v || null),
  city: optionalText,
  neighborhood: optionalText,
  street: optionalText,
  number: optionalText,
  complement: optionalText,
  religion: optionalText,
  birthDate: optionalDate,
  conversionDate: optionalDate,
  married: yesNo,
  hasChildren: yesNo,
  notes: optionalText,
})

export type MemberDataField = keyof typeof memberDataSchema.shape

const FIELDS = Object.keys(memberDataSchema.shape) as MemberDataField[]

export function parseMemberData(formData: FormData) {
  return memberDataSchema.safeParse(
    Object.fromEntries(FIELDS.map((field) => [field, String(formData.get(field) ?? '')])),
  )
}

// A primeira mensagem de cada campo.
export function fieldErrors(error: z.ZodError): Partial<Record<MemberDataField, string>> {
  const errors: Partial<Record<MemberDataField, string>> = {}
  for (const issue of error.issues) errors[issue.path[0] as MemberDataField] ??= issue.message
  return errors
}
