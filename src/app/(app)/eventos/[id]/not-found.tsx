import Link from 'next/link'
import { IconArrowLeft } from '@tabler/icons-react'
import { Title } from '@mantine/core'
import classes from '../../membros/[id]/member-panel.module.css'

export default function EventNotFound() {
  return (
    <>
      <Link href="/eventos" className={classes.back}>
        <IconArrowLeft size={18} stroke={1.75} />
        Eventos
      </Link>
      <Title order={1} className={classes.title}>
        Evento não encontrado
      </Title>
      <p className={classes.cpf}>Este evento não existe ou já foi excluído.</p>
    </>
  )
}
