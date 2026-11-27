import 'server-only'

import { prisma } from '@/lib/prisma'
import { toDateOnly } from '@/lib/date-only'

/**
 * Serializa linhas para CSV compatível com planilhas em português do Brasil.
 * O apóstrofo de proteção contra fórmulas é aplicado antes do escaping CSV.
 */
export function toCsv(rows: string[][]): string {
  const lines = rows.map((row) =>
    row
      .map((value) => {
        const safeValue = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
        const escaped = safeValue.replaceAll('"', '""')
        return /[;"\r\n]/.test(safeValue) ? `"${escaped}"` : escaped
      })
      .join(';'),
  )
  return `\uFEFF${lines.join('\r\n')}`
}

function filenameSlug(value: string): string {
  const slug = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'aula'
}

export async function getAttendanceExport(
  lessonId: number,
): Promise<{ filename: string; csv: string } | null> {
  const lesson = await prisma.lesson.findUnique({
    where: { id: lessonId },
    select: { name: true, date: true, courseId: true },
  })
  if (!lesson) return null

  const attendances = await prisma.lessonAttendance.findMany({
    where: { lessonId },
    orderBy: [{ member: { firstName: 'asc' } }, { member: { lastName: 'asc' } }, { memberId: 'asc' }],
    select: {
      memberId: true,
      member: {
        select: {
          firstName: true,
          lastName: true,
          enrollments: {
            where: { courseId: lesson.courseId },
            select: { id: true },
            take: 1,
          },
        },
      },
    },
  })

  const rows: string[][] = [
    ['Nome', 'Inscrito no curso'],
    ...attendances.map(({ member }) => [
      `${member.firstName} ${member.lastName}`.trim(),
      member.enrollments.length > 0 ? 'Sim' : 'Não',
    ]),
  ]
  const date = toDateOnly(lesson.date)
  return {
    filename: `presenca-${filenameSlug(lesson.name)}-${date}.csv`,
    csv: toCsv(rows),
  }
}
