import 'dotenv/config'
import { fakerPT_BR as faker } from '@faker-js/faker'
import { isValidCpf } from '../src/lib/cpf'
import { GROUP_ROLE } from '../src/lib/group-roles'
import { MEMBER_POSITION } from '../src/lib/member-positions'
import { PARAMETERS } from '../src/lib/parameters'
import { prisma } from '../src/lib/prisma'

const MEMBERS = { min: 10_000, max: 15_000 }
const CELL_SHARE = 0.7
const CHUNK = 2000
const MINISTRY_NAMES = ['Louvor', 'Infantil', 'Jovens', 'Adolescentes', 'Intercessão', 'Recepção', 'Mídia', 'Diaconia', 'Casais', 'Mulheres', 'Homens', 'Missões']

function randomCpf(): string {
  const digits = Array.from({ length: 9 }, () => faker.number.int({ min: 0, max: 9 }))
  for (const length of [9, 10]) {
    const sum = digits.reduce((acc, d, i) => acc + d * (length + 1 - i), 0)
    const rest = (sum * 10) % 11
    digits.push(rest === 10 ? 0 : rest)
  }
  return digits.join('')
}
function uniqueCpfs(count: number, taken: Set<string>): string[] {
  const cpfs: string[] = []
  while (cpfs.length < count) { const cpf = randomCpf(); if (!taken.has(cpf) && isValidCpf(cpf)) { taken.add(cpf); cpfs.push(cpf) } }
  return cpfs
}
function chunks<T>(items: T[]): T[][] { const out: T[][] = []; for (let i = 0; i < items.length; i += CHUNK) out.push(items.slice(i, i + CHUNK)); return out }
function uniqueName(base: string, taken: Set<string>): string { let name = base; for (let n = 2; taken.has(name); n++) name = `${base} ${n}`; taken.add(name); return name }

// Cria os parâmetros que faltam e atualiza só a descrição dos que existem: o valor ajustado pelo usuário fica.
async function seedParameters() {
  for (const p of PARAMETERS) await prisma.parameter.upsert({ where: { code: p.code }, create: { code: p.code, description: p.description, value: p.defaultValue }, update: { description: p.description } })
  console.log(`Parâmetros: ${PARAMETERS.length} conferidos`)
}

async function seedMembersAndGroups() {
  const memberCount = await prisma.member.count()
  if (memberCount >= MEMBERS.min) { console.log(`pulando membros/grupos (${memberCount} já existentes)`); return }
  const total = faker.number.int({ min: MEMBERS.min, max: MEMBERS.max }) - memberCount
  const taken = new Set((await prisma.member.findMany({ select: { cpf: true } })).map((m) => m.cpf))
  const data = uniqueCpfs(total, taken).map((cpf) => ({ cpf, firstName: faker.person.firstName(), lastName: faker.person.lastName() }))
  for (const part of chunks(data)) await prisma.member.createMany({ data: part })
  const ids = (await prisma.member.findMany({ select: { id: true }, orderBy: { id: 'asc' } })).map((m) => m.id)
  const ministryTaken = new Set((await prisma.ministry.findMany({ select: { name: true } })).map((m) => m.name))
  for (const label of MINISTRY_NAMES) { const leaderId = ids[Math.floor(Math.random() * ids.length)]; const ministry = await prisma.ministry.create({ data: { name: uniqueName(label, ministryTaken), leaderId } }); await prisma.ministryMember.create({ data: { ministryId: ministry.id, memberId: leaderId, role: GROUP_ROLE.Leader } }) }
  const cellTaken = new Set((await prisma.cell.findMany({ select: { name: true } })).map((m) => m.name))
  const cellCount = Math.max(1, Math.floor(ids.length * CELL_SHARE / 20))
  for (let i = 0; i < cellCount; i++) { const leaderId = ids[i % ids.length]; const cell = await prisma.cell.create({ data: { name: uniqueName(`Célula ${faker.location.street()}`, cellTaken), leaderId } }); await prisma.cellMember.create({ data: { cellId: cell.id, memberId: leaderId, role: GROUP_ROLE.Leader } }) }
  console.log(`Membros: ${data.length} criados; grupos-base populados`)
}

