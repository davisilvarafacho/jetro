import { getAttendanceExport } from '@/lib/attendance-csv'
import { getCurrentUser } from '@/lib/session'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: RouteContext): Promise<Response> {
  if (!(await getCurrentUser())) return new Response(null, { status: 401 })

  const { id } = await params
  if (!/^\d+$/.test(id)) return new Response(null, { status: 404 })
  const lessonId = Number(id)
  if (!Number.isSafeInteger(lessonId) || lessonId <= 0) return new Response(null, { status: 404 })

  const result = await getAttendanceExport(lessonId)
  if (!result) return new Response(null, { status: 404 })

  return new Response(result.csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${result.filename}"`,
    },
  })
}
