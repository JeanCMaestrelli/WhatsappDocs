import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import TextInput from './TextInput.vue'

describe('campo de texto padrão', () => {
  it('converte o valor real para caixa alta preservando acentos', async () => {
    const wrapper = mount(TextInput, { props: { modelValue: '' }, attrs: { id: 'nome', required: true } })
    await wrapper.get('input').setValue('João da Conceição')
    expect((wrapper.element as HTMLInputElement).value).toBe('JOÃO DA CONCEIÇÃO')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['JOÃO DA CONCEIÇÃO'])
    expect(wrapper.attributes('id')).toBe('nome')
    wrapper.unmount()
  })
  it('preserva a caixa original quando a conversão está desativada', async () => {
    const wrapper = mount(TextInput, { props: { modelValue: '', uppercase: false } })
    await wrapper.get('input').setValue('matAb123')
    expect((wrapper.element as HTMLInputElement).value).toBe('matAb123')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['matAb123'])
    wrapper.unmount()
  })
})
