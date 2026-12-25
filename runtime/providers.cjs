const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const jsonc=require('jsonc-parser');
function connection(value){
 if(!value||typeof value.baseURL!=='string'||value.baseURL.length>2048)throw Error('Informe uma Base URL válida.');
 let url;try{url=new URL(value.baseURL.trim());}catch{throw Error('Informe uma Base URL válida.');}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.hash)throw Error('Use uma URL HTTP ou HTTPS sem credenciais embutidas.');
 url.pathname=url.pathname.replace(/\/+$/,'');
 const apiKey=typeof value.apiKey==='string'?value.apiKey.trim():'';
 if(apiKey.length>32768||/[\r\n]/.test(apiKey))throw Error('API key inválida.');
 return {baseURL:url.href.replace(/\/$/,''),apiKey};
}
function modelIDs(values){
 if(!Array.isArray(values)||values.length>5000)throw Error('Lista de modelos inválida (máximo de 5 mil).');
 const models=[...new Set(values.map(value=>{
  if(typeof value!=='string'||!value.trim()||value.length>512||/[#\x00-\x1f]/.test(value)||['__proto__','constructor','prototype'].includes(value.trim()))throw Error('ID de modelo inválido.');
  return value.trim();
 }))];
 if(!models.length)throw Error('Detecte os modelos ou informe pelo menos um ID.');
 return models;
}
async function detectModels(value,request=fetch){
 const {baseURL,apiKey}=connection(value);
 const endpoint=new URL(baseURL);endpoint.pathname=endpoint.pathname.replace(/\/$/,'')+'/models';
 let response;
 try{response=await request(endpoint,{headers:{Accept:'application/json',...(apiKey?{Authorization:'Bearer '+apiKey}:{})},redirect:'error',signal:AbortSignal.timeout(15000)});}
 catch{throw Error('Não foi possível consultar /models. Confira a Base URL e a conexão.');}
 if(!response.ok)throw Error('A detecção retornou HTTP '+response.status+'. Confira a Base URL e a API key.');
 const chunks=[];let size=0;
 for await(const chunk of response.body){size+=chunk.length;if(size>2*1024*1024)throw Error('A lista de modelos excedeu 2 MB.');chunks.push(chunk);}
 let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw Error('O endpoint /models não retornou JSON válido.');}
 if(!Array.isArray(body.data))throw Error('O endpoint precisa retornar uma lista OpenAI compatível em data[].');
 const models=modelIDs(body.data.map(item=>item?.id));
 return {models,baseURL};
}
function readDocument(file){
 const text=fs.existsSync(file)?fs.readFileSync(file,'utf8'):'{}\n';
 const errors=[];const data=jsonc.parse(text,errors,{allowTrailingComma:true,disallowComments:false});
 if(errors.length||!data||Array.isArray(data)||typeof data!=='object')throw Error('A configuração contém JSON inválido. Corrija '+path.basename(file)+' antes de adicionar provedores.');
 return {text,data};
}
function saveProvider(config,value){
 const {baseURL,apiKey}=connection(value);
 const name=typeof value.name==='string'?value.name.trim():'';
 if(!name||name.length>100)throw Error('Informe um nome de até 100 caracteres.');
 const models=modelIDs(value.models);
 const slug=name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'provedor';
 const id='custom-'+slug+'-'+crypto.createHash('sha256').update(name).digest('hex').slice(0,8);
 fs.mkdirSync(config,{recursive:true});
 const files=['opencode.json','opencode.jsonc'].map(name=>path.join(config,name));
 for(const file of files){
  const {data}=readDocument(file);
  if(Object.hasOwn(data.providers||{},id)||Object.hasOwn(data.provider||{},id))throw Error('Já existe um provedor com esse nome. Escolha outro nome.');
 }
 const target=files.filter(file=>fs.existsSync(file)).at(-1)||files[1];
 const {text,data}=readDocument(target);
 if(data.providers!==undefined&&(!data.providers||typeof data.providers!=='object'||Array.isArray(data.providers)))throw Error('O campo providers da configuração é inválido.');
 const secretDirectory=path.join(config,'archive-secrets');
 const secretFile=path.join(secretDirectory,id+'.key');
 const provider={name,package:'@opencode/ai/providers/openai-compatible',settings:{baseURL,...(apiKey?{apiKey:'{file:'+secretFile.replaceAll('\\','/')+'}'}:{})},models:Object.fromEntries(models.map(id=>[id,{name:id}]))};
 const updated=jsonc.applyEdits(text,jsonc.modify(text,['providers',id],provider,{formattingOptions:{insertSpaces:true,tabSize:2,eol:'\n'}}));
 const temporary=target+'.archive-provider-tmp';
 let secretCreated=false;
 try{
  if(apiKey){fs.mkdirSync(secretDirectory,{recursive:true});fs.writeFileSync(secretFile,apiKey,{encoding:'utf8',mode:0o600,flag:'wx'});secretCreated=true;}
  fs.writeFileSync(temporary,updated,{encoding:'utf8',mode:0o600});fs.renameSync(temporary,target);
 }catch(error){
  if(fs.existsSync(temporary))fs.unlinkSync(temporary);
  if(secretCreated)fs.unlinkSync(secretFile);
  throw error;
 }
 return {id,name,models:models.length};
}
// Provedores personalizados gravados no Archive (campo providers). A listagem nunca devolve
// a chave: apenas diz se ha segredo no arquivo ou na pasta archive-secrets. Configuracao
// corrompida e ignorada para o hub continuar abrindo.
function configFiles(config){
 return ['opencode.json','opencode.jsonc'].map(name=>path.join(config,name)).filter(file=>fs.existsSync(file));
}
function readConfigObject(file){
 try{
  const data=jsonc.parse(fs.readFileSync(file,'utf8'),[],{allowTrailingComma:true,disallowComments:false});
  return data&&typeof data==='object'&&!Array.isArray(data)?data:{};
 }catch{return {};}
}
function listConfiguredProviders(config){
 const out=[];const seen=new Set();
 for(const file of configFiles(config)){
  const providers=readConfigObject(file).providers;
  if(!providers||typeof providers!=='object'||Array.isArray(providers))continue;
  for(const [id,entry] of Object.entries(providers)){
   if(seen.has(id)||!entry||typeof entry!=='object'||Array.isArray(entry))continue;
   seen.add(id);
   const settings=entry.settings&&typeof entry.settings==='object'&&!Array.isArray(entry.settings)?entry.settings:{};
   const models=entry.models&&typeof entry.models==='object'&&!Array.isArray(entry.models)?Object.keys(entry.models):[];
   const secretFile=path.join(config,'archive-secrets',id+'.key');
   out.push({
    id,
    name:typeof entry.name==='string'&&entry.name.trim()?entry.name.trim():id,
    baseURL:typeof settings.baseURL==='string'?settings.baseURL:'',
    models,
    modelCount:models.length,
    hasKey:(typeof settings.apiKey==='string'&&settings.apiKey.length>0)||fs.existsSync(secretFile),
    custom:id.startsWith('custom-'),
    file:path.basename(file)
   });
  }
 }
 return out;
}
// Remove um provedor personalizado do Archive e apaga o segredo associado. Entradas fora do
// padrao custom-* (embutidas ou escritas a mao) nao sao tocadas.
function removeProvider(config,id){
 if(typeof id!=='string'||!/^custom-[a-z0-9-]{1,80}$/.test(id))throw Error('Só é possível remover provedores personalizados criados pelo Archive Code.');
 let removedFrom='';
 for(const file of configFiles(config).reverse()){
  const {text,data}=readDocument(file);
  const providers=data.providers;
  if(!providers||typeof providers!=='object'||Array.isArray(providers)||!Object.hasOwn(providers,id))continue;
  const updated=jsonc.applyEdits(text,jsonc.modify(text,['providers',id],undefined,{formattingOptions:{insertSpaces:true,tabSize:2,eol:'\n'}}));
  const temporary=file+'.archive-provider-tmp';
  fs.writeFileSync(temporary,updated,{encoding:'utf8',mode:0o600});
  fs.renameSync(temporary,file);
  removedFrom=path.basename(file);
  break;
 }
 if(!removedFrom)throw Error('Provedor personalizado não encontrado na configuração.');
 const secretFile=path.join(config,'archive-secrets',id+'.key');
 if(fs.existsSync(secretFile))fs.rmSync(secretFile,{force:true});
 return {id,removed:true,file:removedFrom};
}
// Catalogo de APIs gratuitas na nuvem, compativeis com OpenAI. Endpoint e politica de cota
// mudam com o tempo; a lista de modelos e sempre detectada ao vivo em /models, nunca fixada aqui.
// kind: 'free' (camada gratuita recorrente), 'trial' (creditos iniciais) ou 'nokey' (sem chave).
// Pesquisa de dez/2026; signup aponta para a pagina de criar a chave no provedor.
const FREE_PROVIDERS=[
 {id:'opencode',name:'OpenCode Zen (API)',baseURL:'https://opencode.ai/inference/openai/v1',key:'optional',publicKey:'public',kind:'free',note:'API oficial do OpenCode, compatível com OpenAI e sem login: a chave pública "public" já listou 145 modelos em /models; para gerar respostas use sua chave própria do OpenCode Zen ou o OpenCode conectado.',signup:'https://opencode.ai/auth'},
 {id:'gemini',name:'Google AI Studio (Gemini)',baseURL:'https://generativelanguage.googleapis.com/v1beta/openai',key:'required',kind:'free',note:'Camada gratuita do AI Studio com limites por minuto e por dia; modelos Gemini.',signup:'https://aistudio.google.com/apikey'},
 {id:'groq',name:'Groq Cloud',baseURL:'https://api.groq.com/openai/v1',key:'required',kind:'free',note:'Camada grátis com modelos abertos rápidos (Llama, Qwen, GPT-OSS).',signup:'https://console.groq.com/keys'},
 {id:'openrouter',name:'OpenRouter (modelos :free)',baseURL:'https://openrouter.ai/api/v1',key:'required',freeOnly:true,kind:'free',note:'Modelos com sufixo :free custam zero: cerca de 20 req/min e 50 req/dia sem crédito.',signup:'https://openrouter.ai/keys'},
 {id:'cloudflare',name:'Cloudflare Workers AI',baseURL:'https://api.cloudflare.com/client/v4/accounts/{account_id}/ai/v1',key:'required',kind:'free',note:'10 mil Neurons por dia grátis; troque {account_id} pelo ID da conta no painel Cloudflare.',signup:'https://dash.cloudflare.com/'},
 {id:'cohere',name:'Cohere (Compatibility API)',baseURL:'https://api.cohere.ai/compatibility/v1',key:'required',kind:'free',note:'Chave de trial gratuita: 20 req/min e mil requisições por mês.',signup:'https://dashboard.cohere.com/api-keys'},
 {id:'sambanova',name:'SambaNova Cloud',baseURL:'https://api.sambanova.ai/v1',key:'required',kind:'free',note:'Camada grátis: 20 req/min, 20 req/dia e 200 mil tokens/dia em modelos abertos grandes.',signup:'https://cloud.sambanova.ai/'},
 {id:'nvidia',name:'NVIDIA NIM',baseURL:'https://integrate.api.nvidia.com/v1',key:'required',kind:'free',note:'Créditos gratuitos para modelos NVIDIA e abertos; a chave sai do build.nvidia.com.',signup:'https://build.nvidia.com/settings/api-keys'},
 {id:'zai',name:'Z.ai (GLM)',baseURL:'https://api.z.ai/api/paas/v4',key:'required',kind:'free',note:'GLM-4.7-Flash na camada grátis; a chave fica no painel Z.ai.',signup:'https://z.ai/manage-apikey/apikey-list'},
 {id:'bigmodel',name:'BigModel (Zhipu)',baseURL:'https://open.bigmodel.cn/api/paas/v4',key:'required',kind:'free',note:'Camada grátis com GLM; a chave é criada no centro de usuários BigModel.',signup:'https://open.bigmodel.cn/usercenter/apikeys'},
 {id:'modelscope',name:'ModelScope (Inference API)',baseURL:'https://api-inference.modelscope.cn/v1',key:'required',kind:'free',note:'200 créditos de inferência por dia; exige conta Alibaba Cloud com verificação real.',signup:'https://www.modelscope.cn/my/myaccesstoken'},
 {id:'aionlabs',name:'AionLabs',baseURL:'https://api.aionlabs.ai/v1',key:'required',kind:'free',note:'Camada grátis diária; cadastro pede cartão de crédito verificado.',signup:'https://www.aionlabs.ai/'},
 {id:'pollinations',name:'Pollinations (sem chave)',baseURL:'https://text.pollinations.ai/openai',key:'none',kind:'nokey',note:'Endpoint comunitário e gratuito, sem chave; disponibilidade e modelos variam.',signup:'https://pollinations.ai/'},
 {id:'alibaba',name:'Alibaba Model Studio (Singapura)',baseURL:'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',key:'required',kind:'trial',note:'Créditos de teste iniciais para Qwen e outros modelos; conta internacional.',signup:'https://modelstudio.console.alibabacloud.com/'},
 {id:'scaleway',name:'Scaleway Generative APIs',baseURL:'https://api.scaleway.ai/v1',key:'required',kind:'trial',note:'1 milhão de tokens grátis no início; depois o uso passa a ser pago.',signup:'https://console.scaleway.cloud/'},
 {id:'cerebras',name:'Cerebras Cloud',baseURL:'https://api.cerebras.ai/v1',key:'required',kind:'trial',note:'Créditos iniciais (US$ 5 por 30 dias com cartão); sem camada grátis recorrente.',signup:'https://cloud.cerebras.ai/'},
 {id:'novita',name:'Novita AI',baseURL:'https://api.novita.ai/v3/openai',key:'required',kind:'trial',note:'Créditos de teste iniciais para modelos abertos e de imagem.',signup:'https://novita.ai/'},
 {id:'aihubmix',name:'AIHubMix',baseURL:'https://aihubmix.com/v1',key:'required',kind:'trial',note:'Créditos de boas-vindas e uma chave única para vários modelos.',signup:'https://console.aihubmix.com/token'}
];
function freeProviders(){return FREE_PROVIDERS.map(p=>({...p}));}
module.exports={connection,modelIDs,detectModels,saveProvider,listConfiguredProviders,removeProvider,freeProviders};
