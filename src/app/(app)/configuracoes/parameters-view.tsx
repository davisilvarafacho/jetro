'use client'

import { useState } from 'react'
import { ActionIcon, Table, Title, VisuallyHidden } from '@mantine/core'
import { IconPencil } from '@tabler/icons-react'
import type { ParameterRow } from '@/lib/parameters'
import { ParameterDrawer } from './parameter-drawer'
import classes from './parameters.module.css'

type Drawer = { open: boolean; parameter: ParameterRow | null }

export function ParametersView({ rows }: { rows: ParameterRow[] }) {
  const [drawer, setDrawer] = useState<Drawer>({ open: false, parameter: null })
  const edit = (parameter: ParameterRow) => setDrawer({ open: true, parameter })

  return (
    <>
      <header className={classes.head}>
        <Title order={1} className={classes.title}>
          Configurações
        </Title>
        <p className={classes.subtitle}>Parâmetros das regras de negócio</p>
      </header>

      <div className={classes.card}>
        {rows.length === 0 ? (
          <p className={classes.empty}>Nenhum parâmetro cadastrado</p>
        ) : (
          <Table className={classes.table} verticalSpacing={0} horizontalSpacing={0}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Código</Table.Th>
                <Table.Th>Descrição</Table.Th>
                <Table.Th>Valor</Table.Th>
                <Table.Th>
                  <VisuallyHidden>Ações</VisuallyHidden>
                </Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {rows.map((p) => (
                <Table.Tr key={p.code} className={classes.row} onClick={() => edit(p)}>
                  <Table.Td className={classes.code}>{p.code}</Table.Td>
                  <Table.Td className={classes.description}>{p.description}</Table.Td>
                  <Table.Td className={classes.value}>{p.value}</Table.Td>
                  <Table.Td className={classes.actions}>
                    <ActionIcon
                      variant="subtle"
                      className={classes.actionIcon}
                      aria-label={`Editar ${p.code}`}
                      title="Editar"
                      onClick={(event) => {
                        event.stopPropagation()
                        edit(p)
                      }}
                    >
                      <IconPencil size={18} stroke={1.75} />
                    </ActionIcon>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        )}
      </div>

      <ParameterDrawer
        opened={drawer.open}
        parameter={drawer.parameter}
        onClose={() => setDrawer((d) => ({ ...d, open: false }))}
      />
    </>
  )
}