async function seedPositions() {
  const withPosition = await prisma.member.count({ where: { position: { not: MEMBER_POSITION.Member } } })
  if (withPosition) { console.log(`pulando cargos (${withPosition} membros já com cargo)`); return }
  const ids = (await prisma.member.findMany({ select: { id: true }, orderBy: { id: 'asc' }, take: 8 })).map((m) => m.id)
  const pastors = await prisma.member.updateMany({ where: { id: { in: ids.slice(0, 3) } }, data: { position: MEMBER_POSITION.Pastor } })
  const elders = await prisma.member.updateMany({ where: { id: { in: ids.slice(3, 8) } }, data: { position: MEMBER_POSITION.Elder } })
  console.log(`Cargos: ${pastors.count} pastores, ${elders.count} presbíteros`)
}

async function seedTeaching() {
  const memberIds = (await prisma.member.findMany({ select: { id: true }, orderBy: { id: 'asc' } })).map((m) => m.id)
  if (!memberIds.length) return
  const courseCount = await prisma.course.count()
  if (courseCount >= 8) { console.log(`pulando cursos/aulas/inscrições/presenças (${courseCount} cursos já existentes)`); return }
  const used = new Set((await prisma.course.findMany({ select: { name: true } })).map((c) => c.name))
  for (let i = courseCount; i < 8; i++) await prisma.course.create({ data: { name: i === 0 ? uniqueName('Ensino - Limite 25', used) : i === 1 ? uniqueName('Ensino - Limite 26', used) : uniqueName(`Curso de Ensino ${i + 1}`, used) } })
  const courses = await prisma.course.findMany({ select: { id: true, name: true }, orderBy: { id: 'asc' }, take: 8 })
  const now = new Date(); const lessons: { id: number; courseId: number }[] = []
  for (const [i, course] of courses.entries()) for (let j = 0; j < 10; j++) { const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - (i === 0 && j < 2 ? 14 : j * 7))); const row = await prisma.lesson.create({ data: { name: `${course.name} — Aula ${j + 1}`, courseId: course.id, teacherId: memberIds[i % memberIds.length], date } }); lessons.push({ id: row.id, courseId: course.id }) }
  const enrollments: { courseId: number; memberId: number }[] = []
  for (const [i, course] of courses.entries()) for (const memberId of memberIds.slice(0, i === 0 ? 25 : i === 1 ? 26 : Math.min(memberIds.length, 30 + i * 10))) enrollments.push({ courseId: course.id, memberId })
  for (const part of chunks(enrollments)) await prisma.courseEnrollment.createMany({ data: part })
  const attendance: { lessonId: number; memberId: number }[] = []
  for (const lesson of lessons) { const ids = enrollments.filter((e) => e.courseId === lesson.courseId).map((e) => e.memberId); for (const memberId of ids) if (faker.number.int({ min: 1, max: 100 }) <= 75) attendance.push({ lessonId: lesson.id, memberId }); if (ids.length && !attendance.some((a) => a.lessonId === lesson.id)) attendance.push({ lessonId: lesson.id, memberId: ids[0] }) }
  for (const part of chunks(attendance)) await prisma.lessonAttendance.createMany({ data: part })
  console.log(`Ensino: ${courses.length} cursos, ${lessons.length} aulas, ${enrollments.length} inscrições, ${attendance.length} presenças`)
}

async function main() { await seedParameters(); await seedMembersAndGroups(); await seedPositions(); await seedTeaching() }
main().catch((error) => { console.error(error instanceof Error ? error.message : error); process.exit(1) }).finally(() => prisma.$disconnect())
