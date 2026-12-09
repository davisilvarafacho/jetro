'use client'

import { useState } from 'react'
import { Button } from '@mantine/core'
import { IconPencil } from '@tabler/icons-react'
import { MinistryDrawer, type MinistryRow } from '../ministry-drawer'

export function EditMinistryButton({ ministry }: { ministry: MinistryRow }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button leftSection={<IconPencil size={20} stroke={1.75} />} onClick={() => setOpen(true)}>
        Editar ministério
      </Button>
      <MinistryDrawer opened={open} ministry={ministry} onClose={() => setOpen(false)} />
    </>
  )
}
