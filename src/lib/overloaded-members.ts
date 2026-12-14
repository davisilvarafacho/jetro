import { GROUP_ROLE } from '@/lib/group-roles'
import type { PersonRef } from '@/lib/members'
import { getLoadLimits } from '@/lib/parameters'
import { prisma } from '@/lib/prisma'
import { loadLevel } from '@/lib/service-load'

type LoadRow = PersonRef & { ministries: bigint; cells: bigint; total: bigint }

export async function getOverloadedMembers() {
  const limits = await getLoadLimits()
  // leaderId registra a liderança mesmo sem vínculo. A junção exclui o líder de eventuais vínculos como sublíder.
  const loads = await prisma.$queryRaw<LoadRow[]>`
    WITH assignments AS (
      SELECT "leaderId" AS "memberId", 1 AS "isMinistry" FROM "Ministry"
      UNION ALL
      SELECT link."memberId", 1
      FROM "MinistryMember" AS link
      JOIN "Ministry" AS ministry ON ministry."id" = link."ministryId"
      WHERE link."role" = ${GROUP_ROLE.SubLeader} AND link."memberId" <> ministry."leaderId"
      UNION ALL
      SELECT "leaderId", 0 FROM "Cell"
      UNION ALL
      SELECT link."memberId", 0
      FROM "CellMember" AS link
      JOIN "Cell" AS cell ON cell."id" = link."cellId"
      WHERE link."role" = ${GROUP_ROLE.SubLeader} AND link."memberId" <> cell."leaderId"
    ), loads AS (
      SELECT "memberId", SUM("isMinistry") AS "ministries",
             COUNT(*) - SUM("isMinistry") AS "cells", COUNT(*) AS "total"
      FROM assignments
      GROUP BY "memberId"
      HAVING COUNT(*) > ${limits.goal}
    )
    SELECT member."id", member."firstName", member."lastName", loads."ministries", loads."cells", loads."total"
    FROM loads
    JOIN "Member" AS member ON member."id" = loads."memberId"
    ORDER BY loads."total" DESC, member."firstName", member."lastName", member."id"
  `

  return {
    limits,
    rows: loads.map(({ ministries, cells, total, ...person }) => {
      const count = Number(total)
      return {
        ...person,
        ministries: Number(ministries),
        cells: Number(cells),
        total: count,
        level: loadLevel(count, limits),
      }
    }),
  }
}
