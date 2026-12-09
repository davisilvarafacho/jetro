'use client'

import type { KeyboardEvent, PointerEvent } from 'react'
import { useLocalStorage } from '@mantine/hooks'
import classes from './resizable-drawer.module.css'

// Drawers de formulário (sempre à direita) com largura ajustável pela borda esquerda, em telas de
// notebook para cima. Cada módulo guarda a sua largura no localStorage.

export type DrawerModule = 'membros' | 'ministerios' | 'celulas' | 'cursos' | 'aulas' | 'eventos' | 'configuracoes'

const DEFAULT_WIDTH = 520
const MIN_WIDTH = 440
const MAX_WIDTH = 880
// O drawer nunca cobre a tela inteira: sobra sempre um pedaço da página à esquerda.
const MIN_VISIBLE_PAGE = 320
const KEYBOARD_STEP = 16

function clampWidth(width: number): number {
  const max = Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, window.innerWidth - MIN_VISIBLE_PAGE))
  return Math.round(Math.min(max, Math.max(MIN_WIDTH, width)))
}

export function useResizableDrawer(module: DrawerModule) {
  const [width, setWidth] = useLocalStorage({
    key: `jetro:drawer-width:${module}`,
    defaultValue: DEFAULT_WIDTH,
  })
  // Um valor salvo à mão no localStorage (ou de outra versão) não pode quebrar o layout.
  const size = Number.isFinite(width) ? Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width)) : DEFAULT_WIDTH

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    event.preventDefault()
    const handle = event.currentTarget
    handle.setPointerCapture(event.pointerId)
    document.body.dataset.resizingDrawer = ''
    // Pelo deslocamento desde onde a alça foi agarrada, para o painel não pular no primeiro movimento.
    const startX = event.clientX
    const startWidth = size
    const move = (e: globalThis.PointerEvent) => setWidth(clampWidth(startWidth + startX - e.clientX))
    const stop = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', stop)
      handle.removeEventListener('pointercancel', stop)
      delete document.body.dataset.resizingDrawer
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', stop)
    handle.addEventListener('pointercancel', stop)
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    // A alça fica na borda esquerda: seta para a esquerda alarga, para a direita estreita.
    const delta = event.key === 'ArrowLeft' ? KEYBOARD_STEP : event.key === 'ArrowRight' ? -KEYBOARD_STEP : 0
    if (event.key === 'Home') setWidth(clampWidth(MAX_WIDTH))
    else if (event.key === 'End') setWidth(MIN_WIDTH)
    else if (delta) setWidth(clampWidth(size + delta))
    else return
    event.preventDefault()
  }

  const handle = (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Redimensionar painel"
      aria-valuemin={MIN_WIDTH}
      aria-valuemax={MAX_WIDTH}
      aria-valuenow={size}
      tabIndex={0}
      title="Arraste para ajustar a largura · duplo clique volta ao padrão"
      className={classes.handle}
      onPointerDown={onPointerDown}
      onKeyDown={onKeyDown}
      onDoubleClick={() => setWidth(DEFAULT_WIDTH)}
    />
  )

  return { size, handle }
}
