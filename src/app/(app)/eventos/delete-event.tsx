'use client'

import { useState } from 'react'
import { ActionIcon, Button, Modal } from '@mantine/core'
import { notifications } from '@mantine/notifications'
import { IconTrash } from '@tabler/icons-react'
import { deleteEvent } from './actions'
import classes from './delete-event.module.css'

// `disabled`: o evento já começou e não pode mais ser excluído.
type Props = { id: number; title: string; iconClassName: string; disabled?: boolean }

export function DeleteEvent({ id, title, iconClassName, disabled }: Props) {
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)

  async function confirm() {
    setLoading(true)
    try {
      const result = await deleteEvent(id)
      if (result.ok) notifications.show({ message: 'Evento excluído', color: 'floresta' })
      else notifications.show({ message: result.message, color: 'red' })
      setOpen(false)
    } catch {
      notifications.show({
        message: 'Não foi possível excluir o evento. Tente novamente.',
        color: 'red',
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <ActionIcon
        variant="subtle"
        className={iconClassName}
        aria-label={`Excluir ${title}`}
        title={disabled ? 'O evento já começou e não pode ser excluído' : 'Excluir'}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        <IconTrash size={18} stroke={1.75} />
      </ActionIcon>

      <Modal
        opened={open}
        onClose={() => setOpen(false)}
        centered
        radius="lg"
        padding={32}
        size={460}
        overlayProps={{ color: '#14261F', backgroundOpacity: 0.45 }}
        withCloseButton={false}
        title={`Excluir o evento ${title}?`}
        classNames={{ title: classes.confirmTitle }}
      >
        <p className={classes.confirmText}>
          O evento será removido junto com a chamada (quem participou e quem serviu). Os membros
          continuam cadastrados.
        </p>
        <div className={classes.actions}>
          <Button variant="default" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button color="red" loading={loading} onClick={confirm}>
            Excluir
          </Button>
        </div>
      </Modal>
    </>
  )
}
