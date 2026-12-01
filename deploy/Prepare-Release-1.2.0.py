"""Prepara payload privado da release; não acessa serviços nem publica workflows."""
import argparse, copy, json, shutil, uuid
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument('local_export',type=Path);p.add_argument('vps_export',type=Path)
p.add_argument('destination',type=Path);p.add_argument('--instance',required=True)
p.add_argument('--project',required=True);p.add_argument('--base-url',required=True)
args=p.parse_args()
root=Path(__file__).resolve().parent.parent
local=json.loads(args.local_export.read_text(encoding='utf-8-sig'))
remote=json.loads(args.vps_export.read_text(encoding='utf-8-sig'))
ids=['YoTi7VQpgbm4Y358wE0X4','kwTHHp_JE4p4d9w0ps1Xi','1e5223abbf454522b033','WugBXVSbxMbSkRGt']
sources={w['id']:w for w in local if w['id'] in ids}
previous={w['id']:w for w in remote if w['id'] in ids}
assert set(sources)==set(previous)==set(ids),'Faltam workflows na exportação.'
by_type={};by_local={}
for wid,w in previous.items():
 old={n['name']:n for n in w['nodes']}
 for n in w['nodes']:
  for kind,cred in n.get('credentials',{}).items():by_type.setdefault(kind,{})[cred['id']]=cred
 for n in sources[wid]['nodes']:
  for kind,cred in n.get('credentials',{}).items():
   candidate=old.get(n['name'],{}).get('credentials',{}).get(kind)
   if candidate:by_local.setdefault((kind,cred['id']),{})[candidate['id']]=candidate

targets=[]
for wid in ids:
 w=copy.deepcopy(sources[wid])
 for n in w['nodes']:
  for kind,cred in n.get('credentials',{}).items():
   choices=by_local.get((kind,cred['id'])) or by_type.get(kind,{})
   assert len(choices)==1,'Credencial ambígua/ausente: '+n['name']+' / '+kind
   n['credentials'][kind]=copy.deepcopy(next(iter(choices.values())))
  if n['type']=='n8n-nodes-evolution-api.evolutionApi':
   value=n['parameters'].get('instanceName')
   if isinstance(value,str) and not value.startswith('='):n['parameters']['instanceName']=args.instance
 w.update(active=False,activeVersionId=None,versionId=str(uuid.uuid4()),pinData={},staticData=None)
 for key in ['activeVersion','shared']:w.pop(key,None)
 targets.append(w)
ura=next(w for w in targets if w['id']=='WugBXVSbxMbSkRGt')
webhook=next(n for n in ura['nodes'] if n['type']=='n8n-nodes-base.webhook')['parameters']['path']
args.destination.mkdir(parents=True,exist_ok=True)
write=lambda name,obj:(args.destination/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
write('workflows.json',targets);write('expected-vps-workflows.json',remote)
write('manifest.json',{'version':'1.2.0','project_id':args.project,'instance':args.instance,
 'base_url':args.base_url.rstrip('/'),'workflow_ids':ids,'ura_webhook_url':'http://n8n:5678/webhook/'+webhook})
sql=['-- Migrações 10, 11 e 12 em uma transação, sem limpeza de dados.','BEGIN;']
for filename in ['10-ctps-digital.sql','11-dados-titular-dependentes.sql','12-titulo-reservista.sql']:
 sql.extend(line for line in (root/'deploy/n8n/admissao'/filename).read_text(encoding='utf-8-sig').splitlines()
            if line.strip().upper() not in ['BEGIN;','COMMIT;'])
sql.append('COMMIT;')
(args.destination/'upgrade.sql').write_text('\n'.join(sql)+'\n',encoding='utf-8')
for filename in ['Deploy-Release-1.2.0.sh','Inspect-EvolutionRelease.cjs']:
 shutil.copyfile(root/'deploy'/filename,args.destination/filename)
print('Payload privado preparado: quatro workflows, credenciais da VPS e migrações sem limpeza.')
