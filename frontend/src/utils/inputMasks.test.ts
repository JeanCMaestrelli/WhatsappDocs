import { describe, expect, it } from 'vitest'
import { formatInputMask, maskDigits } from './inputMasks'

describe('máscaras compartilhadas', () => {
  it('formata CPF completo e parcial, removendo letras e pontuação', () => {
    expect(formatInputMask('12345678901', 'cpf')).toBe('123.456.789-01')
    expect(formatInputMask('1234', 'cpf')).toBe('123.4')
    expect(maskDigits('CPF 123.456.789-01', 'cpf')).toBe('12345678901')
    expect(formatInputMask('', 'cpf')).toBe('')
  })
  it('limita o celular ao formato local e remove DDI brasileiro informado', () => {
    expect(formatInputMask('41999998888', 'celular')).toBe('(41) 99999-8888')
    expect(formatInputMask('4133332222', 'celular')).toBe('(41) 3333-2222')
    expect(formatInputMask('5541999998888', 'celular')).toBe('(41) 99999-8888')
    expect(formatInputMask('4199999888812345', 'celular')).toBe('(41) 99999-8888')
    expect(maskDigits('4199999888812345', 'celular')).toBe('41999998888')
    expect(formatInputMask('419', 'celular')).toBe('(41) 9')
  })
})
