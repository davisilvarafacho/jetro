'use client'

import { useState } from 'react'
import { Button } from '@mantine/core'
import { IconPencil } from '@tabler/icons-react'
import type { EventRow } from '@/lib/events'
import { EventDrawer } from '../event-drawer'

export function EditEventButton({ event }: { event: EventRow }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button leftSection={<IconPencil size={20} stroke={1.75} />} onClick={() => setOpen(true)}>
        Editar evento
      </Button>
      <EventDrawer opened={open} event={event} onClose={() => setOpen(false)} />
    </>
  )
}
