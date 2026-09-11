document.addEventListener('DOMContentLoaded', function () {
  var toggle = document.querySelector('[data-mobile-toggle]');
  var navbar = document.querySelector('[data-navbar]');
  if (toggle && navbar) {
    toggle.addEventListener('click', function () {
      var open = navbar.classList.toggle('mobile-open');
      toggle.setAttribute('aria-expanded', String(open));
    });
  }

  var serviceSelect = document.querySelector('#service-select');
  var serviceButtons = document.querySelectorAll('.serv-nav-btn');
  var servicePanels = document.querySelectorAll('.servicio-panel');

  function activateService(serviceId) {
    serviceButtons.forEach(function (item) { item.classList.toggle('active', item.dataset.serv === serviceId); });
    servicePanels.forEach(function (panel) { panel.classList.toggle('active', panel.id === serviceId); });
    if (serviceSelect) serviceSelect.value = serviceId;
  }

  serviceButtons.forEach(function (button) {
    button.addEventListener('click', function () {
      activateService(button.dataset.serv);
    });
  });

  if (serviceSelect) {
    serviceSelect.addEventListener('change', function () {
      activateService(serviceSelect.value);
    });
  }

  /* Keep the initial desktop selection and mobile selection aligned. */
  if (serviceSelect && document.querySelector('.serv-nav-btn.active')) {
    serviceSelect.value = document.querySelector('.serv-nav-btn.active').dataset.serv;
  }

  /* Accordion controls remain independent from service navigation. */
  document.querySelectorAll('.acc-header').forEach(function (button) {
    button.addEventListener('click', function () {
      var body = document.getElementById(button.dataset.target);
      if (!body) return;
      var open = body.classList.toggle('open');
      button.classList.toggle('open', open);
    });
  });
});