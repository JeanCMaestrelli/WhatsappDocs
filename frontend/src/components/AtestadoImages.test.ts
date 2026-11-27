import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import AtestadoImages from './AtestadoImages.vue'

afterEach(() => vi.unstubAllGlobals())
describe('imagens do atestado', () => {
  it('consulta o ID selecionado e usa tipo quando mimetype é nulo', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [
      { id: 2, atestadosMedicosId: 6, tipo: 'image/jpeg', mimetype: null, arquivo: '/9j/4AAQ', dataupload: '2026-10-13T15:05:51' },
    ] })
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mount(AtestadoImages, { props: { atestadoId: 6 } })
    expect(wrapper.text()).toContain('Carregando imagens')
    await flushPromises()
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/api\/Atestados\/imagens\/6$/)
    expect(wrapper.get('img').attributes('src')).toBe('data:image/jpeg;base64,/9j/4AAQ')
    await wrapper.setProps({ atestadoId: 16 })
    await flushPromises()
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/api\/Atestados\/imagens\/16$/)
    wrapper.unmount()
  })
  it('mostra ausência de imagens para um array vazio', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [] }))
    const wrapper = mount(AtestadoImages, { props: { atestadoId: 6 } })
    await flushPromises()
    expect(wrapper.text()).toContain('Nenhuma imagem disponível')
    expect(wrapper.find('img').exists()).toBe(false)
    wrapper.unmount()
  })
  it('permite tentar novamente após erro de comunicação', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('Falha de conexão')).mockResolvedValueOnce({ ok: true, json: async () => [] })
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mount(AtestadoImages, { props: { atestadoId: 6 } })
    await flushPromises()
    expect(wrapper.text()).toContain('Falha de conexão')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('Nenhuma imagem disponível')
    wrapper.unmount()
  })
})
