import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { FileText, Stethoscope, Hospital, CalendarDays, Clock3 } from 'lucide-vue-next'
import { dataBR, diasBR, vazio } from './formatters'
const Card = defineComponent({ props: ['a'], components: { FileText, Stethoscope, Hospital, CalendarDays, Clock3 }, setup: props => ({ props, dataBR, diasBR, vazio }), template: '<article><FileText/><h3>{{ vazio(props.a.paciente) }}</h3><div>{{ vazio(props.a.Profissional) }} · Registro {{ vazio(props.a.NumConsRegional) }}/{{ vazio(props.a.ConsRegUF) }}</div><div>{{ dataBR(props.a.dataEmissao) }}</div><div>{{ diasBR(props.a.afastamentoDuracaoDias) }}</div></article>' })
describe('cartão do atestado', () => { it('renderiza paciente, médico, data e duração', () => { const w = mount(Card, { props: { a: { paciente: 'EDNALDO CESAR MARTIRE', Profissional: 'RICARDO MONTANHEIRO', NumConsRegional: '17419', ConsRegUF: 'PR', dataEmissao: '2026-10-05', afastamentoDuracaoDias: 15 } } }); expect(w.text()).toContain('EDNALDO CESAR MARTIRE'); expect(w.text()).toContain('RICARDO MONTANHEIRO'); expect(w.text()).toContain('05/10/2026'); expect(w.text()).toContain('15 dias') }) })
