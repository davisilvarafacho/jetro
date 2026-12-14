import 'dotenv/config'
import { Prisma } from '../src/generated/prisma/client'
import { isValidCep, UF_CODES } from '../src/lib/address'
import { isValidCpf, onlyDigits } from '../src/lib/cpf'
import { parseDateOnly } from '../src/lib/date-only'
import { MEMBER_POSITION } from '../src/lib/member-positions'
import { isValidPhone } from '../src/lib/phone'
import { prisma } from '../src/lib/prisma'

const API_BASE = new URL('https://api.inchurch.com.br/public/v1/')
const PEOPLE_PATH = new URL('people/', API_BASE).pathname
const PAGE_SIZE = 1000
const MAX_RATE_LIMIT_RETRIES = 3
const MAX_REVIEW_IDS = 100

type JsonObject = Record<string, unknown>
type InChurchPerson = JsonObject & { id: number }

type ImportedMemberData = {
  cpf: string | null
  cpfProvided: boolean
  firstName: string | null
  lastName: string | null
  phone: string | null
  cep: string | null
  state: string | null
  city: string | null
  neighborhood: string | null
  street: string | null
  number: string | null
  complement: string | null
  birthDate: Date | null
  conversionDate: Date | null
  married: boolean | null
}

const memberSelect = {
  id: true,
  inChurchId: true,
  cpf: true,
  firstName: true,
  lastName: true,
  phone: true,
  cep: true,
  state: true,
  city: true,
  neighborhood: true,
  street: true,
  number: true,
  complement: true,
  birthDate: true,
  conversionDate: true,
  married: true,
} satisfies Prisma.MemberSelect

type ExistingMember = Prisma.MemberGetPayload<{ select: typeof memberSelect }>

type Stats = {
  read: number
  excludedProfile: number
  excludedStatus: number
  eligible: number
  created: number
  linked: number
  enriched: number
  unchanged: number
  missingCpf: number
  invalidCpf: number
  invalidName: number
  invalidPhone: number
  conflicts: number
  cpfMismatches: number
  invalidDates: number
  invalidAddress: number
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readText(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim()
  return text.length > 0 ? text : null
}

function isPerson(value: unknown): value is InChurchPerson {
  return isObject(value) && Number.isSafeInteger(value.id) && Number(value.id) > 0
}

function usage() {
  console.log(`Uso: pnpm import:inchurch [--dry-run | --apply]

Sem opção, executa em modo de simulação. Com --apply, grava no banco local.
Requer INCHURCH_API_KEY e INCHURCH_API_SECRET no ambiente ou em .env.`)
}

function parseApplyFlag(args: string[]): boolean | 'help' {
  const options = args.filter((arg) => arg !== '--')
  if (options.includes('--help') || options.includes('-h')) return 'help'
  const unknown = options.filter((arg) => arg !== '--apply' && arg !== '--dry-run')
  if (unknown.length > 0) throw new Error(`Argumento desconhecido: ${unknown[0]}`)
  if (options.includes('--apply') && options.includes('--dry-run')) {
    throw new Error('Use --apply ou --dry-run, não ambos.')
  }
  return options.includes('--apply')
}

function sourceText(person: InChurchPerson, ...keys: string[]): string | null {
  const location = isObject(person.location) ? person.location : null
  for (const key of keys) {
    const value = readText(person[key]) ?? (location ? readText(location[key]) : null)
    if (value) return value
  }
  return null
}

function normalizePhone(value: unknown): string | null {
  const raw = readText(value)
  if (!raw) return null
  let digits = onlyDigits(raw)
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    digits = digits.slice(2)
  }
  return isValidPhone(digits) ? digits : null
}

function parseSourceDate(value: unknown): { value: Date | null; invalid: boolean } {
  const raw = readText(value)
  if (!raw) return { value: null, invalid: false }
  const date = parseDateOnly(raw.slice(0, 10))
  return { value: date, invalid: date === null }
}

function parseMarried(value: unknown): boolean | null {
  if (value === 'married' || value === 'stable_union') return true
  if (value === 'single' || value === 'engaged' || value === 'divorced' || value === 'widower') return false
  return null
}

