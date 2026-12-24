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
// Catalogo de APIs gratuitas compativeis com OpenAI. Endpoint e politica de cota mudam
// com o tempo; a lista de modelos e sempre detectada ao vivo em /models, nunca fixada aqui.
// Os provedores locais (sem chave) sao o uso ilimitado de verdade: rodam no proprio PC.
const FREE_PROVIDERS=[
 {id:'ollama',name:'Ollama (local, ilimitado)',baseURL:'http://127.0.0.1:11434/v1',key:'none',local:true,note:'Modelos rodando no seu PC: sem cota, sem internet, sem WARP.',signup:'https://ollama.com/download'},
 {id:'lmstudio',name:'LM Studio (local, ilimitado)',baseURL:'http://127.0.0.1:1234/v1',key:'none',local:true,note:'Ligue o servidor local do LM Studio (Developer > Start Server).',signup:'https://lmstudio.ai/'},
 {id:'llamacpp',name:'llama.cpp server (local, ilimitado)',baseURL:'http://127.0.0.1:8080/v1',key:'none',local:true,note:'llama-server --port 8080 com um GGUF carregado.',signup:'https://github.com/ggml-org/llama.cpp'},
 {id:'openrouter',name:'OpenRouter (modelos :free)',baseURL:'https://openrouter.ai/api/v1',key:'required',freeOnly:true,note:'Conta grátis; modelos com sufixo :free custam zero e entram no limite diário do provedor.',signup:'https://openrouter.ai/keys'},
 {id:'groq',name:'Groq Cloud',baseURL:'https://api.groq.com/openai/v1',key:'required',note:'Camada grátis com modelos abertos rápidos (Llama, Qwen, GPT-OSS).',signup:'https://console.groq.com/keys'},
 {id:'gemini',name:'Google Gemini (AI Studio)',baseURL:'https://generativelanguage.googleapis.com/v1beta/openai',key:'required',note:'Chave grátis do AI Studio; camada gratuita com limites por minuto/dia.',signup:'https://aistudio.google.com/apikey'},
 {id:'cerebras',name:'Cerebras Cloud',baseURL:'https://api.cerebras.ai/v1',key:'required',note:'Camada grátis (rate limit por minuto/dia) com modelos abertos.',signup:'https://cloud.cerebras.ai/'},
 {id:'mistral',name:'Mistral AI (La Plateforme)',baseURL:'https://api.mistral.ai/v1',key:'required',note:'Plano Experiment gratuito depois de verificar o telefone.',signup:'https://console.mistral.ai/api-keys/'},
 {id:'github',name:'GitHub Models',baseURL:'https://models.github.ai/inference',key:'required',note:'PAT com permissão models:read; modelos OpenAI, Meta, Mistral e outros.',signup:'https://github.com/settings/tokens'},
 {id:'sambanova',name:'SambaNova Cloud',baseURL:'https://api.sambanova.ai/v1',key:'required',note:'Camada grátis com modelos abertos grandes.',signup:'https://cloud.sambanova.ai/'},
 {id:'nvidia',name:'NVIDIA NIM',baseURL:'https://integrate.api.nvidia.com/v1',key:'required',note:'Créditos gratuitos para modelos NVIDIA e abertos.',signup:'https://build.nvidia.com/'},
 {id:'huggingface',name:'Hugging Face Router',baseURL:'https://router.huggingface.co/v1',key:'required',note:'Créditos grátis mensais; modelos de vários provedores.',signup:'https://huggingface.co/settings/tokens'},
 {id:'cohere',name:'Cohere (Compatibility API)',baseURL:'https://api.cohere.ai/compatibility/v1',key:'required',note:'Chave de trial gratuita, limitada por minuto/mês.',signup:'https://dashboard.cohere.com/api-keys'},
 {id:'pollinations',name:'Pollinations (sem chave)',baseURL:'https://text.pollinations.ai/openai',key:'none',note:'Endpoint comunitário e gratuito, sem chave; disponibilidade e modelos variam.',signup:'https://pollinations.ai/'}
];
function freeProviders(){return FREE_PROVIDERS.map(p=>({...p}));}
module.exports={connection,modelIDs,detectModels,saveProvider,freeProviders};
