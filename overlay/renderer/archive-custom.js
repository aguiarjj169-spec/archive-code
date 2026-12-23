(() => {
  const api = window.archive;
  if (!api) { console.error('[Archive] API ausente no preload.'); return; }

  let settings, original, toastTimer, toastOutTimer, rotating = false;

  function toast(message, duration = 7000) {
    clearTimeout(toastTimer);
    clearTimeout(toastOutTimer);
    document.getElementById('archive-toast')?.remove();
    const el = document.createElement('div');
    el.id = 'archive-toast';
    el.className = 'archive-toast';
    el.setAttribute('role', 'status');
    el.textContent = message;
    document.body.append(el);
    if (duration > 400) toastOutTimer = setTimeout(() => el.classList.add('archive-toast-out'), duration - 220);
    toastTimer = setTimeout(() => el.remove(), duration);
  }

  function apply(value) {
    settings = value;
    const root = document.documentElement;
    root.style.setProperty('--archive-wallpaper-opacity', String(Number(value.opacity) || 0.72));
    root.style.setProperty('--archive-wallpaper-blur', (Number(value.blur) || 0) + 'px');
    root.dataset.archiveCompact = String(!!value.compact);
    root.dataset.archiveWallpaper = value.wallpaper === false ? 'off' : 'on';
    const active = value.activeJailbreak || '';
    document.querySelectorAll('.archive-jailbreak-lib').forEach(b => {
      b.dataset.active = active ? 'true' : 'false';
      b.title = active ? 'Jailbreak ativo: ' + active + ' · abrir biblioteca' : 'Biblioteca de jailbreaks do projeto e colar texto';
    });
  }

  async function refreshSettings() {
    try { apply(await api.get()); }
    catch (error) { console.error('[Archive] Falha ao ler preferências:', error); }
  }

  function closeModal(dialog) {
    try { dialog.close(); } catch {}
    dialog.remove();
  }

  function formatDate(ms) {
    try {
      const d = new Date(ms);
      const p = n => String(n).padStart(2, '0');
      return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
    } catch { return ''; }
  }

  function openJailbreakModal() {
    document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-modal archive-jailbreak-modal';
    dialog.innerHTML = `
      <h2>Archive Code · Jailbreak</h2>
      <p>Escolha um arquivo <code>.txt</code> da pasta <code>jailbreaks</code> do projeto ou cole um jailbreak copiado da internet. O jailbreak ativo é anexado ao <code>AGENTS.md</code> e seguido nas próximas mensagens.</p>
      <div class="archive-jb-status" data-active="false"><span class="archive-jb-dot"></span><span class="archive-jb-status-text">Carregando…</span></div>
      <p class="archive-jb-folder" title=""></p>
      <div class="archive-jb-toolbar">
        <input class="archive-jb-search" type="search" placeholder="Filtrar arquivos da pasta…" aria-label="Filtrar arquivos de jailbreak" autocomplete="off">
        <button type="button" class="archive-jb-refresh" title="Reler a pasta de jailbreaks do projeto">Atualizar lista</button>
        <button type="button" class="archive-jb-openfolder" title="Abrir a pasta de jailbreaks no Explorador">Abrir pasta</button>
      </div>
      <ul class="archive-jb-list" role="listbox" aria-label="Jailbreaks do projeto"></ul>
      <div class="archive-jb-editor-head">
        <span>Texto do jailbreak</span>
        <span class="archive-jb-chars">0 caracteres</span>
      </div>
      <textarea class="archive-jb-text" spellcheck="false" placeholder="Cole aqui o conteúdo de um .txt de jailbreak copiado da internet, ou selecione um arquivo da lista acima…"></textarea>
      <label class="archive-jb-name-label">Nome do arquivo na pasta do projeto
        <input class="archive-jb-name" type="text" maxlength="90" placeholder="meu-jailbreak.txt (opcional)" autocomplete="off" spellcheck="false">
      </label>
      <footer class="archive-jb-footer">
        <button type="button" class="archive-jb-deactivate" disabled>Desativar</button>
        <span class="archive-jb-spacer"></span>
        <button type="button" class="archive-jb-close archive-cancel">Fechar</button>
        <button type="button" class="archive-jb-save">Salvar .txt</button>
        <button type="button" class="archive-jb-activate archive-primary">Ativar jailbreak</button>
      </footer>`;

    const status = dialog.querySelector('.archive-jb-status');
    const statusText = dialog.querySelector('.archive-jb-status-text');
    const folderEl = dialog.querySelector('.archive-jb-folder');
    const search = dialog.querySelector('.archive-jb-search');
    const list = dialog.querySelector('.archive-jb-list');
    const text = dialog.querySelector('.archive-jb-text');
    const nameInput = dialog.querySelector('.archive-jb-name');
    const chars = dialog.querySelector('.archive-jb-chars');
    const btnRefresh = dialog.querySelector('.archive-jb-refresh');
    const btnOpen = dialog.querySelector('.archive-jb-openfolder');
    const btnDeactivate = dialog.querySelector('.archive-jb-deactivate');
    const btnClose = dialog.querySelector('.archive-jb-close');
    const btnSave = dialog.querySelector('.archive-jb-save');
    const btnActivate = dialog.querySelector('.archive-jb-activate');

    let state = { projectDir: settings?.projectDir || '', folder: '', files: [], active: null };
    let selectedName = '';
    let busy = false;

    function projectDir() { return state.projectDir || settings?.projectDir || undefined; }

    function updateChars() {
      chars.textContent = text.value.length.toLocaleString('pt-BR') + ' caracteres';
    }

    function setBusy(value) {
      busy = value;
      [btnRefresh, btnOpen, btnSave, btnActivate, btnDeactivate].forEach(b => { b.disabled = value; });
      if (!value) btnDeactivate.disabled = !state.active;
      list.querySelectorAll('button').forEach(b => { b.disabled = value; });
    }

    function updateStatus() {
      const active = state.active?.name || '';
      status.dataset.active = active ? 'true' : 'false';
      statusText.textContent = active
        ? `Ativo agora: ${active} — vale para as próximas mensagens.`
        : 'Nenhum jailbreak ativo. O AGENTS.md base do Archive Code continua valendo.';
      folderEl.textContent = state.folder ? 'Pasta: ' + state.folder : '';
      folderEl.title = state.folder || '';
      btnDeactivate.disabled = busy || !state.active;
      const barButton = document.querySelector('.archive-jailbreak-lib');
      if (barButton) {
        barButton.dataset.active = active ? 'true' : 'false';
        barButton.title = active ? 'Jailbreak ativo: ' + active + ' · abrir biblioteca' : 'Biblioteca de jailbreaks do projeto e colar texto';
      }
    }

    function renderList() {
      if (!list) return;
      list.replaceChildren();
      const filter = search.value.trim().toLowerCase();
      const files = state.files.filter(f => !filter || f.name.toLowerCase().includes(filter));
      if (!files.length) {
        const empty = document.createElement('li');
        empty.className = 'archive-jb-empty';
        empty.textContent = state.files.length ? 'Nenhum arquivo corresponde ao filtro.' : 'Nenhum .txt nesta pasta ainda. Cole um texto abaixo e salve.';
        list.append(empty);
        return;
      }
      for (const file of files) {
        const item = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'archive-jb-item';
        button.dataset.name = file.name;
        button.setAttribute('role', 'option');
        const isActive = state.active?.name === file.name;
        const isSelected = selectedName === file.name;
        button.setAttribute('aria-selected', String(isSelected));
        if (isActive) button.dataset.active = 'true';
        if (isSelected) button.dataset.selected = 'true';
        const name = document.createElement('span');
        name.className = 'archive-jb-file-name';
        name.textContent = file.name;
        const meta = document.createElement('span');
        meta.className = 'archive-jb-file-meta';
        meta.textContent = `${file.sizeLabel} · ${formatDate(file.modified)}` + (isActive ? ' · ATIVO' : '');
        button.append(name, meta);
        button.onclick = () => loadFile(file.name);
        item.append(button);
        list.append(item);
      }
    }

    async function reloadState(projectState) {
      state = projectState || await api.jailbreakState({ projectDir: projectDir() });
      updateStatus();
      renderList();
    }

    async function loadFile(name) {
      if (busy) return;
      setBusy(true);
      try {
        const file = await api.jailbreakRead({ projectDir: projectDir(), name });
        selectedName = file.name;
        text.value = file.text;
        nameInput.value = file.name;
        updateChars();
        renderList();
        text.focus();
        text.selectionStart = 0;
        text.selectionEnd = 0;
        text.scrollTop = 0;
      } catch (error) {
        toast(error.message || String(error));
      } finally { setBusy(false); }
    }

    search.oninput = renderList;
    text.oninput = updateChars;

    btnRefresh.onclick = async () => {
      if (busy) return;
      setBusy(true);
      try { await reloadState(); toast('Lista de jailbreaks atualizada.'); }
      catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    btnOpen.onclick = async () => {
      try {
        const result = await api.jailbreakFolder({ projectDir: projectDir() });
        if (!result?.opened && result?.error) toast('Não foi possível abrir a pasta: ' + result.error);
      } catch (error) { toast(error.message || String(error)); }
    };

    btnClose.onclick = () => { closeModal(dialog); };

    btnSave.onclick = async () => {
      if (busy) return;
      const content = text.value;
      if (!content.trim()) return toast('Escolha um arquivo ou cole o texto do jailbreak para salvar.');
      setBusy(true);
      try {
        const result = await api.jailbreakSave({ projectDir: projectDir(), name: nameInput.value.trim(), text: content });
        nameInput.value = result.saved?.name || nameInput.value;
        selectedName = result.saved?.name || selectedName;
        await reloadState(result);
        toast('Jailbreak salvo em ' + (result.saved?.name || 'jailbreaks'));
      } catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    btnActivate.onclick = async () => {
      if (busy) return;
      const content = text.value;
      if (!content.trim()) return toast('Escolha um arquivo da lista ou cole o texto do jailbreak antes de ativar.');
      setBusy(true);
      try {
        const result = await api.jailbreakActivate({ projectDir: projectDir(), name: nameInput.value.trim(), text: content });
        nameInput.value = result.activated || nameInput.value;
        selectedName = result.activated || selectedName;
        await reloadState(result);
        await refreshSettings();
        toast(result.reloaded
          ? `Jailbreak ativo: ${result.activated}. A IA segue esse texto nas próximas mensagens.`
          : `Jailbreak ativo: ${result.activated}. O serviço recarrega as instruções na próxima chamada.`);
      } catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    btnDeactivate.onclick = async () => {
      if (busy) return;
      setBusy(true);
      try {
        const result = await api.jailbreakDeactivate({ projectDir: projectDir() });
        await reloadState(result);
        await refreshSettings();
        toast(result.reloaded
          ? 'Jailbreak desativado. O AGENTS.md base do Archive Code voltou a valer sozinho.'
          : 'Jailbreak desativado. O serviço recarrega as instruções na próxima chamada.');
      } catch (error) { toast(error.message || String(error)); }
      finally { setBusy(false); }
    };

    dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });
    document.body.append(dialog);
    dialog.showModal();
    updateChars();
    reloadState().catch(error => {
      statusText.textContent = 'Falha ao ler a biblioteca: ' + (error.message || String(error));
      toast(error.message || String(error));
    });
  }

  // ---------------------------------------------------------------- Menu nativo e Configurações
  // O menu nativo do app (Arquivo/Editar/Visualizar/…) fica escondido: a barra do Archive Code
  // cobre as ações usadas e o modal de Configurações concentra IP e ditado. O menu continua
  // acessível pelo botão "Abrir Configurações do app" no modal (e pelo atalho Ctrl+,).
  function hideNativeMenu() {
    // So o gatilho do menu do app na barra de titulo. Outros dropdowns do app (anexar,
    // agente, variante do modelo) tambem usam id dropdownmenu-*-trigger e continuam visiveis.
    document.querySelectorAll('[data-slot="titlebar-v2"] [id^="dropdownmenu-"][id$="-trigger"]').forEach(trigger => {
      if ((trigger.getAttribute('aria-label') || '') !== 'Menu do Archive') return;
      const host = trigger.closest('[data-component="desktop-icon-button"]') || trigger;
      if (host.dataset.archiveHidden === 'true') return;
      host.dataset.archiveHidden = 'true';
      trigger.tabIndex = -1;
      trigger.setAttribute('aria-hidden', 'true');
    });
  }

  function fireMenuEvent(el, type) {
    const r = el.getBoundingClientRect();
    const x = r.width > 0 ? r.left + r.width / 2 : 0;
    const y = r.height > 0 ? r.top + r.height / 2 : 0;
    const base = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    if (type === 'pointerdown' || type === 'pointerup' || type === 'pointerover' || type === 'pointermove') el.dispatchEvent(new PointerEvent(type, base));
    else el.dispatchEvent(new MouseEvent(type, base));
  }

  // Abre o menu nativo e aciona Arquivo > Configurações. O submenu abre por hover com
  // atraso variável (Radix), então espera o item aparecer em vez de usar tempo fixo.
  async function openNativeSettings() {
    const waitUntil = async (check, timeoutMs) => {
      const end = Date.now() + timeoutMs;
      do { if (check()) return true; await sleep(90); } while (Date.now() < end);
      return check();
    };
    const trigger = document.querySelector('[data-slot="titlebar-v2"] [id^="dropdownmenu-"][id$="-trigger"][aria-label="Menu do Archive"]');
    if (!trigger) return false;
    if (trigger.getAttribute('aria-expanded') !== 'true') {
      for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) fireMenuEvent(trigger, type);
      if (!await waitUntil(() => trigger.getAttribute('aria-expanded') === 'true', 1500)) return false;
    }
    const items = () => [...document.querySelectorAll('[role="menuitem"]')];
    const labelOf = el => (el.textContent || '').replace(/\s+/g, ' ').trim();
    const configItem = () => items().find(el => /^Configurações/.test(labelOf(el)));
    for (let attempt = 0; attempt < 3 && !configItem(); attempt++) {
      const arquivo = items().find(el => /^Arquivo$/.test(labelOf(el)));
      if (!arquivo) break;
      for (const type of ['pointerover', 'pointermove', 'pointerdown']) fireMenuEvent(arquivo, type);
      await waitUntil(() => !!configItem(), 900);
    }
    const config = configItem();
    if (!config) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return false;
    }
    for (const type of ['pointerover', 'pointermove', 'pointerdown', 'pointerup', 'click']) fireMenuEvent(config, type);
    return waitUntil(() => !!document.querySelector('.settings-sidebar, aside.settings-sidebar'), 2500);
  }

  function openConfigModal() {
    document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-modal archive-config-modal';
    dialog.innerHTML = `
      <h2>Archive Code · Configurações</h2>
      <p>Troca de IP, modelo do ditado e atalho para as configurações do aplicativo. Tudo fica salvo no perfil do Archive Code.</p>
      <section class="archive-config-section">
        <h3>Troca de IP</h3>
        <div class="archive-config-choices" role="radiogroup" aria-label="Método de troca de IP">
          <label class="archive-choice"><input type="radio" name="archive-ip-method" value="warp"><span><strong>Cloudflare WARP</strong><small>Reconecta e troca o IP; se o IP não mudar, alterna a chave do túnel e endpoints alternativos até conseguir, sem mensagens falsas de falha.</small></span></label>
          <label class="archive-choice"><input type="radio" name="archive-ip-method" value="custom"><span><strong>Comando próprio</strong><small>Roda o comando que você configurar para trocar o IP e confirma o IP novo pela sonda Cloudflare.</small></span></label>
        </div>
        <div class="archive-config-custom" hidden>
          <label>Comando para trocar o IP
            <textarea class="archive-config-command" rows="2" placeholder="ex.: &quot;C:\\Tools\\meu-rotador.exe&quot; --next" spellcheck="false"></textarea>
          </label>
          <label>Comando para restaurar a internet normal (opcional)
            <textarea class="archive-config-restore" rows="2" placeholder="executado depois da troca e ao clicar em Internet normal" spellcheck="false"></textarea>
          </label>
        </div>
        <div class="archive-inline-actions">
          <button type="button" class="archive-config-rotate">Trocar IP agora</button>
          <span class="archive-config-status" aria-live="polite"></span>
        </div>
      </section>
      <section class="archive-config-section">
        <h3>Ditado por voz</h3>
        <label>Modelo do ditado
          <select class="archive-config-model">
            <option value="small">small — padrão, rápido e fiel</option>
            <option value="large">large — final mais preciso (parciais com small)</option>
            <option value="base">base — mais rápido, menos preciso</option>
          </select>
        </label>
        <p class="archive-config-speech">Verificando o motor do ditado…</p>
      </section>
      <footer>
        <button type="button" class="archive-config-native" title="Abre as configurações completas do aplicativo (também em Ctrl+,)">Abrir Configurações do app</button>
        <span class="archive-jb-spacer"></span>
        <button type="button" class="archive-cancel">Fechar</button>
        <button type="button" class="archive-primary archive-config-save">Salvar</button>
      </footer>`;

    const radios = [...dialog.querySelectorAll('input[name="archive-ip-method"]')];
    const customBox = dialog.querySelector('.archive-config-custom');
    const commandInput = dialog.querySelector('.archive-config-command');
    const restoreInput = dialog.querySelector('.archive-config-restore');
    const rotateBtn = dialog.querySelector('.archive-config-rotate');
    const statusEl = dialog.querySelector('.archive-config-status');
    const modelSelect = dialog.querySelector('.archive-config-model');
    const speechEl = dialog.querySelector('.archive-config-speech');
    const btnNative = dialog.querySelector('.archive-config-native');
    const btnClose = dialog.querySelector('.archive-cancel');
    const btnSave = dialog.querySelector('.archive-config-save');
    let busy = false;

    function syncCustom() {
      const method = radios.find(r => r.checked)?.value || 'warp';
      customBox.hidden = method !== 'custom';
    }
    function values() {
      return {
        ipMethod: radios.find(r => r.checked)?.value === 'custom' ? 'custom' : 'warp',
        ipCommand: commandInput.value.trim(),
        ipRestore: restoreInput.value.trim(),
        dictationModel: modelSelect.value
      };
    }
    function setBusy(value) {
      busy = value;
      [rotateBtn, btnSave, btnNative, btnClose].forEach(b => { b.disabled = value; });
    }
    function fill() {
      const method = settings?.ipMethod === 'custom' ? 'custom' : 'warp';
      radios.forEach(r => { r.checked = r.value === method; });
      commandInput.value = settings?.ipCommand || '';
      restoreInput.value = settings?.ipRestore || '';
      modelSelect.value = ['small', 'large', 'base'].includes(settings?.dictationModel) ? settings.dictationModel : 'small';
      syncCustom();
    }
    async function loadSpeech() {
      try {
        const info = await api.speechStatus();
        const d = info?.dictation || {};
        speechEl.textContent = d.available === false
          ? 'Ditado indisponível: ' + (info?.binaryExists === false ? 'whisper-cli ausente' : 'modelo do Whisper ausente') + '. Rode tools/whisper-setup.js.'
          : 'Pronto. Final: ' + (d.model || '—') + ' · parciais: ' + (d.partialModel || '—') + ' (modelo salvo: ' + (d.setting || 'small') + ').';
      } catch (error) { speechEl.textContent = 'Não foi possível ler o ditado: ' + (error?.message || String(error)); }
    }
    async function saveValues(showToast) {
      const next = await api.save(values());
      apply(next);
      if (showToast) toast('Configurações salvas.', 5000);
      return next;
    }

    radios.forEach(r => { r.onchange = syncCustom; });
    btnClose.onclick = () => closeModal(dialog);
    btnNative.onclick = async () => {
      if (busy) return;
      closeModal(dialog);
      const opened = await openNativeSettings();
      if (!opened) toast('Não foi possível abrir as Configurações do app. Use o atalho Ctrl+,', 10000);
    };
    btnSave.onclick = async () => {
      if (busy) return;
      if (values().ipMethod === 'custom' && !values().ipCommand) return toast('Preencha o comando de troca de IP ou escolha Cloudflare WARP.', 8000);
      setBusy(true);
      try { await saveValues(true); closeModal(dialog); }
      catch (error) { toast('Configurações: ' + (error?.message || String(error)), 12000); }
      finally { setBusy(false); }
    };
    rotateBtn.onclick = async () => {
      if (busy) return;
      const v = values();
      if (v.ipMethod === 'custom' && !v.ipCommand) return toast('Preencha o comando de troca de IP antes de trocar.', 8000);
      setBusy(true);
      statusEl.textContent = 'Trocando o IP…';
      try {
        await saveValues(false);
        const state = await api.rotate();
        const ok = state?.Reason === 'ok' && !!state.Address;
        const moved = ok && state.PreviousAddress && state.PreviousAddress !== state.Address
          ? state.PreviousAddress + ' → ' + state.Address
          : (ok ? state.Address : '');
        const message = ok
          ? (state.PreviousAddress && state.PreviousAddress !== state.Address ? 'IP trocado: ' + moved : 'WARP reconectado · IP atual: ' + state.Address)
          : (state?.Message || 'A troca de IP não confirmou o novo endereço.');
        statusEl.textContent = message;
        toast(message, ok ? 7000 : 12000);
        await warpStatus();
      } catch (error) {
        statusEl.textContent = 'Falha: ' + (error?.message || String(error));
        toast('Trocar IP: ' + (error?.message || String(error)), 12000);
      } finally { setBusy(false); }
    };
    dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });

    fill();
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector('input[name="archive-ip-method"]:checked')?.focus();
    loadSpeech();
    api.get().then(value => { if (dialog.isConnected && !busy) { apply(value); fill(); } }).catch(() => {});
  }

  function editorFor(anchor) {
    return anchor?.closest('[data-component="composer"]')?.querySelector('[data-component="composer-editor"][contenteditable=true]');
  }

  function replace(editor, text) {
    editor.focus();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(editor);
    selection.removeAllRanges();
    selection.addRange(range);
    if (!document.execCommand('insertText', false, text)) throw new Error('Não foi possível atualizar o editor. Seu texto foi preservado.');
    editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text }));
  }

  async function improve(toolbar, button) {
    const editor = editorFor(toolbar);
    if (!editor) return toast('Abra uma conversa para editar o prompt.');
    if (editor.querySelector('[data-mention]')) return toast('Melhore o texto antes de adicionar menções. Seus anexos foram preservados.');
    const before = editor.innerText.trim();
    if (!before) return toast('Escreva seu pedido antes de melhorar.');
    button.disabled = true; button.textContent = 'Melhorando…';
    try {
      const result = await api.improve(before);
      if (!editor.isConnected || editor.innerText.trim() !== before) return toast('O prompt mudou durante a melhoria. Seu texto atual foi preservado.');
      original = { editor, text: before };
      replace(editor, result.text);
      toolbar.querySelector('.archive-undo').hidden = false;
      if (result.mode === 'local' && result.reason) console.info('[Archive] Melhorar usou o modo local:', result.reason);
      toast(result.mode === 'local'
        ? 'Prompt organizado localmente. Revise antes de enviar.'
        : 'Prompt melhorado por IA. Revise antes de enviar.');
    } catch (error) { toast(error.message || String(error)); }
    finally { button.disabled = false; button.textContent = '✦ Melhorar'; }
  }

  async function rotateWarp() {
    if (rotating) return;
    rotating = true;
    document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = true; });
    document.querySelectorAll('.archive-rotate').forEach(button => { button.textContent = 'Trocando…'; });
    try {
      const state = await api.rotate();
      const ok = state?.Reason === 'ok' && !!state.Address;
      const trocado = ok && state.PreviousAddress && state.PreviousAddress !== state.Address;
      const moved = ok ? (trocado ? ' (' + state.PreviousAddress + ' → ' + state.Address + ')' : ' (' + state.Address + ')') : '';
      toast(ok
        ? (trocado ? 'IP trocado' + moved : 'WARP reconectado' + moved)
        : (state?.Message || 'A troca de IP não confirmou o novo endereço.'), ok ? 6000 : 10000);
      await warpStatus();
    }
    catch (error) { toast('WarpRotate: ' + (error?.message || String(error)), 12000); }
    finally {
      rotating = false;
      document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = false; });
      document.querySelectorAll('.archive-rotate').forEach(button => { button.textContent = 'WarpRotate'; });
    }
  }

  async function useSystem() {
    if (rotating) return;
    rotating = true;
    document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = true; });
    try {
      const state = await api.useSystem();
      toast(state?.Message || 'Internet normal ativada. WARP desconectado.');
      await warpStatus();
    }
    catch (error) { toast('Internet normal: ' + (error?.message || String(error)), 12000); }
    finally {
      rotating = false;
      document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = false; });
    }
  }

  async function warpStatus() {
    try {
      const state = await api.warp();
      document.querySelectorAll('.archive-proxy').forEach(el => {
        el.textContent = state.Busy ? 'WARP · reconectando' : state.Connected ? 'WARP ON' : state.Mode === 'system' ? 'INTERNET NORMAL' : 'WARP OFF';
        el.title = state.Busy ? 'Reconectando o túnel Cloudflare WARP…'
          : state.Connected ? 'Cloudflare WARP conectado'
          : state.Mode === 'system' ? 'Internet normal do computador (WARP desconectado)'
          : (state.Message || 'Cloudflare WARP indisponível');
        el.dataset.state = state.Connected ? 'on' : state.Mode === 'system' ? 'system' : 'off';
        el.dataset.reason = state.Reason || '';
      });
      document.querySelectorAll('.archive-system').forEach(button => button.setAttribute('aria-pressed', String(state.Mode === 'system')));
    } catch {
      document.querySelectorAll('.archive-proxy').forEach(el => { el.textContent = 'WARP OFF'; el.title = 'Cloudflare WARP indisponível'; el.dataset.state = 'off'; });
    }
  }

  // O roteador do app usa abas em memoria e um link interno real: history.pushState muda a URL
  // mas nao cria aba. A rota precisa do serverKey em base64url (ex.: sidecar -> c2lkZWNhcg)
  // e a aba so abre quando o clique passa pela interceptacao de links do app.
  function encodeServerKey(raw) {
    const bytes = new TextEncoder().encode(String(raw || 'sidecar'));
    let bin = '';
    for (const byte of bytes) bin += String.fromCharCode(byte);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function openSessionTab(sessionId, serverKey) {
    const openTab = document.querySelector('a[href^="/server/"]')?.getAttribute('href') || '';
    const encoded = openTab.match(/^\/server\/([^/]+)\/session\//)?.[1] || encodeServerKey(serverKey || 'sidecar');
    const route = `/server/${encoded}/session/${sessionId}`;
    const anchor = document.createElement('a');
    anchor.href = route;
    anchor.textContent = 'abrir sessao';
    anchor.tabIndex = -1;
    anchor.setAttribute('aria-hidden', 'true');
    anchor.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;';
    document.body.appendChild(anchor);
    try {
      anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, button: 0 }));
    } finally {
      anchor.remove();
    }
    return new Promise(resolve => {
      const started = Date.now();
      const check = () => {
        const opened = !!document.querySelector(`a[href="${route}"]`);
        if (opened || Date.now() - started > 1500) resolve(opened);
        else setTimeout(check, 80);
      };
      check();
    });
  }

  async function createJailbreak(button) {
    if (button.dataset.busy === '1') return;
    button.dataset.busy = '1';
    const buttons = document.querySelectorAll('.archive-jailbreak');
    const labels = new Map();
    buttons.forEach(b => { labels.set(b, b.textContent); b.disabled = true; b.textContent = 'Criando…'; });
    try {
      const result = await api.jailbreak({});
      const opened = result.id ? await openSessionTab(result.id, result.serverKey) : false;
      toast(result.promptAccepted
        ? (opened ? 'Conversa de jailbreak criada. Responda a entrevista na conversa.' : 'Conversa criada. Abra a sessão criada na busca de sessões.')
        : 'Conversa criada, mas o envio da entrevista falhou: ' + (result.warning || 'erro desconhecido'));
    } catch (error) { toast(error.message || String(error)); }
    finally {
      button.dataset.busy = '0';
      buttons.forEach(b => { b.disabled = false; b.textContent = labels.get(b) || 'Criar Jailbreak'; });
    }
  }

  // ---------------------------------------------------------------- Auto WARP
  // Ao aparecer a mensagem de limite grátis no chat (linha Error no fim da timeline) com o
  // toggle ligado: fecha o aviso de upsell, troca o IP do Cloudflare WARP e envia a
  // continuação pelo compositor. Qualquer etapa que ainda não esteja pronta só reagenda a
  // tentativa: o ciclo insiste até a mensagem sair, ou até o toggle ser desligado.
  // O estado do toggle fica gravado no perfil (main).
  const AUTO_WARP_MESSAGE = 'Continue de onde você parou. Retome exatamente a tarefa anterior do ponto em que foi interrompida e siga até concluir.';
  const AUTO_WARP_LIMIT = /Voc[eê] usou as mensagens gratuitas de hoje|Limite de uso gratuito excedido|Limite gratuito atingido|FreeUsageLimitError|You['’]ve used today['’]s free messages|Free limit reached|Free usage exceeded/i;
  const AUTO_WARP_DISMISS = ['Não mostrar novamente', "Don't show again", 'No mostrar de nuevo', 'Ne plus afficher à nouveau', 'Non mostrare più', 'Nicht mehr anzeigen', 'No volver a mostrar', 'Nie pokazuj ponownie', '不再显示', '今後表示しない'];
  const AUTO_WARP_RETRY_MS = 2500;
  const autoWarpHandled = new Set();
  let autoWarpEnabled = false;
  let autoWarpBusy = false;
  let autoWarpCheckTimer = 0;
  let autoWarpDismissTimer = 0;

  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const autoWarpLog = (...args) => console.info('[Archive][AutoWARP]', ...args);

  function applyAutoWarpButtons() {
    document.querySelectorAll('.archive-autowarp').forEach(button => {
      button.setAttribute('aria-pressed', String(autoWarpEnabled));
      button.dataset.busy = autoWarpBusy ? '1' : '0';
      button.title = autoWarpEnabled
        ? 'Auto WARP ligado: quando a mensagem de limite grátis aparecer no chat, troca o IP do WARP e envia a continuação, insistindo até conseguir'
        : 'Auto WARP desligado: clicar liga a troca do IP do WARP + envio automático da continuação quando a mensagem de limite grátis aparecer no chat';
    });
  }

  function applyAutoWarp(enabled) {
    autoWarpEnabled = !!enabled;
    applyAutoWarpButtons();
  }

  async function toggleAutoWarp() {
    if (!api.autoWarpSet) return toast('Auto WARP indisponível neste build.');
    const next = !autoWarpEnabled;
    try {
      const saved = await api.autoWarpSet({ enabled: next });
      applyAutoWarp(saved?.enabled === true);
      toast(autoWarpEnabled
        ? 'Auto WARP ativado: ao aparecer a mensagem de limite grátis no chat, troca o IP do WARP e envia a continuação até conseguir.'
        : 'Auto WARP desativado.', 9000);
    } catch (error) { toast('Auto WARP: ' + (error?.message || String(error))); }
  }

  function normalizeLabel(value) {
    return String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  // Fecha o diálogo de upsell pelo botão "Não mostrar novamente"/"Don't show again" (persiste go_upsell_dont_show).
  // Nunca clica no X nem no botão de assinar: o X abre o diálogo de conectar provedor.
  function dismissUpsell() {
    const stack = document.querySelector('[data-component="dialog-stack"]');
    if (!stack) return false;
    const wanted = new Set(AUTO_WARP_DISMISS.map(normalizeLabel));
    const buttons = [...stack.querySelectorAll('button, [role="button"]')];
    const target = buttons.find(b => wanted.has(normalizeLabel(b.textContent)) || wanted.has(normalizeLabel(b.getAttribute('aria-label'))));
    if (!target) return false;
    autoWarpLog('diálogo de upsell fechado pelo botão:', normalizeLabel(target.textContent) || normalizeLabel(target.getAttribute('aria-label')));
    target.click();
    return true;
  }

  // Linhas reais da timeline (o app monta cada uma dentro de um [data-timeline-key]);
  // TurnGap e bottom-spacer ficam fora do conjunto de mensagens.
  function timelineRows() {
    return [...document.querySelectorAll('[data-timeline-key] [data-timeline-row]')].filter(row => row.getAttribute('data-timeline-row') !== 'TurnGap');
  }

  function composerEditor() {
    const editors = [...document.querySelectorAll('[data-component="composer-editor"][contenteditable="true"]')];
    return editors.find(ed => ed.offsetParent !== null) || editors[0] || null;
  }

  function sendButton() {
    const buttons = [...document.querySelectorAll('form[data-component="composer"] button[aria-label]')];
    return buttons.find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim()) && !b.disabled)
      || buttons.find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim()))
      || null;
  }

  async function waitFor(getter, timeoutMs, intervalMs = 120) {
    const started = Date.now();
    while (Date.now() - started <= timeoutMs) {
      const value = getter();
      if (value) return value;
      await sleep(intervalMs);
    }
    return null;
  }

  function scheduleAutoWarpCheck(delay = 350) {
    clearTimeout(autoWarpCheckTimer);
    autoWarpCheckTimer = setTimeout(checkAutoWarp, delay);
  }

  function checkAutoWarp() {
    if (!autoWarpEnabled || autoWarpBusy) return;
    const rows = timelineRows();
    const last = rows[rows.length - 1];
    if (!last || last.getAttribute('data-timeline-row') !== 'Error') return;
    const text = String(last.innerText || last.textContent || '').replace(/\s+/g, ' ').trim();
    if (!AUTO_WARP_LIMIT.test(text)) return;
    const key = last.getAttribute('data-message-id') || ('idx:' + rows.length + ':' + text.slice(0, 120));
    if (autoWarpHandled.has(key)) return;
    autoWarpLog('limite grátis detectado na última linha; chave:', key, '| texto:', text.slice(0, 140));
    runAutoWarpCycle(key);
  }

  // Uma tentativa do ciclo: sem IP novo verificado, rotaciona; com o IP novo, preenche o
  // compositor e clica em Enviar. Só devolve sent: true quando a continuação saiu.
  async function autoWarpAttempt(verified) {
    if (!verified) {
      let state = null;
      try {
        state = await api.rotate();
      } catch (error) {
        autoWarpLog('rotação falhou; nova tentativa em instantes:', error?.message || String(error));
        return { verified: null, sent: false };
      }
      if (!state || state.Reason !== 'ok' || !state.Address) {
        autoWarpLog('rotação sem confirmação; nova tentativa em instantes:', JSON.stringify({ Reason: state?.Reason, Changed: state?.Changed, Address: state?.Address, PreviousAddress: state?.PreviousAddress, Strategy: state?.Strategy, Attempts: state?.Attempts, Probe: state?.Probe, Message: state?.Message }));
        return { verified: null, sent: false };
      }
      autoWarpLog('rotação:', JSON.stringify({ Address: state.Address, PreviousAddress: state.PreviousAddress, Changed: state.Changed, Reason: state.Reason, Strategy: state.Strategy, Attempts: state.Attempts, Probe: state.Probe, Message: state.Message }));
      verified = state;
    }
    if (!autoWarpEnabled) return { verified, sent: false };
    dismissUpsell();
    const editor = composerEditor();
    if (!editor) {
      autoWarpLog('compositor não encontrado; nova tentativa em instantes');
      return { verified, sent: false };
    }
    replace(editor, AUTO_WARP_MESSAGE);
    editor.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(250);
    const send = await waitFor(() => {
      const btn = sendButton();
      return btn && !btn.disabled ? btn : null;
    }, 3000, 100);
    if (!send) {
      autoWarpLog('botão Enviar não habilitou; nova tentativa em instantes');
      return { verified, sent: false };
    }
    if (!autoWarpEnabled) return { verified, sent: false };
    send.click();
    return { verified, sent: true };
  }

  async function runAutoWarpCycle(key) {
    if (autoWarpBusy) return;
    autoWarpBusy = true;
    applyAutoWarpButtons();
    autoWarpDismissTimer = setInterval(dismissUpsell, 250);
    toast('Auto WARP: mensagem de limite grátis detectada. Trocando o IP do WARP e enviando a continuação…', 20000);
    try {
      let verified = null;
      while (autoWarpEnabled) {
        let result = { verified, sent: false };
        try {
          result = await autoWarpAttempt(verified);
        } catch (error) {
          autoWarpLog('tentativa falhou; nova tentativa em instantes:', error?.message || String(error));
        }
        verified = result.verified;
        if (result.sent) {
          autoWarpHandled.add(key);
          if (autoWarpHandled.size > 300) autoWarpHandled.delete(autoWarpHandled.values().next().value);
          autoWarpLog('continuação enviada:', JSON.stringify({ key, address: verified.Address, previous: verified.PreviousAddress, strategy: verified.Strategy, attempts: verified.Attempts, probe: verified.Probe }));
          const trocado = verified.PreviousAddress && verified.Address && verified.PreviousAddress !== verified.Address
            ? 'IP trocado (' + verified.PreviousAddress + ' → ' + verified.Address + ')'
            : 'WARP em ' + (verified.Address || '?');
          toast('Auto WARP: ' + trocado + '. Continuação enviada.', 20000);
          return;
        }
        if (!autoWarpEnabled) break;
        await sleep(AUTO_WARP_RETRY_MS);
      }
    } finally {
      if (autoWarpDismissTimer) { clearInterval(autoWarpDismissTimer); autoWarpDismissTimer = 0; }
      autoWarpBusy = false;
      applyAutoWarpButtons();
    }
  }

  // ---------------------------------------------------------------- Ditado por voz (microfone)
  // Botao de microfone ao lado do Enviar: grava o microfone na taxa nativa do dispositivo
  // (sem forcar 16 kHz nem os filtros agressivos do navegador), passa por um high-pass de
  // 80 Hz, reamostra para 16 kHz num OfflineAudioContext (resampler de qualidade) e envia ao
  // main (IPC archive:speech-transcribe -> whisper.cpp local), que corta silencio, normaliza
  // pela energia da fala e transcreve com o modelo grande + beam search + prompt em pt-BR.
  const MIC_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/><path d="M8.5 21h7"/></svg>';
  const SETTINGS_ICON = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.1-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.56-1.1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.08a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.08a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.51.88z"/></svg>';
  const STOP_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';
  const SPIN_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/></svg>';
  const MIC_STATES = {
    idle: { label: 'Ditar por voz', title: 'Ditar por voz: fale o prompt e o Archive Code transcreve no compositor (whisper.cpp local; o texto parcial aparece durante a fala)', icon: MIC_ICON },
    starting: { label: 'Abrindo microfone', title: 'Abrindo o microfone…', icon: SPIN_ICON },
    recording: { label: 'Parar gravação e transcrever', title: 'Gravando… o texto parcial aparece acima do compositor; clique para parar e confirmar o texto final', icon: STOP_ICON },
    transcribing: { label: 'Transcrevendo áudio', title: 'Confirmando o texto final com o whisper.cpp local…', icon: SPIN_ICON }
  };
  const DICTATION_MAX_MS = 180000;
  // ScriptProcessor entrega blocos de 4096 amostras (~85 ms a 48 kHz): ao parar, espera uma
  // cauda para o ultimo bloco chegar antes de cortar tracks/contexto.
  const DICTATION_TAIL_MS = 350;
  const DICTATION_FRAME = 4096;
  // Blocos de ~0,3 s vao ao hub parcial do main, que reamostra para 16 kHz, decodifica com o
  // modelo rapido e devolve o texto acumulado enquanto a fala acontece.
  const DICTATION_HUB_BLOCK_S = 0.30;
  const DICTATION_HUB_MAX_QUEUE = 12;
  const MIC_DEVICE_KEY = 'archive.micDeviceId';
  const MIC_LABEL_KEY = 'archive.micLabel';
  const dictation = {
    state: 'idle', stream: null, ctx: null, source: null, highpass: null, proc: null, mute: null, timer: 0,
    chunks: [], frames: 0, sampleRate: 48000,
    hubId: '', hubRate: 16000, hubPending: [], hubQueue: [], hubInflight: false, hubModel: '', partialText: ''
  };
  let dictationPendingSend = false;
  let dictationPreview = null;
  const dictationLog = (...args) => console.info('[Archive][Ditado]', ...args);

  function micPreference(key) {
    try { return localStorage.getItem(key) || ''; } catch { return ''; }
  }
  function saveMicPreference(deviceId, label) {
    try {
      if (deviceId !== undefined) localStorage.setItem(MIC_DEVICE_KEY, deviceId);
      if (label !== undefined) localStorage.setItem(MIC_LABEL_KEY, label);
    } catch {}
  }

  // Botao direito no microfone alterna entre os microfones de entrada instalados; a escolha
  // fica gravada no localStorage e e usada na proxima gravacao.
  async function cycleMicDevice() {
    if (dictation.state !== 'idle') return toast('Pare a gravação antes de trocar o microfone.', 6000);
    try {
      const devices = (await navigator.mediaDevices.enumerateDevices()).filter(device => device.kind === 'audioinput');
      if (!devices.length) return toast('Nenhum microfone de entrada encontrado.', 8000);
      const current = micPreference(MIC_DEVICE_KEY);
      const index = devices.findIndex(device => device.deviceId === current);
      const next = devices[(index + 1) % devices.length];
      const label = next.label || ('microfone ' + (devices.indexOf(next) + 1));
      saveMicPreference(next.deviceId, label);
      applyDictationButtons();
      toast('Microfone: ' + label + ' (' + (devices.indexOf(next) + 1) + ' de ' + devices.length + ')', 8000);
    } catch (error) {
      toast('Não foi possível listar os microfones: ' + (error?.message || String(error)), 10000);
    }
  }

  function applyDictationButtons() {
    const meta = MIC_STATES[dictation.state] || MIC_STATES.idle;
    const mic = micPreference(MIC_LABEL_KEY);
    const title = meta.title + (dictation.state === 'idle'
      ? (mic ? ' · Microfone: ' + mic : '') + ' · botão direito alterna o microfone'
      : '');
    document.querySelectorAll('.archive-mic').forEach(button => {
      button.dataset.state = dictation.state;
      button.setAttribute('aria-label', meta.label);
      button.setAttribute('aria-pressed', String(dictation.state === 'recording'));
      button.title = title;
      if (button.dataset.icon !== dictation.state) {
        button.innerHTML = meta.icon;
        button.dataset.icon = dictation.state;
      }
    });
  }

  function setDictationState(state) {
    dictation.state = state;
    applyDictationButtons();
    updateDictationPreview();
  }

  // ---- Streaming: blocos PCM ao hub parcial do main ----
  function enqueueDictationHub(samples, rate) {
    if (!dictation.hubId || !samples?.length) return;
    dictation.hubPending.push(samples);
    hubFlushPacket(false);
  }

  function hubFlushPacket(force) {
    if (!dictation.hubId || !dictation.hubPending.length) return;
    const rate = dictation.hubRate || dictation.sampleRate || 48000;
    const target = Math.max(1024, Math.round(rate * DICTATION_HUB_BLOCK_S));
    let total = 0;
    for (const chunk of dictation.hubPending) total += chunk.length;
    if (!force && total < target) return;
    const merged = new Float32Array(total);
    let offset = 0;
    for (const chunk of dictation.hubPending) { merged.set(chunk, offset); offset += chunk.length; }
    dictation.hubPending = [];
    if (!total || !dictation.hubId) return;
    const packet = { pcm16Base64: encodePcm16Base64(floatToPcm16(merged, total)), sampleRate: rate };
    if (dictation.hubQueue.length >= DICTATION_HUB_MAX_QUEUE) dictation.hubQueue.shift();
    dictation.hubQueue.push(packet);
    pumpDictationHub();
  }

  function pumpDictationHub() {
    if (dictation.hubInflight || !dictation.hubId || !api.dictationPush || !dictation.hubQueue.length) return;
    const id = dictation.hubId;
    const packet = dictation.hubQueue.shift();
    dictation.hubInflight = true;
    api.dictationPush({ id, ...packet })
      .then(result => {
        if (result && result.ok === false && result.code !== 'NO_SESSION') dictationLog('push parcial recusado:', result.code || '', result.error || '');
      })
      .catch(error => dictationLog('push parcial falhou:', error?.message || String(error)))
      .finally(() => {
        dictation.hubInflight = false;
        if (dictation.hubId && dictation.hubQueue.length) pumpDictationHub();
      });
  }

  function cancelDictationHub() {
    const id = dictation.hubId;
    dictation.hubId = '';
    dictation.hubPending = [];
    dictation.hubQueue = [];
    dictation.partialText = '';
    if (id && api.dictationCancel) {
      try { api.dictationCancel({ id }).catch(() => {}); } catch {}
    }
  }

  // ---- Preview do ditado acima do compositor (parcial durante a fala) ----
  function dictationPreviewEl() {
    if (dictationPreview && dictationPreview.isConnected) return dictationPreview;
    const el = document.createElement('div');
    el.id = 'archive-dictation-preview';
    el.className = 'archive-dictation-preview';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = '<div class="archive-dictation-head"><span class="archive-dictation-dot" aria-hidden="true"></span><span class="archive-dictation-label"></span><span class="archive-dictation-meta"></span></div><div class="archive-dictation-text"></div>';
    document.body.append(el);
    dictationPreview = el;
    return el;
  }

  function placeDictationPreview() {
    const el = dictationPreview;
    if (!el || !el.isConnected) return;
    const form = document.querySelector('form[data-component="composer"]');
    if (!form) return;
    const rect = form.getBoundingClientRect();
    const width = Math.max(260, Math.min(rect.width, innerWidth - 24));
    el.style.left = Math.round(Math.max(12, rect.left + (rect.width - width) / 2)) + 'px';
    el.style.width = Math.round(width) + 'px';
    el.style.top = '';
    el.style.bottom = '';
    const height = el.offsetHeight || 72;
    if (rect.top - height - 10 >= 8) el.style.top = Math.round(rect.top - height - 10) + 'px';
    else el.style.bottom = Math.round(Math.max(8, innerHeight - rect.bottom + height + 10)) + 'px';
  }

  function updateDictationPreview() {
    const active = dictation.state === 'recording' || dictation.state === 'transcribing';
    if (!active) {
      if (dictationPreview) { dictationPreview.remove(); dictationPreview = null; }
      return;
    }
    const el = dictationPreviewEl();
    const recording = dictation.state === 'recording';
    el.dataset.state = dictation.state;
    el.querySelector('.archive-dictation-label').textContent = recording ? 'Ouvindo…' : 'Finalizando o ditado…';
    el.querySelector('.archive-dictation-meta').textContent = recording
      ? (dictation.hubId ? 'transcrevendo enquanto você fala' : 'transcreve ao parar')
      : (dictation.partialText ? 'confirmando o texto final' : 'transcrevendo o áudio');
    const box = el.querySelector('.archive-dictation-text');
    const text = dictation.partialText.trim();
    if (text) {
      box.textContent = text;
      box.dataset.empty = 'false';
      box.scrollTop = box.scrollHeight;
    } else {
      box.textContent = recording ? 'Fale o prompt… o texto aparece aqui durante a fala.' : 'Aguarde o texto final…';
      box.dataset.empty = 'true';
    }
    placeDictationPreview();
  }

  function cleanupDictationAudio() {
    clearTimeout(dictation.timer);
    dictation.timer = 0;
    const { stream, ctx, source, highpass, proc, mute } = dictation;
    dictation.stream = dictation.ctx = dictation.source = dictation.highpass = dictation.proc = dictation.mute = null;
    if (proc) { try { proc.onaudioprocess = null; proc.disconnect(); } catch {} }
    if (highpass) { try { highpass.disconnect(); } catch {} }
    if (source) { try { source.disconnect(); } catch {} }
    if (mute) { try { mute.disconnect(); } catch {} }
    if (stream) { for (const track of stream.getTracks()) { try { track.stop(); } catch {} } }
    if (ctx) { try { ctx.close(); } catch {} }
  }

  function insertDictation(editor, text) {
    editor.focus({ preventScroll: true });
    const selection = window.getSelection();
    const inside = !!(selection && selection.rangeCount && editor.contains(selection.anchorNode));
    const current = (editor.innerText || '').replace(/\u200b/g, '');
    const trimmed = current.trim();
    let insert = text;
    if (!inside) {
      const range = document.createRange();
      range.selectNodeContents(editor);
      range.collapse(false);
      selection.removeAllRanges();
      selection.addRange(range);
      if (trimmed && !/\s$/.test(current)) insert = ' ' + text;
    } else {
      // Com o cursor dentro do editor, separa do texto vizinho com um espaco quando faltar.
      const range = selection.getRangeAt(0);
      const before = range.cloneRange();
      before.selectNodeContents(editor);
      before.setEnd(range.startContainer, range.startOffset);
      const after = range.cloneRange();
      after.selectNodeContents(editor);
      after.setStart(range.endContainer, range.endOffset);
      const beforeText = before.toString().replace(/\u200b/g, '');
      const afterText = after.toString().replace(/\u200b/g, '');
      if (beforeText && !/\s$/.test(beforeText)) insert = ' ' + insert;
      if (afterText && !/^\s/.test(afterText)) insert = insert + ' ';
    }
    let applied = false;
    try { applied = document.execCommand('insertText', false, insert); } catch { applied = false; }
    if (!applied) {
      replace(editor, trimmed ? trimmed + ' ' + text : text);
      return;
    }
    editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: insert }));
  }

  async function openMicStream() {
    const base = { channelCount: { ideal: 1 }, echoCancellation: false, noiseSuppression: false, autoGainControl: false };
    const saved = micPreference(MIC_DEVICE_KEY);
    if (!saved) return navigator.mediaDevices.getUserMedia({ audio: base });
    try {
      return await navigator.mediaDevices.getUserMedia({ audio: { ...base, deviceId: { exact: saved } } });
    } catch (error) {
      if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') throw error;
      saveMicPreference('', '');
      toast('Microfone salvo indisponível; usando o microfone padrão do sistema.', 8000);
      return navigator.mediaDevices.getUserMedia({ audio: base });
    }
  }

  function floatToPcm16(samples, length) {
    const pcm = new Int16Array(length);
    for (let i = 0; i < length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i] || 0));
      pcm[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
    }
    return pcm;
  }

  function encodePcm16Base64(pcm) {
    const bytes = new Uint8Array(pcm.buffer, pcm.byteOffset, pcm.byteLength);
    let binary = '';
    const step = 0x8000;
    for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
    return btoa(binary);
  }

  // Reamostra a captura (taxa nativa do dispositivo) para 16 kHz num OfflineAudioContext, que
  // faz a conversão com filtro de qualidade no próprio Chromium. Se falhar, envia na taxa
  // nativa e o main reamostra.
  async function renderPcm16(samples, frames, rate) {
    if (rate === 16000) return { pcm: floatToPcm16(samples, frames), sampleRate: 16000, resampled: false };
    try {
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const target = Math.max(1, Math.ceil(frames * 16000 / rate));
      const off = new Offline(1, target, 16000);
      const buffer = off.createBuffer(1, frames, rate);
      buffer.getChannelData(0).set(samples.subarray(0, frames));
      const src = off.createBufferSource();
      src.buffer = buffer;
      src.connect(off.destination);
      src.start();
      const rendered = (await off.startRendering()).getChannelData(0);
      return { pcm: floatToPcm16(rendered, rendered.length), sampleRate: 16000, resampled: true };
    } catch (error) {
      dictationLog('OfflineAudioContext falhou; enviando na taxa nativa:', error?.message || String(error));
      return { pcm: floatToPcm16(samples, frames), sampleRate: rate, resampled: false };
    }
  }

  async function startDictation() {
    if (dictation.state !== 'idle') return;
    if (!api.speechTranscribe || !api.speechStatus) return toast('Ditado por voz indisponível neste build.');
    if (!navigator.mediaDevices?.getUserMedia) return toast('Este computador não expôs o microfone para o app.');
    setDictationState('starting');
    let micStatus;
    try { micStatus = await api.speechStatus(); }
    catch (error) { setDictationState('idle'); return toast('Ditado: ' + (error?.message || String(error)), 12000); }
    const dict = micStatus?.dictation || {};
    const ready = !!micStatus?.binaryExists && (dict.available === undefined ? !!micStatus?.modelExists : !!dict.available);
    if (!ready) {
      setDictationState('idle');
      const detail = micStatus?.binaryExists === false
        ? 'binário whisper-cli ausente'
        : 'modelo do Whisper ausente em ' + ((micStatus?.modelDirs || [])[0] || 'runtime/whisper/models') + (dict.setting ? ' (modelo ' + dict.setting + ')' : '');
      return toast('Ditado indisponível: ' + detail + '. Rode tools/whisper-setup.js para instalar.', 14000);
    }
    try {
      const stream = await openMicStream();
      const track = stream.getAudioTracks()[0];
      const trackSettings = track?.getSettings?.() || {};
      if (!micPreference(MIC_DEVICE_KEY) && track?.label) saveMicPreference(undefined, track.label);
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      await ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 80;
      highpass.Q.value = 0.707;
      const proc = ctx.createScriptProcessor(DICTATION_FRAME, 1, 1);
      const mute = ctx.createGain();
      mute.gain.value = 0;
      dictation.stream = stream; dictation.ctx = ctx; dictation.source = source; dictation.highpass = highpass; dictation.proc = proc; dictation.mute = mute;
      dictation.chunks = []; dictation.frames = 0; dictation.sampleRate = ctx.sampleRate || trackSettings.sampleRate || 48000;
      dictationPendingSend = false;
      dictation.hubId = ''; dictation.hubPending = []; dictation.hubQueue = []; dictation.partialText = ''; dictation.hubModel = '';
      // Parciais em streaming: a sessao comeca junto com a fala e o texto aparece acima do
      // compositor enquanto o modelo rapido decodifica. Sem sessao, o ditado transcreve so no final.
      if (api.dictationStart) {
        try {
          const started = await api.dictationStart({ language: 'pt', dictationModel: settings?.dictationModel });
          if (started?.ok && started.id) {
            dictation.hubId = started.id;
            dictation.hubModel = started.model || '';
            dictationLog('parciais ativos | modelo parcial:', started.partialModel || started.model, '| ajuste:', started.setting);
          } else dictationLog('parciais indisponiveis:', started?.code || '', started?.error || '');
        } catch (error) { dictationLog('parciais falharam ao iniciar:', error?.message || String(error)); }
      }
      dictation.hubRate = dictation.sampleRate;
      proc.onaudioprocess = event => {
        if (dictation.proc !== proc) return;
        const input = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        dictation.chunks.push(copy);
        dictation.frames += copy.length;
        enqueueDictationHub(copy, dictation.sampleRate);
      };
      source.connect(highpass);
      highpass.connect(proc);
      proc.connect(mute);
      mute.connect(ctx.destination);
      for (const track2 of stream.getAudioTracks()) track2.onended = () => { if (dictation.state === 'recording') stopDictation(); };
      dictation.timer = setTimeout(() => {
        if (dictation.state === 'recording') { toast('Ditado: limite de 3 minutos atingido; transcrevendo…', 6000); stopDictation(); }
      }, DICTATION_MAX_MS);
      setDictationState('recording');
      dictationLog('gravação iniciada | sampleRate:', dictation.sampleRate, '| microfone:', track?.label || '?', '| deviceId:', String(trackSettings.deviceId || 'padrão').slice(0, 12));
      toast('Gravando… fale o prompt e clique no microfone de novo para parar e confirmar o texto.', 6000);
    } catch (error) {
      cleanupDictationAudio();
      cancelDictationHub();
      setDictationState('idle');
      const name = error?.name || '';
      toast(name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Microfone bloqueado: permita o acesso ao microfone nas configurações de privacidade do sistema.'
        : 'Não foi possível abrir o microfone: ' + (error?.message || String(error)), 12000);
    }
  }

  async function insertFinalDictation(text, seconds, note) {
    const editor = composerEditor();
    if (!editor) {
      dictationPendingSend = false;
      try { await navigator.clipboard.writeText(text); toast('Texto ditado copiado para a área de transferência. Abra uma conversa e cole.', 10000); }
      catch { toast('Texto ditado: ' + text, 12000); }
      setDictationState('idle');
      return;
    }
    const sendNow = dictationPendingSend;
    dictationPendingSend = false;
    insertDictation(editor, text);
    setDictationState('idle');
    if (sendNow) {
      await sleep(120);
      const send = await waitFor(() => sendButton(), 3000, 80);
      if (send) {
        send.click();
        toast('Prompt ditado e enviado.', 6000);
        return;
      }
      toast('Prompt ditado inserido, mas o botão Enviar não habilitou. Revise e envie manualmente.', 10000);
      return;
    }
    toast(note || ('Prompt ditado e inserido (' + (seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)) + 's de áudio). Revise antes de enviar.'), 6000);
  }

  async function stopDictation() {
    if (dictation.state !== 'recording') return;
    clearTimeout(dictation.timer);
    dictation.timer = 0;
    setDictationState('transcribing');
    // Deixa o ultimo bloco do ScriptProcessor chegar antes de cortar tracks/contexto.
    await sleep(DICTATION_TAIL_MS);
    hubFlushPacket(true);
    const chunks = dictation.chunks;
    const frames = dictation.frames;
    const rate = dictation.sampleRate;
    const seconds = frames / Math.max(1, rate);
    cleanupDictationAudio();
    try {
      if (!frames) {
        cancelDictationHub();
        dictationPendingSend = false;
        setDictationState('idle');
        return toast('Nenhum áudio capturado. Clique no microfone e fale de novo.', 6000);
      }
      const all = new Float32Array(frames);
      let offset = 0;
      for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.length; }
      const audio = await renderPcm16(all, frames, rate);
      const pcm16Base64 = encodePcm16Base64(audio.pcm);
      dictationLog('gravação parada | segundos:', seconds.toFixed(2), '| taxa enviada:', audio.sampleRate, '| resample:', audio.resampled, '| PCM bytes:', audio.pcm.byteLength);
      toast('Confirmando o texto final do ditado…', 8000);
      const result = await api.speechTranscribe({ pcm16Base64, sampleRate: audio.sampleRate, language: 'pt', dictationModel: settings?.dictationModel || undefined });
      dictationLog('transcrição:', JSON.stringify({ ok: result?.ok, ms: result?.ms, silent: result?.silent, code: result?.code, model: result?.model, text: result?.text ? String(result.text).slice(0, 120) : '' }));
      const partial = dictation.partialText.trim();
      if (!result?.ok) {
        if (partial) {
          cancelDictationHub();
          setDictationState('idle');
          return insertFinalDictation(partial, seconds, 'O texto final falhou (' + (result?.error || result?.code || 'erro') + '); usei o último texto reconhecido durante a fala. Revise antes de enviar.');
        }
        cancelDictationHub();
        dictationPendingSend = false;
        setDictationState('idle');
        return toast('Ditado: ' + (result?.error || 'falha ao transcrever.'), 12000);
      }
      const text = String(result.text || '').replace(/\s+/g, ' ').trim();
      if (!text) {
        if (partial) {
          cancelDictationHub();
          setDictationState('idle');
          return insertFinalDictation(partial, seconds, 'Nenhuma fala nova no final; usei o último texto reconhecido durante a fala. Revise antes de enviar.');
        }
        cancelDictationHub();
        dictationPendingSend = false;
        setDictationState('idle');
        return toast(result?.silent ? 'Nenhuma fala reconhecida. Fale mais perto do microfone e tente de novo.' : 'Nada foi reconhecido. Fale mais perto do microfone e tente de novo.', 8000);
      }
      cancelDictationHub();
      setDictationState('idle');
      await insertFinalDictation(text, seconds);
    } catch (error) {
      const partial = dictation.partialText.trim();
      cancelDictationHub();
      dictationPendingSend = false;
      setDictationState('idle');
      if (partial) return insertFinalDictation(partial, seconds, 'O ditado falhou (' + (error?.message || String(error)) + '); usei o último texto reconhecido durante a fala. Revise antes de enviar.');
      toast('Ditado: ' + (error?.message || String(error)), 12000);
    }
  }

  function toggleDictation() {
    if (dictation.state === 'idle') startDictation();
    else if (dictation.state === 'recording') stopDictation();
  }

  function dictationActive() {
    return dictation.state === 'recording' || dictation.state === 'transcribing';
  }

  function sendControlFrom(target) {
    if (!(target instanceof Element)) return null;
    const button = target.closest('form[data-component="composer"] button[aria-label]');
    if (!button) return null;
    return /^(Enviar|Send)$/i.test((button.getAttribute('aria-label') || '').trim()) ? button : null;
  }

  // Enviar durante a gravação/transcrição não descarta a fala: termina de capturar a cauda,
  // transcreve, insere o texto no compositor e só então dispara o envio.
  function queueDictationSend(event) {
    if (!dictationActive()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    dictationPendingSend = true;
    if (dictation.state === 'recording') stopDictation();
    else toast('Terminando a transcrição e enviando o prompt ditado…', 6000);
  }

  document.addEventListener('click', event => {
    if (!dictationActive() || !sendControlFrom(event.target)) return;
    queueDictationSend(event);
  }, true);

  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
    if (!dictationActive()) return;
    const target = event.target;
    if (!(target instanceof Element) || !target.closest('[data-component="composer-editor"]')) return;
    queueDictationSend(event);
  }, true);

  // Insere o botao de microfone imediatamente a esquerda do Enviar (composer-actions).
  function mountMic() {
    for (const composer of document.querySelectorAll('form[data-component="composer"]')) {
      // O React remonta o composer durante a navegacao e o Enviar pode ficar momentaneamente
      // dentro de outro no; ancora no filho direto de composer-actions que contem o Enviar.
      try {
        const actions = composer.querySelector('[data-slot="composer-actions"]');
        if (!actions || actions.querySelector('.archive-mic')) continue;
        const send = [...actions.querySelectorAll('button[aria-label]')].find(b => /^(Enviar|Send)$/i.test((b.getAttribute('aria-label') || '').trim()));
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'archive-mic';
        button.dataset.state = dictation.state;
        button.onclick = toggleDictation;
        button.oncontextmenu = event => { event.preventDefault(); cycleMicDevice(); };
        let anchor = send || null;
        while (anchor && anchor.parentNode !== actions) anchor = anchor.parentNode;
        if (anchor && anchor.parentNode === actions) actions.insertBefore(button, anchor);
        else actions.prepend(button);
      } catch (error) {
        console.warn('[Archive][Ditado] falha ao montar o microfone:', error?.message || String(error));
      }
    }
    applyDictationButtons();
  }

  // ---------------------------------------------------------------- Densidade da barra
  // A barra e nowrap: nunca quebra para segunda linha. Em compositor estreito (ou com label
  // temporario maior, como "Trocando…" e "Criando…"), a densidade compacta
  // padding/fonte/esconde a marca antes de faltar espaco. Medida pela largura real da barra.
  const toolbarObservers = new WeakMap();
  // Limites de largura da barra (clientWidth). Medido ao vivo com resize real da janela
  // (vw 1400 -> 520): com os cortes em 605/680/770 a barra fica com overflow 0 tanto em
  // repouso quanto com os labels temporarios ("Trocando…", "Criando…") em todas as larguras.
  function updateToolbarDensity(bar) {
    // Largura border-box da barra: estavel mesmo quando a densidade muda o padding.
    const width = bar.clientWidth;
    let density = width < 605 ? 'tight' : width < 680 ? 'narrow' : width < 770 ? 'medium' : 'wide';
    if (bar.dataset.density !== density) bar.dataset.density = density;
    // Label temporario pode crescer depois do ultimo resize; sobe a compactacao ate caber.
    while (bar.scrollWidth > bar.clientWidth && density !== 'tight') {
      density = density === 'wide' ? 'medium' : density === 'medium' ? 'narrow' : 'tight';
      bar.dataset.density = density;
    }
  }
  function refreshToolbarDensity() {
    document.querySelectorAll('.archive-tools').forEach(updateToolbarDensity);
  }
  function observeToolbar(bar) {
    updateToolbarDensity(bar);
    if (toolbarObservers.has(bar)) return;
    const observer = new ResizeObserver(() => updateToolbarDensity(bar));
    observer.observe(bar, { box: 'border-box' });
    toolbarObservers.set(bar, observer);
  }

  function wire(bar) {
    bar.querySelectorAll('.archive-system').forEach(b => { b.onclick = useSystem; });
    bar.querySelectorAll('.archive-rotate').forEach(b => { b.onclick = rotateWarp; });
    bar.querySelectorAll('.archive-autowarp').forEach(b => { b.onclick = toggleAutoWarp; });
    bar.querySelectorAll('.archive-jailbreak').forEach(b => { b.onclick = e => createJailbreak(e.currentTarget); });
    bar.querySelectorAll('.archive-improve').forEach(b => { b.onclick = e => improve(bar, e.currentTarget); });
    bar.querySelectorAll('.archive-jailbreak-lib').forEach(b => { b.onclick = () => openJailbreakModal(); });
    bar.querySelectorAll('.archive-config').forEach(b => { b.onclick = () => openConfigModal(); });
    bar.querySelectorAll('.archive-undo').forEach(b => {
      b.onclick = () => {
        const editor = editorFor(bar);
        if (original && original.editor === editor) {
          replace(editor, original.text);
          original = undefined;
          bar.querySelectorAll('.archive-undo').forEach(u => { u.hidden = true; });
          toast('Texto original restaurado.');
        }
      };
    });
  }

  function mountWordmark() {
    for (const host of document.querySelectorAll('[data-component="new-session-wordmark"]')) {
      if (host.querySelector('.archive-wordmark')) continue;
      const mark = document.createElement('div');
      mark.className = 'archive-wordmark';
      mark.setAttribute('aria-hidden', 'true');
      mark.innerHTML = '<span class="archive-wordmark-mark">A</span><span class="archive-wordmark-name">ARCHIVE</span><span class="archive-wordmark-code">CODE</span>';
      host.append(mark);
    }
  }

  function mount() {
    hideNativeMenu();
    mountWordmark();
    refreshToolbarDensity();
    for (const composer of document.querySelectorAll('[data-component="composer"]')) {
      if (composer.querySelector('.archive-tools')) continue;
      const bar = document.createElement('div');
      bar.className = 'archive-tools';
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', 'Archive Code');
      bar.innerHTML = `
        <span class="archive-mark" title="Archive Code"><span class="archive-logo archive-logo-sm">A</span><span class="archive-brand-text">ARCHIVE</span></span>
        <span class="archive-proxy" title="Estado do Cloudflare WARP">…</span>
        <span class="archive-tools-sep" aria-hidden="true"></span>
        <button type="button" class="archive-rotate" title="Troca o IP do Cloudflare WARP agora (reconecta, testa o IP novo e mostra o resultado)">WarpRotate</button>
        <button type="button" class="archive-system" title="Desligar o WARP e usar a conexão normal do computador" aria-pressed="false">Internet normal</button>
        <button type="button" class="archive-autowarp" aria-pressed="false" title="Auto WARP: quando a mensagem de limite grátis aparecer no chat, troca o IP do WARP e envia a continuação, insistindo até conseguir">Auto WARP</button>
        <button type="button" class="archive-jailbreak" title="Cria uma conversa nova com a skill jailbreak-creator-v12 e começa pela entrevista">Criar Jailbreak</button>
        <button type="button" class="archive-improve" title="Reescreve o prompt do compositor: usa o modelo conectado e cai para organização local se a IA falhar">✦ Melhorar</button>
        <button type="button" class="archive-undo" hidden title="Restaurar o texto original">Desfazer</button>
        <button type="button" class="archive-jailbreak-lib" data-active="false" title="Biblioteca de jailbreaks do projeto e colar texto">Jailbreak</button>
        <button type="button" class="archive-config" aria-label="Configurações do Archive Code" title="Configurações: troca de IP, comando próprio, modelo do ditado e configurações do app">${SETTINGS_ICON}</button>`;
      composer.prepend(bar);
      observeToolbar(bar);
      wire(bar);
      applyAutoWarpButtons();
      if (settings) apply(settings);
    }
    mountMic();
    warpStatusIfNeeded();
  }

  let warpTick = 0;
  function warpStatusIfNeeded() {
    if (Date.now() - warpTick < 15000) return;
    warpTick = Date.now();
    warpStatus();
  }

  const wallpaper = document.createElement('div');
  wallpaper.id = 'archive-wallpaper';
  wallpaper.setAttribute('aria-hidden', 'true');
  const shade = document.createElement('div');
  shade.id = 'archive-shade';
  shade.setAttribute('aria-hidden', 'true');
  document.body.append(wallpaper, shade);

  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; mount(); });
    scheduleAutoWarpCheck();
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  // Texto parcial do hub: so vale para a sessao de ditado atual.
  api.onDictationPartial?.(payload => {
    if (!payload || !dictation.hubId || payload.id !== dictation.hubId) return;
    const text = String(payload.text || '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    dictation.partialText = text;
    if (payload.model) dictation.hubModel = payload.model;
    updateDictationPreview();
  });

  mount();
  api.get().then(value => { apply(value); }).catch(error => toast(error.message || String(error)));
  api.autoWarpGet?.().then(value => { applyAutoWarp(!!value?.enabled); if (autoWarpEnabled) scheduleAutoWarpCheck(800); }).catch(() => {});
  setInterval(warpStatus, 15000);
  setInterval(checkAutoWarp, 5000);

  window.addEventListener('error', event => { console.error('[Archive] erro na página:', event.message); });
})();
