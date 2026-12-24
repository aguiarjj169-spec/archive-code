(() => {
  const api = window.archive;
  if (!api) return;

  let catalogPromise = null;
  function loadCatalog() {
    if (!catalogPromise) {
      catalogPromise = Promise.resolve(api.freeApis ? api.freeApis() : []).then(list => (Array.isArray(list) ? list : []));
      catalogPromise.catch(() => { catalogPromise = null; });
    }
    return catalogPromise;
  }

  function badgeList(provider) {
    if (provider.key === 'none') return ['sem chave', 'grátis'];
    if (provider.kind === 'trial') return ['créditos iniciais'];
    if (provider.freeOnly) return ['grátis', 'só :free'];
    if (provider.kind === 'free') return ['grátis'];
    return ['chave grátis'];
  }

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function openProvider(preset) {
    if (document.querySelector('.archive-provider-dialog')) return;
    const chosen = preset && typeof preset === 'object' ? preset : null;
    const keyMode = chosen?.key === 'none';
    const accountHint = chosen && /\{account_id\}/.test(String(chosen.baseURL || ''))
      ? '<p class="archive-provider-hint">Troque <code>{account_id}</code> pelo ID da sua conta Cloudflare, visível no painel do Workers AI.</p>'
      : '';
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-modal archive-provider-dialog';
    dialog.innerHTML = `<form><h2>${chosen ? 'Usar ' + esc(chosen.name) : 'Adicionar provedor customizado'}</h2><p>${keyMode ? 'Este provedor não exige API key: a cota e a disponibilidade são as do próprio provedor.' : 'API compatível com OpenAI. Salva no serviço local deste computador.'}</p>${accountHint}<label>Nome<input name="providerName" maxlength="100" required autocomplete="off" placeholder="Meu provedor"></label><label>Base URL<input name="baseURL" type="url" required autocomplete="off" placeholder="https://api.exemplo.com/v1"></label><label>API key<input name="apiKey" type="password" autocomplete="new-password" placeholder="${keyMode ? 'Sem chave — deixe vazio para este provedor' : 'Cole a API key do provedor'}"></label><button type="button" class="archive-detect-models">Detectar modelos</button><label>Modelos<textarea name="models" placeholder="Detecte os modelos ou informe um ID por linha" aria-label="IDs dos modelos"></textarea></label><p class="archive-provider-feedback" role="status" aria-live="polite"></p><footer><button type="button" class="archive-cancel">Cancelar</button><button type="submit" class="archive-primary archive-save-provider">Salvar provedor</button></footer></form>`;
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
    if (chosen) {
      field('providerName').value = String(chosen.name || '').slice(0, 100);
      field('baseURL').value = String(chosen.baseURL || '');
      if (Array.isArray(chosen.models) && chosen.models.length) field('models').value = chosen.models.join('\n');
    }
    document.body.append(dialog);
    dialog.showModal();
    (chosen ? dialog.querySelector('.archive-detect-models') : field('providerName')).focus();
  }

  async function openFreeApis() {
    if (document.querySelector('.archive-free-dialog')) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-modal archive-free-dialog';
    dialog.innerHTML = `<h2>APIs grátis na nuvem</h2><p class="archive-free-lead">Camada grátis recorrente, créditos iniciais ou endpoint sem chave: crie a conta no link de signup do provedor, cole a chave e detecte os modelos. A fila de continuação e o Auto WARP cuidam do resto.</p><div class="archive-free-list" role="list"><p class="archive-free-loading">Carregando catálogo…</p></div><footer><span class="archive-jb-spacer"></span><button type="button" class="archive-cancel">Fechar</button></footer>`;
    const list = dialog.querySelector('.archive-free-list');
    const close = () => { try { dialog.close(); } catch {} dialog.remove(); };
    dialog.querySelector('.archive-cancel').onclick = close;
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
    const render = providers => {
      if (!providers.length) {
        list.innerHTML = '<p class="archive-free-empty">Nenhum provedor grátis listado neste build.</p>';
        return;
      }
      list.innerHTML = providers.map((provider, index) => `
        <article class="archive-free-item" role="listitem" data-id="${esc(provider.id)}" style="--i:${index}">
          <div class="archive-free-item-head">
            <strong>${esc(provider.name)}</strong>
            <span class="archive-free-badges">${badgeList(provider).map(badge => `<span class="archive-free-badge" data-kind="${esc(badge)}">${esc(badge)}</span>`).join('')}</span>
          </div>
          <p class="archive-free-note">${esc(provider.note || '')}</p>
          <code class="archive-free-url">${esc(provider.baseURL || '')}</code>
          <div class="archive-free-actions">
            <button type="button" class="archive-primary archive-free-use" data-index="${index}">Usar este</button>
            ${provider.signup ? `<a class="archive-free-signup" href="${esc(provider.signup)}" target="_blank" rel="noreferrer">Criar chave ↗</a>` : ''}
          </div>
        </article>`).join('');
      list.querySelectorAll('.archive-free-use').forEach(button => {
        button.onclick = () => {
          const provider = providers[Number(button.dataset.index)];
          if (!provider) return;
          close();
          openProvider(provider);
        };
      });
    };
    document.body.append(dialog);
    dialog.showModal();
    try {
      const providers = await loadCatalog();
      if (dialog.isConnected) render(providers);
    } catch (error) {
      if (dialog.isConnected) list.innerHTML = `<p class="archive-free-empty">Não foi possível ler as APIs grátis: ${esc(error?.message || String(error))}</p>`;
    }
  }

  function mount() {
    for (const panel of document.querySelectorAll('.settings-providers')) {
      if (panel.querySelector('.archive-provider-card')) continue;
      const card = document.createElement('section');
      card.className = 'settings-section archive-provider-card';
      card.innerHTML = '<h3 class="settings-section-title">APIs grátis e provedores</h3><p>Catálogo só de nuvem, com link de signup em cada provedor: camada grátis recorrente (Google AI Studio, Groq, OpenRouter, Cloudflare Workers AI, Cohere, SambaNova, NVIDIA NIM, Z.ai, BigModel, ModelScope, AionLabs), créditos iniciais (Alibaba Model Studio, Scaleway, Cerebras, Novita, AIHubMix) e endpoint sem chave (Pollinations).</p><button type="button" class="archive-add-provider">Adicionar provedor customizado</button>';
      const listBtn = document.createElement('button');
      listBtn.type = 'button';
      listBtn.className = 'archive-free-open';
      listBtn.textContent = 'Ver APIs grátis na nuvem';
      card.insertBefore(listBtn, card.querySelector('button'));
      card.querySelector('.archive-free-open').onclick = openFreeApis;
      card.querySelector('.archive-add-provider').onclick = () => openProvider(null);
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
