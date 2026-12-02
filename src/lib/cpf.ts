export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '')
}

function checkDigit(digits: string, length: number): number {
  let sum = 0
  for (let i = 0; i < length; i++) sum += Number(digits[i]) * (length + 1 - i)
  const rest = (sum * 10) % 11
  return rest === 10 ? 0 : rest
}

export function isValidCpf(digits: string): boolean {
  if (!/^\d{11}$/.test(digits)) return false
  if (/^(\d)\1{10}$/.test(digits)) return false
  return checkDigit(digits, 9) === Number(digits[9]) && checkDigit(digits, 10) === Number(digits[10])
}

export function formatCpf(digits: string): string {
  return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
}

// CPF parcialmente oculto (padrão gov.br: ***.456.789-**), para listas em que basta distinguir pessoas.
export function obscureCpf(digits: string): string {
  return digits.replace(/^\d{3}(\d{3})(\d{3})\d{2}$/, '***.$1.$2-**')
}

// Máscara progressiva enquanto digita: 000.000.000-00
export function maskCpf(value: string): string {
  const d = onlyDigits(value).slice(0, 11)
  if (d.length === 11) return formatCpf(d)
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4')
}

// CPF válido aleatório, para preencher formulários em desenvolvimento (atalho F9).
export function randomCpf(): string {
  let digits = ''
  do {
    digits = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10)).join('')
    digits += checkDigit(digits, 9)
    digits += checkDigit(digits, 10)
  } while (!isValidCpf(digits))
  return digits
}
