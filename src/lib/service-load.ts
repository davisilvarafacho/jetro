// Carga = ministérios e células em que a pessoa lidera ou serve (frequentar não conta). Até `goal` é a meta;
// acima disso já pede aviso; a partir de `danger` é perigo. Os limites vêm dos parâmetros (src/lib/parameters.ts).
export type LoadLimits = { goal: number; danger: number }

export type LoadLevel = 'meta' | 'aviso' | 'perigo'

export function loadLevel(count: number, limits: LoadLimits): LoadLevel {
  if (count >= limits.danger) return 'perigo'
  return count > limits.goal ? 'aviso' : 'meta'
}

// Faixa de cada nível para mostrar na tela; `aviso` é null quando não sobra número entre a meta e o perigo.
export function loadRanges({ goal, danger }: LoadLimits): Record<LoadLevel, string | null> {
  const range = (from: number, to: number) => (from === to ? `${from}` : `${from}–${to}`)
  return {
    meta: range(0, goal),
    aviso: goal + 1 < danger ? range(goal + 1, danger - 1) : null,
    perigo: `${danger}+`,
  }
}
