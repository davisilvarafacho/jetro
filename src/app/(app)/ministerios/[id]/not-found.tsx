import Link from 'next/link'
import { IconArrowLeft } from '@tabler/icons-react'
import { Title } from '@mantine/core'
import classes from '../../membros/[id]/member-panel.module.css'

export default function MinistryNotFound() {
  return (
    <>
      <Link href="/ministerios" className={classes.back}>
        <IconArrowLeft size={18} stroke={1.75} />
        Ministérios
      </Link>
      <Title order={1} className={classes.title}>
        Ministério não encontrado
      </Title>
      <p className={classes.cpf}>Este ministério não existe ou já foi excluído.</p>
    </>
  )
}
