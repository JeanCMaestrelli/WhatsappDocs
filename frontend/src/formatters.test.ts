import { describe, expect, it } from 'vitest'
import { celularBR, dataBR, diasBR, vazio } from './formatters'
describe('formatadores', () => {
  it('formata datas sem deslocar o dia', () => { expect(dataBR('2026-10-05T00:00:00')).toBe('05/10/2026'); expect(dataBR('2026-09-30')).toBe('30/09/2026') })
  it('formata celular brasileiro', () => { expect(celularBR('5541992230978')).toBe('(41) 99223-0978') })
  it('trata valores ausentes e duração', () => { expect(vazio(null)).toBe('—'); expect(vazio('  ')).toBe('—'); expect(diasBR(1)).toBe('1 dia'); expect(diasBR(15)).toBe('15 dias'); expect(diasBR(null)).toBe('—') })
})
