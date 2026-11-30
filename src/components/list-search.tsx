'use client'

import { TextInput } from '@mantine/core'
import { IconSearch } from '@tabler/icons-react'
import classes from './list-search.module.css'

type Props = {
  placeholder: string
  label: string
  value: string
  onChange: (value: string) => void
}

// Campo de busca acima de uma lista, no mesmo visual da busca de Membros.
export function ListSearch({ placeholder, label, value, onChange }: Props) {
  return (
    <div className={classes.bar}>
      <TextInput
        className={classes.search}
        type="search"
        radius="xl"
        placeholder={placeholder}
        aria-label={label}
        maxLength={100}
        leftSection={<IconSearch size={20} stroke={1.75} />}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </div>
  )
}
