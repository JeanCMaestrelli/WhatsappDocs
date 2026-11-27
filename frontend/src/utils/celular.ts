/** Celular brasileiro para persistência: 55 + DDD + nove dígitos. */
export function normalizarCelular(value: string): string | null {
  if (!/^[+\d\s().-]+$/.test(value)) return null
  let digits = value.replace(/\D/g, '')
  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) digits = digits.slice(2)
  if (digits.length === 10) digits = digits.slice(0, 2) + '9' + digits.slice(2)
  return /^[1-9]{2}9\d{8}$/.test(digits) ? '55' + digits : null
}
