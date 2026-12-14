/* Mazzini Executive — interações do site */
(function () {
  'use strict';

  var WHATSAPP = '5531983685018';

  /* ---------- Header sólido ao rolar ---------- */
  var header = document.getElementById('siteHeader');
  function onScroll() {
    header.classList.toggle('scrolled', window.scrollY > 40);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Menu mobile ---------- */
  var toggle = document.getElementById('navToggle');
  var nav = document.getElementById('mainNav');

  function closeMenu() {
    nav.classList.remove('open');
    toggle.classList.remove('open');
    header.classList.remove('menu-open');
    toggle.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  toggle.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    toggle.classList.toggle('open', open);
    header.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  });

  nav.querySelectorAll('a').forEach(function (link) {
    link.addEventListener('click', closeMenu);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeMenu();
  });

  /* ---------- Link ativo conforme a seção visível ---------- */
  var sections = ['inicio', 'sobre', 'servicos', 'frota', 'experiencia', 'avaliacoes'];
  var navLinks = {};
  nav.querySelectorAll('a[href^="#"]').forEach(function (a) {
    navLinks[a.getAttribute('href').slice(1)] = a;
  });

  var activeObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        Object.keys(navLinks).forEach(function (id) {
          navLinks[id].classList.remove('active');
        });
        var link = navLinks[entry.target.id];
        if (link && sections.indexOf(entry.target.id) !== -1) {
          link.classList.add('active');
        }
      }
    });
  }, { rootMargin: '-40% 0px -55% 0px' });

  sections.forEach(function (id) {
    var el = document.getElementById(id);
    if (el) activeObserver.observe(el);
  });

  /* ---------- Reveal on scroll ---------- */
  var revealObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.reveal').forEach(function (el) {
    revealObserver.observe(el);
  });

  /* ---------- Formulário → WhatsApp ---------- */
  var form = document.getElementById('quoteForm');
  var hint = document.getElementById('formHint');

  function label(name) {
    var el = form.querySelector('[name="' + name + '"]');
    return el ? (el.closest('label').childNodes[0].textContent.trim()) : name;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    var required = form.querySelectorAll('[required]');
    var firstInvalid = null;
    required.forEach(function (field) {
      var ok = field.value.trim() !== '';
      field.classList.toggle('invalid', !ok);
      if (!ok && !firstInvalid) firstInvalid = field;
    });

    if (firstInvalid) {
      hint.textContent = 'Preencha os campos obrigatórios para continuar.';
      hint.classList.add('error');
      firstInvalid.focus();
      return;
    }

    hint.classList.remove('error');
    hint.textContent = 'Abrindo o WhatsApp com suas informações…';

    var data = new FormData(form);
    var linhas = [
      '*Solicitação de orçamento — Mazzini Executive*',
      ''
    ];
    data.forEach(function (valor, chave) {
      if (String(valor).trim() !== '') {
        linhas.push('*' + label(chave) + ':* ' + valor);
      }
    });

    /* envia para o painel local (ignora silenciosamente se o painel não estiver no ar) */
    var payload = {};
    data.forEach(function (valor, chave) { payload[chave] = String(valor).trim(); });
    fetch('/api/solicitacoes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(function () {});

    var url = 'https://wa.me/' + WHATSAPP +
      '?text=' + encodeURIComponent(linhas.join('\n'));

    window.open(url, '_blank', 'noopener');
  });

  form.querySelectorAll('[required]').forEach(function (field) {
    field.addEventListener('input', function () {
      if (field.value.trim() !== '') field.classList.remove('invalid');
    });
  });

  /* ---------- Ano do rodapé ---------- */
  document.getElementById('year').textContent = new Date().getFullYear();
})();