function mapPerson(person: InChurchPerson, stats: Stats): ImportedMemberData {
  const rawCpf = readText(person.cpf)
  const cpfDigits = rawCpf ? onlyDigits(rawCpf) : ''
  const cpf = isValidCpf(cpfDigits) ? cpfDigits : null
  if (rawCpf && !cpf) stats.invalidCpf++

  const fullName = readText(person.full_name)?.replace(/\s+/g, ' ')
  const nameParts = fullName?.split(' ') ?? []
  const firstName = nameParts.shift() ?? null
  const lastName = nameParts.join(' ') || null

  const rawPhone = [person.mobile_phone, person.phone]
    .map(readText)
    .filter((value): value is string => value !== null)
  const phone = rawPhone.map(normalizePhone).find((value) => value !== null) ?? null

  const birth = parseSourceDate(person.birthday)
  const conversion = parseSourceDate(person.decision_date)
  if (birth.invalid) stats.invalidDates++
  if (conversion.invalid) stats.invalidDates++

  const rawCep = sourceText(person, 'postal_code', 'international_postal_code', 'cep')
  const cepDigits = rawCep ? onlyDigits(rawCep) : ''
  const cep = cepDigits && isValidCep(cepDigits) ? cepDigits : null
  if (rawCep && !cep) stats.invalidAddress++

  const rawState = sourceText(person, 'state', 'international_state')?.toUpperCase() ?? null
  const state = rawState && UF_CODES.includes(rawState) ? rawState : null
  if (rawState && !state) stats.invalidAddress++

  return {
    cpf,
    cpfProvided: rawCpf !== null,
    firstName,
    lastName,
    phone,
    cep,
    state,
    city: sourceText(person, 'city', 'international_city'),
    neighborhood: sourceText(person, 'neighborhood'),
    street: sourceText(person, 'street_address', 'street'),
    number: sourceText(person, 'street_number', 'number'),
    complement: sourceText(person, 'complement', 'address_complement'),
    birthDate: birth.value,
    conversionDate: conversion.value,
    married: parseMarried(person.marital_status),
  }
}

async function wait(ms: number) {
  await new Promise((resolve) => setTimeout(resolve, ms))
}

function validateNextUrl(value: string, current: URL): URL {
  const next = new URL(value, current)
  if (next.origin !== API_BASE.origin || next.pathname !== PEOPLE_PATH) {
    throw new Error('A API retornou um link de paginação fora do endpoint de pessoas esperado.')
  }
  return next
}

async function fetchPeoplePage(url: URL, authorization: string): Promise<{ people: InChurchPerson[]; next: string | null }> {
  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt++) {
    const response = await fetch(url, {
      headers: {
        Authorization: authorization,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(30_000),
    })

    if (response.status === 429 && attempt < MAX_RATE_LIMIT_RETRIES) {
      const reset = Number(response.headers.get('X-RateLimit-Reset'))
      const delay = Number.isFinite(reset) && reset > 0 ? Math.max(1000, reset * 1000 - Date.now()) : 2000 * (attempt + 1)
      console.warn(`Limite da API atingido; aguardando ${Math.ceil(delay / 1000)}s.`)
      await wait(delay)
      continue
    }
    if (!response.ok) throw new Error(`A API inChurch respondeu HTTP ${response.status}.`)

    const body: unknown = await response.json()
    if (!isObject(body) || !Array.isArray(body.results)) {
      throw new Error('A API inChurch retornou uma página de pessoas inválida.')
    }
    const people = body.results
    if (!people.every(isPerson)) throw new Error('A API inChurch retornou uma pessoa sem ID numérico válido.')
    const next = body.next === null || body.next === undefined ? null : readText(body.next)
    if (body.next !== null && body.next !== undefined && next === null) {
      throw new Error('A API inChurch retornou um link de paginação inválido.')
    }
    return { people, next }
  }
  throw new Error('A API inChurch continuou limitando as requisições após as tentativas de espera.')
}

async function* fetchPeople(authorization: string): AsyncGenerator<InChurchPerson> {
  let url = new URL(`people/?limit=${PAGE_SIZE}&count=false`, API_BASE)
  const visited = new Set<string>()
  while (true) {
    if (visited.has(url.href)) throw new Error('A API inChurch repetiu um link de paginação.')
    visited.add(url.href)
    const page = await fetchPeoplePage(url, authorization)
    for (const person of page.people) yield person
    if (!page.next) return
    url = validateNextUrl(page.next, url)
  }
}

function isCurrentMember(person: InChurchPerson): 'profile' | 'status' | null {
  if (person.church_profile !== 'member') return 'profile'
  const active = typeof person.is_active === 'boolean' ? person.is_active : person.situation === 'active'
  if (person.status !== 'approved' || !active) return 'status'
  return null
}

