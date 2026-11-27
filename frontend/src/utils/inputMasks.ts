export type InputMask = 'cpf' | 'celular'

export function maskDigits(value: string, mask: InputMask): string {
  let digits = value.replace(/\D/g, '')
  if (mask === 'celular' && digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) digits = digits.slice(2)
  return digits.slice(0, 11)
}

function localPhone(digits: string): string {
  if (!digits) return ''
  if (digits.length <= 2) return '(' + digits
  const subscriber = digits.slice(2)
  const split = digits.length > 10 ? 5 : 4
  return '(' + digits.slice(0, 2) + ') ' + subscriber.slice(0, split) + (subscriber.length > split ? '-' + subscriber.slice(split) : '')
}

export function formatInputMask(value: string, mask: InputMask): string {
  const digits = maskDigits(value, mask)
  if (mask === 'cpf') {
    return digits.slice(0, 3) + (digits.length > 3 ? '.' + digits.slice(3, 6) : '') +
      (digits.length > 6 ? '.' + digits.slice(6, 9) : '') + (digits.length > 9 ? '-' + digits.slice(9) : '')
  }
  return localPhone(digits)
}

export function caretAfterDigits(value: string, count: number): number {
  if (count <= 0) return 0
  let found = 0
  for (let i = 0; i < value.length; i++) {
    if (/\d/.test(value[i]) && ++found === count) return i + 1
  }
  return value.length
}
