'use client'

import { useEffect, type RefObject } from 'react'

// Depois de um envio com erro, leva a pessoa até o primeiro campo com mensagem de erro (na ordem da
// tela) e põe o cursor nele. Serve para qualquer campo do Mantine: todos ficam num InputWrapper.
export function useFocusFirstError(formRef: RefObject<HTMLFormElement | null>, errors: object | undefined) {
  useEffect(() => {
    if (!errors) return
    const wrapper = formRef.current
      ?.querySelector('.mantine-InputWrapper-error')
      ?.closest<HTMLElement>('.mantine-InputWrapper-root')
    if (!wrapper) return
    wrapper.scrollIntoView({ block: 'center', behavior: 'smooth' })
    wrapper.querySelector<HTMLElement>('input:not([type="hidden"]), textarea')?.focus({ preventScroll: true })
  }, [errors, formRef])
}
