(() => {
  const api = window.archive;
  if (!api) { console.error('[Archive] API ausente no preload.'); return; }

  let settings, original, toastTimer, rotating = false, wallpaperFile = null, wallpaperUrl = '';

  function toast(message, duration = 7000) {
    document.getElementById('archive-toast')?.remove();
    const el = document.createElement('div');
    el.id = 'archive-toast';
    el.className = 'archive-toast';
    el.setAttribute('role', 'status');
    el.textContent = message;
    document.body.append(el);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), duration);
  }

  function setWallpaperImage(dataUrl) {
    const root = document.documentElement;
    if (dataUrl) root.style.setProperty('--archive-wallpaper-image', 'url("' + String(dataUrl).replace(/["\\]/g, '\\$&') + '")');
    else root.style.removeProperty('--archive-wallpaper-image');
  }

  function updateWallpaperButton() {
    const mode = !settings ? 'default' : settings.wallpaper === false ? 'off' : settings.wallpaperImage ? 'custom' : 'default';
    const name = settings?.wallpaperImage ? String(settings.wallpaperImage).split(/[\\/]/).pop() : '';
    document.querySelectorAll('.archive-wallpaper').forEach(b => {
      b.dataset.active = mode;
      b.title = mode === 'off'
        ? 'Fundo desligado · escolher uma imagem do PC'
        : mode === 'custom'
          ? 'Fundo personalizado: ' + (name || 'imagem') + ' · trocar imagem'
          : 'Fundo padrão · escolher uma imagem do PC';
    });
  }

  // O main devolve a imagem como data URL (file:// e bloqueado no renderer). O token
  // wallpaperFile descarta respostas de uma troca anterior que cheguem fora de ordem.
  function applyWallpaper(file) {
    const target = typeof file === 'string' ? file : '';
    if (!target) {
      wallpaperUrl = '';
      setWallpaperImage('');
      updateWallpaperButton();
      return Promise.resolve(null);
    }
    return api.wallpaperGet().then(result => {
      if (wallpaperFile !== target) return result;
      if (result?.dataUrl) {
        wallpaperUrl = result.dataUrl;
        setWallpaperImage(result.dataUrl);
      } else {
        wallpaperUrl = '';
        setWallpaperImage('');
        if (result?.error) toast('Fundo personalizado indisponível: ' + result.error);
      }
      updateWallpaperButton();
      return result;
    }).catch(error => {
      if (wallpaperFile !== target) return null;
      wallpaperUrl = '';
      setWallpaperImage('');
      toast('Não foi possível carregar o fundo: ' + (error?.message || String(error)));
      return null;
    });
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
    const image = typeof value.wallpaperImage === 'string' ? value.wallpaperImage : '';
    if (image !== wallpaperFile) {
      wallpaperFile = image;
      applyWallpaper(image);
    } else {
      updateWallpaperButton();
    }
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

  function normalizeText(text) {
    return String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  // Modal de Skills: lista as skills nativas (instalacao + usuario), filtra em memoria e
  // abre o SKILL.md ou a pasta no editor/Explorador. Nunca monta mais de 200 itens de DOM.
  const SKILLS_RENDER_CAP = 200;

  function openSkillsModal() {
    document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-modal archive-skills-modal';
    dialog.innerHTML = `
      <h2>Archive Code · Skills</h2>
      <p>Skills nativas carregadas de <code>runtime/defaults/skills</code> e da pasta do usuário <code>~/.config/archive/skills</code>. Filtre por nome, id ou descrição; abra o <code>SKILL.md</code> no editor padrão ou a pasta no Explorador.</p>
      <div class="archive-sk-toolbar">
        <input class="archive-sk-search" type="search" placeholder="Filtrar skills por nome, id ou descrição…" aria-label="Filtrar skills" autocomplete="off">
        <button type="button" class="archive-sk-open-folder" data-target="install" title="Abrir a pasta de skills da instalação">Pasta da instalação</button>
        <button type="button" class="archive-sk-open-folder" data-target="config" title="Abrir a pasta de skills do usuário">Pasta do usuário</button>
        <button type="button" class="archive-sk-refresh" title="Reler as pastas de skills">Atualizar</button>
      </div>
      <p class="archive-sk-count" role="status">Carregando skills…</p>
      <ul class="archive-sk-list" role="list" aria-label="Skills"></ul>
      <footer class="archive-sk-footer">
        <button type="button" class="archive-sk-close archive-cancel">Fechar</button>
      </footer>`;

    const search = dialog.querySelector('.archive-sk-search');
    const list = dialog.querySelector('.archive-sk-list');
    const count = dialog.querySelector('.archive-sk-count');
    const btnRefresh = dialog.querySelector('.archive-sk-refresh');
    const btnClose = dialog.querySelector('.archive-sk-close');
    let skills = [];
    let busy = false;

    function render() {
      if (!list) return;
      list.replaceChildren();
      const terms = normalizeText(search.value.trim()).split(/\s+/).filter(Boolean);
      const matched = skills.filter(skill => {
        if (!terms.length) return true;
        const haystack = normalizeText([skill.name, skill.id, skill.description].join(' '));
        return terms.every(term => haystack.includes(term));
      });
      const shown = matched.slice(0, SKILLS_RENDER_CAP);
      count.textContent = (terms.length ? matched.length + ' de ' + skills.length : String(skills.length))
        + (skills.length === 1 ? ' skill' : ' skills')
        + (terms.length ? ' · filtro: ' + search.value.trim() : '')
        + (matched.length > shown.length ? ' · mostrando as ' + shown.length + ' primeiras' : '');
      if (!shown.length) {
        const empty = document.createElement('li');
        empty.className = 'archive-sk-empty';
        empty.textContent = skills.length ? 'Nenhuma skill corresponde ao filtro.' : 'Nenhuma skill encontrada nas pastas de skills.';
        list.append(empty);
        return;
      }
      for (const skill of shown) {
        const item = document.createElement('li');
        item.className = 'archive-sk-item';
        const main = document.createElement('div');
        main.className = 'archive-sk-main';
        const name = document.createElement('span');
        name.className = 'archive-sk-name';
        name.textContent = skill.name || skill.id;
        const id = document.createElement('span');
        id.className = 'archive-sk-id';
        id.textContent = skill.id + ' · ' + (skill.source === 'install' ? 'instalação' : 'usuário');
        main.append(name, id);
        if (skill.description) {
          const desc = document.createElement('span');
          desc.className = 'archive-sk-desc';
          desc.textContent = skill.description;
          main.append(desc);
        }
        const actions = document.createElement('div');
        actions.className = 'archive-sk-actions';
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'archive-sk-open';
        open.dataset.id = skill.id;
        open.textContent = 'Abrir SKILL.md';
        open.title = skill.file || '';
        const folder = document.createElement('button');
        folder.type = 'button';
        folder.className = 'archive-sk-dir';
        folder.dataset.id = skill.id;
        folder.textContent = 'Pasta';
        folder.title = skill.dir || '';
        actions.append(open, folder);
        item.append(main, actions);
        list.append(item);
      }
    }

    async function load() {
      if (busy) return;
      busy = true;
      btnRefresh.disabled = true;
      count.textContent = 'Lendo skills…';
      try {
        const data = await api.skillsList();
        skills = Array.isArray(data?.skills) ? data.skills : [];
        render();
      } catch (error) {
        skills = [];
        list.replaceChildren();
        count.textContent = 'Não foi possível ler as skills: ' + (error?.message || String(error));
      } finally {
        busy = false;
        btnRefresh.disabled = false;
      }
    }

    search.oninput = render;
    btnRefresh.onclick = () => load();
    btnClose.onclick = () => closeModal(dialog);
    dialog.querySelectorAll('.archive-sk-open-folder').forEach(btn => {
      btn.onclick = async () => {
        try {
          const result = await api.skillsFolder({ target: btn.dataset.target });
          if (!result?.opened && result?.error) toast('Não foi possível abrir a pasta: ' + result.error);
        } catch (error) { toast(error.message || String(error)); }
      };
    });
    list.onclick = async event => {
      const btn = event.target.closest('button');
      if (!btn || !btn.dataset.id) return;
      btn.disabled = true;
      try {
        const result = btn.classList.contains('archive-sk-open')
          ? await api.skillsOpen({ id: btn.dataset.id })
          : await api.skillsFolder({ target: btn.dataset.id });
        if (!result?.opened && result?.error) count.textContent = 'Não foi possível abrir: ' + result.error;
      } catch (error) { count.textContent = 'Não foi possível abrir: ' + (error.message || String(error)); }
      finally { btn.disabled = false; }
    };
    dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });
    document.body.append(dialog);
    dialog.showModal();
    load();
  }

  // Modal de Fundo: escolhe uma imagem do PC (dialogo nativo no main), volta ao padrao ou
  // desliga o fundo. O preview usa a mesma data URL ja carregada pelo applyWallpaper.
  function openWallpaperModal() {
    document.querySelectorAll('.archive-modal').forEach(closeModal);
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-modal archive-wallpaper-modal';
    dialog.innerHTML = `
      <h2>Archive Code · Plano de fundo</h2>
      <p>Escolha uma imagem do seu PC (PNG, JPG, WEBP, GIF, BMP ou AVIF, até 30 MB). O fundo escolhido vale na hora, em toda a interface. “Usar fundo padrão” volta à arte original; “Sem fundo” deixa a tela escura lisa.</p>
      <div class="archive-wp-preview" aria-hidden="true"></div>
      <p class="archive-wp-current"></p>
      <p class="archive-wp-note" role="status"></p>
      <div class="archive-wp-actions">
        <button type="button" class="archive-wp-choose archive-primary">Escolher imagem do PC…</button>
        <button type="button" class="archive-wp-default">Usar fundo padrão</button>
        <button type="button" class="archive-wp-off">Sem fundo</button>
        <span class="archive-wp-spacer"></span>
        <button type="button" class="archive-wp-close archive-cancel">Fechar</button>
      </div>`;

    const preview = dialog.querySelector('.archive-wp-preview');
    const current = dialog.querySelector('.archive-wp-current');
    const note = dialog.querySelector('.archive-wp-note');
    const btnChoose = dialog.querySelector('.archive-wp-choose');
    const btnDefault = dialog.querySelector('.archive-wp-default');
    const btnOff = dialog.querySelector('.archive-wp-off');
    const btnClose = dialog.querySelector('.archive-wp-close');
    let busy = false;

    function update() {
      const off = settings?.wallpaper === false;
      const file = settings?.wallpaperImage || '';
      const mode = off ? 'off' : file ? 'custom' : 'default';
      preview.dataset.mode = mode;
      preview.style.backgroundImage = mode === 'custom' && wallpaperUrl ? 'url("' + String(wallpaperUrl).replace(/["\\]/g, '\\$&') + '")' : '';
      if (mode === 'off') current.textContent = 'Sem fundo: a interface usa o fundo escuro liso.';
      else if (mode === 'custom') current.textContent = 'Fundo personalizado: ' + file;
      else current.textContent = 'Fundo padrão: arte original do Archive Code (Tropa.jpg).';
      current.title = mode === 'custom' ? file : '';
      btnDefault.disabled = busy || mode === 'default';
      btnOff.disabled = busy || mode === 'off';
      btnChoose.disabled = busy;
      btnChoose.textContent = busy ? 'Abrindo…' : 'Escolher imagem do PC…';
    }

    async function refreshPreview() {
      if (settings?.wallpaper !== false && settings?.wallpaperImage && !wallpaperUrl) {
        try {
          const result = await api.wallpaperGet();
          if (result?.dataUrl) { wallpaperUrl = result.dataUrl; setWallpaperImage(result.dataUrl); }
          else if (result?.error) note.textContent = 'Imagem atual indisponível: ' + result.error;
        } catch (error) { note.textContent = error.message || String(error); }
      }
      update();
    }

    btnChoose.onclick = async () => {
      if (busy) return;
      busy = true;
      note.textContent = '';
      update();
      try {
        const result = await api.wallpaperChoose();
        if (result?.canceled) return;
        wallpaperUrl = result?.dataUrl || '';
        if (result?.settings) {
          settings = result.settings;
          wallpaperFile = result.settings.wallpaperImage || '';
        }
        setWallpaperImage(wallpaperUrl);
        updateWallpaperButton();
        update();
        note.textContent = 'Fundo aplicado: ' + (result?.name || 'imagem');
      } catch (error) {
        note.textContent = 'Não foi possível usar essa imagem: ' + (error?.message || String(error));
      } finally {
        busy = false;
        update();
      }
    };

    btnDefault.onclick = async () => {
      if (busy) return;
      busy = true;
      note.textContent = '';
      update();
      try {
        const next = await api.save({ wallpaperImage: '', wallpaper: true });
        settings = next;
        wallpaperFile = '';
        wallpaperUrl = '';
        setWallpaperImage('');
        apply(next);
        note.textContent = 'Fundo padrão restaurado.';
      } catch (error) { note.textContent = 'Não foi possível restaurar o fundo: ' + (error.message || String(error)); }
      finally { busy = false; update(); }
    };

    btnOff.onclick = async () => {
      if (busy) return;
      busy = true;
      note.textContent = '';
      update();
      try {
        const next = await api.save({ wallpaper: false });
        settings = next;
        apply(next);
        note.textContent = 'Fundo desligado.';
      } catch (error) { note.textContent = 'Não foi possível desligar o fundo: ' + (error.message || String(error)); }
      finally { busy = false; update(); }
    };

    btnClose.onclick = () => closeModal(dialog);
    dialog.addEventListener('cancel', e => { e.preventDefault(); closeModal(dialog); });
    document.body.append(dialog);
    dialog.showModal();
    update();
    refreshPreview();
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
      const ok = state?.Reason === 'ok';
      toast(ok ? 'IP novo verificado' : 'Não foi possível trocar o IP do WARP.', ok ? 6000 : 12000);
      await warpStatus();
    }
    catch (error) { toast(error.message || String(error)); }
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
    try { const state = await api.useSystem(); toast(state.Message); await warpStatus(); }
    catch (error) { toast(error.message || String(error)); }
    finally {
      rotating = false;
      document.querySelectorAll('.archive-system,.archive-rotate').forEach(button => { button.disabled = false; });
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
  // Botao de microfone ao lado do Enviar: grava PCM mono pelo Web Audio (16 kHz), envia ao main
  // (IPC archive:speech-transcribe -> whisper.cpp local) e insere o texto reconhecido no compositor.
  const MIC_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0"/><path d="M12 18v3"/><path d="M8.5 21h7"/></svg>';
  const STOP_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2"/></svg>';
  const SPIN_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/></svg>';
  const MIC_STATES = {
    idle: { label: 'Ditar por voz', title: 'Ditar por voz: fale o prompt e o Archive Code transcreve no compositor (whisper.cpp local)', icon: MIC_ICON },
    starting: { label: 'Abrindo microfone', title: 'Abrindo o microfone…', icon: SPIN_ICON },
    recording: { label: 'Parar gravação e transcrever', title: 'Gravando… clique para parar e transcrever o prompt', icon: STOP_ICON },
    transcribing: { label: 'Transcrevendo áudio', title: 'Transcrevendo o áudio com o whisper.cpp local…', icon: SPIN_ICON }
  };
  const DICTATION_MAX_MS = 180000;
  // ScriptProcessor entrega blocos de 2048 amostras (~128 ms a 16 kHz): ao parar, espera uma
  // cauda para o ultimo bloco chegar antes de cortar tracks/contexto.
  const DICTATION_TAIL_MS = 320;
  const dictation = { state: 'idle', stream: null, ctx: null, source: null, proc: null, mute: null, timer: 0, chunks: [], frames: 0, sampleRate: 16000 };
  let dictationPendingSend = false;
  const dictationLog = (...args) => console.info('[Archive][Ditado]', ...args);

  function applyDictationButtons() {
    const meta = MIC_STATES[dictation.state] || MIC_STATES.idle;
    document.querySelectorAll('.archive-mic').forEach(button => {
      button.dataset.state = dictation.state;
      button.setAttribute('aria-label', meta.label);
      button.setAttribute('aria-pressed', String(dictation.state === 'recording'));
      button.title = meta.title;
      if (button.dataset.icon !== dictation.state) {
        button.innerHTML = meta.icon;
        button.dataset.icon = dictation.state;
      }
    });
  }

  function setDictationState(state) {
    dictation.state = state;
    applyDictationButtons();
  }

  function cleanupDictationAudio() {
    clearTimeout(dictation.timer);
    dictation.timer = 0;
    const { stream, ctx, source, proc, mute } = dictation;
    dictation.stream = dictation.ctx = dictation.source = dictation.proc = dictation.mute = null;
    if (proc) { try { proc.onaudioprocess = null; proc.disconnect(); } catch {} }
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

  async function startDictation() {
    if (dictation.state !== 'idle') return;
    if (!api.speechTranscribe || !api.speechStatus) return toast('Ditado por voz indisponível neste build.');
    if (!navigator.mediaDevices?.getUserMedia) return toast('Este computador não expôs o microfone para o app.');
    setDictationState('starting');
    let micStatus;
    try { micStatus = await api.speechStatus(); }
    catch (error) { setDictationState('idle'); return toast('Ditado: ' + (error?.message || String(error)), 12000); }
    if (!micStatus?.available) {
      setDictationState('idle');
      const detail = micStatus && micStatus.binaryExists === false
        ? 'binário whisper-cli.exe ausente'
        : 'modelo do Whisper ausente em ' + ((micStatus?.modelDirs || [])[0] || 'runtime\\whisper\\models');
      return toast('Ditado indisponível: ' + detail + '. Rode tools\\whisper-setup.js para instalar.', 14000);
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx({ sampleRate: 16000 });
      await ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      const proc = ctx.createScriptProcessor(2048, 1, 1);
      const mute = ctx.createGain();
      mute.gain.value = 0;
      dictation.stream = stream; dictation.ctx = ctx; dictation.source = source; dictation.proc = proc; dictation.mute = mute;
      dictation.chunks = []; dictation.frames = 0; dictation.sampleRate = ctx.sampleRate || 16000;
      dictationPendingSend = false;
      proc.onaudioprocess = event => {
        if (dictation.proc !== proc) return;
        const input = event.inputBuffer.getChannelData(0);
        const copy = new Float32Array(input.length);
        copy.set(input);
        dictation.chunks.push(copy);
        dictation.frames += copy.length;
      };
      source.connect(proc);
      proc.connect(mute);
      mute.connect(ctx.destination);
      for (const track of stream.getAudioTracks()) track.onended = () => { if (dictation.state === 'recording') stopDictation(); };
      dictation.timer = setTimeout(() => {
        if (dictation.state === 'recording') { toast('Ditado: limite de 3 minutos atingido; transcrevendo…', 6000); stopDictation(); }
      }, DICTATION_MAX_MS);
      setDictationState('recording');
      dictationLog('gravação iniciada | sampleRate:', dictation.sampleRate, '| microfone:', stream.getAudioTracks()[0]?.label || '?');
      toast('Gravando… fale o prompt e clique no microfone de novo para parar e transcrever.', 6000);
    } catch (error) {
      cleanupDictationAudio();
      setDictationState('idle');
      const name = error?.name || '';
      toast(name === 'NotAllowedError' || name === 'SecurityError'
        ? 'Microfone bloqueado: permita o acesso ao microfone nas configurações de privacidade do Windows.'
        : 'Não foi possível abrir o microfone: ' + (error?.message || String(error)), 12000);
    }
  }

  async function stopDictation() {
    if (dictation.state !== 'recording') return;
    clearTimeout(dictation.timer);
    dictation.timer = 0;
    setDictationState('transcribing');
    // Deixa o ultimo bloco do ScriptProcessor chegar antes de cortar tracks/contexto.
    await sleep(DICTATION_TAIL_MS);
    const chunks = dictation.chunks;
    const frames = dictation.frames;
    const rate = dictation.sampleRate;
    const seconds = frames / Math.max(1, rate);
    cleanupDictationAudio();
    try {
      if (!frames) {
        dictationPendingSend = false;
        setDictationState('idle');
        return toast('Nenhum áudio capturado. Clique no microfone e fale de novo.', 6000);
      }
      const all = new Float32Array(frames);
      let offset = 0;
      for (const chunk of chunks) { all.set(chunk, offset); offset += chunk.length; }
      const pcm = new Int16Array(frames);
      for (let i = 0; i < frames; i++) {
        const s = Math.max(-1, Math.min(1, all[i]));
        pcm[i] = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
      }
      const bytes = new Uint8Array(pcm.buffer);
      let binary = '';
      const step = 0x8000;
      for (let i = 0; i < bytes.length; i += step) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + step));
      const pcm16Base64 = btoa(binary);
      dictationLog('gravação parada | segundos:', seconds.toFixed(2), '| PCM bytes:', bytes.length);
      toast('Transcrevendo o áudio…', 8000);
      const result = await api.speechTranscribe({ pcm16Base64, sampleRate: rate, language: 'pt' });
      dictationLog('transcrição:', JSON.stringify({ ok: result?.ok, ms: result?.ms, silent: result?.silent, code: result?.code, text: result?.text ? String(result.text).slice(0, 120) : '' }));
      if (!result?.ok) {
        dictationPendingSend = false;
        setDictationState('idle');
        return toast('Ditado: ' + (result?.error || 'falha ao transcrever.'), 12000);
      }
      const text = String(result.text || '').replace(/\s+/g, ' ').trim();
      if (!text) {
        dictationPendingSend = false;
        setDictationState('idle');
        return toast(result?.silent ? 'Nenhuma fala reconhecida. Fale mais perto do microfone e tente de novo.' : 'Nada foi reconhecido. Fale mais perto do microfone e tente de novo.', 8000);
      }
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
      toast('Prompt ditado e inserido (' + (seconds < 10 ? seconds.toFixed(1) : Math.round(seconds)) + 's de áudio). Revise antes de enviar.', 6000);
    } catch (error) {
      dictationPendingSend = false;
      setDictationState('idle');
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
  // Limites da barra 2.11.2 (com os botoes Skills e Fundo): os cortes antigos 564/638/730
  // foram medidos sem esses dois botoes; o loop de overflow abaixo garante que qualquer
  // estimativa otimista nunca quebre linha nem esconda botao.
  function updateToolbarDensity(bar) {
    // Largura border-box da barra: estavel mesmo quando a densidade muda o padding.
    const width = bar.clientWidth;
    let density = width < 660 ? 'tight' : width < 738 ? 'narrow' : width < 832 ? 'medium' : 'wide';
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
    bar.querySelectorAll('.archive-skills').forEach(b => { b.onclick = () => openSkillsModal(); });
    bar.querySelectorAll('.archive-wallpaper').forEach(b => { b.onclick = () => openWallpaperModal(); });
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
        <button type="button" class="archive-rotate" title="Reconectar o túnel Cloudflare WARP">WarpRotate</button>
        <button type="button" class="archive-system" title="Desligar o WARP e usar a conexão normal do computador">Internet normal</button>
        <button type="button" class="archive-autowarp" aria-pressed="false" title="Auto WARP: ao aparecer a mensagem de limite grátis no chat, troca o IP do WARP e envia a continuação automaticamente">Auto WARP</button>
        <button type="button" class="archive-jailbreak" title="Cria uma conversa nova com a skill jailbreak-creator-v12 e começa pela entrevista">Criar Jailbreak</button>
        <button type="button" class="archive-improve" title="Reescreve o prompt do compositor: usa o modelo conectado e cai para organização local se a IA falhar">✦ Melhorar</button>
        <button type="button" class="archive-undo" hidden title="Restaurar o texto original">Desfazer</button>
        <button type="button" class="archive-jailbreak-lib" data-active="false" title="Biblioteca de jailbreaks do projeto e colar texto">Jailbreak</button>
        <button type="button" class="archive-skills" title="Lista as skills nativas, abre o SKILL.md e a pasta de skills">Skills</button>
        <button type="button" class="archive-wallpaper" data-active="default" title="Escolher uma imagem do PC como plano de fundo">Fundo</button>`;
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

  mount();
  api.get().then(value => { apply(value); }).catch(error => toast(error.message || String(error)));
  api.autoWarpGet?.().then(value => { applyAutoWarp(!!value?.enabled); if (autoWarpEnabled) scheduleAutoWarpCheck(800); }).catch(() => {});
  setInterval(warpStatus, 15000);
  setInterval(checkAutoWarp, 5000);

  window.addEventListener('error', event => { console.error('[Archive] erro na página:', event.message); });
})();
