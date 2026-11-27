/** Formato retornado atualmente pelo backend ASP.NET. */
export interface AtestadoApi {
  id: number
  paciente?: string | null
  profissional?: string | null
  num_Cons_Regional?: string | null
  cons_Reg_UF?: string | null
  local?: string | null
  data_Emissao?: string | null
  cid?: string | null
  afastamento_Inicio?: string | null
  afastamento_Duracao_Dias?: number | null
  criado_em?: string | null
  celular?: string | null
  status?: number | string | null
}
export interface Pessoa {
  id: number
  nome?: string | null
  cpf?: string | null
  matricula?: string | null
  datacreated?: string | null
  ativo?: boolean | null
  celulares?: string[] | null
}
export interface PessoaCadastro {
  nome: string
  cpf: string
  matricula: string
  pessoaCelulares: { celular: string }[]
}
export interface PessoaEdicao extends PessoaCadastro {
  id: number
  ativo: boolean
}

/** Modelo normalizado usado pelos componentes visuais. */
export interface Atestado {
  id: number
  paciente?: string | null
  Profissional?: string | null
  NumConsRegional?: string | null
  ConsRegUF?: string | null
  Local?: string | null
  dataEmissao?: string | null
  cid?: string | null
  afastamentoInicio?: string | null
  afastamentoDuracaoDias?: number | null
  criadoem?: string | null
  celular?: string | null
  status?: number | string | null
}
export interface AtestadoImagem {
  id: number
  atestadosMedicosId: number
  tipo?: string | null
  dataupload?: string | null
  arquivo?: string | null
  mimetype?: string | null
}
