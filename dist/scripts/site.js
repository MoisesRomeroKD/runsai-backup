document.addEventListener('DOMContentLoaded', function () {
  var toggle = document.querySelector('[data-mobile-toggle]');
  var navbar = document.querySelector('[data-navbar]');
  var themeToggle = document.querySelector('[data-theme-toggle]');

  if (toggle && navbar) {
    toggle.addEventListener('click', function () {
      var open = navbar.classList.toggle('mobile-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
    });

    navbar.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        navbar.classList.remove('mobile-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Abrir menú');
      });
    });
  }

  var accessNotice = document.querySelector('[data-access-notice]');
  var accessNoticeContainer = document.querySelector('[data-access-notice-container]');
  var accessNoticeCloseButtons = document.querySelectorAll('[data-access-notice-close]');
  if (accessNotice && accessNoticeContainer && accessNoticeCloseButtons.length) {
    var previouslyFocusedElement = document.activeElement;
    var previousScrollY = window.scrollY;
    var previousRootOverflow = document.documentElement.style.overflow;
    var previousBodyPaddingRight = document.body.style.paddingRight;
    var scrollbarWidth = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    var computedBodyPaddingRight = parseFloat(window.getComputedStyle(document.body).paddingRight) || 0;
    var focusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    var isClosing = false;
    var accessNoticePrimaryClose = accessNoticeCloseButtons[0];

    document.documentElement.style.overflow = 'hidden';
    if (scrollbarWidth) {
      document.body.style.paddingRight = (computedBodyPaddingRight + scrollbarWidth) + 'px';
    }

    function getNoticeFocusableElements() {
      return Array.prototype.filter.call(accessNotice.querySelectorAll(focusableSelector), function (element) {
        return element.getClientRects().length > 0;
      });
    }

    function finishClosingAccessNotice() {
      document.removeEventListener('keydown', handleAccessNoticeKeydown);
      document.removeEventListener('focusin', keepFocusInAccessNotice);
      accessNoticeContainer.remove();
      document.documentElement.style.overflow = previousRootOverflow;
      document.body.style.paddingRight = previousBodyPaddingRight;
      window.scrollTo(0, previousScrollY);

      if (previouslyFocusedElement &&
          previouslyFocusedElement !== document.body &&
          document.contains(previouslyFocusedElement) &&
          typeof previouslyFocusedElement.focus === 'function') {
        previouslyFocusedElement.focus({ preventScroll: true });
      }
    }

    function closeAccessNotice() {
      if (isClosing) return;
      isClosing = true;
      accessNoticeContainer.classList.add('is-closing');
      var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.setTimeout(finishClosingAccessNotice, reduceMotion ? 0 : 180);
    }

    function handleAccessNoticeKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeAccessNotice();
        return;
      }

      if (event.key !== 'Tab') return;

      var focusableElements = getNoticeFocusableElements();
      if (!focusableElements.length) {
        event.preventDefault();
        accessNotice.focus();
        return;
      }

      var firstElement = focusableElements[0];
      var lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && (document.activeElement === firstElement || document.activeElement === accessNotice)) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && (document.activeElement === lastElement || !accessNotice.contains(document.activeElement))) {
        event.preventDefault();
        firstElement.focus();
      }
    }

    function keepFocusInAccessNotice(event) {
      if (!accessNotice.contains(event.target)) accessNoticePrimaryClose.focus();
    }

    accessNoticeCloseButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        closeAccessNotice();
      });
    });
    accessNoticeContainer.addEventListener('click', function (event) {
      if (event.target === accessNoticeContainer) closeAccessNotice();
    });
    document.addEventListener('keydown', handleAccessNoticeKeydown);
    document.addEventListener('focusin', keepFocusInAccessNotice);
    accessNoticePrimaryClose.focus();
  }

  if (themeToggle) {
    themeToggle.setAttribute('aria-pressed', String(document.documentElement.dataset.theme === 'dark'));
    themeToggle.addEventListener('click', function () {
      var theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      document.documentElement.dataset.theme = theme;
      localStorage.setItem('runsai-theme', theme);
      themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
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