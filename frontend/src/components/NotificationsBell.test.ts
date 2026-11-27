import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import NotificationsBell from './NotificationsBell.vue'

describe('avisos no sino', () => {
  it('mostra aviso e animação desconectado e remove ambos ao conectar', async () => {
    const wrapper = mount(NotificationsBell, { props: { whatsappState: 'close' } })
    expect(wrapper.get('.bell').classes()).toContain('bell-warning')
    expect(wrapper.get('.notification-badge').text()).toBe('1')
    await wrapper.get('.bell').trigger('click')
    expect(wrapper.get('.notifications-panel').text()).toContain('WhatsApp desconectado')
    await wrapper.setProps({ whatsappState: 'open' })
    expect(wrapper.get('.bell').classes()).not.toContain('bell-warning')
    expect(wrapper.find('.notification-badge').exists()).toBe(false)
    expect(wrapper.text()).toContain('Nenhum aviso de conexão')
    wrapper.unmount()
  })
  it('permite abrir o gerenciamento de conexão pelo aviso', async () => {
    const wrapper = mount(NotificationsBell, { props: { whatsappState: 'close' } })
    await wrapper.get('.bell').trigger('click')
    await wrapper.get('.manage-whatsapp').trigger('click')
    expect(wrapper.emitted('manageWhatsApp')).toHaveLength(1)
    expect(wrapper.find('.notifications-panel').exists()).toBe(false)
    wrapper.unmount()
  })
})
