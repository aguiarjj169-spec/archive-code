(() => {
  const api = window.archive;
  if (!api) return;
  function openProvider() {
    if (document.querySelector('.archive-provider-dialog')) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-modal archive-provider-dialog';
    dialog.innerHTML = '<form><h2>Adicionar provedor customizado</h2><p>API compatível com OpenAI. Salva no serviço local deste computador.</p><label>Nome<input name="providerName" maxlength="100" required autocomplete="off" placeholder="Meu provedor"></label><label>Base URL<input name="baseURL" type="url" required autocomplete="off" placeholder="https://api.exemplo.com/v1"></label><label>API key<input name="apiKey" type="password" autocomplete="new-password" placeholder="Opcional para APIs locais sem autenticação"></label><button type="button" class="archive-detect-models">Detectar modelos</button><label>Modelos<textarea name="models" placeholder="Detecte os modelos ou informe um ID por linha" aria-label="IDs dos modelos"></textarea></label><p class="archive-provider-feedback" role="status" aria-live="polite"></p><footer><button type="button" class="archive-cancel">Cancelar</button><button type="submit" class="archive-primary archive-save-provider">Salvar provedor</button></footer></form>';
    const form = dialog.querySelector('form');
    const field = name => form.elements.namedItem(name);
    const feedback = dialog.querySelector('.archive-provider-feedback');
    const detect = dialog.querySelector('.archive-detect-models');
    const save = dialog.querySelector('.archive-save-provider');
    let busy = false, detectedText;
    const connection = () => ({ baseURL: field('baseURL').value.trim(), apiKey: field('apiKey').value.trim() });
    const close = () => { if (busy) return; dialog.close(); dialog.remove(); };
    dialog.querySelector('.archive-cancel').onclick = close;
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    function lock(value) { busy = value; detect.disabled = value; save.disabled = value; dialog.querySelector('.archive-cancel').disabled = value; }
    for (const name of ['baseURL', 'apiKey']) field(name).addEventListener('input', () => {
      if (detectedText !== undefined && field('models').value === detectedText) field('models').value = '';
      detectedText = undefined; feedback.textContent = '';
    });
    async function discover() {
      if (!field('baseURL').reportValidity()) return;
      const input = connection();
      feedback.textContent = 'Consultando /models…';
      const result = await api.detectModels(input);
      if (JSON.stringify(connection()) !== JSON.stringify(input)) throw Error('A conexão mudou durante a detecção. Detecte novamente.');
      detectedText = result.models.join('\n'); field('models').value = detectedText;
      feedback.textContent = result.models.length + ' modelo(s) encontrado(s). Revise a lista antes de salvar.';
    }
    detect.onclick = async () => {
      if (busy) return; lock(true);
      try { await discover(); } catch (error) { feedback.textContent = error.message; }
      finally { lock(false); }
    };
    form.onsubmit = async event => {
      event.preventDefault(); if (busy || !form.reportValidity()) return;
      lock(true);
      try {
        if (!field('models').value.trim()) await discover();
        const result = await api.saveProvider({ ...connection(), name: field('providerName').value.trim(), models: field('models').value.split(/\r?\n/).map(id => id.trim()).filter(Boolean) });
        feedback.textContent = result.reloadPending ? 'Provedor salvo. Reabra o Archive Code para carregar os modelos.' : 'Provedor salvo. Os modelos já estão disponíveis no seletor.';
        form.querySelectorAll('input,textarea').forEach(input => { input.disabled = true; });
        field('apiKey').value = '';
        save.hidden = true; detect.hidden = true;
        dialog.querySelector('.archive-cancel').textContent = 'Fechar';
      } catch (error) { feedback.textContent = error.message; }
      finally { lock(false); }
    };
    document.body.append(dialog);
    dialog.showModal();
    field('providerName').focus();
  }
  function mount() {
    for (const panel of document.querySelectorAll('.settings-providers')) {
      if (panel.querySelector('.archive-provider-card')) continue;
      const card = document.createElement('section');
      card.className = 'settings-section archive-provider-card';
      card.innerHTML = '<h3 class="settings-section-title">Provedor customizado</h3><p>Conecte uma API compatível com OpenAI usando sua Base URL e API key.</p><button type="button" class="archive-add-provider">Adicionar provedor customizado</button>';
      card.querySelector('button').onclick = openProvider;
      panel.prepend(card);
    }
  }
  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => { scheduled = false; mount(); });
  }).observe(document.getElementById('root'), { childList: true, subtree: true });
  mount();
})();
