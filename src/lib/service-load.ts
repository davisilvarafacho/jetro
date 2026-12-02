// Carga = ministérios e células em que a pessoa lidera ou serve (frequentar não conta). 0–2 é a meta; 3 já pede aviso; 4+ é perigo.
export const LOAD_GOAL = 2
export const LOAD_DANGER = 4

export type LoadLevel = 'meta' | 'aviso' | 'perigo'

export function loadLevel(count: number): LoadLevel {
  if (count >= LOAD_DANGER) return 'perigo'
  return count > LOAD_GOAL ? 'aviso' : 'meta'
}
