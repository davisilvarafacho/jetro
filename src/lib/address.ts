import { onlyDigits } from '@/lib/cpf'

// Siglas das 27 unidades da federação, com o nome para o seletor.
export const UFS = [
  ['AC', 'Acre'],
  ['AL', 'Alagoas'],
  ['AP', 'Amapá'],
  ['AM', 'Amazonas'],
  ['BA', 'Bahia'],
  ['CE', 'Ceará'],
  ['DF', 'Distrito Federal'],
  ['ES', 'Espírito Santo'],
  ['GO', 'Goiás'],
  ['MA', 'Maranhão'],
  ['MT', 'Mato Grosso'],
  ['MS', 'Mato Grosso do Sul'],
  ['MG', 'Minas Gerais'],
  ['PA', 'Pará'],
  ['PB', 'Paraíba'],
  ['PR', 'Paraná'],
  ['PE', 'Pernambuco'],
  ['PI', 'Piauí'],
  ['RJ', 'Rio de Janeiro'],
  ['RN', 'Rio Grande do Norte'],
  ['RS', 'Rio Grande do Sul'],
  ['RO', 'Rondônia'],
  ['RR', 'Roraima'],
  ['SC', 'Santa Catarina'],
  ['SP', 'São Paulo'],
  ['SE', 'Sergipe'],
  ['TO', 'Tocantins'],
] as const

export const UF_CODES: readonly string[] = UFS.map(([code]) => code)

export function isValidCep(digits: string): boolean {
  return /^\d{8}$/.test(digits)
}

// Máscara progressiva enquanto digita: 00000-000
export function maskCep(value: string): string {
  const d = onlyDigits(value).slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

export type CepAddress = { street: string; neighborhood: string; city: string; state: string }

// Consulta o ViaCEP (público, libera CORS) direto do navegador. `null` quando o CEP não existe;
// falha de rede ou resposta inesperada vira exceção.
export async function lookupCep(cep: string, signal?: AbortSignal): Promise<CepAddress | null> {
  const response = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal })
  if (!response.ok) throw new Error(`ViaCEP respondeu ${response.status}`)
  const body: {
    erro?: string | boolean
    logradouro?: string
    bairro?: string
    localidade?: string
    uf?: string
  } = await response.json()
  if (body.erro) return null
  return {
    street: body.logradouro ?? '',
    neighborhood: body.bairro ?? '',
    city: body.localidade ?? '',
    state: UF_CODES.includes(body.uf ?? '') ? body.uf! : '',
  }
}
