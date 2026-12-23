let e=require("electron");var t=`desktop-rpc-port`,n=`opencode:drag-cancel`,r=`desktop-window-snapshot`;function i(e){return[`opencode.global.dat`,`default.dat`,a(e)]}function a(e){return`opencode.window.${e.replace(/[^a-zA-Z0-9._-]/g,`-`)}.dat`}var o=`--opencode-window=`;function s(e){let t=e.find(e=>e.startsWith(o))?.slice(18);if(!t)throw Error(`Window bootstrap argument not found`);return JSON.parse(decodeURIComponent(t))}e.ipcRenderer.on(t,e=>{let n=e.ports[0];n&&window.postMessage(t,`*`,[n])}),e.ipcRenderer.on(n,()=>window.dispatchEvent(new Event(n)));var c=s(process.argv),l=e.ipcRenderer.invoke(r,i(c.id)).catch(()=>({storage:{}}));e.contextBridge.exposeInMainWorld(`electron`,{windowID:c.id,bootstrap:c,storageSnapshot:l.then(e=>e.storage),plugins:l.then(e=>e.plugins),getPathForFile:t=>e.webUtils.getPathForFile(t)});
const archiveApi={
  get:()=>e.ipcRenderer.invoke('archive:get'),
  save:value=>e.ipcRenderer.invoke('archive:save',value),
  improve:text=>e.ipcRenderer.invoke('archive:improve',text),
  jailbreak:request=>e.ipcRenderer.invoke('archive:jailbreak',request||{}),
  jailbreakState:request=>e.ipcRenderer.invoke('archive:jailbreak-state',request||{}),
  jailbreakRead:request=>e.ipcRenderer.invoke('archive:jailbreak-read',request||{}),
  jailbreakSave:request=>e.ipcRenderer.invoke('archive:jailbreak-save',request||{}),
  jailbreakActivate:request=>e.ipcRenderer.invoke('archive:jailbreak-activate',request||{}),
  jailbreakDeactivate:request=>e.ipcRenderer.invoke('archive:jailbreak-deactivate',request||{}),
  jailbreakFolder:request=>e.ipcRenderer.invoke('archive:jailbreak-folder',request||{}),
  warp:()=>e.ipcRenderer.invoke('archive:warp'),
  rotate:()=>e.ipcRenderer.invoke('archive:rotate'),
  useSystem:()=>e.ipcRenderer.invoke('archive:system'),
  autoWarpGet:()=>e.ipcRenderer.invoke('archive:auto-warp-get'),
  autoWarpSet:value=>e.ipcRenderer.invoke('archive:auto-warp-set',value),
  speechStatus:()=>e.ipcRenderer.invoke('archive:speech-status'),
  speechTranscribe:request=>e.ipcRenderer.invoke('archive:speech-transcribe',request||{}),
  dictationStart:request=>e.ipcRenderer.invoke('archive:dictation-start',request||{}),
  dictationPush:request=>e.ipcRenderer.invoke('archive:dictation-push',request||{}),
  dictationCancel:request=>e.ipcRenderer.invoke('archive:dictation-cancel',request||{}),
  onDictationPartial:callback=>{if(typeof callback!=='function')return;e.ipcRenderer.on('archive:dictation-partial',(_event,payload)=>{try{callback(payload);}catch{}});},
  detectModels:value=>e.ipcRenderer.invoke('archive:detect-models',value),
  saveProvider:value=>e.ipcRenderer.invoke('archive:save-provider',value),
  update:()=>e.ipcRenderer.invoke('archive:update-check-install'),
  appVersion:()=>e.ipcRenderer.invoke('archive:app-version')
};
e.contextBridge.exposeInMainWorld('archive',archiveApi);