function isBlank(value: string | null) {
  return value === null || value.trim() === ''
}

function buildUpdate(existing: ExistingMember, personId: number, incoming: ImportedMemberData): Prisma.MemberUpdateInput {
  const changes: Prisma.MemberUpdateInput = {}
  if (existing.inChurchId === null) changes.inChurchId = personId
  if (isBlank(existing.firstName) && incoming.firstName) changes.firstName = incoming.firstName
  if (isBlank(existing.lastName) && incoming.lastName) changes.lastName = incoming.lastName
  if (isBlank(existing.phone) && incoming.phone) changes.phone = incoming.phone
  if (isBlank(existing.cep) && incoming.cep) changes.cep = incoming.cep
  if (isBlank(existing.state) && incoming.state) changes.state = incoming.state
  if (isBlank(existing.city) && incoming.city) changes.city = incoming.city
  if (isBlank(existing.neighborhood) && incoming.neighborhood) changes.neighborhood = incoming.neighborhood
  if (isBlank(existing.street) && incoming.street) changes.street = incoming.street
  if (isBlank(existing.number) && incoming.number) changes.number = incoming.number
  if (isBlank(existing.complement) && incoming.complement) changes.complement = incoming.complement
  if (existing.birthDate === null && incoming.birthDate) changes.birthDate = incoming.birthDate
  if (existing.conversionDate === null && incoming.conversionDate) changes.conversionDate = incoming.conversionDate
  if (existing.married === null && incoming.married !== null) changes.married = incoming.married
  return changes
}

function createMemberData(person: InChurchPerson, data: ImportedMemberData): Prisma.MemberCreateInput | null {
  if (!data.cpf || !data.firstName || !data.lastName || !data.phone) return null
  return {
    inChurchId: person.id,
    cpf: data.cpf,
    firstName: data.firstName,
    lastName: data.lastName,
    phone: data.phone,
    cep: data.cep,
    state: data.state,
    city: data.city,
    neighborhood: data.neighborhood,
    street: data.street,
    number: data.number,
    complement: data.complement,
    birthDate: data.birthDate,
    conversionDate: data.conversionDate,
    married: data.married,
    position: person.is_pastor === true ? MEMBER_POSITION.Pastor : MEMBER_POSITION.Member,
  }
}

function emptyStats(): Stats {
  return {
    read: 0,
    excludedProfile: 0,
    excludedStatus: 0,
    eligible: 0,
    created: 0,
    linked: 0,
    enriched: 0,
    unchanged: 0,
    missingCpf: 0,
    invalidCpf: 0,
    invalidName: 0,
    invalidPhone: 0,
    conflicts: 0,
    cpfMismatches: 0,
    invalidDates: 0,
    invalidAddress: 0,
  }
}

async function importPerson(
  person: InChurchPerson,
  incoming: ImportedMemberData,
  apply: boolean,
  stats: Stats,
  reviewIds: string[],
) {
  if (incoming.cpfProvided && !incoming.cpf) reviewIds.push(`${person.id}: cpf_invalido_na_inchurch`)

  const [byInChurchId, byCpf] = await Promise.all([
    prisma.member.findUnique({ where: { inChurchId: person.id }, select: memberSelect }),
    incoming.cpf ? prisma.member.findUnique({ where: { cpf: incoming.cpf }, select: memberSelect }) : Promise.resolve(null),
  ])

  if (byInChurchId && byCpf && byInChurchId.id !== byCpf.id) {
    stats.conflicts++
    reviewIds.push(`${person.id}: id_e_cpf_em_cadastros_diferentes`)
    return
  }

  const existing = byInChurchId ?? byCpf
  if (existing) {
    if (existing.inChurchId !== null && existing.inChurchId !== person.id) {
      stats.conflicts++
      reviewIds.push(`${person.id}: cpf_ja_vinculado_a_outro_id`)
      return
    }
    if (incoming.cpf && existing.cpf !== incoming.cpf) {
      stats.cpfMismatches++
      reviewIds.push(`${person.id}: cpf_diferente_do_cadastro_jetro`)
    }

    const changes = buildUpdate(existing, person.id, incoming)
    const fieldCount = Object.keys(changes).length
    if (apply && fieldCount > 0) {
      try {
        await prisma.member.update({ where: { id: existing.id }, data: changes })
      } catch (error) {
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          stats.conflicts++
          reviewIds.push(`${person.id}: conflito_de_unicidade`)
          return
        }
        throw error
      }
    }
    if (existing.inChurchId === null) stats.linked++
    else if (fieldCount > 0) stats.enriched++
    else stats.unchanged++
    return
  }

  if (!incoming.cpf) {
    if (!incoming.cpfProvided) {
      stats.missingCpf++
      reviewIds.push(`${person.id}: cpf_ausente`)
    }
    return
  }
  if (!incoming.firstName || !incoming.lastName) {
    stats.invalidName++
    reviewIds.push(`${person.id}: nome_sem_nome_e_sobrenome`)
    return
  }
  if (!incoming.phone) {
    stats.invalidPhone++
    reviewIds.push(`${person.id}: sem_telefone_brasileiro_valido`)
    return
  }

  const createData = createMemberData(person, incoming)
  if (!createData) return
  if (apply) {
    try {
      await prisma.member.create({ data: createData })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        stats.conflicts++
        reviewIds.push(`${person.id}: conflito_de_unicidade`)
        return
      }
      throw error
    }
  }
  stats.created++
}

