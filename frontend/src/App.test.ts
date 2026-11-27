import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import App from './App.vue'

describe('lista de atestados', () => {
  it('abre a modal de conexão pelo aviso do sino usando o status existente', async () => {
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) => ({ ok: true, json: async () => url.endsWith('/WhatsApp/status') ? { configured: true, state: 'close' } : url.endsWith('/WhatsApp/conectar') ? { qrCode: null, state: 'connecting' } : [] })))
    const wrapper = mount(App, { global: { stubs: { Teleport: true } } })
    await flushPromises()
    expect(wrapper.get('.bell').classes()).toContain('bell-warning')
    await wrapper.get('.bell').trigger('click')
    await wrapper.get('.manage-whatsapp').trigger('click')
    await flushPromises()
    expect(wrapper.get('.whatsapp-dialog').text()).toContain('Conexão com WhatsApp')
    wrapper.unmount()
    vi.unstubAllGlobals()
  })
  it('combina status e busca, volta à primeira página e permite limpar os filtros', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [
      ...Array.from({ length: 13 }, (_, i) => ({ id: i + 1, paciente: 'Paciente completo ' + i, status: 1 })),
      { id: 20, paciente: 'Paciente incompleto', status: '2' },
      { id: 21, paciente: 'Paciente ilegível', status: 3 },
      { id: 22, paciente: 'Paciente sem status', status: null },
      { id: 23, paciente: 'Paciente sem cadastro', status: 4 },
      { id: 24, paciente: 'Outro paciente sem cadastro', status: '4' },
    ] }))
    const wrapper = mount(App)
    await flushPromises()
    expect(wrapper.get('.summary-incomplete b').text()).toBe('1')
    expect(wrapper.get('.summary-illegible b').text()).toBe('1')
    expect(wrapper.get('.summary-registration-error b').text()).toBe('2')
    await wrapper.get('[aria-label="Próxima página"]').trigger('click')
    await wrapper.get('#status-filter').setValue('2')
    expect(wrapper.get('.summary-incomplete b').text()).toBe('1')
    expect(wrapper.get('.summary-illegible b').text()).toBe('1')
    expect(wrapper.findAll('.card')).toHaveLength(1)
    expect(wrapper.get('.card').text()).toContain('Paciente incompleto')
    expect(wrapper.get('[aria-current="page"]').text()).toBe('1')
    await wrapper.get('[aria-label="Buscar atestados"]').setValue('completo 0')
    expect(wrapper.findAll('.card')).toHaveLength(0)
    expect(wrapper.text()).toContain('Nenhum resultado encontrado')
    await wrapper.get('.clear-filters').trigger('click')
    expect(wrapper.findAll('.card')).toHaveLength(12)
    await wrapper.get('#status-filter').setValue('3')
    expect(wrapper.get('.card').text()).toContain('Paciente ilegível')
    await wrapper.get('#status-filter').setValue('4')
    expect(wrapper.findAll('.card')).toHaveLength(2)
    expect(wrapper.findAll('.status-registration-error')).toHaveLength(2)
    expect(wrapper.get('.status-registration-error').text()).toBe('Sem cadastro')
    expect(wrapper.get('.summary-registration-error b').text()).toBe('2')
    expect(wrapper.find('#status-filter option[value="missing"]').exists()).toBe(false)
    await wrapper.get('#status-filter').setValue('all')
    await wrapper.get('[aria-label="Buscar atestados"]').setValue('sem status')
    expect(wrapper.get('.card').text()).toContain('Paciente sem status')
    wrapper.unmount()
    vi.unstubAllGlobals()
  })
  it('renderiza os dados principais recebidos da API', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => [{
      id: 16, paciente: 'EDNALDO CESAR MARTIRE', Profissional: 'RICARDO MONTANHEIRO', NumConsRegional: '17419', ConsRegUF: 'PR',
      Local: 'Clínica', dataEmissao: '2026-10-05T00:00:00', cid: 'H25.0', afastamentoInicio: '2026-09-30',
      afastamentoDuracaoDias: 15, criadoem: '2026-10-07T10:51:09.349', celular: '5541992230978',
    }] }))
    const wrapper = mount(App)
    await flushPromises()
    expect(wrapper.text()).toContain('EDNALDO CESAR MARTIRE')
    expect(wrapper.text()).toContain('RICARDO MONTANHEIRO')
    expect(wrapper.text()).toContain('05/10/2026')
    expect(wrapper.text()).toContain('15 dias')
    expect(wrapper.text()).toContain('CID H25.0')
    expect(wrapper.text()).toContain('Status não informado')
    expect(wrapper.get('.card').text()).toContain('Registro 17419/PR')
    expect(wrapper.get('.card').text()).toContain('Clínica')
    for (const termo of ['RICARDO', '17419', 'Clínica']) {
      await wrapper.get('[aria-label="Buscar atestados"]').setValue(termo)
      expect(wrapper.findAll('.card')).toHaveLength(1)
    }
    wrapper.unmount()
    vi.unstubAllGlobals()
  })
})
