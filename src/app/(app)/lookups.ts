'use server'

import { z } from 'zod'
import {
  listCoursesPage,
  listEnrolledPage,
  searchCourseOptions,
  type CourseOption,
  type CourseRow,
} from '@/lib/courses'
import { listEventCallPage, listEventsPage, type EventCallRow, type EventRow } from '@/lib/events'
import {
  getServiceLoad,
  listGroupMembersPage,
  listGroupsPage,
  searchGroupOptions,
  searchMinistryPeopleIds,
  type GroupMemberRow,
  type GroupOption,
  type GroupRow,
  type ServiceLoadItem,
} from '@/lib/groups'
import { listMemberHistoryPage, type HistoryItem } from '@/lib/history'
import { listAttendancePage, listLessonsPage, type LessonRow } from '@/lib/lessons'
import { searchMemberOptions, type PersonOption, type PersonRef } from '@/lib/members'
import type { Page } from '@/lib/pagination'
import { getLoadLimits } from '@/lib/parameters'
import type { LoadLimits } from '@/lib/service-load'
import { requireUser } from '@/lib/session'
import { getMemberTimeline, type MemberTimeline } from '@/lib/timeline'

// Consultas paginadas que as telas chamam ao rolar (listas) ou ao abrir e buscar (seletores).
// Cada uma valida a entrada, porque chega de um cliente que pode ter sido adulterado.

const kind = z.enum(['ministry', 'cell'])
const id = z.number().int().positive()
const q = z.string().max(100)
const memberCursor = z.object({ firstName: z.string(), lastName: z.string(), id }).optional()
const groupCursor = z.object({ name: z.string() }).optional()
const groupGridCursor = z.object({ id }).optional()
const courseCursor = z.object({ name: z.string() }).optional()
const courseGridCursor = z.object({ id }).optional()
const lessonCursor = z.object({ id }).optional()
const eventCursor = z.object({ id }).optional()
const historyCursor = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/).nullable(),
    id,
  })
  .optional()

const memberSearch = z.object({
  q,
  after: memberCursor,
  // O rascunho de uma chamada pode passar de 200 adições, por isso o limite é maior.
  excludeIds: z.array(id).max(1000).optional(),
  linkedTo: z.object({ kind: z.enum(['ministry', 'cell', 'enrollment', 'attendance', 'event']), id }).optional(),
})

export async function searchMembers(params: z.input<typeof memberSearch>): Promise<Page<PersonOption>> {
  await requireUser()
  return searchMemberOptions(memberSearch.parse(params))
}

const groupSearch = z.object({ q, after: groupCursor, excludeLeaderId: id.optional() })

export async function searchGroups(
  groupKind: z.input<typeof kind>,
  params: z.input<typeof groupSearch>,
): Promise<Page<GroupOption>> {
  await requireUser()
  return searchGroupOptions(kind.parse(groupKind), groupSearch.parse(params))
}

export async function loadGroups(
  groupKind: z.input<typeof kind>,
  search: string,
  after?: z.input<typeof groupGridCursor>,
): Promise<Page<GroupRow>> {
  await requireUser()
  return listGroupsPage(kind.parse(groupKind), q.parse(search), groupGridCursor.parse(after))
}

export async function loadGroupMembers(
  groupKind: z.input<typeof kind>,
  groupId: number,
  after?: z.input<typeof memberCursor>,
): Promise<Page<GroupMemberRow>> {
  await requireUser()
  return listGroupMembersPage(kind.parse(groupKind), id.parse(groupId), memberCursor.parse(after))
}

const loadExcept = z.object({ kind, id }).optional()

export async function loadServiceLoad(
  memberId: number,
  except?: z.input<typeof loadExcept>,
): Promise<{ items: ServiceLoadItem[]; limits: LoadLimits }> {
  await requireUser()
  const [items, limits] = await Promise.all([
    getServiceLoad(id.parse(memberId), loadExcept.parse(except)),
    getLoadLimits(),
  ])
  return { items, limits }
}

export async function searchMinistryPeople(ministryId: number, search: string): Promise<number[]> {
  await requireUser()
  return searchMinistryPeopleIds(id.parse(ministryId), q.parse(search))
}

const courseSearch = z.object({ q, after: courseCursor })

export async function searchCourses(params: z.input<typeof courseSearch>): Promise<Page<CourseOption>> {
  await requireUser()
  return searchCourseOptions(courseSearch.parse(params))
}

export async function loadCourses(
  search: string,
  after?: z.input<typeof courseGridCursor>,
): Promise<Page<CourseRow>> {
  await requireUser()
  return listCoursesPage(q.parse(search), courseGridCursor.parse(after))
}

export async function loadEnrolled(
  courseId: number,
  after?: z.input<typeof memberCursor>,
): Promise<Page<PersonRef>> {
  await requireUser()
  return listEnrolledPage(id.parse(courseId), memberCursor.parse(after))
}

export async function loadLessons(
  search: string,
  after?: z.input<typeof lessonCursor>,
): Promise<Page<LessonRow>> {
  await requireUser()
  return listLessonsPage(q.parse(search), lessonCursor.parse(after))
}

export async function loadAttendance(
  lessonId: number,
  after?: z.input<typeof memberCursor>,
): Promise<Page<PersonRef>> {
  await requireUser()
  return listAttendancePage(id.parse(lessonId), memberCursor.parse(after))
}

export async function loadEvents(
  search: string,
  after?: z.input<typeof eventCursor>,
): Promise<Page<EventRow>> {
  await requireUser()
  return listEventsPage(q.parse(search), eventCursor.parse(after))
}

export async function loadEventCall(
  eventId: number,
  after?: z.input<typeof memberCursor>,
): Promise<Page<EventCallRow>> {
  await requireUser()
  return listEventCallPage(id.parse(eventId), memberCursor.parse(after))
}

export async function loadMemberHistory(
  memberId: number,
  after?: z.input<typeof historyCursor>,
): Promise<Page<HistoryItem>> {
  await requireUser()
  return listMemberHistoryPage(id.parse(memberId), historyCursor.parse(after))
}

export async function loadTimeline(courseId: number, memberId: number): Promise<MemberTimeline> {
  await requireUser()
  return getMemberTimeline(id.parse(courseId), id.parse(memberId))
}