async function main() {
  const apply = parseApplyFlag(process.argv.slice(2))
  if (apply === 'help') {
    usage()
    return
  }

  const apiKey = process.env.INCHURCH_API_KEY?.trim()
  const apiSecret = process.env.INCHURCH_API_SECRET?.trim()
  if (!apiKey || !apiSecret) {
    throw new Error('Configure INCHURCH_API_KEY e INCHURCH_API_SECRET em .env antes de importar.')
  }

  const authorization = `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString('base64')}`
  const stats = emptyStats()
  const reviewIds: string[] = []
  const seenIds = new Set<number>()
  const seenCpfs = new Map<string, number>()

  console.log(`Modo: ${apply ? 'gravação' : 'simulação'}; importando membros aprovados e ativos.`)
  for await (const person of fetchPeople(authorization)) {
    stats.read++
    const excluded = isCurrentMember(person)
    if (excluded === 'profile') {
      stats.excludedProfile++
      continue
    }
    if (excluded === 'status') {
      stats.excludedStatus++
      continue
    }
    stats.eligible++

    if (seenIds.has(person.id)) {
      stats.conflicts++
      reviewIds.push(`${person.id}: id_repetido_na_api`)
      continue
    }
    seenIds.add(person.id)

    const incoming = mapPerson(person, stats)
    if (incoming.cpf) {
      const priorId = seenCpfs.get(incoming.cpf)
      if (priorId !== undefined && priorId !== person.id) {
        stats.conflicts++
        reviewIds.push(`${person.id}: cpf_repetido_na_api`)
        continue
      }
      seenCpfs.set(incoming.cpf, person.id)
    }

    await importPerson(person, incoming, apply, stats, reviewIds)
  }

  console.log('\nResumo')
  console.log(`Pessoas consultadas: ${stats.read}`)
  console.log(`Ignoradas por perfil diferente de membro: ${stats.excludedProfile}`)
  console.log(`Ignoradas por status/situação: ${stats.excludedStatus}`)
  console.log(`Membros elegíveis: ${stats.eligible}`)
  console.log(`Novos cadastros: ${stats.created}`)
  console.log(`Vínculos por CPF: ${stats.linked}`)
  console.log(`Cadastros existentes preenchidos: ${stats.enriched}`)
  console.log(`Já importados sem alterações: ${stats.unchanged}`)
  console.log(`Conflitos de identidade/unicidade: ${stats.conflicts}`)
  console.log(`CPFs diferentes entre Jetro e inChurch: ${stats.cpfMismatches}`)
  console.log(`CPFs ausentes/inválidos: ${stats.missingCpf}/${stats.invalidCpf}`)
  console.log(`Nomes sem sobrenome utilizável: ${stats.invalidName}`)
  console.log(`Telefones fora do formato brasileiro aceito: ${stats.invalidPhone}`)
  console.log(`Datas inválidas ignoradas: ${stats.invalidDates}`)
  console.log(`Campos de endereço inválidos ignorados: ${stats.invalidAddress}`)

  if (reviewIds.length > 0) {
    const shown = reviewIds.slice(0, MAX_REVIEW_IDS)
    console.log(`\nIDs para revisão${reviewIds.length > shown.length ? ` (primeiros ${shown.length})` : ''}:`)
    for (const entry of shown) console.log(`- ${entry}`)
  }
  if (!apply) console.log('\nNenhuma gravação foi feita. Revise o resumo e rode com --apply para gravar.')
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
