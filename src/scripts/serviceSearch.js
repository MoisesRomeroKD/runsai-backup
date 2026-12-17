import { livestockRegistrations, livestockRenewals, modificationServices } from '../data/serviceDocuments.js';

const serviceGroups = [
  {
    services: livestockRegistrations,
    panelId: 'serv-registro',
    type: 'Registros nuevos de productos e insumos pecuarios'
  },
  {
    services: livestockRenewals,
    panelId: 'serv-renovacion',
    type: 'Renovaciones de productos e insumos pecuarios'
  },
  {
    services: modificationServices,
    panelId: 'serv-autorizacion',
    type: 'Modificación, modificaciones del Registro Original y servicios de oficios'
  }
];

export function normalizeServiceSearchText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, ' ')
    .trim();
}

export function buildServiceSearchText(service, transactionType) {
  const sections = service.sections.flatMap((section) => [
    section.title,
    ...section.items.flatMap((item) => typeof item === 'string'
      ? [item]
      : [item.text, ...(item.children ?? [])])
  ]);

  return normalizeServiceSearchText([
    service.title,
    transactionType,
    service.fee,
    service.chargeLabel,
    service.note,
    ...sections
  ].filter(Boolean).join(' '));
}

export function matchesServiceSearch(searchText, query) {
  const terms = normalizeServiceSearchText(query).trim().split(/\s+/u).filter(Boolean);
  return terms.every((term) => searchText.includes(term));
}

if (typeof document !== 'undefined') {
  const searchRoot = document.querySelector('#servicios-search-results');
  const input = document.querySelector('#service-search-input');
  const clearButton = document.querySelector('#service-search-clear');
  const noResults = document.querySelector('#service-search-empty');
  const status = document.querySelector('#service-search-status');

  if (!searchRoot || !input || !clearButton || !noResults || !status) {
    throw new Error('The service search controls are missing from the services page.');
  }

  const serviceCards = new Map(
    Array.from(searchRoot.querySelectorAll('[data-service-search-card]'))
      .map((card) => [card.dataset.serviceSearchCard, card])
  );
  const records = serviceGroups.flatMap((group) => group.services.map((service) => {
    const card = serviceCards.get(service.fileName);
    if (!card) throw new Error(`The service search card is missing: ${service.fileName}`);

    return {
      card,
      panel: card.closest('.servicio-panel'),
      text: buildServiceSearchText(service, group.type)
    };
  }));
  const accordionItems = Array.from(searchRoot.querySelectorAll('.acc-item'));
  const accordionBodies = Array.from(searchRoot.querySelectorAll('.acc-body'));
  const accordionHeaders = Array.from(searchRoot.querySelectorAll('.acc-header'));
  const accordionGroups = Array.from(searchRoot.querySelectorAll('.accordion-group'));
  const servicePanels = Array.from(searchRoot.querySelectorAll('.servicio-panel'));
  const serviceNavigation = Array.from(document.querySelectorAll('.serv-nav-btn'));
  const mobileServiceSelector = document.querySelector('#service-select');
  let savedAccordionState = null;

  if (records.length !== 14 || records.some((record) => !record.panel)) {
    throw new Error('The service search index is incomplete.');
  }

  function captureAccordionState() {
    return {
      items: accordionItems.map((item) => [item, item.hidden]),
      bodies: accordionBodies.map((body) => [body, body.classList.contains('open')]),
      headers: accordionHeaders.map((header) => [header, header.classList.contains('open')]),
      activePanel: servicePanels.find((panel) => panel.classList.contains('active'))?.id
    };
  }

  function restoreAccordionState() {
    if (!savedAccordionState) return;

    savedAccordionState.items.forEach(([item, hidden]) => { item.hidden = hidden; });
    savedAccordionState.bodies.forEach(([body, open]) => { body.classList.toggle('open', open); });
    savedAccordionState.headers.forEach(([header, open]) => { header.classList.toggle('open', open); });
    accordionGroups.forEach((group) => group.classList.remove('service-search-empty'));
    servicePanels.forEach((panel) => {
      panel.classList.remove('service-search-filtered', 'service-search-visible');
    });
    if (savedAccordionState.activePanel) setActiveServicePanel(savedAccordionState.activePanel);
    savedAccordionState = null;
  }

  function setActiveServicePanel(panelId) {
    serviceNavigation.forEach((button) => {
      button.classList.toggle('active', button.dataset.serv === panelId);
    });
    servicePanels.forEach((panel) => {
      panel.classList.toggle('active', panel.id === panelId);
    });
    if (mobileServiceSelector) mobileServiceSelector.value = panelId;
  }

  function openAccordionBody(body) {
    if (!body) return;

    body.classList.add('open');
    const header = Array.from(body.parentElement.children)
      .find((child) => child.classList.contains('acc-header'));
    if (header) header.classList.add('open');
  }

  function revealRecord(record) {
    let item = record.card;
    while (item) {
      item.hidden = false;
      item = item.parentElement ? item.parentElement.closest('.acc-item') : null;
    }

    const cardBody = Array.from(record.card.children)
      .find((child) => child.classList.contains('acc-body'));
    openAccordionBody(cardBody);

    let body = record.card.parentElement.closest('.acc-body');
    while (body) {
      openAccordionBody(body);
      const owner = body.parentElement;
      body = owner.parentElement ? owner.parentElement.closest('.acc-body') : null;
    }

    record.panel.classList.add('service-search-visible');
  }

  function applySearch() {
    const query = input.value.trim();
    clearButton.hidden = !query;

    if (!query) {
      restoreAccordionState();
      noResults.hidden = true;
      status.textContent = '';
      return;
    }

    if (!savedAccordionState) savedAccordionState = captureAccordionState();
    accordionItems.forEach((item) => { item.hidden = true; });
    servicePanels.forEach((panel) => {
      panel.classList.add('service-search-filtered');
      panel.classList.remove('service-search-visible');
    });
    accordionGroups.forEach((group) => group.classList.remove('service-search-empty'));

    const matches = records.filter((record) => matchesServiceSearch(record.text, query));
    matches.forEach(revealRecord);
    accordionGroups.forEach((group) => {
      const hasVisibleItems = Array.from(group.querySelectorAll('.acc-item')).some((item) => !item.hidden);
      group.classList.toggle('service-search-empty', !hasVisibleItems);
    });

    if (matches.length) setActiveServicePanel(matches[0].panel.id);
    noResults.hidden = matches.length > 0;
    status.textContent = matches.length ? `Servicios encontrados: ${matches.length}` : '';
  }

  input.addEventListener('input', applySearch);
  clearButton.addEventListener('click', () => {
    input.value = '';
    applySearch();
    input.focus();
  });
}
