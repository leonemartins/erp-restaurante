/* GestorPro Mobile Card Navigation v1
   Navegação mobile isolada: reutiliza as telas e os handlers existentes, sem duplicar regras de negócio. */
(function () {
  'use strict';
  const mq = window.matchMedia('(max-width: 760px)');
  const appView = document.getElementById('appView');
  const app = document.getElementById('app');
  const nav = document.getElementById('nav');
  if (!appView || !app || !nav) return;

  const tabSelector = '[data-tab],[data-stock-tab],[data-purchase-tab],[data-cost-tab],[data-hr-tab],[data-maint-tab]';
  let shell, heading, grid, backButton, homeButton, featureBar;
  let activeModule = null;
  let moduleCards = [];
  let screen = 'home';
  let generation = 0;

  function visibleModules() {
    return [...nav.querySelectorAll('button[data-page]')]
      .filter(b => !b.classList.contains('hidden'))
      .map(b => ({ key: b.dataset.page, label: b.textContent.replace(/\s+/g, ' ').trim(), button: b }));
  }
  function cleanLabel(value) {
    return String(value || '')
      .replace(/\s+/g, ' ')
      .replace(/\s*(?:Abrir seção|Abrir secao|Abrir módulo|Acessar módulo)\s*[→➜›»]?\s*$/i, '')
      .replace(/\s*[→➜›»]+\s*$/, '')
      .replace(/^(?:[\p{Extended_Pictographic}\p{Emoji_Presentation}\uFE0F\u200D]+\s*)+/u, '')
      .trim();
  }
  function iconFor(label) {
    const match = label.match(/[▦♙▣🛒📦💰💵🥗🛡🔧📊🔔✓✉🔐☑⚙📋🧾🧮📈📁📝🎯🧑‍🍳👥]/u);
    return match ? match[0] : '▦';
  }
  function makeShell() {
    if (shell) return;
    featureBar = document.createElement('div');
    featureBar.className = 'gp-mobile-feature-bar';
    featureBar.innerHTML = '<button type="button" class="secondary" id="gpFeatureBack">← Voltar</button><strong id="gpFeatureTitle">GestorPro</strong><button type="button" id="gpFeatureHome">⌂ Início</button>';
    (app.closest('.main') || appView).prepend(featureBar);
    featureBar.querySelector('#gpFeatureBack').addEventListener('click', goBack);
    featureBar.querySelector('#gpFeatureHome').addEventListener('click', showHome);
    shell = document.createElement('section');
    shell.className = 'gp-mobile-shell';
    shell.setAttribute('aria-label', 'Navegação do aplicativo GestorPro');
    shell.innerHTML =
      '<div class="gp-mobile-header"><div class="gp-mobile-header-copy"><div class="gp-mobile-brand">GESTORPRO · ERP RESTAURANTE</div><div class="gp-mobile-heading" id="gpMobileHeading">Início</div></div></div>' +
      '<div class="gp-mobile-unit-panel" id="gpMobileUnitPanel"><label for="gpMobileUnitSelect">LOJA / UNIDADE ATUAL</label><select id="gpMobileUnitSelect" aria-label="Selecionar loja ou unidade"><option value="">Carregando unidades...</option></select></div>' +
      '<div class="gp-mobile-subtitle" id="gpMobileSubtitle">Selecione um módulo para continuar.</div>' +
      '<div class="gp-mobile-card-grid" id="gpMobileGrid"></div>' +
      '<div class="gp-mobile-actions"><button type="button" class="secondary" id="gpMobileBack">← Voltar</button><button type="button" id="gpMobileHome">⌂ Início</button></div>';
    appView.appendChild(shell);
    heading = shell.querySelector('#gpMobileHeading');
    grid = shell.querySelector('#gpMobileGrid');
    backButton = shell.querySelector('#gpMobileBack');
    homeButton = shell.querySelector('#gpMobileHome');
    backButton.addEventListener('click', goBack);
    homeButton.addEventListener('click', showHome);
    const mobileUnit = shell.querySelector('#gpMobileUnitSelect');
    mobileUnit.addEventListener('change', () => {
      const desktopUnit = document.getElementById('unitSelect');
      if (!desktopUnit || !mobileUnit.value) return;
      desktopUnit.value = mobileUnit.value;
      desktopUnit.dispatchEvent(new Event('change', { bubbles: true }));
    });
    syncMobileUnitSelect();
    const desktopUnit = document.getElementById('unitSelect');
    if (desktopUnit && !desktopUnit.dataset.gpMobileSyncBound) {
      desktopUnit.dataset.gpMobileSyncBound = '1';
      desktopUnit.addEventListener('change', syncMobileUnitSelect);
      const unitObserver = new MutationObserver(syncMobileUnitSelect);
      unitObserver.observe(desktopUnit, { childList: true, subtree: true, attributes: true });
      document.addEventListener('gp-units-loaded', syncMobileUnitSelect);
    }
  }
  function syncMobileUnitSelect() {
    if (!shell) return;
    const mobileUnit = shell.querySelector('#gpMobileUnitSelect');
    const desktopUnit = document.getElementById('unitSelect');
    if (!mobileUnit || !desktopUnit) return;
    const previous = mobileUnit.value;
    mobileUnit.innerHTML = desktopUnit.innerHTML;
    if (desktopUnit.value) mobileUnit.value = desktopUnit.value;
    else if (previous) mobileUnit.value = previous;
    const hasUnits = desktopUnit.options.length > 0;
    mobileUnit.disabled = !hasUnits || desktopUnit.disabled;
    if (!hasUnits) mobileUnit.innerHTML = '<option value="">Nenhuma unidade disponível</option>';
  }
  function setMobileMode(enabled) {
    if (!appView) return;
    if (enabled) {
      appView.classList.add('gp-mobile-mode');
      makeShell();
      if (!appView.classList.contains('hidden')) showHome();
    } else {
      appView.classList.remove('gp-mobile-mode');
      if (shell) shell.classList.remove('is-active');
      if (featureBar) featureBar.style.display = 'none';
      if (app) app.style.display = '';
    }
  }
  function renderCards(items, title, subtitle) {
    makeShell();
    heading.textContent = title;
    shell.querySelector('#gpMobileSubtitle').textContent = subtitle || 'Toque em um cartão para abrir.';
    grid.replaceChildren();
    items.forEach(item => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'gp-mobile-card';
      const icon = document.createElement('span');
      icon.className = 'gp-mobile-icon';
      icon.textContent = item.icon || iconFor(item.label);
      const name = document.createElement('span');
      name.className = 'gp-mobile-card-title';
      name.textContent = item.label;
      const action = document.createElement('span');
      action.className = 'gp-mobile-card-action';
      action.textContent = item.actionLabel || 'Abrir módulo';
      const arrow = document.createElement('span');
      arrow.className = 'gp-mobile-card-arrow';
      arrow.textContent = '→';
      card.append(icon, name, action, arrow);
      card.addEventListener('click', item.onClick);
      grid.appendChild(card);
    });
    shell.classList.add('is-active');
    if (app) app.style.display = 'none';
  }
  function showHome() {
    syncMobileUnitSelect();
    if (featureBar) featureBar.style.display = 'none';
    generation++;
    activeModule = null;
    moduleCards = [];
    screen = 'home';
    renderCards(visibleModules().map(m => ({
      key: m.key, label: m.label, icon: iconFor(m.label),
      onClick: () => openModule(m)
    })), 'Início', 'Escolha um módulo do GestorPro.');
  }
  function settleModule(module, token) {
    if (token !== generation) return;
    const tabs = [...app.querySelectorAll(tabSelector)]
      .filter(b => !b.classList.contains('hidden') && cleanLabel(b.textContent))
      .filter((b, i, a) => a.findIndex(x => cleanLabel(x.textContent) === cleanLabel(b.textContent)) === i);
    if (tabs.length > 0) {
      moduleCards = tabs.map(button => ({
        label: cleanLabel(button.textContent),
        icon: iconFor(button.textContent),
        onClick: () => openFeature(button)
      }));
      activeModule = module;
      screen = 'submodules';
      renderCards(moduleCards, module.label, 'Selecione uma área deste módulo.');
    } else {
      activeModule = module;
      moduleCards = [];
      screen = 'feature';
      shell.classList.remove('is-active');
      app.style.display = '';
      if (featureBar) { featureBar.style.display = 'flex'; featureBar.querySelector('#gpFeatureTitle').textContent = module.label; }
    }
  }
  function openModule(module) {
    generation++;
    const token = generation;
    activeModule = module;
    screen = 'loading';
    const target = nav.querySelector('button[data-page="' + module.key + '"]');
    if (!target) return;
    target.click();
    makeShell();
    heading.textContent = module.label;
    shell.querySelector('#gpMobileSubtitle').textContent = 'Carregando módulo...';
    grid.replaceChildren();
    shell.classList.add('is-active');
    app.style.display = 'none';

    let debounce, finished = false;
    const finish = () => {
      if (finished || token !== generation) return;
      if (app.textContent.includes('Carregando dados seguros da unidade')) return;
      finished = true;
      observer.disconnect();
      settleModule(module, token);
    };
    const observer = new MutationObserver(() => {
      clearTimeout(debounce);
      debounce = setTimeout(finish, 650);
    });
    observer.observe(app, { childList: true, subtree: true, characterData: true });
    debounce = setTimeout(finish, 1500);
    setTimeout(() => {
      if (!finished && token === generation) {
        observer.disconnect();
        settleModule(module, token);
      }
    }, 20000);
  }
  function openFeature(button) {
    button.click();
    screen = 'feature';
    shell.classList.remove('is-active');
    app.style.display = '';
    if (featureBar) { featureBar.style.display = 'flex'; featureBar.querySelector('#gpFeatureTitle').textContent = activeModule ? activeModule.label : 'GestorPro'; }
    const title = document.getElementById('topTitle');
    if (title && activeModule) title.textContent = activeModule.label + ' · ' + button.textContent.trim();
  }
  function goBack() {
    if (screen === 'feature' && activeModule && moduleCards.length) {
      if (featureBar) featureBar.style.display = 'none';
      screen = 'submodules';
      renderCards(moduleCards, activeModule.label, 'Selecione uma área deste módulo.');
      return;
    }
    if (screen === 'submodules' || screen === 'feature' || screen === 'loading') {
      showHome();
      return;
    }
    showHome();
  }
  window.addEventListener('gp-units-loaded', syncMobileUnitSelect);
  if (mq.addEventListener) mq.addEventListener('change', e => setMobileMode(e.matches));
  else mq.addListener(e => setMobileMode(e.matches));
  const viewObserver = new MutationObserver(() => {
    if (!appView.classList.contains('hidden') && mq.matches) {
      if (!appView.classList.contains('gp-mobile-mode')) appView.classList.add('gp-mobile-mode');
      showHome();
    }
  });
  viewObserver.observe(appView, { attributes: true, attributeFilter: ['class'] });
  setMobileMode(mq.matches);
})();