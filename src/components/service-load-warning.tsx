'use client'

import { useCallback, useState } from 'react'
import { Button, Modal } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { loadServiceLoad } from '@/app/(app)/lookups'
import type { GroupKind } from '@/lib/group-members'
import type { ServiceLoadItem } from '@/lib/groups'
import { loadLevel, loadRanges, type LoadLimits } from '@/lib/service-load'
import type { PersonRef } from '@/lib/members'
import { fullName } from '@/lib/person-name'
import classes from './service-load-warning.module.css'

const LEVELS = [
  { key: 'meta', label: 'Meta' },
  { key: 'aviso', label: 'Aviso' },
  { key: 'perigo', label: 'Perigo' },
] as const

type As = 'lead' | 'serve'
type Warning = { person: PersonRef; as: As; load: ServiceLoadItem[]; limits: LoadLimits; apply: () => void }

// `groupId` é o grupo em edição (null se é novo): não conta na carga atual da pessoa.
export function useServiceLoadWarning(kind: GroupKind, groupId: number | null) {
  const [warning, setWarning] = useState<Warning | null>(null)

  const confirm = useCallback(
    async (person: PersonRef, as: As, apply: () => void) => {
      let result: { items: ServiceLoadItem[]; limits: LoadLimits }
      try {
        result = await loadServiceLoad(person.id, groupId === null ? undefined : { kind, id: groupId })
      } catch {
        // É só um aviso: sem conseguir contar, a mudança segue.
        apply()
        return
      }
      const { items: load, limits } = result
      if (loadLevel(load.length + 1, limits) === 'meta') apply()
      else setWarning({ person, as, load, limits, apply })
    },
    [kind, groupId],
  )

  const level = warning ? warning.load.length + 1 : 0
  const danger = warning !== null && loadLevel(level, warning.limits) === 'perigo'
  const first = warning?.person.firstName ?? ''
  const verb = warning?.as === 'lead' ? 'Liderar' : 'Servir'

  const modal = (
    <Modal
      opened={warning !== null}
      onClose={() => setWarning(null)}
      centered
      radius="lg"
      padding={32}
      size={480}
      zIndex={400}
      overlayProps={{ color: '#14261F', backgroundOpacity: 0.45 }}
      withCloseButton={false}
      title={
        <span className={classes.title}>
          <span className={danger ? `${classes.icon} ${classes.danger}` : classes.icon}>
            <IconAlertTriangle size={22} stroke={1.75} />
          </span>
          {danger ? `${first} já está muito sobrecarregado` : `${first} está começando a ficar sobrecarregado`}
        </span>
      }
    >
      {warning && (
        <>
          <p className={classes.text}>
            Com mais {kind === 'ministry' ? 'este ministério' : 'esta célula'}, {fullName(warning.person)} passa a
            liderar ou servir em <b>{level} grupos</b>, entre ministérios e células. A meta é até {warning.limits.goal}.
          </p>

          <ol className={classes.scale} aria-label="Níveis de carga">
            {LEVELS.map((l) => {
              const range = loadRanges(warning.limits)[l.key]
              // Sem número entre a meta e o perigo, o degrau "Aviso" não existe.
              if (range === null) return null
              const current = (l.key === 'aviso' && !danger) || (l.key === 'perigo' && danger)
              return (
                <li
                  key={l.key}
                  className={`${classes.step} ${classes[l.key] ?? ''}`}
                  aria-current={current ? 'step' : undefined}
                >
                  <b>{l.label}</b>
                  <span>{range}</span>
                </li>
              )
            })}
          </ol>

          <p className={classes.listTitle}>Hoje {first}:</p>
          <ul className={classes.list}>
            {warning.load.map((m) => (
              <li key={`${m.kind}-${m.id}`}>
                <span>
                  {m.name}
                  <span className={classes.kindLabel}>{m.kind === 'ministry' ? 'Ministério' : 'Célula'}</span>
                </span>
                <span className={classes.role}>{m.leads ? 'Lidera' : 'Serve'}</span>
              </li>
            ))}
          </ul>

          <div className={classes.actions}>
            <Button variant="default" onClick={() => setWarning(null)}>
              Cancelar
            </Button>
            <Button
              color={danger ? 'red' : 'coral'}
              onClick={() => {
                warning.apply()
                setWarning(null)
              }}
            >
              {verb} mesmo assim
            </Button>
          </div>
        </>
      )}
    </Modal>
  )

  return { confirm, modal }
}
