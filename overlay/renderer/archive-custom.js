(() => {
  const api = window.archive;
  if (!api) { console.error('[Archive] API ausente no preload.'); return; }

  // A janela nativa de Preferências do OpenCode não é usada: fecha ao carregar e pede à
  // janela principal que abra o hub OLED, onde ficam todas as configurações do Archive Code.
  if (window.electron?.bootstrap?.kind === 'settings') {
    try { api.requestHub?.(); } catch {}
    try { window.close(); } catch {}
    return;
  }

  let settings, original, toastTimer, toastOutTimer, rotating = false;
  const BACKGROUNDS = ['tropa', 'aurora', 'nebula', 'grid', 'mono', 'custom'];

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
    const langChanged = !!settings && (settings.language || 'pt') !== (value.language || 'pt');
    settings = value;
    const root = document.documentElement;
    root.style.setProperty('--archive-wallpaper-opacity', String(Number(value.opacity) || 0.72));
    root.style.setProperty('--archive-wallpaper-blur', (Number(value.blur) || 0) + 'px');
    root.dataset.archiveCompact = String(!!value.compact);
    root.dataset.archiveWallpaper = value.wallpaper === false ? 'off' : 'on';
    root.dataset.archiveBackground = BACKGROUNDS.includes(value.background) ? value.background : 'tropa';
    root.dataset.archiveAutocorrect = value.autocorrect === false ? 'off' : 'on';
    root.dataset.archiveDashboardDefault = value.dashboard === false ? 'off' : 'on';
    if (value.background === 'custom' && value.backgroundCustom) root.style.setProperty('--archive-bg-custom', `url("${String(value.backgroundCustom).replace(/["\\]/g, '\\$&')}")`);
    else root.style.removeProperty('--archive-bg-custom');
    if (dashboardEl && dashboardEl.isConnected) {
      if (langChanged) localizeDashboardShell(dashboardEl);
      if (langChanged || dashView === 'appearance') renderDashboard();
    }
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
  // cobre as ações usadas e o hub OLED é a única tela de configuração (wordmark na tela
  // inicial, Ctrl+Shift+D e Ctrl+,). A tela nativa de Preferências do OpenCode não abre.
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

  // Fecha qualquer superfície nativa de Preferências que apareça nesta janela e devolve o
  // controle ao hub OLED; a janela separada de Preferências fecha no carregamento e pede
  // ao processo principal para abrir o hub.
  function dismissNativeSettingsSurface() {
    const surface = document.querySelector('.settings, [data-slot="settings-window-shell"]');
    if (!surface) return;
    const back = surface.querySelector('.settings-back');
    if (back) back.click();
    else if (history.length > 1) history.back();
    if (!dashboardEl) openDashboard();
  }

  function readIpFields(content) {
    const radios = [...content.querySelectorAll('input[name="archive-dash-ip-method"]')];
    return {
      ipMethod: radios.find(radio => radio.checked)?.value === 'custom' ? 'custom' : 'warp',
      ipCommand: (content.querySelector('.archive-dash-ip-command')?.value || '').trim(),
      ipRestore: (content.querySelector('.archive-dash-ip-restore')?.value || '').trim()
    };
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
  // Ao aparecer a mensagem de limite grátis no chat (linhas Error/Notice recentes da timeline,
  // depuis da última mensagem do usuário) com o toggle ligado: fecha o aviso de upsell, troca
  // o IP do Cloudflare WARP e envia a continuação pelo compositor. Qualquer etapa que ainda não
  // esteja pronta só reagenda a tentativa: o ciclo insiste até a mensagem sair, ou até o toggle
  // ser desligado. O estado do toggle fica gravado no perfil (main).
  const AUTO_WARP_MESSAGE = 'Continue de onde você parou. Retome exatamente a tarefa anterior do ponto em que foi interrompida e siga até concluir.';
  // Além dos textos antigos de limite grátis, cobre a resposta real do gateway
  // ("Free usage limit reached. Free models work in OpenCode...") e o erro de compactação que
  // aparece no lugar dela quando o contexto estoura o teto de saída do modelo grátis.
  const AUTO_WARP_LIMIT = /Voc[eê] usou as mensagens gratuitas de hoje|Limite de uso gratuito excedido|Limite gratuito atingido|FreeUsageLimitError|You['’]ve used today['’]s free messages|Free limit reached|Free usage exceeded|Free usage limit reached|Free models work in OpenCode|usage limit reached|rate limit reached|Compaction summary reached the output token limit|compaction\.failed/i;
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

  // Procura o limite nas linhas desde a última mensagem do usuário até o fim da timeline:
  // o erro de limite pode ser seguido por aviso/erro de compactação no mesmo turno, então
  // olhar só a última linha perdia o gatilho. A chave é o data-message-id (userMessageID)
  // da linha, que muda a cada continuação enviada.
  function checkAutoWarp() {
    if (!autoWarpEnabled || autoWarpBusy) return;
    const rows = timelineRows();
    if (!rows.length) return;
    let match = null, matchIndex = -1;
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i];
      const tag = row.getAttribute('data-timeline-row');
      if (tag === 'UserMessage') break;
      if (tag !== 'Error' && tag !== 'Notice') continue;
      const text = String(row.innerText || row.textContent || '').replace(/\s+/g, ' ').trim();
      if (!text || !AUTO_WARP_LIMIT.test(text)) continue;
      match = { row, text };
      matchIndex = i;
      break;
    }
    if (!match) return;
    const key = match.row.getAttribute('data-message-id') || ('idx:' + matchIndex + ':' + match.text.slice(0, 120));
    if (autoWarpHandled.has(key)) return;
    autoWarpLog('limite grátis detectado na timeline; chave:', key, '| texto:', match.text.slice(0, 140));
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
        : 'modelo do Whisper ausente em ' + ((micStatus?.modelDirs || [])[0] || 'runtime/whisper/models') + ' (' + (dict.singleModel || micStatus?.singleModel || 'ggml-large-v3-turbo-q5_0.bin') + ')';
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
          const started = await api.dictationStart({ language: 'pt' });
          if (started?.ok && started.id) {
            dictation.hubId = started.id;
            dictation.hubModel = started.model || '';
            dictationLog('parciais ativos | modelo único:', started.model || started.partialModel);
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
      const result = await api.speechTranscribe({ pcm16Base64, sampleRate: audio.sampleRate, language: 'pt' });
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

  // ---------------------------------------------------------------- Autocorreção pt-BR
  // Ao digitar espaço no compositor, a palavra anterior é conferida no dicionário e trocada
  // pela forma correta (mantendo maiúscula/minúscula). Só corrige palavras sem acento ou com
  // erro comum; palavras ambíguas ("esta", "so") ficam de fora para não trocar o que o operador quis.
  const AUTOCORRECT = Object.fromEntries(`
    nao=não entao=então tambem=também voce=você voces=vocês sera=será serao=serão sao=são estao=estão
    ja=já ate=até apos=após porem=porém atraves=através alias=aliás alem=além
    funcao=função funcoes=funções codigo=código codigos=códigos configuracao=configuração configuracoes=configurações
    opcao=opção opcoes=opções versao=versão versoes=versões acao=ação acoes=ações atencao=atenção
    informacao=informação informacoes=informações descricao=descrição descricoes=descrições
    implementacao=implementação implementacoes=implementações aplicacao=aplicação aplicacoes=aplicações
    criacao=criação alteracao=alteração alteracoes=alterações correcao=correção correcoes=correções
    execucao=execução solucao=solução solucoes=soluções integracao=integração verificacao=verificação
    documentacao=documentação atualizacao=atualização atualizacoes=atualizações instalacao=instalação
    seguranca=segurança memoria=memória memorias=memórias historico=histórico usuario=usuário usuarios=usuários
    diretorio=diretório diretorios=diretórios permissao=permissão permissoes=permissões conexao=conexão conexoes=conexões
    regiao=região padrao=padrão padroes=padrões botao=botão botoes=botões icone=ícone icones=ícones
    endereco=endereço enderecos=endereços possivel=possível impossivel=impossível disponivel=disponível responsavel=responsável
    necessario=necessário necessaria=necessária obrigatorio=obrigatório obrigatoria=obrigatória rapido=rápido rapida=rápida
    facil=fácil dificil=difícil util=útil uteis=úteis unico=único unica=única multiplo=múltiplo multiplos=múltiplos
    portugues=português ingles=inglês frances=francês automatico=automático automatica=automática basico=básico basica=básica
    publico=público publica=pública tecnico=técnico tecnica=técnica tecnicos=técnicos tecnicas=técnicas
    pratico=prático pratica=prática logica=lógica logico=lógico metodo=método metodos=métodos numero=número numeros=números
    titulo=título titulos=títulos pagina=página paginas=páginas video=vídeo videos=vídeos
    audio=áudio audios=áudios musica=música musicas=músicas transcricao=transcrição gravacao=gravação gravacoes=gravações
    modulo=módulo modulos=módulos variavel=variável variaveis=variáveis parametro=parâmetro parametros=parâmetros
    notificacao=notificação notificacoes=notificações circulo=círculo angulo=ângulo espaco=espaço espacos=espaços
    conteudo=conteúdo conteudos=conteúdos sincronizacao=sincronização finalizacao=finalização inicializacao=inicialização
    otimizacao=otimização organizacao=organização visualizacao=visualização navegacao=navegação comunicacao=comunicação
    autenticacao=autenticação autorizacao=autorização compilacao=compilação instrucao=instrução instrucoes=instruções
    secao=seção secoes=seções situacao=situação questao=questão questoes=questões condicao=condição condicoes=condições
    ligacao=ligação observacao=observação observacoes=observações excecao=exceção excecoes=exceções direcao=direção
    projecao=projeção selecao=seleção rotacao=rotação manutencao=manutenção manutencoes=manutenções
    progama=programa progrmama=programa arqivo=arquivo arquvio=arquivo intao=então perguta=pergunta
    tbm=também vcs=vocês vc=você pq=porque oq=o que qdo=quando qnd=quando blz=beleza q=que
  `.trim().split(/\s+/).map(pair => pair.split('=')).filter(pair => pair.length === 2 && pair[0] !== pair[1]));

  function editorTextNodes(editor) {
    const nodes = [];
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) nodes.push(node);
    return nodes;
  }

  function rangeAtOffsets(editor, start, end) {
    const range = document.createRange();
    let pos = 0;
    let started = false;
    for (const node of editorTextNodes(editor)) {
      const len = node.nodeValue.length;
      if (!started && start <= pos + len) { range.setStart(node, Math.max(0, start - pos)); started = true; }
      if (started && end <= pos + len) { range.setEnd(node, Math.max(0, end - pos)); return range; }
      pos += len;
    }
    return null;
  }

  function caseWord(typed, fix) {
    if (typed === typed.toUpperCase() && typed !== typed.toLowerCase()) return fix.toUpperCase();
    if (typed[0] === typed[0].toUpperCase()) return fix[0].toUpperCase() + fix.slice(1);
    return fix;
  }

  function autocorrectAtCaret(editor) {
    if (document.documentElement.dataset.archiveAutocorrect === 'off') return false;
    if (editor.querySelector('[data-mention]')) return false;
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount) return false;
    const caret = selection.getRangeAt(0);
    if (!caret.collapsed || !editor.contains(caret.startContainer)) return false;
    const beforeRange = document.createRange();
    beforeRange.selectNodeContents(editor);
    beforeRange.setEnd(caret.startContainer, caret.startOffset);
    const raw = beforeRange.toString();
    const match = raw.match(/(?:^|[\s(]|\u200b)([A-Za-zÀ-ÿ]{1,}) $/);
    if (!match) return false;
    const typed = match[1];
    const fix = AUTOCORRECT[typed.toLowerCase()];
    if (!fix) return false;
    const start = raw.length - 1 - typed.length;
    const range = rangeAtOffsets(editor, start, raw.length);
    if (!range) return false;
    selection.removeAllRanges();
    selection.addRange(range);
    const replacement = caseWord(typed, fix) + ' ';
    let applied = false;
    try { applied = document.execCommand('insertText', false, replacement); } catch { applied = false; }
    if (!applied) return false;
    editor.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: replacement }));
    return true;
  }

  document.addEventListener('input', event => {
    if (event.inputType !== 'insertText' || event.data !== ' ') return;
    const target = event.target;
    if (!(target instanceof Element)) return;
    const editor = target.closest('[data-component="composer-editor"][contenteditable="true"]');
    if (!editor) return;
    try { autocorrectAtCaret(editor); }
    catch (error) { console.warn('[Archive][Autocorreção]', error?.message || String(error)); }
  }, true);

  // ---------------------------------------------------------------- Fila de continuação
  // Prompt pronto que o app envia sozinho quando a IA termina o turno atual. Dispara apenas
  // quando não há geração em andamento (sem botão Parar), o compositor está vazio e a última
  // linha da timeline mudou desde o último envio. Com Auto WARP ligado e limite grátis na
  // tela, o Auto WARP tem prioridade e a fila espera.
  const CONTINUE_KEY = 'archive.continueDraft';
  let continuation = { enabled: false, repeat: false, prompt: '', delayMs: 1500 };
  let continuationBusy = false;
  let continuationLastKey = '';
  let continuationIdleSince = 0;
  const continueLog = (...args) => console.info('[Archive][Continuação]', ...args);

  function composerRunning() {
    return [...document.querySelectorAll('form[data-component="composer"] button[aria-label]')].some(button => {
      const label = (button.getAttribute('aria-label') || '').trim();
      return /^(Parar|Stop|Parar de gerar|Stop generating|Cancelar|Cancel)$/i.test(label) && !button.disabled && button.offsetParent !== null;
    });
  }

  async function loadContinuation() {
    try {
      const saved = await api.continueGet();
      continuation = { ...continuation, ...(saved || {}) };
      if (dashboardEl && dashView === 'tasks') renderDashboard();
    } catch (error) { continueLog('falha ao ler fila:', error?.message || String(error)); }
  }

  async function saveContinuation(next) {
    continuation = { ...continuation, ...next };
    continuation = await api.continueSet(continuation);
    try { localStorage.setItem(CONTINUE_KEY, continuation.prompt || ''); } catch {}
    return continuation;
  }

  async function checkContinuation() {
    if (!continuation.enabled || !continuation.prompt.trim() || continuationBusy) { continuationIdleSince = 0; return; }
    if (autoWarpBusy || dictationActive()) return;
    const editor = composerEditor();
    if (!editor) return;
    const rows = timelineRows();
    const last = rows[rows.length - 1];
    if (!last) return;
    const lastText = String(last.innerText || '').replace(/\s+/g, ' ').trim();
    if (last.getAttribute('data-timeline-row') === 'Error' && AUTO_WARP_LIMIT.test(lastText)) { continuationIdleSince = 0; return; }
    if (composerRunning()) { continuationIdleSince = 0; return; }
    if ((editor.innerText || '').replace(/\u200b/g, '').trim()) { continuationIdleSince = 0; return; }
    const key = last.getAttribute('data-message-id') || (rows.length + ':' + lastText.slice(0, 100));
    if (key === continuationLastKey) { continuationIdleSince = 0; return; }
    if (!continuationIdleSince) { continuationIdleSince = Date.now(); return; }
    if (Date.now() - continuationIdleSince < Math.max(1000, Number(continuation.delayMs) || 1500)) return;
    continuationBusy = true;
    try {
      replace(editor, continuation.prompt);
      editor.dispatchEvent(new Event('input', { bubbles: true }));
      await sleep(220);
      const send = await waitFor(() => {
        const button = sendButton();
        return button && !button.disabled ? button : null;
      }, 4000, 100);
      if (!send) { continueLog('botão Enviar não habilitou; nova tentativa no próximo ciclo'); continuationIdleSince = 0; return; }
      send.click();
      continuationLastKey = key;
      continuationIdleSince = 0;
      logActivity('Fila de continuação: prompt enviado.');
      toast(continuation.repeat ? 'Fila de continuação: prompt enviado (modo repetir).' : 'Fila de continuação: prompt enviado.', 7000);
      if (!continuation.repeat) {
        try { await saveContinuation({ enabled: false }); } catch {}
        if (dashboardEl) renderDashboard();
      }
    } catch (error) {
      continueLog('falha ao enviar continuação:', error?.message || String(error));
      continuationIdleSince = 0;
    } finally {
      continuationBusy = false;
    }
  }

  // ---------------------------------------------------------------- Configurações (hub OLED)
  const HUB_LANGUAGES = ['pt', 'en', 'es'];
  const HUB_LANGUAGE_LABELS = { pt: 'Português', en: 'English', es: 'Español' };
  const HUB_I18N = {
    pt: {
      'nav.overview': 'Geral', 'nav.providers': 'Provedores', 'nav.agents': 'Agentes', 'nav.skills': 'Skills',
      'nav.tasks': 'Tarefas', 'nav.notes': 'Notas', 'nav.activity': 'Atividade', 'nav.appearance': 'Aparência', 'nav.updates': 'Atualizações',
      'hub.aria': 'Configurações do Archive Code', 'hub.subtitle': 'Hub de configurações', 'hub.navAria': 'Seções das configurações',
      'hub.back': 'Voltar ao chat', 'hub.eyebrow': 'Configurações · Archive Code', 'hub.refresh': 'Atualizar', 'hub.close': 'Fechar configurações',
      'hub.updated': 'Configurações atualizadas.', 'hub.language': 'Idioma',
      'ov.progress': 'Progresso', 'ov.step.continue': 'Prompt de continuação definido', 'ov.step.queue': 'Fila de continuação ativa',
      'ov.step.warp': 'Auto WARP ligado', 'ov.step.provider': 'Provedor conectado ou personalizado salvo', 'ov.step.version': 'Versão em dia',
      'ov.agents': 'Agentes por etapa', 'ov.noAgents': 'Nenhum agente encontrado.', 'ov.allAgents': 'Ver todos os agentes →',
      'ov.providers': 'Provedores', 'ov.providersText': '{connected} conectado(s) no serviço · {custom} personalizado(s) salvo(s) · {catalog} APIs grátis no catálogo.',
      'ov.manageProviders': 'Gerenciar provedores →', 'ov.skills': 'Skills',
      'ov.skillsText': '{count} skills nativas carregadas de runtime/defaults/skills e da pasta do usuário.', 'ov.skillsLink': 'Ver skills e abrir a pasta →',
      'ov.queue': 'Fila de continuação', 'ov.active': 'Ativa', 'ov.waiting': 'Em espera',
      'ov.queueEmpty': 'Nenhum prompt pronto. Defina um para a IA continuar sozinha ao terminar.', 'ov.queueLink': 'Configurar fila →',
      'ov.autoWarp': 'Auto WARP', 'ov.on': 'Ligado', 'ov.off': 'Desligado',
      'ov.autoWarpText': 'Troca o IP do WARP e reenvia a continuação quando a mensagem de limite grátis aparece.', 'ov.autoWarpLink': 'Abrir controles →',
      'ov.notes': 'Notas', 'ov.noNotes': 'Sem notas ainda.', 'ov.notesLink': 'Abrir notas →',
      'ov.activity': 'Atividade', 'ov.noSessions': 'Sem conversas recentes.', 'ov.activityLink': 'Ver atividade →',
      'ov.update': 'Atualização', 'ov.newVersion': 'Nova versão', 'ov.auto': 'Automática', 'ov.updateLink': 'Abrir atualizações →',
      'sys.title': 'Sistema', 'sys.version': 'Versão', 'sys.platform': 'Plataforma', 'sys.profile': 'Pasta de configuração',
      'sys.openConfig': 'Abrir pasta de configuração', 'sys.openAgents': 'Abrir pasta dos agentes',
      'sys.opened': 'Pasta aberta: {path}', 'sys.openFail': 'Não foi possível abrir a pasta: {msg}',
      'stage.step': 'Etapa {n}', 'stage.general': 'Geral', 'stage.orchestrator': 'Orquestrador', 'stage.agent': 'Agente',
      'upd.checking': 'Verificando…', 'upd.available': 'Versão {v} disponível', 'upd.downloading': 'Baixando {p}%',
      'upd.verifying': 'Conferindo integridade…', 'upd.installing': 'Instalando…', 'upd.latest': 'Você está na versão mais recente',
      'upd.checkingUpdates': 'Verificando atualizações…', 'upd.failed': 'Falha ao verificar', 'upd.title': 'Atualizações',
      'agents.note': '{count} agentes carregados da instalação e da pasta do usuário; o orquestrador delega cada etapa ao subagente certo.',
      'agents.empty': 'Nenhum agente em runtime/defaults/agents.', 'agents.fallback': 'Agente do Archive Code.',
      'agents.openUser': 'Abrir pasta dos agentes (usuário)', 'agents.openInstall': 'Abrir pasta da instalação', 'agents.openAgent': 'Abrir agente',
      'agents.searchPlaceholder': 'Filtrar por nome, descrição ou etapa…', 'agents.count': '{shown} de {total} agentes',
      'agents.chip.config': 'usuário', 'agents.chip.install': 'instalação', 'agents.noMatch': 'Nenhum agente corresponde ao filtro.',
      'pr.titleForm': 'Adicionar provedor personalizado', 'pr.chipCompat': 'OpenAI compatível',
      'pr.formText': 'Qualquer endpoint compatível com OpenAI. A API key fica em archive-secrets na pasta de configuração, fora do JSON; o serviço local recarrega ao salvar.',
      'pr.name': 'Nome', 'pr.namePlaceholder': 'Meu provedor', 'pr.baseUrl': 'Base URL', 'pr.apiKey': 'API key',
      'pr.keyPlaceholder': 'Cole a API key do provedor (ou deixe vazio em provedores sem chave)',
      'pr.hintModels': 'Consulta o endpoint /models com a Base URL e a chave informadas.', 'pr.detect': 'Detectar modelos',
      'pr.models': 'Modelos (um ID por linha)', 'pr.modelsPlaceholder': 'Detecte os modelos ou informe um ID por linha',
      'pr.save': 'Salvar provedor', 'pr.clear': 'Limpar formulário', 'pr.connected': 'Conectados no serviço',
      'pr.connectedNote': 'Provedores e modelos disponíveis no seletor do compositor. Salvar ou remover um provedor recarrega o serviço local automaticamente.',
      'pr.connectedEmpty': 'O serviço local não informou provedores conectados. Abra o app e conecte um provedor abaixo.',
      'pr.custom': 'Provedores personalizados salvos',
      'pr.customEmpty': 'Nenhum provedor personalizado salvo ainda. Preencha o formulário acima ou clique em "Usar este" em uma API grátis do catálogo.',
      'pr.listError': 'Não foi possível listar os provedores: {msg}', 'pr.catalog': 'APIs grátis na nuvem',
      'pr.catalogText': 'Camada grátis recorrente, créditos iniciais ou endpoint sem chave. Clique em "Usar este" para preencher o formulário acima, crie a chave no link do provedor e detecte os modelos ao vivo em /models.',
      'pr.catalogEmpty': 'Catálogo de APIs grátis indisponível neste momento. Clique em Atualizar no topo do hub.',
      'pr.use': 'Usar este', 'pr.signup': 'Criar chave ↗', 'pr.modelsToggle': 'Ver modelos ({n})', 'pr.remove': 'Remover',
      'pr.removeConfirm': 'Remover o provedor "{name}"? A chave salva em archive-secrets também é apagada.',
      'pr.modelOne': '{n} modelo', 'pr.modelMany': '{n} modelos', 'pr.keySaved': 'chave salva', 'pr.noKey': 'sem chave',
      'pr.missingName': 'Informe um nome para o provedor.', 'pr.missingUrl': 'Informe a Base URL do provedor.',
      'pr.missingUrlDetect': 'Informe a Base URL antes de detectar os modelos.', 'pr.detecting': 'Consultando /models…',
      'pr.detected': '{n} modelo(s) encontrado(s). Revise a lista e clique em Salvar provedor.', 'pr.saving': 'Salvando provedor…',
      'pr.saved': 'Provedor salvo. Os modelos já estão disponíveis no seletor.',
      'pr.savedReload': 'Provedor salvo. Reabra o Archive Code para carregar os modelos.',
      'pr.removed': 'Provedor removido e serviço recarregado.',
      'pr.removedReload': 'Provedor removido. Reabra o Archive Code para atualizar o seletor.',
      'pr.filledNone': 'Provedor sem chave preenchido. Clique em Detectar modelos e depois em Salvar provedor.',
      'pr.filledKey': 'Provedor preenchido. Cole a API key (crie no link "Criar chave" se precisar), ajuste a Base URL se preciso e clique em Detectar modelos.',
      'pr.filledPublic': 'API do OpenCode preenchida com a chave pública "public". Clique em Detectar modelos para listar os modelos; para gerar respostas use sua chave própria do OpenCode.',
      'pr.keyPlaceholderNone': 'Sem chave — deixe vazio para este provedor',
      'pr.keyPlaceholderOptional': 'Chave pública "public" preenchida — troque pela sua se precisar',
      'pr.keyPlaceholderKey': 'Cole a API key do provedor',
      'pr.cloudflareHint': 'Troque {account_id} pelo ID da sua conta Cloudflare, visível no painel do Workers AI.',
      'pr.changedScreen': 'A tela mudou durante a detecção. Abra Provedores e detecte de novo.',
      'badge.sem chave': 'sem chave', 'badge.grátis': 'grátis', 'badge.créditos iniciais': 'créditos iniciais',
      'badge.só :free': 'só :free', 'badge.chave grátis': 'chave grátis', 'badge.chave pública': 'chave pública',
      'sk.title': 'Skills nativas',
      'sk.note': '{count} skills carregadas de runtime/defaults/skills e de ~/.config/archive/skills. Abra a pasta direto no Explorer ou abra o SKILL.md no editor padrão para inspecionar e editar.',
      'sk.openConfig': 'Abrir pasta das skills (usuário)', 'sk.openInstall': 'Abrir pasta da instalação',
      'sk.search': 'Buscar skill', 'sk.searchPlaceholder': 'Filtre por nome, id ou descrição…',
      'sk.count': '{shown} de {total} skills', 'sk.filterNote': '{shown} de {total} skills · filtro: {filter}',
      'sk.more': 'Mostrar mais ({n} restantes)', 'sk.noDescription': 'Sem descrição no frontmatter.',
      'sk.openFile': 'Abrir SKILL.md', 'sk.openFolder': 'Abrir pasta', 'sk.user': 'usuário', 'sk.install': 'instalação',
      'sk.empty': 'Nenhuma skill encontrada nas pastas de skills.', 'sk.noMatch': 'Nenhuma skill corresponde ao filtro.',
      'sk.error': 'Não foi possível ler as skills: {msg}',
      'tk.queue': 'Fila de continuação',
      'tk.queueText': 'Prompt enviado automaticamente quando a IA termina a tarefa atual. Só dispara com o compositor vazio e sem geração em andamento; com Auto WARP ligado e limite grátis na tela, o Auto WARP tem prioridade.',
      'tk.prompt': 'Prompt de continuação', 'tk.promptPlaceholder': 'ex.: Continue de onde parou, conclua a etapa atual e entregue o artefato completo.',
      'tk.enable': 'Ativar fila de continuação', 'tk.repeat': 'Repetir sempre que a IA terminar (até desligar)',
      'tk.delay': 'Atraso após o término (ms)', 'tk.saveQueue': 'Salvar fila', 'tk.queueState': 'Estado: {state}',
      'tk.active': 'ativa', 'tk.waiting': 'em espera', 'tk.needPrompt': 'Escreva o prompt de continuação antes de ativar a fila.',
      'tk.queueSaved': 'Fila de continuação salva e ativa.', 'tk.queueSavedWaiting': 'Fila de continuação salva (em espera).',
      'tk.queueOn': 'Fila de continuação ativada.', 'tk.queueOff': 'Fila de continuação em espera.',
      'tk.autoWarp': 'Auto WARP',
      'tk.autoWarpText': 'Quando a mensagem de limite grátis aparece no chat, fecha o aviso, troca o IP do Cloudflare WARP e envia a continuação, insistindo até conseguir um IP novo.',
      'tk.autoWarpOn': 'Ligar Auto WARP', 'tk.autoWarpOff': 'Desligar Auto WARP', 'tk.now': 'Agora: {state}',
      'tk.ip': 'Troca de IP', 'tk.ipAria': 'Método de troca de IP', 'tk.warpTitle': 'Cloudflare WARP',
      'tk.warpDesc': 'Reconecta e troca o IP; se o IP não mudar, alterna a chave do túnel e endpoints alternativos até conseguir.',
      'tk.customTitle': 'Comando próprio', 'tk.customDesc': 'Roda o comando que você configurar para trocar o IP e confirma o IP novo pela sonda Cloudflare.',
      'tk.ipCommand': 'Comando para trocar o IP', 'tk.ipCommandPlaceholder': 'ex.: "C:\\Tools\\meu-rotador.exe" --next',
      'tk.ipRestore': 'Comando para restaurar a internet normal (opcional)',
      'tk.ipRestorePlaceholder': 'executado depois da troca e ao clicar em Internet normal',
      'tk.saveIp': 'Salvar troca de IP', 'tk.rotateNow': 'Trocar IP agora', 'tk.useSystem': 'Usar internet normal',
      'tk.fillIp': 'Preencha o comando de troca de IP ou escolha Cloudflare WARP.', 'tk.ipSaved': 'Troca de IP salva.',
      'tk.speech': 'Ditado por voz', 'tk.speechChecking': 'Verificando o motor do ditado…',
      'tk.speechNote': 'Um único modelo para parciais e final: ggml-large-v3-turbo-q5_0.bin. Não há escolha de modelo: o ditado usa sempre o turbo.',
      'tk.speechUnavailable': 'Ditado indisponível: {what}. Rode tools/whisper-setup.js.',
      'tk.speechMissingExe': 'whisper-cli ausente', 'tk.speechMissingModel': 'modelo do Whisper ausente',
      'tk.speechReady': 'Pronto. Modelo único: {model} (parciais e final).', 'tk.speechError': 'Não foi possível ler o ditado: {msg}',
      'nt.title': 'Notas', 'nt.placeholder': 'Escreva uma nota e pressione Enter…', 'nt.add': 'Adicionar',
      'nt.empty': 'Sem notas ainda. Use o campo acima para anotar ideias, tarefas e lembretes.',
      'nt.complete': 'Concluir nota', 'nt.reopen': 'Marcar como pendente', 'nt.delete': 'Excluir nota', 'nt.added': 'Nota adicionada.',
      'ac.title': 'Conversas recentes', 'ac.events': 'Eventos do app', 'ac.empty': 'Sem conversas recentes.',
      'ac.eventsEmpty': 'Os eventos desta sessão (fila, atualização, autocorreção) aparecem aqui.',
      'ap.bg': 'Plano de fundo', 'ap.bgCustom': 'URL da imagem (custom)', 'ap.showBg': 'Mostrar plano de fundo', 'ap.opacity': 'Opacidade',
      'ap.behavior': 'Comportamento', 'ap.autocorrect': 'Autocorreção em português ao digitar espaço',
      'ap.dashboardDefault': 'Abrir as Configurações ao iniciar o app', 'ap.save': 'Salvar aparência',
      'ap.languageTitle': 'Idioma do hub', 'ap.languageText': 'Muda o idioma das Configurações na hora, sem reiniciar o app.',
      'ap.saved': 'Aparência salva.', 'ap.langSaved': 'Idioma alterado.',
      'bg.tropa': 'Tropa', 'bg.aurora': 'Aurora', 'bg.nebula': 'Nébula', 'bg.grid': 'Grade', 'bg.mono': 'Preto puro', 'bg.custom': 'Personalizado',
      'up.title': 'Atualizações', 'up.available': 'Disponível', 'up.uptodate': 'Em dia', 'up.installed': 'Versão instalada:',
      'up.latest': 'Última publicada:', 'up.check': 'Verificar agora', 'up.checking': 'Verificando…', 'up.install': 'Baixar e instalar {v}',
      'up.installing': 'Iniciando download…',
      'up.note': 'O app confere o GitHub a cada 6 horas e instala sozinho quando há versão nova: baixa ArchiveCode-Setup.exe, confere o SHA-256 publicado e roda o instalador em silêncio.',
      'opened.folder': 'Pasta aberta: {path}', 'opened.fail': 'Não foi possível abrir a pasta: {msg}',
      'opened.skillFile': 'SKILL.md aberto: {path}', 'opened.agentFile': 'Agente aberto: {path}',
      'opened.fileFail': 'Não foi possível abrir o arquivo: {msg}',
      'tk.rotating': 'Trocando o IP…', 'tk.ipRotated': 'IP trocado: {path}', 'tk.warpReconnected': 'WARP reconectado · IP atual: {ip}',
      'tk.ipNoConfirm': 'A troca de IP não confirmou o novo endereço.', 'tk.rotateLog': 'Troca de IP manual: {msg}',
      'tk.failStatus': 'Falha: {msg}', 'tk.systemOn': 'Internet normal ativada. WARP desconectado.', 'tk.systemLog': 'Internet normal ativada.',
      'upd.checkLog': 'Verificação de atualização manual: {msg}.', 'upd.installLog': 'Instalação de atualização solicitada.',
      'pr.savedLog': 'Provedor personalizado salvo: {name} ({models} modelos).', 'pr.removedLog': 'Provedor removido: {name}.',
      'sk.folderLog': 'Pasta de skills aberta: {path}.', 'sk.skillFolderLog': 'Pasta da skill aberta: {path}.', 'sk.fileLog': 'SKILL.md aberto: {id}.',
      'agents.folderLog': 'Pasta dos agentes aberta: {path}.', 'agents.agentFileLog': 'Agente aberto: {id}.',
      'err.generic': 'Falha inesperada.'
    },
    en: {
      'nav.overview': 'General', 'nav.providers': 'Providers', 'nav.agents': 'Agents', 'nav.skills': 'Skills',
      'nav.tasks': 'Tasks', 'nav.notes': 'Notes', 'nav.activity': 'Activity', 'nav.appearance': 'Appearance', 'nav.updates': 'Updates',
      'hub.aria': 'Archive Code settings', 'hub.subtitle': 'Settings hub', 'hub.navAria': 'Settings sections',
      'hub.back': 'Back to chat', 'hub.eyebrow': 'Settings · Archive Code', 'hub.refresh': 'Refresh', 'hub.close': 'Close settings',
      'hub.updated': 'Settings refreshed.', 'hub.language': 'Language',
      'ov.progress': 'Progress', 'ov.step.continue': 'Continuation prompt set', 'ov.step.queue': 'Continuation queue active',
      'ov.step.warp': 'Auto WARP on', 'ov.step.provider': 'Provider connected or custom provider saved', 'ov.step.version': 'Up to date',
      'ov.agents': 'Stage agents', 'ov.noAgents': 'No agents found.', 'ov.allAgents': 'See all agents →',
      'ov.providers': 'Providers', 'ov.providersText': '{connected} connected in the service · {custom} custom saved · {catalog} free APIs in the catalog.',
      'ov.manageProviders': 'Manage providers →', 'ov.skills': 'Skills',
      'ov.skillsText': '{count} native skills loaded from runtime/defaults/skills and the user folder.', 'ov.skillsLink': 'View skills and open the folder →',
      'ov.queue': 'Continuation queue', 'ov.active': 'Active', 'ov.waiting': 'Waiting',
      'ov.queueEmpty': 'No prompt ready. Set one so the AI continues on its own when it finishes.', 'ov.queueLink': 'Configure queue →',
      'ov.autoWarp': 'Auto WARP', 'ov.on': 'On', 'ov.off': 'Off',
      'ov.autoWarpText': 'Rotates the WARP IP and resends the continuation when the free limit message appears.', 'ov.autoWarpLink': 'Open controls →',
      'ov.notes': 'Notes', 'ov.noNotes': 'No notes yet.', 'ov.notesLink': 'Open notes →',
      'ov.activity': 'Activity', 'ov.noSessions': 'No recent chats.', 'ov.activityLink': 'View activity →',
      'ov.update': 'Update', 'ov.newVersion': 'New version', 'ov.auto': 'Automatic', 'ov.updateLink': 'Open updates →',
      'sys.title': 'System', 'sys.version': 'Version', 'sys.platform': 'Platform', 'sys.profile': 'Config folder',
      'sys.openConfig': 'Open config folder', 'sys.openAgents': 'Open agents folder',
      'sys.opened': 'Folder opened: {path}', 'sys.openFail': 'Could not open the folder: {msg}',
      'stage.step': 'Stage {n}', 'stage.general': 'General', 'stage.orchestrator': 'Orchestrator', 'stage.agent': 'Agent',
      'upd.checking': 'Checking…', 'upd.available': 'Version {v} available', 'upd.downloading': 'Downloading {p}%',
      'upd.verifying': 'Verifying integrity…', 'upd.installing': 'Installing…', 'upd.latest': 'You are on the latest version',
      'upd.checkingUpdates': 'Checking for updates…', 'upd.failed': 'Failed to check', 'upd.title': 'Updates',
      'agents.note': '{count} agents loaded from the installation and the user folder; the orchestrator delegates each stage to the right subagent.',
      'agents.empty': 'No agents in runtime/defaults/agents.', 'agents.fallback': 'Archive Code agent.',
      'agents.openUser': 'Open agents folder (user)', 'agents.openInstall': 'Open install folder', 'agents.openAgent': 'Open agent',
      'agents.searchPlaceholder': 'Filter by name, description or stage…', 'agents.count': '{shown} of {total} agents',
      'agents.chip.config': 'user', 'agents.chip.install': 'install', 'agents.noMatch': 'No agent matches the filter.',
      'pr.titleForm': 'Add custom provider', 'pr.chipCompat': 'OpenAI compatible',
      'pr.formText': 'Any OpenAI-compatible endpoint. The API key stays in archive-secrets inside the config folder, outside the JSON; the local service reloads on save.',
      'pr.name': 'Name', 'pr.namePlaceholder': 'My provider', 'pr.baseUrl': 'Base URL', 'pr.apiKey': 'API key',
      'pr.keyPlaceholder': 'Paste the provider API key (or leave empty for keyless providers)',
      'pr.hintModels': 'Queries the /models endpoint with the given Base URL and key.', 'pr.detect': 'Detect models',
      'pr.models': 'Models (one ID per line)', 'pr.modelsPlaceholder': 'Detect models or enter one ID per line',
      'pr.save': 'Save provider', 'pr.clear': 'Clear form', 'pr.connected': 'Connected in the service',
      'pr.connectedNote': 'Providers and models available in the composer selector. Saving or removing a provider reloads the local service automatically.',
      'pr.connectedEmpty': 'The local service did not report connected providers. Open the app and connect one below.',
      'pr.custom': 'Saved custom providers',
      'pr.customEmpty': 'No custom provider saved yet. Fill in the form above or click "Use this" on a free API from the catalog.',
      'pr.listError': 'Could not list providers: {msg}', 'pr.catalog': 'Free cloud APIs',
      'pr.catalogText': 'Recurring free tier, starter credits or keyless endpoint. Click "Use this" to fill the form above, create the key at the provider link and detect models live from /models.',
      'pr.catalogEmpty': 'Free API catalog unavailable right now. Click Refresh at the top of the hub.',
      'pr.use': 'Use this', 'pr.signup': 'Create key ↗', 'pr.modelsToggle': 'View models ({n})', 'pr.remove': 'Remove',
      'pr.removeConfirm': 'Remove provider "{name}"? The saved key in archive-secrets is also deleted.',
      'pr.modelOne': '{n} model', 'pr.modelMany': '{n} models', 'pr.keySaved': 'key saved', 'pr.noKey': 'no key',
      'pr.missingName': 'Enter a provider name.', 'pr.missingUrl': 'Enter the provider Base URL.',
      'pr.missingUrlDetect': 'Enter the Base URL before detecting models.', 'pr.detecting': 'Querying /models…',
      'pr.detected': '{n} model(s) found. Review the list and click Save provider.', 'pr.saving': 'Saving provider…',
      'pr.saved': 'Provider saved. The models are now available in the selector.',
      'pr.savedReload': 'Provider saved. Reopen Archive Code to load the models.',
      'pr.removed': 'Provider removed and service reloaded.',
      'pr.removedReload': 'Provider removed. Reopen Archive Code to refresh the selector.',
      'pr.filledNone': 'Keyless provider filled in. Click Detect models, then Save provider.',
      'pr.filledKey': 'Provider filled in. Paste the API key (create one at the "Create key" link if needed), adjust the Base URL if necessary and click Detect models.',
      'pr.filledPublic': 'OpenCode API filled in with the public key "public". Click Detect models to list the models; to generate answers use your own OpenCode key.',
      'pr.keyPlaceholderNone': 'No key — leave empty for this provider',
      'pr.keyPlaceholderOptional': 'Public key "public" filled in — replace with yours if needed',
      'pr.keyPlaceholderKey': 'Paste the provider API key',
      'pr.cloudflareHint': 'Replace {account_id} with your Cloudflare account ID from the Workers AI dashboard.',
      'pr.changedScreen': 'The screen changed during detection. Open Providers and detect again.',
      'badge.sem chave': 'no key', 'badge.grátis': 'free', 'badge.créditos iniciais': 'starter credits',
      'badge.só :free': ':free only', 'badge.chave grátis': 'free key', 'badge.chave pública': 'public key',
      'sk.title': 'Native skills',
      'sk.note': '{count} skills loaded from runtime/defaults/skills and ~/.config/archive/skills. Open the folder in Explorer or open SKILL.md in the default editor to inspect and edit.',
      'sk.openConfig': 'Open skills folder (user)', 'sk.openInstall': 'Open install folder',
      'sk.search': 'Search skills', 'sk.searchPlaceholder': 'Filter by name, id or description…',
      'sk.count': '{shown} of {total} skills', 'sk.filterNote': '{shown} of {total} skills · filter: {filter}',
      'sk.more': 'Show more ({n} remaining)', 'sk.noDescription': 'No description in frontmatter.',
      'sk.openFile': 'Open SKILL.md', 'sk.openFolder': 'Open folder', 'sk.user': 'user', 'sk.install': 'install',
      'sk.empty': 'No skills found in the skills folders.', 'sk.noMatch': 'No skill matches the filter.',
      'sk.error': 'Could not read skills: {msg}',
      'tk.queue': 'Continuation queue',
      'tk.queueText': 'Prompt sent automatically when the AI finishes the current task. It only fires with an empty composer and no generation in progress; with Auto WARP on and the free limit on screen, Auto WARP takes priority.',
      'tk.prompt': 'Continuation prompt', 'tk.promptPlaceholder': 'e.g.: Continue from where you stopped, finish the current stage and deliver the complete artifact.',
      'tk.enable': 'Enable continuation queue', 'tk.repeat': 'Repeat every time the AI finishes (until turned off)',
      'tk.delay': 'Delay after completion (ms)', 'tk.saveQueue': 'Save queue', 'tk.queueState': 'State: {state}',
      'tk.active': 'active', 'tk.waiting': 'waiting', 'tk.needPrompt': 'Write the continuation prompt before enabling the queue.',
      'tk.queueSaved': 'Continuation queue saved and active.', 'tk.queueSavedWaiting': 'Continuation queue saved (waiting).',
      'tk.queueOn': 'Continuation queue enabled.', 'tk.queueOff': 'Continuation queue waiting.',
      'tk.autoWarp': 'Auto WARP',
      'tk.autoWarpText': 'When the free limit message appears in the chat, closes the notice, rotates the Cloudflare WARP IP and sends the continuation, insisting until it gets a new IP.',
      'tk.autoWarpOn': 'Turn Auto WARP on', 'tk.autoWarpOff': 'Turn Auto WARP off', 'tk.now': 'Now: {state}',
      'tk.ip': 'IP rotation', 'tk.ipAria': 'IP rotation method', 'tk.warpTitle': 'Cloudflare WARP',
      'tk.warpDesc': 'Reconnects and rotates the IP; if the IP does not change, cycles the tunnel key and alternate endpoints until it does.',
      'tk.customTitle': 'Custom command', 'tk.customDesc': 'Runs the command you configure to rotate the IP and confirms the new IP through the Cloudflare probe.',
      'tk.ipCommand': 'Command to rotate the IP', 'tk.ipCommandPlaceholder': 'e.g.: "C:\\Tools\\my-rotator.exe" --next',
      'tk.ipRestore': 'Command to restore normal internet (optional)',
      'tk.ipRestorePlaceholder': 'run after the rotation and when clicking Normal internet',
      'tk.saveIp': 'Save IP rotation', 'tk.rotateNow': 'Rotate IP now', 'tk.useSystem': 'Use normal internet',
      'tk.fillIp': 'Fill in the IP rotation command or choose Cloudflare WARP.', 'tk.ipSaved': 'IP rotation saved.',
      'tk.speech': 'Voice dictation', 'tk.speechChecking': 'Checking the dictation engine…',
      'tk.speechNote': 'One single model for partials and final: ggml-large-v3-turbo-q5_0.bin. There is no model choice: dictation always uses turbo.',
      'tk.speechUnavailable': 'Dictation unavailable: {what}. Run tools/whisper-setup.js.',
      'tk.speechMissingExe': 'whisper-cli missing', 'tk.speechMissingModel': 'Whisper model missing',
      'tk.speechReady': 'Ready. Single model: {model} (partials and final).', 'tk.speechError': 'Could not read dictation: {msg}',
      'nt.title': 'Notes', 'nt.placeholder': 'Write a note and press Enter…', 'nt.add': 'Add',
      'nt.empty': 'No notes yet. Use the field above to jot down ideas, tasks and reminders.',
      'nt.complete': 'Complete note', 'nt.reopen': 'Mark as pending', 'nt.delete': 'Delete note', 'nt.added': 'Note added.',
      'ac.title': 'Recent chats', 'ac.events': 'App events', 'ac.empty': 'No recent chats.',
      'ac.eventsEmpty': 'This session\'s events (queue, update, autocorrect) appear here.',
      'ap.bg': 'Background', 'ap.bgCustom': 'Image URL (custom)', 'ap.showBg': 'Show background', 'ap.opacity': 'Opacity',
      'ap.behavior': 'Behavior', 'ap.autocorrect': 'Portuguese autocorrect on space',
      'ap.dashboardDefault': 'Open Settings when the app starts', 'ap.save': 'Save appearance',
      'ap.languageTitle': 'Hub language', 'ap.languageText': 'Changes the Settings language right away, without restarting the app.',
      'ap.saved': 'Appearance saved.', 'ap.langSaved': 'Language changed.',
      'bg.tropa': 'Tropa', 'bg.aurora': 'Aurora', 'bg.nebula': 'Nebula', 'bg.grid': 'Grid', 'bg.mono': 'Pure black', 'bg.custom': 'Custom',
      'up.title': 'Updates', 'up.available': 'Available', 'up.uptodate': 'Up to date', 'up.installed': 'Installed version:',
      'up.latest': 'Latest published:', 'up.check': 'Check now', 'up.checking': 'Checking…', 'up.install': 'Download and install {v}',
      'up.installing': 'Starting download…',
      'up.note': 'The app checks GitHub every 6 hours and installs by itself when there is a new version: downloads ArchiveCode-Setup.exe, checks the published SHA-256 and runs the installer silently.',
      'opened.folder': 'Folder opened: {path}', 'opened.fail': 'Could not open the folder: {msg}',
      'opened.skillFile': 'SKILL.md opened: {path}', 'opened.agentFile': 'Agent opened: {path}',
      'opened.fileFail': 'Could not open the file: {msg}',
      'tk.rotating': 'Rotating the IP…', 'tk.ipRotated': 'IP rotated: {path}', 'tk.warpReconnected': 'WARP reconnected · current IP: {ip}',
      'tk.ipNoConfirm': 'The IP rotation did not confirm the new address.', 'tk.rotateLog': 'Manual IP rotation: {msg}',
      'tk.failStatus': 'Failure: {msg}', 'tk.systemOn': 'Normal internet enabled. WARP disconnected.', 'tk.systemLog': 'Normal internet enabled.',
      'upd.checkLog': 'Manual update check: {msg}.', 'upd.installLog': 'Update installation requested.',
      'pr.savedLog': 'Custom provider saved: {name} ({models} models).', 'pr.removedLog': 'Provider removed: {name}.',
      'sk.folderLog': 'Skills folder opened: {path}.', 'sk.skillFolderLog': 'Skill folder opened: {path}.', 'sk.fileLog': 'SKILL.md opened: {id}.',
      'agents.folderLog': 'Agents folder opened: {path}.', 'agents.agentFileLog': 'Agent opened: {id}.',
      'err.generic': 'Unexpected failure.'
    },
    es: {
      'nav.overview': 'General', 'nav.providers': 'Proveedores', 'nav.agents': 'Agentes', 'nav.skills': 'Skills',
      'nav.tasks': 'Tareas', 'nav.notes': 'Notas', 'nav.activity': 'Actividad', 'nav.appearance': 'Apariencia', 'nav.updates': 'Actualizaciones',
      'hub.aria': 'Configuración de Archive Code', 'hub.subtitle': 'Centro de configuración', 'hub.navAria': 'Secciones de configuración',
      'hub.back': 'Volver al chat', 'hub.eyebrow': 'Configuración · Archive Code', 'hub.refresh': 'Actualizar', 'hub.close': 'Cerrar configuración',
      'hub.updated': 'Configuración actualizada.', 'hub.language': 'Idioma',
      'ov.progress': 'Progreso', 'ov.step.continue': 'Prompt de continuación definido', 'ov.step.queue': 'Cola de continuación activa',
      'ov.step.warp': 'Auto WARP activado', 'ov.step.provider': 'Proveedor conectado o personalizado guardado', 'ov.step.version': 'Versión al día',
      'ov.agents': 'Agentes por etapa', 'ov.noAgents': 'Ningún agente encontrado.', 'ov.allAgents': 'Ver todos los agentes →',
      'ov.providers': 'Proveedores', 'ov.providersText': '{connected} conectado(s) en el servicio · {custom} personalizado(s) guardado(s) · {catalog} APIs gratuitas en el catálogo.',
      'ov.manageProviders': 'Gestionar proveedores →', 'ov.skills': 'Skills',
      'ov.skillsText': '{count} skills nativas cargadas de runtime/defaults/skills y de la carpeta del usuario.', 'ov.skillsLink': 'Ver skills y abrir la carpeta →',
      'ov.queue': 'Cola de continuación', 'ov.active': 'Activa', 'ov.waiting': 'En espera',
      'ov.queueEmpty': 'Ningún prompt listo. Define uno para que la IA continúe sola al terminar.', 'ov.queueLink': 'Configurar cola →',
      'ov.autoWarp': 'Auto WARP', 'ov.on': 'Activado', 'ov.off': 'Desactivado',
      'ov.autoWarpText': 'Cambia la IP de WARP y reenvía la continuación cuando aparece el mensaje de límite gratuito.', 'ov.autoWarpLink': 'Abrir controles →',
      'ov.notes': 'Notas', 'ov.noNotes': 'Sin notas todavía.', 'ov.notesLink': 'Abrir notas →',
      'ov.activity': 'Actividad', 'ov.noSessions': 'Sin conversaciones recientes.', 'ov.activityLink': 'Ver actividad →',
      'ov.update': 'Actualización', 'ov.newVersion': 'Nueva versión', 'ov.auto': 'Automática', 'ov.updateLink': 'Abrir actualizaciones →',
      'sys.title': 'Sistema', 'sys.version': 'Versión', 'sys.platform': 'Plataforma', 'sys.profile': 'Carpeta de configuración',
      'sys.openConfig': 'Abrir carpeta de configuración', 'sys.openAgents': 'Abrir carpeta de agentes',
      'sys.opened': 'Carpeta abierta: {path}', 'sys.openFail': 'No se pudo abrir la carpeta: {msg}',
      'stage.step': 'Etapa {n}', 'stage.general': 'General', 'stage.orchestrator': 'Orquestador', 'stage.agent': 'Agente',
      'upd.checking': 'Verificando…', 'upd.available': 'Versión {v} disponible', 'upd.downloading': 'Descargando {p}%',
      'upd.verifying': 'Comprobando integridad…', 'upd.installing': 'Instalando…', 'upd.latest': 'Estás en la versión más reciente',
      'upd.checkingUpdates': 'Buscando actualizaciones…', 'upd.failed': 'Error al verificar', 'upd.title': 'Actualizaciones',
      'agents.note': '{count} agentes cargados de la instalación y de la carpeta del usuario; el orquestador delega cada etapa al subagente correcto.',
      'agents.empty': 'Ningún agente en runtime/defaults/agents.', 'agents.fallback': 'Agente de Archive Code.',
      'agents.openUser': 'Abrir carpeta de agentes (usuario)', 'agents.openInstall': 'Abrir carpeta de instalación', 'agents.openAgent': 'Abrir agente',
      'agents.searchPlaceholder': 'Filtrar por nombre, descripción o etapa…', 'agents.count': '{shown} de {total} agentes',
      'agents.chip.config': 'usuario', 'agents.chip.install': 'instalación', 'agents.noMatch': 'Ningún agente coincide con el filtro.',
      'pr.titleForm': 'Añadir proveedor personalizado', 'pr.chipCompat': 'Compatible con OpenAI',
      'pr.formText': 'Cualquier endpoint compatible con OpenAI. La API key queda en archive-secrets dentro de la carpeta de configuración, fuera del JSON; el servicio local recarga al guardar.',
      'pr.name': 'Nombre', 'pr.namePlaceholder': 'Mi proveedor', 'pr.baseUrl': 'Base URL', 'pr.apiKey': 'API key',
      'pr.keyPlaceholder': 'Pega la API key del proveedor (o déjala vacía en proveedores sin clave)',
      'pr.hintModels': 'Consulta el endpoint /models con la Base URL y la clave indicadas.', 'pr.detect': 'Detectar modelos',
      'pr.models': 'Modelos (un ID por línea)', 'pr.modelsPlaceholder': 'Detecta los modelos o escribe un ID por línea',
      'pr.save': 'Guardar proveedor', 'pr.clear': 'Limpiar formulario', 'pr.connected': 'Conectados en el servicio',
      'pr.connectedNote': 'Proveedores y modelos disponibles en el selector del compositor. Guardar o quitar un proveedor recarga el servicio local automáticamente.',
      'pr.connectedEmpty': 'El servicio local no informó proveedores conectados. Abre la app y conecta uno abajo.',
      'pr.custom': 'Proveedores personalizados guardados',
      'pr.customEmpty': 'Ningún proveedor personalizado guardado todavía. Rellena el formulario de arriba o pulsa "Usar este" en una API gratuita del catálogo.',
      'pr.listError': 'No se pudieron listar los proveedores: {msg}', 'pr.catalog': 'APIs gratuitas en la nube',
      'pr.catalogText': 'Capa gratuita recurrente, créditos iniciales o endpoint sin clave. Pulsa "Usar este" para rellenar el formulario de arriba, crea la clave en el enlace del proveedor y detecta los modelos en vivo en /models.',
      'pr.catalogEmpty': 'Catálogo de APIs gratuitas no disponible en este momento. Pulsa Actualizar arriba del hub.',
      'pr.use': 'Usar este', 'pr.signup': 'Crear clave ↗', 'pr.modelsToggle': 'Ver modelos ({n})', 'pr.remove': 'Quitar',
      'pr.removeConfirm': '¿Quitar el proveedor "{name}"? La clave guardada en archive-secrets también se borra.',
      'pr.modelOne': '{n} modelo', 'pr.modelMany': '{n} modelos', 'pr.keySaved': 'clave guardada', 'pr.noKey': 'sin clave',
      'pr.missingName': 'Indica un nombre para el proveedor.', 'pr.missingUrl': 'Indica la Base URL del proveedor.',
      'pr.missingUrlDetect': 'Indica la Base URL antes de detectar los modelos.', 'pr.detecting': 'Consultando /models…',
      'pr.detected': '{n} modelo(s) encontrado(s). Revisa la lista y pulsa Guardar proveedor.', 'pr.saving': 'Guardando proveedor…',
      'pr.saved': 'Proveedor guardado. Los modelos ya están disponibles en el selector.',
      'pr.savedReload': 'Proveedor guardado. Reabre Archive Code para cargar los modelos.',
      'pr.removed': 'Proveedor quitado y servicio recargado.',
      'pr.removedReload': 'Proveedor quitado. Reabre Archive Code para actualizar el selector.',
      'pr.filledNone': 'Proveedor sin clave rellenado. Pulsa Detectar modelos y luego Guardar proveedor.',
      'pr.filledKey': 'Proveedor rellenado. Pega la API key (créala en el enlace "Crear clave" si hace falta), ajusta la Base URL si es necesario y pulsa Detectar modelos.',
      'pr.filledPublic': 'API de OpenCode rellenada con la clave pública "public". Pulsa Detectar modelos para listar los modelos; para generar respuestas usa tu clave propia de OpenCode.',
      'pr.keyPlaceholderNone': 'Sin clave — déjalo vacío para este proveedor',
      'pr.keyPlaceholderOptional': 'Clave pública "public" rellenada — cámbiala por la tuya si hace falta',
      'pr.keyPlaceholderKey': 'Pega la API key del proveedor',
      'pr.cloudflareHint': 'Cambia {account_id} por el ID de tu cuenta Cloudflare, visible en el panel de Workers AI.',
      'pr.changedScreen': 'La pantalla cambió durante la detección. Abre Proveedores y detecta de nuevo.',
      'badge.sem chave': 'sin clave', 'badge.grátis': 'gratis', 'badge.créditos iniciais': 'créditos iniciales',
      'badge.só :free': 'solo :free', 'badge.chave grátis': 'clave gratuita', 'badge.chave pública': 'clave pública',
      'sk.title': 'Skills nativas',
      'sk.note': '{count} skills cargadas de runtime/defaults/skills y de ~/.config/archive/skills. Abre la carpeta en el Explorador o abre SKILL.md en el editor predeterminado para inspeccionar y editar.',
      'sk.openConfig': 'Abrir carpeta de skills (usuario)', 'sk.openInstall': 'Abrir carpeta de instalación',
      'sk.search': 'Buscar skill', 'sk.searchPlaceholder': 'Filtra por nombre, id o descripción…',
      'sk.count': '{shown} de {total} skills', 'sk.filterNote': '{shown} de {total} skills · filtro: {filter}',
      'sk.more': 'Mostrar más ({n} restantes)', 'sk.noDescription': 'Sin descripción en el frontmatter.',
      'sk.openFile': 'Abrir SKILL.md', 'sk.openFolder': 'Abrir carpeta', 'sk.user': 'usuario', 'sk.install': 'instalación',
      'sk.empty': 'Ninguna skill encontrada en las carpetas de skills.', 'sk.noMatch': 'Ninguna skill coincide con el filtro.',
      'sk.error': 'No se pudieron leer las skills: {msg}',
      'tk.queue': 'Cola de continuación',
      'tk.queueText': 'Prompt enviado automáticamente cuando la IA termina la tarea actual. Solo se dispara con el compositor vacío y sin generación en curso; con Auto WARP activado y límite gratuito en pantalla, Auto WARP tiene prioridad.',
      'tk.prompt': 'Prompt de continuación', 'tk.promptPlaceholder': 'p. ej.: Continúa donde lo dejaste, completa la etapa actual y entrega el artefacto completo.',
      'tk.enable': 'Activar cola de continuación', 'tk.repeat': 'Repetir siempre que la IA termine (hasta apagar)',
      'tk.delay': 'Retraso tras el término (ms)', 'tk.saveQueue': 'Guardar cola', 'tk.queueState': 'Estado: {state}',
      'tk.active': 'activa', 'tk.waiting': 'en espera', 'tk.needPrompt': 'Escribe el prompt de continuación antes de activar la cola.',
      'tk.queueSaved': 'Cola de continuación guardada y activa.', 'tk.queueSavedWaiting': 'Cola de continuación guardada (en espera).',
      'tk.queueOn': 'Cola de continuación activada.', 'tk.queueOff': 'Cola de continuación en espera.',
      'tk.autoWarp': 'Auto WARP',
      'tk.autoWarpText': 'Cuando aparece el mensaje de límite gratuito en el chat, cierra el aviso, cambia la IP de Cloudflare WARP y envía la continuación, insistiendo hasta conseguir una IP nueva.',
      'tk.autoWarpOn': 'Activar Auto WARP', 'tk.autoWarpOff': 'Desactivar Auto WARP', 'tk.now': 'Ahora: {state}',
      'tk.ip': 'Cambio de IP', 'tk.ipAria': 'Método de cambio de IP', 'tk.warpTitle': 'Cloudflare WARP',
      'tk.warpDesc': 'Reconecta y cambia la IP; si la IP no cambia, alterna la clave del túnel y endpoints alternativos hasta conseguirlo.',
      'tk.customTitle': 'Comando propio', 'tk.customDesc': 'Ejecuta el comando que configures para cambiar la IP y confirma la IP nueva con la sonda de Cloudflare.',
      'tk.ipCommand': 'Comando para cambiar la IP', 'tk.ipCommandPlaceholder': 'p. ej.: "C:\\Tools\\mi-rotador.exe" --next',
      'tk.ipRestore': 'Comando para restaurar la internet normal (opcional)',
      'tk.ipRestorePlaceholder': 'se ejecuta tras el cambio y al pulsar Internet normal',
      'tk.saveIp': 'Guardar cambio de IP', 'tk.rotateNow': 'Cambiar IP ahora', 'tk.useSystem': 'Usar internet normal',
      'tk.fillIp': 'Rellena el comando de cambio de IP o elige Cloudflare WARP.', 'tk.ipSaved': 'Cambio de IP guardado.',
      'tk.speech': 'Dictado por voz', 'tk.speechChecking': 'Verificando el motor de dictado…',
      'tk.speechNote': 'Un único modelo para parciales y final: ggml-large-v3-turbo-q5_0.bin. No hay elección de modelo: el dictado usa siempre el turbo.',
      'tk.speechUnavailable': 'Dictado no disponible: {what}. Ejecuta tools/whisper-setup.js.',
      'tk.speechMissingExe': 'whisper-cli ausente', 'tk.speechMissingModel': 'modelo de Whisper ausente',
      'tk.speechReady': 'Listo. Modelo único: {model} (parciales y final).', 'tk.speechError': 'No se pudo leer el dictado: {msg}',
      'nt.title': 'Notas', 'nt.placeholder': 'Escribe una nota y pulsa Enter…', 'nt.add': 'Añadir',
      'nt.empty': 'Sin notas todavía. Usa el campo de arriba para anotar ideas, tareas y recordatorios.',
      'nt.complete': 'Completar nota', 'nt.reopen': 'Marcar como pendiente', 'nt.delete': 'Eliminar nota', 'nt.added': 'Nota añadida.',
      'ac.title': 'Conversaciones recientes', 'ac.events': 'Eventos de la app', 'ac.empty': 'Sin conversaciones recientes.',
      'ac.eventsEmpty': 'Los eventos de esta sesión (cola, actualización, autocorrección) aparecen aquí.',
      'ap.bg': 'Fondo', 'ap.bgCustom': 'URL de la imagen (personalizado)', 'ap.showBg': 'Mostrar fondo', 'ap.opacity': 'Opacidad',
      'ap.behavior': 'Comportamiento', 'ap.autocorrect': 'Autocorrección en portugués al pulsar espacio',
      'ap.dashboardDefault': 'Abrir la Configuración al iniciar la app', 'ap.save': 'Guardar apariencia',
      'ap.languageTitle': 'Idioma del hub', 'ap.languageText': 'Cambia el idioma de la Configuración al instante, sin reiniciar la app.',
      'ap.saved': 'Apariencia guardada.', 'ap.langSaved': 'Idioma cambiado.',
      'bg.tropa': 'Tropa', 'bg.aurora': 'Aurora', 'bg.nebula': 'Nebulosa', 'bg.grid': 'Cuadrícula', 'bg.mono': 'Negro puro', 'bg.custom': 'Personalizado',
      'up.title': 'Actualizaciones', 'up.available': 'Disponible', 'up.uptodate': 'Al día', 'up.installed': 'Versión instalada:',
      'up.latest': 'Última publicada:', 'up.check': 'Verificar ahora', 'up.checking': 'Verificando…', 'up.install': 'Descargar e instalar {v}',
      'up.installing': 'Iniciando descarga…',
      'up.note': 'La app consulta GitHub cada 6 horas e instala sola cuando hay versión nueva: descarga ArchiveCode-Setup.exe, comprueba el SHA-256 publicado y ejecuta el instalador en silencio.',
      'opened.folder': 'Carpeta abierta: {path}', 'opened.fail': 'No se pudo abrir la carpeta: {msg}',
      'opened.skillFile': 'SKILL.md abierto: {path}', 'opened.agentFile': 'Agente abierto: {path}',
      'opened.fileFail': 'No se pudo abrir el archivo: {msg}',
      'tk.rotating': 'Cambiando la IP…', 'tk.ipRotated': 'IP cambiada: {path}', 'tk.warpReconnected': 'WARP reconectado · IP actual: {ip}',
      'tk.ipNoConfirm': 'El cambio de IP no confirmó la nueva dirección.', 'tk.rotateLog': 'Cambio de IP manual: {msg}',
      'tk.failStatus': 'Fallo: {msg}', 'tk.systemOn': 'Internet normal activada. WARP desconectado.', 'tk.systemLog': 'Internet normal activada.',
      'upd.checkLog': 'Verificación manual de actualización: {msg}.', 'upd.installLog': 'Instalación de actualización solicitada.',
      'pr.savedLog': 'Proveedor personalizado guardado: {name} ({models} modelos).', 'pr.removedLog': 'Proveedor quitado: {name}.',
      'sk.folderLog': 'Carpeta de skills abierta: {path}.', 'sk.skillFolderLog': 'Carpeta de la skill abierta: {path}.', 'sk.fileLog': 'SKILL.md abierto: {id}.',
      'agents.folderLog': 'Carpeta de agentes abierta: {path}.', 'agents.agentFileLog': 'Agente abierto: {id}.',
      'err.generic': 'Fallo inesperado.'
    }
  };

  function hubLang() {
    return HUB_LANGUAGES.includes(settings?.language) ? settings.language : 'pt';
  }
  function t(key, vars) {
    const pack = HUB_I18N[hubLang()] || HUB_I18N.pt;
    let text = pack[key] ?? HUB_I18N.pt[key] ?? key;
    if (vars) for (const name of Object.keys(vars)) text = text.split('{' + name + '}').join(String(vars[name]));
    return text;
  }
  function normalizeSearch(text) {
    return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }
  function backgroundLabel(id) {
    const key = 'bg.' + (BACKGROUNDS.includes(id) ? id : 'tropa');
    return HUB_I18N[hubLang()]?.[key] ?? HUB_I18N.pt[key] ?? id;
  }

  // O rotulo de cada aba sai do dicionario (chave nav.<id>); o glifo e so visual.
  const DASH_VIEWS = [
    ['overview', '◈'],
    ['providers', '◆'],
    ['agents', '⬡'],
    ['skills', '✦'],
    ['tasks', '✓'],
    ['notes', '✎'],
    ['activity', '◷'],
    ['appearance', '◐'],
    ['updates', '↻']
  ];
  const VIDEO_PIPELINE = ['roteirista', 'pesquisador', 'diretor-criativo', 'storyboard', 'prompt-visual', 'gerador-imagens', 'animador', 'locutor', 'trilha-sonora', 'editor-video', 'legendas', 'renderizador', 'publicador'];
  const GENERAL_AGENTS = ['programador', 'designer-ui', 'redator', 'revisor', 'analisador', 'seguranca-re'];
  // O hub nao monta os 2406 cards de skills de uma vez: mostra um lote e carrega o resto sob demanda.
  const SKILL_PAGE_SIZE = 120;
  let dashboardEl = null;
  let dashData = null;
  let dashView = 'overview';
  let dashLoading = false;
  let updateState = null;
  let updateNotified = '';
  const activityFeed = [];
  let autoWarpState = false;
  // Estado do hub para provedores e skills (carregado no refreshDashboard).
  let providerData = null;
  let providerCatalog = null;
  let providerNotice = { text: '', kind: '' };
  let providerBusy = false;
  let providerPickedFree = null;
  let skillsData = null;
  let skillFilter = '';
  let skillLimit = SKILL_PAGE_SIZE;
  let agentFilter = '';

  function providerKeyPlaceholder() {
    return t('pr.keyPlaceholderKey');
  }

  function viewLabel(id) {
    return t('nav.' + id);
  }

  function cleanIpcMessage(error) {
    const text = String(error?.message || error || '');
    return text.replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/, '').trim() || t('err.generic');
  }

  function logActivity(text) {
    activityFeed.unshift({ text, at: Date.now() });
    if (activityFeed.length > 40) activityFeed.pop();
    if (dashboardEl && dashView === 'activity') renderDashboard();
  }

  function escHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }
  function initialsOf(name) {
    return String(name || '?').split(/[-_\s]+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?';
  }
  function updateLabel(state) {
    if (!state) return t('upd.checking');
    if (state.phase === 'available') return t('upd.available', { v: state.latestVersion });
    if (state.phase === 'downloading') return t('upd.downloading', { p: state.progress || 0 });
    if (state.phase === 'verifying') return t('upd.verifying');
    if (state.phase === 'installing') return t('upd.installing');
    if (state.phase === 'up-to-date') return t('upd.latest');
    if (state.phase === 'checking') return t('upd.checkingUpdates');
    if (state.phase === 'error') return state.error || t('upd.failed');
    return state.message || t('upd.title');
  }

  // Reaplica os textos do esqueleto do hub (barra lateral, topo e botoes fixos) no idioma atual.
  function localizeDashboardShell(el) {
    if (!el) return;
    el.setAttribute('aria-label', t('hub.aria'));
    const small = el.querySelector('.archive-dash-brand small');
    if (small) small.textContent = t('hub.subtitle');
    const nav = el.querySelector('.archive-dash-nav');
    if (nav) nav.setAttribute('aria-label', t('hub.navAria'));
    el.querySelectorAll('.archive-dash-nav button').forEach(button => {
      const label = button.querySelector('span:last-child');
      if (label) label.textContent = viewLabel(button.dataset.view);
    });
    const version = el.querySelector('.archive-dash-version');
    if (version) version.textContent = 'v' + (dashData?.version || '2.11.0');
    const back = el.querySelector('.archive-dash-back');
    if (back) back.textContent = t('hub.back');
    const eyebrow = el.querySelector('.archive-dash-eyebrow');
    if (eyebrow) eyebrow.textContent = t('hub.eyebrow');
    const refresh = el.querySelector('.archive-dash-refresh');
    if (refresh) refresh.textContent = t('hub.refresh');
    const close = el.querySelector('.archive-dash-close');
    if (close) close.setAttribute('aria-label', t('hub.close'));
  }

  function ensureDashboard() {
    if (dashboardEl && dashboardEl.isConnected) return dashboardEl;
    const el = document.createElement('div');
    el.id = 'archive-dashboard';
    el.className = 'archive-dash';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', t('hub.aria'));
    el.innerHTML = `
      <aside class="archive-dash-side">
        <div class="archive-dash-brand"><span class="archive-dash-logo" aria-hidden="true">A</span><div><strong>ARCHIVE CODE</strong><small>${escHtml(t('hub.subtitle'))}</small></div></div>
        <nav class="archive-dash-nav" aria-label="${escHtml(t('hub.navAria'))}">
          ${DASH_VIEWS.map(([id, glyph]) => `<button type="button" data-view="${id}"><span class="archive-dash-glyph" aria-hidden="true">${glyph}</span><span>${escHtml(viewLabel(id))}</span></button>`).join('')}
        </nav>
        <div class="archive-dash-sidefoot">
          <span class="archive-dash-version">v${escHtml(dashData?.version || '2.11.0')}</span>
          <button type="button" class="archive-dash-back">${escHtml(t('hub.back'))}</button>
        </div>
      </aside>
      <main class="archive-dash-main">
        <header class="archive-dash-top">
          <div><p class="archive-dash-eyebrow">${escHtml(t('hub.eyebrow'))}</p><h2 class="archive-dash-title">${escHtml(viewLabel('overview'))}</h2><p class="archive-dash-sub"></p></div>
          <div class="archive-dash-top-actions">
            <button type="button" class="archive-dash-refresh">${escHtml(t('hub.refresh'))}</button>
            <button type="button" class="archive-dash-close" aria-label="${escHtml(t('hub.close'))}">✕</button>
          </div>
        </header>
        <div class="archive-dash-content" tabindex="-1"></div>
      </main>`;
    el.querySelector('.archive-dash-close').onclick = closeDashboard;
    el.querySelector('.archive-dash-back').onclick = closeDashboard;
    el.querySelector('.archive-dash-refresh').onclick = () => refreshDashboard(true);
    el.querySelectorAll('.archive-dash-nav button').forEach(button => {
      button.onclick = () => { dashView = button.dataset.view; renderDashboard(); };
    });
    document.body.append(el);
    dashboardEl = el;
    localizeDashboardShell(el);
    requestAnimationFrame(() => el.classList.add('open'));
    return el;
  }

  function openDashboard(view) {
    if (view && DASH_VIEWS.some(([id]) => id === view)) dashView = view;
    ensureDashboard();
    document.documentElement.dataset.archiveDashOpen = 'true';
    renderDashboard();
    refreshDashboard(false);
  }

  function closeDashboard() {
    const el = dashboardEl;
    if (!el) return;
    el.classList.remove('open');
    document.documentElement.dataset.archiveDashOpen = 'false';
    setTimeout(() => { el.remove(); if (dashboardEl === el) dashboardEl = null; }, 230);
  }

  async function refreshDashboard(showToast) {
    if (dashLoading) return;
    dashLoading = true;
    try {
      const [data, upd, autoWarp, cont, providerState, skillState, catalog] = await Promise.all([
        api.dashboard ? api.dashboard() : Promise.resolve(null),
        api.updateStatus ? api.updateStatus() : Promise.resolve(updateState),
        api.autoWarpGet ? api.autoWarpGet() : Promise.resolve(null),
        api.continueGet ? api.continueGet() : Promise.resolve(null),
        api.providersList ? api.providersList().catch(error => ({ custom: [], connected: [], error: cleanIpcMessage(error) })) : Promise.resolve(null),
        api.skillsList ? api.skillsList().catch(error => ({ error: cleanIpcMessage(error) })) : Promise.resolve(null),
        api.freeApis ? api.freeApis().catch(() => null) : Promise.resolve(null)
      ]);
      if (data) dashData = data;
      if (upd) updateState = upd;
      if (autoWarp) autoWarpState = autoWarp.enabled === true;
      if (cont) continuation = { ...continuation, ...cont };
      if (providerState) providerData = providerState;
      if (skillState) skillsData = skillState;
      if (Array.isArray(catalog) && catalog.length) providerCatalog = catalog;
      if (showToast) toast(t('hub.updated'), 3000);
      renderDashboard();
    } catch (error) {
      if (showToast) toast(cleanIpcMessage(error), 9000);
    } finally { dashLoading = false; }
  }

  function orderedAgents(agents) {
    const list = [...(agents || [])];
    const rank = name => {
      const index = VIDEO_PIPELINE.indexOf(name);
      if (index >= 0) return { group: 0, order: index, stage: t('stage.step', { n: index + 1 }) };
      const general = GENERAL_AGENTS.indexOf(name);
      if (general >= 0) return { group: 1, order: general, stage: t('stage.general') };
      if (name === 'master') return { group: 2, order: 0, stage: t('stage.orchestrator') };
      return { group: 3, order: 99, stage: t('stage.agent') };
    };
    return list.map(agent => ({ ...agent, ...rank(agent.id || agent.name) })).sort((a, b) => a.group - b.group || a.order - b.order || a.name.localeCompare(b.name));
  }

  // Re-renderiza o hub mantendo o foco e o cursor num campo (busca de skills/agentes).
  function rerenderKeepingFocus(selector) {
    renderDashboard();
    const input = dashboardEl?.querySelector(selector);
    if (!input) return;
    input.focus();
    try { input.setSelectionRange(input.value.length, input.value.length); } catch {}
  }

  // Re-renderiza preservando a rolagem do conteudo (botao "mostrar mais" no fim da lista).
  function rerenderKeepingScroll() {
    const before = dashboardEl?.querySelector('.archive-dash-content');
    const top = before ? before.scrollTop : 0;
    renderDashboard();
    const after = dashboardEl?.querySelector('.archive-dash-content');
    if (after) after.scrollTop = top;
  }

  function overviewTemplate() {
    const d = dashData || {};
    const agents = orderedAgents(d.agents);
    const notes = d.notes || [];
    const sessions = d.sessions || [];
    const connectedCount = providerData?.connected?.length || 0;
    const customCount = providerData?.custom?.length || 0;
    const skillCount = skillsData?.skills?.length || 0;
    const catalogCount = providerCatalog?.length || 0;
    const steps = [
      { label: t('ov.step.continue'), done: !!continuation.prompt.trim() },
      { label: t('ov.step.queue'), done: !!continuation.enabled },
      { label: t('ov.step.warp'), done: !!autoWarpState },
      { label: t('ov.step.provider'), done: connectedCount > 0 || customCount > 0 },
      { label: t('ov.step.version'), done: !!updateState && ['up-to-date', 'checking', 'idle'].includes(updateState.phase) }
    ];
    const pct = Math.round(steps.filter(step => step.done).length / steps.length * 100);
    return `
      <div class="archive-dash-grid">
        <article class="archive-dash-card archive-dash-card-progress" style="--pct:${pct}">
          <div class="archive-dash-card-head"><h3>${escHtml(t('ov.progress'))}</h3><span class="archive-dash-pct">${pct}%</span></div>
          <div class="archive-dash-bar"><span></span></div>
          <ul class="archive-dash-steps">${steps.map(step => `<li data-done="${step.done}"><span class="archive-dash-tick" aria-hidden="true">${step.done ? '✓' : '·'}</span>${escHtml(step.label)}</li>`).join('')}</ul>
        </article>
        <article class="archive-dash-card archive-dash-card-agents">
          <div class="archive-dash-card-head"><h3>${escHtml(t('ov.agents'))}</h3><span class="archive-dash-chip">${agents.length}</span></div>
          <div class="archive-dash-avatars">${agents.slice(0, 12).map((agent, i) => `<span class="archive-dash-avatar" style="--i:${i}" title="${escHtml(agent.name)} — ${escHtml(agent.description)}">${escHtml(initialsOf(agent.name))}</span>`).join('') || `<span class="archive-dash-empty">${escHtml(t('ov.noAgents'))}</span>`}</div>
          <button type="button" class="archive-dash-link" data-goto="agents">${escHtml(t('ov.allAgents'))}</button>
        </article>
        <article class="archive-dash-card">
          <div class="archive-dash-card-head"><h3>${escHtml(t('ov.providers'))}</h3><span class="archive-dash-chip">${connectedCount + customCount}</span></div>
          <p class="archive-dash-text">${escHtml(t('ov.providersText', { connected: connectedCount, custom: customCount, catalog: catalogCount }))}</p>
          <button type="button" class="archive-dash-link" data-goto="providers">${escHtml(t('ov.manageProviders'))}</button>
        </article>
        <article class="archive-dash-card">
          <div class="archive-dash-card-head"><h3>${escHtml(t('ov.skills'))}</h3><span class="archive-dash-chip">${skillCount}</span></div>
          <p class="archive-dash-text">${escHtml(t('ov.skillsText', { count: skillCount }))}</p>
          <button type="button" class="archive-dash-link" data-goto="skills">${escHtml(t('ov.skillsLink'))}</button>
        </article>
        <article class="archive-dash-card">
          <div class="archive-dash-card-head"><h3>${escHtml(t('ov.queue'))}</h3><span class="archive-dash-state" data-on="${!!continuation.enabled}">${escHtml(t(continuation.enabled ? 'ov.active' : 'ov.waiting'))}</span></div>
          <p class="archive-dash-text">${continuation.prompt.trim() ? escHtml(continuation.prompt.slice(0, 140)) : escHtml(t('ov.queueEmpty'))}</p>
          <button type="button" class="archive-dash-link" data-goto="tasks">${escHtml(t('ov.queueLink'))}</button>
        </article>
        <article class="archive-dash-card">
          <div class="archive-dash-card-head"><h3>${escHtml(t('ov.autoWarp'))}</h3><span class="archive-dash-state" data-on="${!!autoWarpState}">${escHtml(t(autoWarpState ? 'ov.on' : 'ov.off'))}</span></div>
          <p class="archive-dash-text">${escHtml(t('ov.autoWarpText'))}</p>
          <button type="button" class="archive-dash-link" data-goto="tasks">${escHtml(t('ov.autoWarpLink'))}</button>
        </article>
        <article class="archive-dash-card">
          <div class="archive-dash-card-head"><h3>${escHtml(t('ov.notes'))}</h3><span class="archive-dash-chip">${notes.length}</span></div>
          ${notes.length ? `<ul class="archive-dash-mini">${notes.slice(0, 3).map(note => `<li data-done="${note.done}">${escHtml(note.text.slice(0, 90))}</li>`).join('')}</ul>` : `<p class="archive-dash-text">${escHtml(t('ov.noNotes'))}</p>`}
          <button type="button" class="archive-dash-link" data-goto="notes">${escHtml(t('ov.notesLink'))}</button>
        </article>
        <article class="archive-dash-card">
          <div class="archive-dash-card-head"><h3>${escHtml(t('ov.activity'))}</h3><span class="archive-dash-chip">${sessions.length}</span></div>
          ${sessions.length ? `<ul class="archive-dash-mini">${sessions.slice(0, 4).map(s => `<li>${escHtml(s.title)}</li>`).join('')}</ul>` : `<p class="archive-dash-text">${escHtml(t('ov.noSessions'))}</p>`}
          <button type="button" class="archive-dash-link" data-goto="activity">${escHtml(t('ov.activityLink'))}</button>
        </article>
        <article class="archive-dash-card">
          <div class="archive-dash-card-head"><h3>${escHtml(t('ov.update'))}</h3><span class="archive-dash-state" data-on="${!!(updateState && updateState.hasUpdate)}">${escHtml(t(updateState && updateState.hasUpdate ? 'ov.newVersion' : 'ov.auto'))}</span></div>
          <p class="archive-dash-text">${escHtml(updateLabel(updateState))}</p>
          <button type="button" class="archive-dash-link" data-goto="updates">${escHtml(t('ov.updateLink'))}</button>
        </article>
        <article class="archive-dash-card">
          <div class="archive-dash-card-head"><h3>${escHtml(t('sys.title'))}</h3><span class="archive-dash-chip">${escHtml([d.system?.platform, d.system?.arch].filter(Boolean).join(' ') || '—')}</span></div>
          <p class="archive-dash-text">${escHtml(t('sys.version'))}: <strong>${escHtml(d.version || '2.11.0')}</strong></p>
          <p class="archive-dash-path">${escHtml(d.system?.profile || '')}</p>
          <div class="archive-dash-form-actions">
            <button type="button" data-action="open-config-folder">${escHtml(t('sys.openConfig'))}</button>
            <button type="button" data-action="open-agents-folder" data-target="config">${escHtml(t('sys.openAgents'))}</button>
          </div>
        </article>
      </div>`;
  }

  function agentsTemplate() {
    const agents = orderedAgents(dashData?.agents || []);
    const folders = dashData?.agentFolders || {};
    const folderPaths = [folders.config, folders.install].filter(Boolean);
    const terms = normalizeSearch(agentFilter).split(/\s+/).filter(Boolean);
    const matched = terms.length
      ? agents.filter(agent => {
          const hay = normalizeSearch([agent.id, agent.name, agent.description, agent.stage].join(' '));
          return terms.every(term => hay.includes(term));
        })
      : agents;
    const cards = matched.map((agent, i) => `
      <article class="archive-dash-agent" style="--i:${Math.min(i, 12)}">
        <span class="archive-dash-avatar archive-dash-avatar-lg" aria-hidden="true">${escHtml(initialsOf(agent.name))}</span>
        <div>
          <div class="archive-dash-agent-head"><strong>${escHtml(agent.name)}</strong><span class="archive-dash-agent-chips"><span class="archive-dash-chip">${escHtml(agent.stage)}</span><span class="archive-dash-chip" data-source="${escHtml(agent.source || 'install')}">${escHtml(t('agents.chip.' + (agent.source === 'config' ? 'config' : 'install')))}</span></span></div>
          <p>${escHtml(agent.description || t('agents.fallback'))}</p>
          <div class="archive-free-actions">
            <button type="button" data-action="open-agent" data-id="${escHtml(agent.id)}">${escHtml(t('agents.openAgent'))}</button>
          </div>
        </div>
      </article>`).join('');
    return `
      <section class="archive-dash-card archive-dash-skills-head">
        <div class="archive-dash-card-head"><h3>${escHtml(t('ov.agents'))}</h3><span class="archive-dash-chip">${agents.length}</span></div>
        <p class="archive-dash-text">${escHtml(t('agents.note', { count: agents.length }))}</p>
        <div class="archive-dash-form-actions">
          <button type="button" data-action="open-agents-folder" data-target="config" title="${escHtml(folders.config || '')}">${escHtml(t('agents.openUser'))}</button>
          <button type="button" data-action="open-agents-folder" data-target="install" title="${escHtml(folders.install || '')}">${escHtml(t('agents.openInstall'))}</button>
        </div>
        ${folderPaths.length ? `<p class="archive-dash-path">${folderPaths.map(item => escHtml(item)).join('  ·  ')}</p>` : ''}
        <label>${escHtml(t('nav.agents'))}
          <input type="text" class="archive-dash-agent-search" placeholder="${escHtml(t('agents.searchPlaceholder'))}" autocomplete="off" spellcheck="false" value="${escHtml(agentFilter)}">
        </label>
        <p class="archive-dash-note archive-dash-agent-count" aria-live="polite">${escHtml(t('agents.count', { shown: matched.length, total: agents.length }))}</p>
      </section>
      ${matched.length ? `<div class="archive-dash-agents">${cards}</div>` : `<p class="archive-dash-empty">${escHtml(agents.length ? t('agents.noMatch') : t('agents.empty'))}</p>`}`;
  }

  // Chaves canonicas (usadas tambem no data-kind do CSS); o texto exibido passa por t('badge.<chave>').
  function providerBadges(provider) {
    if (provider.key === 'none') return ['sem chave', 'grátis'];
    if (provider.publicKey) return ['grátis', 'chave pública'];
    if (provider.kind === 'trial') return ['créditos iniciais'];
    if (provider.freeOnly) return ['grátis', 'só :free'];
    if (provider.kind === 'free') return ['grátis'];
    return ['chave grátis'];
  }

  function providersTemplate() {
    const custom = Array.isArray(providerData?.custom) ? providerData.custom : [];
    const connected = Array.isArray(providerData?.connected) ? providerData.connected : [];
    const catalog = Array.isArray(providerCatalog) ? providerCatalog : [];
    const listError = providerData?.error ? `<p class="archive-dash-empty">${escHtml(t('pr.listError', { msg: providerData.error }))}</p>` : '';
    const customCards = custom.map(item => {
      const models = Array.isArray(item.models) ? item.models : [];
      const preview = models.slice(0, 48).map(model => `<code>${escHtml(model)}</code>`).join('');
      const more = models.length > 48 ? `<code>+${models.length - 48}</code>` : '';
      return `
        <article class="archive-dash-provider-item" data-id="${escHtml(item.id)}">
          <div class="archive-dash-provider-head">
            <div><strong>${escHtml(item.name)}</strong><code>${escHtml(item.id)}</code></div>
            <span class="archive-dash-chip">${escHtml(t(item.modelCount === 1 ? 'pr.modelOne' : 'pr.modelMany', { n: item.modelCount }))}</span>
          </div>
          <code class="archive-free-url">${escHtml(item.baseURL || '—')}</code>
          <div class="archive-dash-provider-meta">
            <span class="archive-free-badge" data-kind="${item.hasKey ? 'chave salva' : 'sem chave'}">${escHtml(t(item.hasKey ? 'pr.keySaved' : 'pr.noKey'))}</span>
            ${models.length ? `<details class="archive-dash-provider-details"><summary>${escHtml(t('pr.modelsToggle', { n: models.length }))}</summary><div class="archive-dash-models">${preview}${more}</div></details>` : ''}
          </div>
          <div class="archive-free-actions">
            <button type="button" data-action="remove-provider" data-id="${escHtml(item.id)}" data-name="${escHtml(item.name)}">${escHtml(t('pr.remove'))}</button>
          </div>
        </article>`;
    }).join('');
    const connectedList = connected.length
      ? `<ul class="archive-dash-list">${connected.map(item => `<li><span><strong>${escHtml(item.name)}</strong> <code>${escHtml(item.id)}</code></span><small>${escHtml(item.activation || '')}</small></li>`).join('')}</ul>`
      : `<p class="archive-dash-empty">${escHtml(t('pr.connectedEmpty'))}</p>`;
    const catalogHtml = catalog.length
      ? `<div class="archive-free-list">${catalog.map((provider, index) => `
          <article class="archive-free-item" data-id="${escHtml(provider.id)}" style="--i:${index}">
            <div class="archive-free-item-head">
              <strong>${escHtml(provider.name)}</strong>
              <span class="archive-free-badges">${providerBadges(provider).map(badge => `<span class="archive-free-badge" data-kind="${escHtml(badge)}">${escHtml(t('badge.' + badge))}</span>`).join('')}</span>
            </div>
            <p class="archive-free-note">${escHtml(provider.note || '')}</p>
            <code class="archive-free-url">${escHtml(provider.baseURL || '')}</code>
            <div class="archive-free-actions">
              <button type="button" class="archive-primary" data-action="use-free" data-index="${index}">${escHtml(t('pr.use'))}</button>
              ${provider.signup ? `<a class="archive-free-signup" href="${escHtml(provider.signup)}" target="_blank" rel="noreferrer">${escHtml(t('pr.signup'))}</a>` : ''}
            </div>
          </article>`).join('')}</div>`
      : `<p class="archive-dash-empty">${escHtml(t('pr.catalogEmpty'))}</p>`;
    return `
      <div class="archive-dash-providers">
        <section class="archive-dash-card archive-dash-provider-form">
          <div class="archive-dash-card-head"><h3>${escHtml(t('pr.titleForm'))}</h3><span class="archive-dash-chip">${escHtml(t('pr.chipCompat'))}</span></div>
          <p class="archive-dash-text">${escHtml(t('pr.formText'))}</p>
          <div class="archive-dash-provider-grid">
            <label>${escHtml(t('pr.name'))}<input type="text" class="archive-dash-provider-name" maxlength="100" placeholder="${escHtml(t('pr.namePlaceholder'))}" autocomplete="off"></label>
            <label>${escHtml(t('pr.baseUrl'))}<input type="url" class="archive-dash-provider-url" placeholder="https://api.exemplo.com/v1" autocomplete="off" spellcheck="false"></label>
          </div>
          <label>${escHtml(t('pr.apiKey'))}<input type="password" class="archive-dash-provider-key" autocomplete="new-password" placeholder="${escHtml(providerKeyPlaceholder())}"></label>
          <p class="archive-dash-provider-hint" hidden></p>
          <div class="archive-dash-form-actions">
            <button type="button" data-action="detect-models">${escHtml(t('pr.detect'))}</button>
            <span class="archive-dash-note">${escHtml(t('pr.hintModels'))}</span>
          </div>
          <label>${escHtml(t('pr.models'))}<textarea class="archive-dash-provider-models" rows="4" spellcheck="false" placeholder="${escHtml(t('pr.modelsPlaceholder'))}"></textarea></label>
          <p class="archive-dash-provider-feedback" role="status" aria-live="polite" data-kind="${escHtml(providerNotice.kind)}">${escHtml(providerNotice.text)}</p>
          <div class="archive-dash-form-actions">
            <button type="button" class="archive-primary" data-action="save-provider">${escHtml(t('pr.save'))}</button>
            <button type="button" data-action="clear-provider-form">${escHtml(t('pr.clear'))}</button>
          </div>
        </section>
        <section class="archive-dash-card">
          <div class="archive-dash-card-head"><h3>${escHtml(t('pr.connected'))}</h3><span class="archive-dash-chip">${connected.length}</span></div>
          ${connectedList}
          <p class="archive-dash-note" style="margin-top:10px">${escHtml(t('pr.connectedNote'))}</p>
        </section>
        <section class="archive-dash-card">
          <div class="archive-dash-card-head"><h3>${escHtml(t('pr.custom'))}</h3><span class="archive-dash-chip">${custom.length}</span></div>
          ${listError}
          ${custom.length ? `<div class="archive-dash-provider-list">${customCards}</div>` : `<p class="archive-dash-empty">${escHtml(t('pr.customEmpty'))}</p>`}
        </section>
      </div>
      <section class="archive-dash-card archive-dash-provider-catalog">
        <div class="archive-dash-card-head"><h3>${escHtml(t('pr.catalog'))}</h3><span class="archive-dash-chip">${catalog.length || '…'}</span></div>
        <p class="archive-dash-text">${escHtml(t('pr.catalogText'))}</p>
        ${catalogHtml}
      </section>`;
  }

  function filteredSkills() {
    const all = Array.isArray(skillsData?.skills) ? skillsData.skills : [];
    const terms = normalizeSearch(skillFilter).split(/\s+/).filter(Boolean);
    if (!terms.length) return all;
    return all.filter(skill => {
      const hay = normalizeSearch((skill.id || '') + ' ' + (skill.name || '') + ' ' + (skill.description || ''));
      return terms.every(term => hay.includes(term));
    });
  }

  function skillsTemplate() {
    if (skillsData?.error) {
      return `<section class="archive-dash-card"><div class="archive-dash-card-head"><h3>${escHtml(t('sk.title'))}</h3></div><p class="archive-dash-empty">${escHtml(t('sk.error', { msg: skillsData.error }))}</p></section>`;
    }
    const folders = Array.isArray(skillsData?.folders) ? skillsData.folders : [];
    const total = Array.isArray(skillsData?.skills) ? skillsData.skills.length : 0;
    const matched = filteredSkills();
    const limit = Math.max(SKILL_PAGE_SIZE, Math.floor(Number(skillLimit) || SKILL_PAGE_SIZE));
    const shown = matched.slice(0, limit);
    const remaining = matched.length - shown.length;
    const trimmedFilter = skillFilter.trim();
    const folderButton = (id, label) => {
      const folder = folders.find(item => item.id === id);
      if (!folder) return '';
      return `<button type="button" data-action="open-skills-folder" data-target="${escHtml(id)}" title="${escHtml(folder.path)}">${escHtml(label)}</button>`;
    };
    // So o primeiro lote vira DOM; o restante entra pelo botao "mostrar mais".
    const cards = shown.map((skill, index) => {
      const description = String(skill.description || '');
      const short = description.length > 240 ? description.slice(0, 237) + '…' : description;
      return `
        <article class="archive-dash-skill" role="listitem" data-id="${escHtml(skill.id)}" data-source="${escHtml(skill.source || '')}" style="--i:${Math.min(index, 12)}">
          <div class="archive-dash-skill-head">
            <strong>${escHtml(skill.name || skill.id)}</strong>
            <span class="archive-dash-chip">${escHtml(t(skill.source === 'config' ? 'sk.user' : 'sk.install'))}</span>
          </div>
          <code class="archive-dash-skill-id">${escHtml(skill.id)} · ${Math.max(1, Math.round((Number(skill.bytes) || 0) / 1024))} KB</code>
          <p title="${escHtml(description)}">${escHtml(short || t('sk.noDescription'))}</p>
          <div class="archive-free-actions">
            <button type="button" data-action="open-skill" data-id="${escHtml(skill.id)}">${escHtml(t('sk.openFile'))}</button>
            <button type="button" data-action="open-skill-folder" data-id="${escHtml(skill.id)}">${escHtml(t('sk.openFolder'))}</button>
          </div>
        </article>`;
    }).join('');
    const countText = trimmedFilter
      ? t('sk.filterNote', { shown: matched.length, total, filter: trimmedFilter })
      : t('sk.count', { shown: matched.length, total });
    const listHtml = matched.length
      ? `<div class="archive-dash-skills" role="list">${cards}</div>${remaining > 0 ? `<div class="archive-dash-skills-more"><button type="button" data-action="skills-more">${escHtml(t('sk.more', { n: remaining }))}</button></div>` : ''}`
      : `<p class="archive-dash-empty">${escHtml(t(total ? 'sk.noMatch' : 'sk.empty'))}</p>`;
    return `
      <section class="archive-dash-card archive-dash-skills-head">
        <div class="archive-dash-card-head"><h3>${escHtml(t('sk.title'))}</h3><span class="archive-dash-chip">${total}</span></div>
        <p class="archive-dash-text">${escHtml(t('sk.note', { count: total }))}</p>
        <div class="archive-dash-form-actions">
          ${folderButton('config', t('sk.openConfig'))}
          ${folderButton('install', t('sk.openInstall'))}
        </div>
        ${folders.length ? `<p class="archive-dash-path">${folders.map(folder => escHtml(folder.path)).join('  ·  ')}</p>` : ''}
        <label>${escHtml(t('sk.search'))}
          <input type="text" class="archive-dash-skill-search" placeholder="${escHtml(t('sk.searchPlaceholder'))}" autocomplete="off" spellcheck="false" value="${escHtml(skillFilter)}">
        </label>
        <p class="archive-dash-note archive-dash-skill-count" aria-live="polite">${escHtml(countText)}</p>
      </section>
      ${listHtml}`;
  }

  function tasksTemplate() {
    const ipMethod = settings?.ipMethod === 'custom' ? 'custom' : 'warp';
    return `
      <div class="archive-dash-columns">
        <section class="archive-dash-card archive-dash-form">
          <h3>${escHtml(t('tk.queue'))}</h3>
          <p class="archive-dash-text">${escHtml(t('tk.queueText'))}</p>
          <label>${escHtml(t('tk.prompt'))}
            <textarea class="archive-dash-continue-prompt" rows="4" placeholder="${escHtml(t('tk.promptPlaceholder'))}">${escHtml(continuation.prompt || '')}</textarea>
          </label>
          <label class="archive-dash-check"><input type="checkbox" class="archive-dash-continue-enabled" ${continuation.enabled ? 'checked' : ''}> ${escHtml(t('tk.enable'))}</label>
          <label class="archive-dash-check"><input type="checkbox" class="archive-dash-continue-repeat" ${continuation.repeat ? 'checked' : ''}> ${escHtml(t('tk.repeat'))}</label>
          <label>${escHtml(t('tk.delay'))}
            <input type="number" class="archive-dash-continue-delay" min="800" max="60000" step="100" value="${Number(continuation.delayMs) || 1500}">
          </label>
          <div class="archive-dash-form-actions"><button type="button" class="archive-primary" data-action="save-continue">${escHtml(t('tk.saveQueue'))}</button><span class="archive-dash-note">${escHtml(t('tk.queueState', { state: t(continuation.enabled ? 'tk.active' : 'tk.waiting') }))}</span></div>
        </section>
        <section class="archive-dash-card">
          <h3>${escHtml(t('tk.autoWarp'))}</h3>
          <p class="archive-dash-text">${escHtml(t('tk.autoWarpText'))}</p>
          <div class="archive-dash-form-actions">
            <button type="button" data-action="toggle-autowarp" aria-pressed="${autoWarpState}">${escHtml(t(autoWarpState ? 'tk.autoWarpOff' : 'tk.autoWarpOn'))}</button>
            <span class="archive-dash-note">${escHtml(t('tk.now', { state: t(autoWarpState ? 'ov.on' : 'ov.off') }))}</span>
          </div>
          <h3 style="margin-top:18px">${escHtml(t('tk.ip'))}</h3>
          <div class="archive-dash-choices" role="radiogroup" aria-label="${escHtml(t('tk.ipAria'))}">
            <label class="archive-dash-choice"><input type="radio" name="archive-dash-ip-method" value="warp" ${ipMethod === 'warp' ? 'checked' : ''}><span><strong>${escHtml(t('tk.warpTitle'))}</strong><small>${escHtml(t('tk.warpDesc'))}</small></span></label>
            <label class="archive-dash-choice"><input type="radio" name="archive-dash-ip-method" value="custom" ${ipMethod === 'custom' ? 'checked' : ''}><span><strong>${escHtml(t('tk.customTitle'))}</strong><small>${escHtml(t('tk.customDesc'))}</small></span></label>
          </div>
          <div class="archive-dash-ip-custom" ${ipMethod === 'custom' ? '' : 'hidden'}>
            <label>${escHtml(t('tk.ipCommand'))}
              <textarea class="archive-dash-ip-command" rows="2" placeholder="${escHtml(t('tk.ipCommandPlaceholder'))}" spellcheck="false">${escHtml(settings?.ipCommand || '')}</textarea>
            </label>
            <label>${escHtml(t('tk.ipRestore'))}
              <textarea class="archive-dash-ip-restore" rows="2" placeholder="${escHtml(t('tk.ipRestorePlaceholder'))}" spellcheck="false">${escHtml(settings?.ipRestore || '')}</textarea>
            </label>
          </div>
          <div class="archive-dash-form-actions">
            <button type="button" data-action="save-ip">${escHtml(t('tk.saveIp'))}</button>
            <button type="button" data-action="rotate-ip">${escHtml(t('tk.rotateNow'))}</button>
            <button type="button" data-action="system-ip">${escHtml(t('tk.useSystem'))}</button>
            <span class="archive-dash-status" aria-live="polite"></span>
          </div>
        </section>
        <section class="archive-dash-card">
          <h3>${escHtml(t('tk.speech'))}</h3>
          <p class="archive-dash-text archive-dash-speech">${escHtml(t('tk.speechChecking'))}</p>
          <p class="archive-dash-note">${escHtml(t('tk.speechNote'))}</p>
        </section>
      </div>`;
  }

  function notesTemplate() {
    const notes = dashData?.notes || [];
    return `
      <section class="archive-dash-card">
        <h3>${escHtml(t('nt.title'))}</h3>
        <div class="archive-dash-note-add">
          <input type="text" class="archive-dash-note-input" maxlength="2000" placeholder="${escHtml(t('nt.placeholder'))}" autocomplete="off">
          <button type="button" class="archive-primary" data-action="add-note">${escHtml(t('nt.add'))}</button>
        </div>
        ${notes.length ? `<ul class="archive-dash-notes">${notes.map(note => `
          <li data-done="${note.done}">
            <button type="button" class="archive-dash-note-toggle" data-action="toggle-note" data-id="${escHtml(note.id)}" aria-label="${escHtml(t(note.done ? 'nt.reopen' : 'nt.complete'))}">${note.done ? '✓' : '○'}</button>
            <span>${escHtml(note.text)}</span>
            <button type="button" class="archive-dash-note-remove" data-action="remove-note" data-id="${escHtml(note.id)}" aria-label="${escHtml(t('nt.delete'))}">✕</button>
          </li>`).join('')}</ul>` : `<p class="archive-dash-empty">${escHtml(t('nt.empty'))}</p>`}
      </section>`;
  }

  function activityTemplate() {
    const sessions = dashData?.sessions || [];
    return `
      <div class="archive-dash-columns">
        <section class="archive-dash-card">
          <h3>${escHtml(t('ac.title'))}</h3>
          ${sessions.length ? `<ul class="archive-dash-list">${sessions.map(s => `<li><span>${escHtml(s.title)}</span><small>${s.updated ? formatDate(s.updated) : ''}</small></li>`).join('')}</ul>` : `<p class="archive-dash-empty">${escHtml(t('ac.empty'))}</p>`}
        </section>
        <section class="archive-dash-card">
          <h3>${escHtml(t('ac.events'))}</h3>
          ${activityFeed.length ? `<ul class="archive-dash-list">${activityFeed.map(item => `<li><span>${escHtml(item.text)}</span><small>${formatDate(item.at)}</small></li>`).join('')}</ul>` : `<p class="archive-dash-empty">${escHtml(t('ac.eventsEmpty'))}</p>`}
        </section>
      </div>`;
  }

  function appearanceTemplate() {
    const bg = BACKGROUNDS.includes(settings?.background) ? settings.background : 'tropa';
    return `
      <section class="archive-dash-card">
        <h3>${escHtml(t('ap.bg'))}</h3>
        <div class="archive-dash-swatches">
          ${BACKGROUNDS.map(id => `<button type="button" class="archive-dash-swatch" data-bg="${id}" data-active="${id === bg}" title="${escHtml(backgroundLabel(id))}"><span class="archive-dash-swatch-preview" data-bg="${id}"></span><span>${escHtml(backgroundLabel(id))}</span></button>`).join('')}
        </div>
        <label class="archive-dash-bg-custom" ${bg === 'custom' ? '' : 'hidden'}>${escHtml(t('ap.bgCustom'))}
          <input type="text" class="archive-dash-bg-url" spellcheck="false" placeholder="https://… ou file:///C:/…" value="${escHtml(settings?.backgroundCustom || '')}">
        </label>
        <div class="archive-dash-form-actions">
          <label class="archive-dash-check"><input type="checkbox" class="archive-dash-wallpaper" ${settings?.wallpaper === false ? '' : 'checked'}> ${escHtml(t('ap.showBg'))}</label>
          <label class="archive-dash-range">${escHtml(t('ap.opacity'))} <input type="range" class="archive-dash-opacity" min="5" max="100" value="${Math.round((Number(settings?.opacity) || 0.72) * 100)}"></label>
        </div>
      </section>
      <section class="archive-dash-card">
        <div class="archive-dash-card-head"><h3>${escHtml(t('ap.languageTitle'))}</h3><span class="archive-dash-chip">${escHtml(hubLang().toUpperCase())}</span></div>
        <p class="archive-dash-text">${escHtml(t('ap.languageText'))}</p>
        <label class="archive-dash-language-label">${escHtml(t('hub.language'))}
          <select class="archive-dash-language">
            ${HUB_LANGUAGES.map(code => `<option value="${code}" ${code === hubLang() ? 'selected' : ''}>${escHtml(HUB_LANGUAGE_LABELS[code])}</option>`).join('')}
          </select>
        </label>
      </section>
      <section class="archive-dash-card">
        <h3>${escHtml(t('ap.behavior'))}</h3>
        <label class="archive-dash-check"><input type="checkbox" class="archive-dash-autocorrect" ${settings?.autocorrect === false ? '' : 'checked'}> ${escHtml(t('ap.autocorrect'))}</label>
        <label class="archive-dash-check"><input type="checkbox" class="archive-dash-default" ${settings?.dashboard === false ? '' : 'checked'}> ${escHtml(t('ap.dashboardDefault'))}</label>
        <div class="archive-dash-form-actions"><button type="button" class="archive-primary" data-action="save-appearance">${escHtml(t('ap.save'))}</button></div>
      </section>`;
  }

  function updatesTemplate() {
    const state = updateState || {};
    const progress = Math.max(0, Math.min(100, Number(state.progress) || 0));
    const busy = ['downloading', 'verifying', 'installing'].includes(state.phase);
    return `
      <section class="archive-dash-card archive-dash-updates">
        <div class="archive-dash-card-head"><h3>${escHtml(t('up.title'))}</h3><span class="archive-dash-state" data-on="${!!state.hasUpdate}">${escHtml(state.hasUpdate ? t('up.available') : (state.phase === 'up-to-date' ? t('up.uptodate') : '—'))}</span></div>
        <p class="archive-dash-version-line">${escHtml(t('up.installed'))} <strong>${escHtml(state.currentVersion || dashData?.version || '2.11.0')}</strong>${state.latestVersion ? ` · ${escHtml(t('up.latest'))} <strong>${escHtml(state.latestVersion)}</strong>` : ''}</p>
        <p class="archive-dash-text">${escHtml(updateLabel(state))}</p>
        ${busy || state.phase === 'available' ? `<div class="archive-dash-bar archive-dash-bar-update"><span style="width:${progress}%"></span></div>` : ''}
        <div class="archive-dash-form-actions">
          <button type="button" data-action="check-update" ${busy ? 'disabled' : ''}>${escHtml(t('up.check'))}</button>
          <button type="button" class="archive-primary" data-action="install-update" ${!state.hasUpdate || busy ? 'disabled' : ''}>${escHtml(t('up.install', { v: state.latestVersion || '' }))}</button>
        </div>
        ${state.notes ? `<pre class="archive-dash-release">${escHtml(state.notes)}</pre>` : ''}
        <p class="archive-dash-note">${escHtml(t('up.note'))}</p>
      </section>`;
  }

  function viewTemplate(view) {
    if (view === 'providers') return providersTemplate();
    if (view === 'agents') return agentsTemplate();
    if (view === 'skills') return skillsTemplate();
    if (view === 'tasks') return tasksTemplate();
    if (view === 'notes') return notesTemplate();
    if (view === 'activity') return activityTemplate();
    if (view === 'appearance') return appearanceTemplate();
    if (view === 'updates') return updatesTemplate();
    return overviewTemplate();
  }

  async function persistNotes(notes) {
    const saved = await api.notesSet({ notes });
    if (dashData) dashData.notes = saved;
    return saved;
  }

  function bindDashboardView(content) {
    content.querySelectorAll('[data-goto]').forEach(button => {
      button.onclick = () => { dashView = button.dataset.goto; renderDashboard(); };
    });
    const action = (name, handler) => content.querySelectorAll(`[data-action="${name}"]`).forEach(button => { button.onclick = () => handler(button); });
    action('save-continue', async () => {
      const prompt = content.querySelector('.archive-dash-continue-prompt')?.value || '';
      const enabled = !!content.querySelector('.archive-dash-continue-enabled')?.checked;
      const repeat = !!content.querySelector('.archive-dash-continue-repeat')?.checked;
      const delayMs = Number(content.querySelector('.archive-dash-continue-delay')?.value) || 1500;
      if (enabled && !prompt.trim()) return toast(t('tk.needPrompt'), 8000);
      try {
        await saveContinuation({ prompt, enabled, repeat, delayMs: Math.max(800, Math.min(60000, delayMs)) });
        continuationIdleSince = 0;
        logActivity(t(enabled ? 'tk.queueOn' : 'tk.queueOff'));
        toast(t(enabled ? 'tk.queueSaved' : 'tk.queueSavedWaiting'), 6000);
        renderDashboard();
      } catch (error) { toast(cleanIpcMessage(error), 9000); }
    });
    action('toggle-autowarp', async () => {
      try {
        const saved = await api.autoWarpSet({ enabled: !autoWarpState });
        autoWarpState = saved?.enabled === true;
        applyAutoWarp(autoWarpState);
        logActivity(t('tk.autoWarp') + ' · ' + t(autoWarpState ? 'ov.on' : 'ov.off'));
        if (autoWarpState) scheduleAutoWarpCheck(500);
        renderDashboard();
      } catch (error) { toast(cleanIpcMessage(error), 9000); }
    });
    content.querySelectorAll('input[name="archive-dash-ip-method"]').forEach(radio => {
      radio.onchange = () => {
        const custom = content.querySelector('.archive-dash-ip-custom');
        if (custom) custom.hidden = readIpFields(content).ipMethod !== 'custom';
      };
    });
    const ipControls = () => [...content.querySelectorAll('[data-action="save-ip"], [data-action="rotate-ip"], [data-action="system-ip"]')];
    const setIpStatus = text => { const el = content.querySelector('.archive-dash-status'); if (el) el.textContent = text; };
    async function saveIpFields() {
      const values = readIpFields(content);
      if (values.ipMethod === 'custom' && !values.ipCommand) {
        toast(t('tk.fillIp'), 8000);
        return null;
      }
      apply(await api.save(values));
      return values;
    }
    action('save-ip', async button => {
      button.disabled = true;
      try {
        const saved = await saveIpFields();
        if (!saved) { button.disabled = false; return; }
        logActivity(t('tk.ipSaved') + ' (' + (saved.ipMethod === 'custom' ? t('tk.customTitle') : t('tk.warpTitle')) + ')');
        toast(t('tk.ipSaved'), 5000);
        renderDashboard();
      } catch (error) { toast(cleanIpcMessage(error), 9000); button.disabled = false; }
    });
    action('rotate-ip', async () => {
      if (rotating) return;
      const before = ipControls();
      rotating = true;
      before.forEach(b => { b.disabled = true; });
      setIpStatus(t('tk.rotating'));
      try {
        if (!await saveIpFields()) return;
        const state = await api.rotate();
        const ok = state?.Reason === 'ok' && !!state.Address;
        const moved = ok && state.PreviousAddress && state.PreviousAddress !== state.Address
          ? state.PreviousAddress + ' → ' + state.Address
          : (ok ? state.Address : '');
        const message = ok
          ? (state.PreviousAddress && state.PreviousAddress !== state.Address ? t('tk.ipRotated', { path: moved }) : t('tk.warpReconnected', { ip: state.Address }))
          : (state?.Message || t('tk.ipNoConfirm'));
        setIpStatus(message);
        toast(message, ok ? 7000 : 12000);
        logActivity(t('tk.rotateLog', { msg: message }));
        await warpStatus();
      } catch (error) {
        setIpStatus(t('tk.failStatus', { msg: cleanIpcMessage(error) }));
        toast(cleanIpcMessage(error), 12000);
      } finally {
        rotating = false;
        before.forEach(b => { if (b.isConnected) b.disabled = false; });
      }
    });
    action('system-ip', async () => {
      if (rotating) return;
      const before = ipControls();
      rotating = true;
      before.forEach(b => { b.disabled = true; });
      try {
        if (!await saveIpFields()) return;
        const state = await api.useSystem();
        const message = state?.Message || t('tk.systemOn');
        setIpStatus(message);
        logActivity(t('tk.systemLog'));
        toast(message);
        await warpStatus();
      } catch (error) {
        setIpStatus(t('tk.failStatus', { msg: cleanIpcMessage(error) }));
        toast(cleanIpcMessage(error), 12000);
      } finally {
        rotating = false;
        before.forEach(b => { if (b.isConnected) b.disabled = false; });
      }
    });
    const speechEl = content.querySelector('.archive-dash-speech');
    if (speechEl) {
      api.speechStatus().then(info => {
        if (!speechEl.isConnected) return;
        const d = info?.dictation || {};
        speechEl.textContent = d.available === false
          ? t('tk.speechUnavailable', { what: t(info?.binaryExists === false ? 'tk.speechMissingExe' : 'tk.speechMissingModel') })
          : t('tk.speechReady', { model: d.singleModel || info?.singleModel || d.model || 'ggml-large-v3-turbo-q5_0.bin' });
      }).catch(error => { if (speechEl.isConnected) speechEl.textContent = t('tk.speechError', { msg: cleanIpcMessage(error) }); });
    }
    action('add-note', async () => {
      const input = content.querySelector('.archive-dash-note-input');
      const text = (input?.value || '').trim();
      if (!text) return;
      try {
        const notes = [...(dashData?.notes || []), { id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), text, done: false, created: Date.now() }];
        await persistNotes(notes);
        logActivity(t('nt.added'));
        renderDashboard();
      } catch (error) { toast(cleanIpcMessage(error), 9000); }
    });
    const noteInput = content.querySelector('.archive-dash-note-input');
    if (noteInput) noteInput.onkeydown = event => { if (event.key === 'Enter') { event.preventDefault(); content.querySelector('[data-action="add-note"]')?.click(); } };
    action('toggle-note', async button => {
      const id = button.dataset.id;
      try {
        await persistNotes((dashData?.notes || []).map(note => note.id === id ? { ...note, done: !note.done } : note));
        renderDashboard();
      } catch (error) { toast(cleanIpcMessage(error), 9000); }
    });
    action('remove-note', async button => {
      const id = button.dataset.id;
      try {
        await persistNotes((dashData?.notes || []).filter(note => note.id !== id));
        renderDashboard();
      } catch (error) { toast(cleanIpcMessage(error), 9000); }
    });
    action('save-appearance', async button => {
      button.disabled = true;
      const bg = content.querySelector('.archive-dash-swatch[data-active="true"]')?.dataset.bg || 'tropa';
      const next = {
        background: bg,
        backgroundCustom: content.querySelector('.archive-dash-bg-url')?.value.trim() || '',
        wallpaper: !!content.querySelector('.archive-dash-wallpaper')?.checked,
        opacity: Math.max(5, Math.min(100, Number(content.querySelector('.archive-dash-opacity')?.value) || 72)) / 100,
        autocorrect: !!content.querySelector('.archive-dash-autocorrect')?.checked,
        dashboard: !!content.querySelector('.archive-dash-default')?.checked
      };
      try {
        const saved = await api.save(next);
        apply(saved);
        logActivity(t('ap.saved') + ' · ' + t('ap.bg') + ': ' + backgroundLabel(saved.background));
        toast(t('ap.saved'), 5000);
        renderDashboard();
      } catch (error) { toast(cleanIpcMessage(error), 9000); button.disabled = false; }
    });
    // O idioma grava na hora e re-renderiza o hub inteiro no idioma novo (apply cuida do resto).
    const languageSelect = content.querySelector('.archive-dash-language');
    if (languageSelect) {
      languageSelect.onchange = async () => {
        const code = HUB_LANGUAGES.includes(languageSelect.value) ? languageSelect.value : 'pt';
        languageSelect.disabled = true;
        try {
          const saved = await api.save({ language: code });
          apply(saved);
          toast(t('ap.langSaved') + ' · ' + HUB_LANGUAGE_LABELS[code], 4000);
        } catch (error) {
          toast(cleanIpcMessage(error), 9000);
          languageSelect.disabled = false;
        }
      };
    }
    content.querySelectorAll('.archive-dash-swatch').forEach(swatch => {
      swatch.onclick = () => {
        content.querySelectorAll('.archive-dash-swatch').forEach(item => { item.dataset.active = String(item === swatch); });
        const custom = content.querySelector('.archive-dash-bg-custom');
        if (custom) custom.hidden = swatch.dataset.bg !== 'custom';
      };
    });
    const opacity = content.querySelector('.archive-dash-opacity');
    if (opacity) opacity.oninput = () => document.documentElement.style.setProperty('--archive-wallpaper-opacity', String(Number(opacity.value) / 100));
    action('check-update', async button => {
      button.disabled = true; button.textContent = t('up.checking');
      try {
        updateState = await api.updateCheck();
        logActivity(t('upd.checkLog', { msg: updateLabel(updateState) }));
      } catch (error) { toast(cleanIpcMessage(error), 9000); }
      finally { renderDashboard(); }
    });
    action('install-update', async button => {
      button.disabled = true; button.textContent = t('up.installing');
      try {
        const state = await api.updateInstall();
        if (state) updateState = state;
        logActivity(t('upd.installLog'));
      } catch (error) { toast(cleanIpcMessage(error), 9000); }
      finally { renderDashboard(); }
    });

    // Provedores personalizados e catálogo de APIs grátis dentro do hub.
    const providerForm = () => {
      const root = content.querySelector('.archive-dash-provider-form');
      if (!root) return null;
      return {
        root,
        name: root.querySelector('.archive-dash-provider-name'),
        url: root.querySelector('.archive-dash-provider-url'),
        key: root.querySelector('.archive-dash-provider-key'),
        models: root.querySelector('.archive-dash-provider-models'),
        hint: root.querySelector('.archive-dash-provider-hint'),
        feedback: root.querySelector('.archive-dash-provider-feedback'),
        detect: root.querySelector('[data-action="detect-models"]'),
        save: root.querySelector('[data-action="save-provider"]')
      };
    };
    const setProviderFeedback = (text, kind = '') => {
      providerNotice = { text, kind };
      const form = providerForm();
      if (!form) return;
      form.feedback.textContent = text;
      form.feedback.dataset.kind = kind;
    };
    const setProviderBusy = busy => {
      providerBusy = busy;
      const form = providerForm();
      if (!form) return;
      for (const button of [form.detect, form.save]) if (button) button.disabled = busy;
    };
    const providerValues = form => ({
      name: (form.name?.value || '').trim(),
      baseURL: (form.url?.value || '').trim(),
      apiKey: (form.key?.value || '').trim(),
      modelsText: form.models?.value || ''
    });
    const detectProviderModels = async form => {
      const { baseURL, apiKey } = providerValues(form);
      if (!baseURL) throw Error(t('pr.missingUrlDetect'));
      setProviderFeedback(t('pr.detecting'));
      const result = await api.detectModels({ baseURL, apiKey });
      if (!form.root.isConnected) throw Error(t('pr.changedScreen'));
      const models = Array.isArray(result?.models) ? result.models : [];
      form.models.value = models.join('\n');
      setProviderFeedback(t('pr.detected', { n: models.length }));
      return models;
    };
    const refreshProviders = async () => {
      if (!api.providersList) return;
      try {
        const data = await api.providersList();
        if (data) providerData = data;
      } catch (error) {
        providerData = { custom: [], connected: [], error: cleanIpcMessage(error) };
      }
    };
    action('detect-models', async () => {
      if (providerBusy) return;
      const form = providerForm();
      if (!form) return;
      setProviderBusy(true);
      try { await detectProviderModels(form); }
      catch (error) { setProviderFeedback(cleanIpcMessage(error), 'erro'); }
      finally { setProviderBusy(false); }
    });
    action('save-provider', async () => {
      if (providerBusy) return;
      const form = providerForm();
      if (!form) return;
      const values = providerValues(form);
      if (!values.name) return setProviderFeedback(t('pr.missingName'), 'erro');
      if (!values.baseURL) return setProviderFeedback(t('pr.missingUrl'), 'erro');
      setProviderBusy(true);
      try {
        let models = values.modelsText.split(/\r?\n/).map(id => id.trim()).filter(Boolean);
        if (!models.length) models = await detectProviderModels(form);
        setProviderFeedback(t('pr.saving'));
        const saved = await api.saveProvider({ name: values.name, baseURL: values.baseURL, apiKey: values.apiKey, models });
        logActivity(t('pr.savedLog', { name: saved.name, models: saved.models }));
        providerNotice = {
          text: saved.reloadPending ? t('pr.savedReload') : t('pr.saved'),
          kind: 'ok'
        };
        toast(providerNotice.text, 6000);
        await refreshProviders();
        renderDashboard();
      } catch (error) {
        setProviderFeedback(cleanIpcMessage(error), 'erro');
      } finally {
        setProviderBusy(false);
      }
    });
    action('clear-provider-form', () => {
      const form = providerForm();
      if (!form) return;
      if (form.name) form.name.value = '';
      if (form.url) form.url.value = '';
      if (form.key) { form.key.value = ''; form.key.placeholder = t('pr.keyPlaceholderKey'); }
      if (form.models) form.models.value = '';
      if (form.hint) { form.hint.hidden = true; form.hint.textContent = ''; }
      providerPickedFree = null;
      setProviderFeedback('');
    });
    action('use-free', button => {
      const provider = Array.isArray(providerCatalog) ? providerCatalog[Number(button.dataset.index)] : null;
      const form = providerForm();
      if (!provider || !form) return;
      providerPickedFree = provider.id;
      form.name.value = String(provider.name || '').slice(0, 100);
      form.url.value = String(provider.baseURL || '');
      // Provedor com chave publica (OpenCode Zen) ja vem com ela preenchida e pode ser salvo assim.
      const publicKey = typeof provider.publicKey === 'string' ? provider.publicKey : '';
      form.key.value = publicKey;
      form.key.placeholder = provider.key === 'none'
        ? t('pr.keyPlaceholderNone')
        : (publicKey ? t('pr.keyPlaceholderOptional') : t('pr.keyPlaceholderKey'));
      form.models.value = '';
      if (String(provider.baseURL || '').includes('{account_id}')) {
        form.hint.textContent = t('pr.cloudflareHint');
        form.hint.hidden = false;
      } else {
        form.hint.hidden = true;
        form.hint.textContent = '';
      }
      setProviderFeedback(provider.key === 'none'
        ? t('pr.filledNone')
        : (publicKey ? t('pr.filledPublic') : t('pr.filledKey')));
      form.root.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      (provider.key === 'none' ? form.detect : form.key)?.focus();
    });
    action('remove-provider', async button => {
      const id = button.dataset.id || '';
      const name = button.dataset.name || id;
      if (!id) return;
      if (!window.confirm(t('pr.removeConfirm', { name }))) return;
      button.disabled = true;
      try {
        const result = await api.removeProvider({ id });
        const message = result?.reloadPending ? t('pr.removedReload') : t('pr.removed');
        logActivity(t('pr.removedLog', { name }));
        toast(message, 6000);
        providerNotice = { text: '', kind: '' };
        await refreshProviders();
        renderDashboard();
      } catch (error) { toast(cleanIpcMessage(error), 9000); button.disabled = false; }
    });

    // Agentes: filtro em memoria (a lista e pequena) e abertura das pastas/arquivo pelo sistema.
    const agentSearch = content.querySelector('.archive-dash-agent-search');
    if (agentSearch) {
      agentSearch.oninput = () => { agentFilter = agentSearch.value; rerenderKeepingFocus('.archive-dash-agent-search'); };
      if (agentFilter) {
        agentSearch.focus();
        try { agentSearch.setSelectionRange(agentSearch.value.length, agentSearch.value.length); } catch {}
      }
    }
    action('open-agents-folder', async button => {
      const target = button.dataset.target === 'install' ? 'install' : 'config';
      try {
        const result = await api.openAgentsFolder({ target });
        if (result?.opened) {
          logActivity(t('agents.folderLog', { path: result.folder }));
          toast(t('opened.folder', { path: result.folder }), 6000);
        } else {
          toast(t('opened.fail', { msg: result?.error || t('err.generic') }), 9000);
        }
      } catch (error) { toast(t('opened.fail', { msg: cleanIpcMessage(error) }), 9000); }
    });
    action('open-config-folder', async () => {
      try {
        const result = await api.openConfigFolder();
        if (result?.opened) {
          logActivity(t('sys.opened', { path: result.folder }));
          toast(t('opened.folder', { path: result.folder }), 6000);
        } else {
          toast(t('opened.fail', { msg: result?.error || t('err.generic') }), 9000);
        }
      } catch (error) { toast(t('opened.fail', { msg: cleanIpcMessage(error) }), 9000); }
    });
    action('open-agent', async button => {
      try {
        const result = await api.openAgent({ id: button.dataset.id || '' });
        if (result?.opened) {
          logActivity(t('agents.agentFileLog', { id: result.id }));
          toast(t('opened.agentFile', { path: result.file }), 6000);
        } else {
          toast(t('opened.fileFail', { msg: result?.error || t('err.generic') }), 9000);
        }
      } catch (error) { toast(t('opened.fileFail', { msg: cleanIpcMessage(error) }), 9000); }
    });

    // Skills: filtro em memoria sobre a lista inteira; so um lote de cards vira DOM.
    const skillSearch = content.querySelector('.archive-dash-skill-search');
    if (skillSearch) {
      skillSearch.oninput = () => {
        skillFilter = skillSearch.value;
        skillLimit = SKILL_PAGE_SIZE;
        rerenderKeepingFocus('.archive-dash-skill-search');
      };
      if (skillFilter) {
        skillSearch.focus();
        try { skillSearch.setSelectionRange(skillSearch.value.length, skillSearch.value.length); } catch {}
      }
    }
    action('skills-more', () => {
      skillLimit = Math.max(SKILL_PAGE_SIZE, Math.floor(Number(skillLimit) || SKILL_PAGE_SIZE)) + SKILL_PAGE_SIZE;
      rerenderKeepingScroll();
    });
    action('open-skills-folder', async button => {
      const target = button.dataset.target || 'config';
      try {
        const result = await api.openSkillsFolder({ target });
        if (result?.opened) {
          logActivity(t('sk.folderLog', { path: result.folder }));
          toast(t('opened.folder', { path: result.folder }), 6000);
        } else {
          toast(t('opened.fail', { msg: result?.error || t('err.generic') }), 9000);
        }
      } catch (error) { toast(t('opened.fail', { msg: cleanIpcMessage(error) }), 9000); }
    });
    action('open-skill-folder', async button => {
      try {
        const result = await api.openSkillsFolder({ target: button.dataset.id });
        if (result?.opened) {
          logActivity(t('sk.skillFolderLog', { path: result.folder }));
          toast(t('opened.folder', { path: result.folder }), 6000);
        } else {
          toast(t('opened.fail', { msg: result?.error || t('err.generic') }), 9000);
        }
      } catch (error) { toast(t('opened.fail', { msg: cleanIpcMessage(error) }), 9000); }
    });
    action('open-skill', async button => {
      try {
        const result = await api.openSkill({ id: button.dataset.id });
        if (result?.opened) {
          logActivity(t('sk.fileLog', { id: result.id }));
          toast(t('opened.skillFile', { path: result.file }), 6000);
        } else {
          toast(t('opened.fileFail', { msg: result?.error || t('err.generic') }), 9000);
        }
      } catch (error) { toast(t('opened.fileFail', { msg: cleanIpcMessage(error) }), 9000); }
    });
  }

  function renderDashboard() {
    const el = dashboardEl;
    if (!el || !el.isConnected) return;
    const view = DASH_VIEWS.find(([id]) => id === dashView) || DASH_VIEWS[0];
    el.querySelectorAll('.archive-dash-nav button').forEach(button => {
      const active = button.dataset.view === dashView;
      button.dataset.active = String(active);
      button.setAttribute('aria-current', active ? 'page' : 'false');
    });
    const title = el.querySelector('.archive-dash-title');
    const sub = el.querySelector('.archive-dash-sub');
    const label = viewLabel(view[0]);
    if (title) title.textContent = label;
    if (sub) sub.textContent = dashView === 'overview'
      ? (dashData?.projectDir || t('hub.eyebrow')) + (dashData?.mcp ? ' · MCP: ' + dashData.mcp : '')
      : label + ' · Archive Code v' + (dashData?.version || '2.11.0');
    const content = el.querySelector('.archive-dash-content');
    if (!content) return;
    content.dataset.view = dashView;
    content.innerHTML = viewTemplate(dashView);
    bindDashboardView(content);
  }

  function notifyUpdate(state) {
    if (!state) return;
    if (!state.hasUpdate || !state.latestVersion) return;
    if (updateNotified === state.latestVersion) return;
    updateNotified = state.latestVersion;
    toast('Atualização ' + state.latestVersion + ' disponível. O Archive Code instala sozinho em instantes; acompanhe em Configurações → Atualizações.', 12000);
    logActivity('Atualização ' + state.latestVersion + ' detectada.');
  }

  function acceptUpdateState(state) {
    if (!state || typeof state !== 'object') return;
    updateState = state;
    notifyUpdate(state);
    if (dashboardEl && dashView === 'updates') renderDashboard();
  }

  async function refreshUpdateState(check) {
    try {
      const state = check && api.updateCheck ? await api.updateCheck() : await api.updateStatus?.();
      acceptUpdateState(state);
    } catch (error) { console.warn('[Archive][Update]', error?.message || String(error)); }
  }

  // ---------------------------------------------------------------- Densidade da barra
  // A barra e nowrap: nunca quebra para segunda linha. Em compositor estreito (ou com label
  // temporario maior, como "Trocando…" e "Criando…"), a densidade compacta
  // padding/fonte/esconde a marca antes de faltar espaco. Medida pela largura real da barra.
  const toolbarObservers = new WeakMap();
  // Limites de largura da barra (clientWidth). Medido ao vivo com resize real da janela
  // (vw 1400 -> 520): com os cortes em 645/720/810 a barra fica com overflow 0 tanto em
  // repouso quanto com os labels temporarios ("Trocando…", "Criando…", "Melhorando…").
  function updateToolbarDensity(bar) {
    // Largura border-box da barra: estavel mesmo quando a densidade muda o padding.
    const width = bar.clientWidth;
    let density = width < 645 ? 'tight' : width < 720 ? 'narrow' : width < 810 ? 'medium' : 'wide';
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
      const mark = document.createElement('button');
      mark.type = 'button';
      mark.className = 'archive-wordmark';
      mark.setAttribute('aria-label', 'Abrir as Configurações do Archive Code');
      mark.setAttribute('aria-keyshortcuts', 'Control+Shift+D');
      mark.title = 'Configurações do Archive Code: geral, agentes, tarefas, notas, atividade, aparência e atualizações (Ctrl+Shift+D)';
      mark.innerHTML = '<span class="archive-wordmark-mark" aria-hidden="true">A</span><span class="archive-wordmark-name">ARCHIVE</span><span class="archive-wordmark-code">CODE</span>';
      mark.onclick = () => openDashboard();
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
        <button type="button" class="archive-jailbreak-lib" data-active="false" title="Biblioteca de jailbreaks do projeto e colar texto">Jailbreak</button>`;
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
    requestAnimationFrame(() => { scheduled = false; dismissNativeSettingsSurface(); mount(); });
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

  // Atalhos do hub: Ctrl+Shift+D alterna, Ctrl+, abre; Esc fecha. Capturado antes do app
  // para o Ctrl+, não abrir a tela nativa de Preferências do OpenCode.
  window.addEventListener('keydown', event => {
    const key = String(event.key || '').toLowerCase();
    if (event.ctrlKey && !event.altKey && key === ',') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!dashboardEl) openDashboard();
      return;
    }
    if (event.ctrlKey && event.shiftKey && !event.altKey && key === 'd') {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (dashboardEl) closeDashboard(); else openDashboard();
      return;
    }
    if (event.key === 'Escape' && dashboardEl) {
      const tag = (event.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || event.target?.isContentEditable) return;
      closeDashboard();
    }
  }, true);

  // A janela nativa de Preferências (quando aberta por menu, menu de contexto ou atalho do
  // processo principal) pede ao hub que apareça ao fechar.
  api.onHubRequest?.(() => { if (!dashboardEl) openDashboard(); });
  api.onUpdateState?.(acceptUpdateState);

  mount();
  dismissNativeSettingsSurface();
  api.get().then(value => {
    apply(value);
    if (value?.dashboard !== false) {
      try {
        if (!sessionStorage.getItem('archive.dashAutoShown')) {
          sessionStorage.setItem('archive.dashAutoShown', '1');
          setTimeout(() => { if (!dashboardEl && !document.querySelector('.archive-modal')) openDashboard(); }, 800);
        }
      } catch {}
    }
  }).catch(error => toast(error.message || String(error)));
  api.autoWarpGet?.().then(value => { applyAutoWarp(!!value?.enabled); if (autoWarpEnabled) scheduleAutoWarpCheck(800); }).catch(() => {});
  loadContinuation();
  refreshUpdateState(false);
  setInterval(warpStatus, 15000);
  setInterval(checkAutoWarp, 5000);
  setInterval(checkContinuation, 1500);

  window.addEventListener('error', event => { console.error('[Archive] erro na página:', event.message); });
})();
