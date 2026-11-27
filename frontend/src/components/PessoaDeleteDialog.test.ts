import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import PessoaDeleteDialog from './PessoaDeleteDialog.vue'

afterEach(() => vi.unstubAllGlobals())
describe('confirmação de exclusão de pessoa', () => {
  it('permite cancelar sem fazer requisição de exclusão', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mount(PessoaDeleteDialog, { props: { pessoa: { id: 7, nome: 'Pessoa exemplo' } }, global: { stubs: { Teleport: true } } })
    expect(wrapper.get('[role="alertdialog"]').text()).toContain('Pessoa exemplo')
    await wrapper.get('.cancel-delete').trigger('click')
    expect(fetchMock).not.toHaveBeenCalled()
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })
  it('mostra erro da API sem confirmar exclusão e permite tentar novamente', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ isOk: false, error: 'Não foi possível excluir este registro.' }) })
      .mockResolvedValueOnce({ ok: true, status: 204, json: async () => { throw new SyntaxError() } })
    vi.stubGlobal('fetch', fetchMock)
    const wrapper = mount(PessoaDeleteDialog, { props: { pessoa: { id: 7, nome: 'Pessoa exemplo' } }, global: { stubs: { Teleport: true } } })
    await wrapper.get('.confirm-delete').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toContain('Não foi possível excluir este registro.')
    expect(wrapper.emitted('deleted')).toBeUndefined()
    await wrapper.get('.confirm-delete').trigger('click')
    await flushPromises()
    expect(fetchMock.mock.calls[1][0]).toMatch(/\/api\/Pessoa\/7$/)
    expect(fetchMock.mock.calls[1][1].method).toBe('DELETE')
    expect(wrapper.emitted('deleted')).toHaveLength(1)
    wrapper.unmount()
  })
})
