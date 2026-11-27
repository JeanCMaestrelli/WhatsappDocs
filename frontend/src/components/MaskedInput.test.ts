import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import MaskedInput from './MaskedInput.vue'

describe('campo com máscara', () => {
  it('limita celular a 11 dígitos e trata colagem com DDI sem truncamento nativo', async () => {
    const wrapper = mount(MaskedInput, { props: { mask: 'celular', modelValue: '' } })
    expect(wrapper.attributes('maxlength')).toBe('15')
    await wrapper.get('input').setValue('4199999888812345')
    expect((wrapper.element as HTMLInputElement).value).toBe('(41) 99999-8888')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['41999998888'])
    const input = wrapper.element as HTMLInputElement
    input.setSelectionRange(0, input.value.length)
    const paste = new Event('paste', { bubbles: true, cancelable: true })
    Object.defineProperty(paste, 'clipboardData', { value: { getData: () => '+55 (41) 98888-7777' } })
    input.dispatchEvent(paste)
    expect(paste.defaultPrevented).toBe(true)
    expect(input.value).toBe('(41) 98888-7777')
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['41988887777'])
    wrapper.unmount()
  })
  it('exibe máscara e emite somente dígitos na colagem e na atualização externa', async () => {
    const wrapper = mount(MaskedInput, { props: { mask: 'cpf', modelValue: '' }, attrs: { id: 'cpf-exemplo', required: true } })
    await wrapper.get('input').setValue('12345678901')
    expect((wrapper.element as HTMLInputElement).value).toBe('123.456.789-01')
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['12345678901'])
    expect(wrapper.attributes('id')).toBe('cpf-exemplo')
    expect(wrapper.attributes('required')).toBeDefined()
    await wrapper.setProps({ modelValue: '98765432100' })
    expect((wrapper.element as HTMLInputElement).value).toBe('987.654.321-00')
    wrapper.unmount()
  })
  it('permite apagar um dígito antes de um separador sem prender o cursor', async () => {
    const wrapper = mount(MaskedInput, { props: { mask: 'cpf', modelValue: '1234' } })
    const input = wrapper.element as HTMLInputElement
    input.setSelectionRange(4, 4)
    const event = new InputEvent('beforeinput', { inputType: 'deleteContentBackward', bubbles: true, cancelable: true })
    input.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
    expect(input.value).toBe('124')
    expect(input.selectionStart).toBe(2)
    expect(wrapper.emitted('update:modelValue')?.[0]).toEqual(['124'])
    wrapper.unmount()
  })
})
