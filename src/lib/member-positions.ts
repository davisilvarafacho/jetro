export const MEMBER_POSITION = { Member: 1, Pastor: 2, Elder: 3 } as const

export type MemberPosition = 1 | 2 | 3

export const MEMBER_POSITIONS: MemberPosition[] = [1, 2, 3]

const LABELS: Record<MemberPosition, string> = {
  1: 'Membro',
  2: 'Pastor',
  3: 'Presbítero',
}

export function positionLabel(position: MemberPosition): string {
  return LABELS[position]
}

export function isMemberPosition(value: unknown): value is MemberPosition {
  return value === MEMBER_POSITION.Member || value === MEMBER_POSITION.Pastor || value === MEMBER_POSITION.Elder
}
