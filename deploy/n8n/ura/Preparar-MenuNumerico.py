"""Substitui apenas a triagem da URA por menu numérico, sem publicar ou executar."""
import copy
import json
import sys
import uuid
from pathlib import Path

folder=Path(__file__).resolve().parent
source,target=map(Path,sys.argv[1:3])
flows=json.loads(source.read_text(encoding='utf-8-sig'))
flow=copy.deepcopy(next(f for f in flows if f['id']=='WugBXVSbxMbSkRGt'))
nodes={n['name']:n for n in flow['nodes']}
read=lambda file: (folder/file).read_text(encoding='utf-8')
removed={'Identificar intenção','Mensagem tem texto?','Solicitar esclarecimento'}
old='Interpretar intenção'
name='Interpretar opção do menu'
nodes[old]['name']=name
nodes[old]['parameters']['jsCode']=read('InterpretarOpcaoMenu.js')
nodes['Montar encaminhamento']['parameters']['jsCode']=read('MontarEncaminhamento.js')
nodes['Preparar retorno ao menu']['parameters']['jsCode']=read('Preparar-RetornoMenu.js')
nodes['Preparar aviso de cancelamento']['parameters']['jsCode']="""const processo = $input.first().json;
const mensagem = $('Normalizar mensagem').first().json;
const assunto = processo.tipo === 'atestados' ? 'atestados' : 'admissão digital';
return [{json: { ...processo, instancia: mensagem.instancia, remoteJid: mensagem.remoteJid,
  mensagemResposta: `Você escolheu ${assunto}. Para cancelar e voltar ao menu, envie cancelar, sair, início ou voltar.` }}];"""
flow['nodes']=[n for n in flow['nodes'] if n['name'] not in removed]
flow['connections']={k:v for k,v in flow['connections'].items() if k not in removed|{old}}
edge=lambda n: {'node':n,'type':'main','index':0}
flow['connections']['Assunto já definido?']['main'][1]=[edge(name)]
flow['connections'][name]={'main':[[edge('Salvar assunto e etapa')]]}
nodes['Sobre este rascunho']['parameters']['content']='''## URA — chatbot com menu numérico
Sem agente de IA na triagem.
1 - Atestados
2 - Admissão digital
Texto diferente, número inválido ou arquivo sem atendimento: mostrar o menu.
Com atendimento em andamento: continuar o fluxo já escolhido.
cancelar / sair / menu / início / voltar: encerrar o atendimento e mostrar o menu.
Cadastro ativo e integrações com os fluxos existentes preservados.'''
nodes['Integrações futuras']['parameters']['content']='''## Integrações
1 → Atestados Whatsapp
2 → Admissão - Documentos
Novas opções só devem ser exibidas depois de implementar o destino.
Este menu não usa IA. Os agentes dos fluxos de destino não foram alterados.'''
flow['versionId']=str(uuid.uuid4())
target.write_text(json.dumps(flow,ensure_ascii=False,indent=2),encoding='utf-8')
print('Rascunho do menu numérico preparado.')
