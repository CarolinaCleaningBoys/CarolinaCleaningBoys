/* site-ui.js -- header mega menu, magnetic highlight pill, sticky quote card.
   Plain JS, no library. The site works without it (the menu falls back to CSS :hover / :focus-within,
   the quote card simply scrolls). Nothing here touches the quote form or its script. */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  root.classList.add('ccb-js');

  var fine = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- Mega menu ---------- */
  var item = doc.querySelector('.ccb-has-menu');
  var trigger = item && item.querySelector('.ccb-nav-trigger');
  var panel = item && item.querySelector('.ccb-mega');
  var closeTimer = null, hoverOpened = false;

  function isOpen() { return item && item.classList.contains('is-open'); }
  function openMenu() {
    if (!item) return;
    clearTimeout(closeTimer);
    item.classList.add('is-open');
    trigger.setAttribute('aria-expanded', 'true');
  }
  function closeMenu(returnFocus) {
    if (!item) return;
    clearTimeout(closeTimer);
    item.classList.remove('is-open'); hoverOpened = false;
    trigger.setAttribute('aria-expanded', 'false');
    if (returnFocus) trigger.focus();
  }
  if (item && trigger && panel) {
    trigger.addEventListener('click', function () {
      /* a click right after the hover opened it keeps it open (otherwise hover+click would flash it shut) */
      if (isOpen() && hoverOpened) { hoverOpened = false; return; }
      isOpen() ? closeMenu() : openMenu();
    });
    item.addEventListener('mouseenter', function () { if (fine.matches) { if (!isOpen()) hoverOpened = true; openMenu(); } });
    item.addEventListener('mouseleave', function () {
      if (!fine.matches || !hoverOpened) return;   /* clicked or keyboard-opened: stays until closed */
      closeTimer = setTimeout(function () { closeMenu(); }, 160);
    });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen()) { closeMenu(true); }
      if (e.key === 'ArrowDown' && e.target === trigger) {
        e.preventDefault(); openMenu();
        var first = panel.querySelector('a'); if (first) first.focus();
      }
    });
    doc.addEventListener('click', function (e) { if (isOpen() && !item.contains(e.target)) closeMenu(); });
    /* Tabbing out of the panel closes it */
    item.addEventListener('focusout', function (e) {
      if (isOpen() && e.relatedTarget && !item.contains(e.relatedTarget)) closeMenu();
    });
    /* Moving to another nav link by keyboard closes it too */
    panel.addEventListener('click', function () { closeMenu(); });
  }

  /* ---------- Magnetic highlight pill (desktop pointers only) ---------- */
  var links = doc.querySelector('.ccb-nav-links');
  if (links && fine.matches && !reduce.matches) {
    var pill = doc.createElement('span');
    pill.className = 'ccb-nav-pill';
    pill.setAttribute('aria-hidden', 'true');
    links.insertBefore(pill, links.firstChild);
    var navBox = links.closest('.nav') || links;
    var move = function (el) {
      var nr = navBox.getBoundingClientRect(), r = el.getBoundingClientRect();
      pill.style.width = r.width + 'px';
      pill.style.height = r.height + 'px';
      pill.style.transform = 'translate(' + (r.left - nr.left) + 'px,' + (r.top - nr.top) + 'px)';
      pill.classList.add('is-on');
    };
    var navLinks = links.querySelectorAll('.ccb-nav-link');
    Array.prototype.forEach.call(navLinks, function (el) {
      el.addEventListener('mouseenter', function () { move(el); });
      el.addEventListener('focus', function () { move(el); });
    });
    links.addEventListener('mouseleave', function () { if (!isOpen()) pill.classList.remove('is-on'); });
    links.addEventListener('focusout', function () { if (!links.contains(doc.activeElement)) pill.classList.remove('is-on'); });

    /* very slight pull (a few px) on the main quote button */
    var cta = doc.querySelector('.header .nav-cta');
    if (cta) {
      cta.addEventListener('mousemove', function (e) {
        var r = cta.getBoundingClientRect();
        var dx = ((e.clientX - r.left) / r.width - 0.5) * 6;
        var dy = ((e.clientY - r.top) / r.height - 0.5) * 4;
        cta.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + (dy - 2).toFixed(1) + 'px)';
      });
      cta.addEventListener('mouseleave', function () { cta.style.transform = ''; });
    }
  }

  /* ---------- Sticky quote card: keep its buttons reachable on short laptop screens ---------- */
  var card = doc.querySelector('.ccb-split > .estimate-section');
  if (card) {
    var place = function () {
      if (window.innerWidth < 1024) { card.style.removeProperty('--ccb-sticky-top'); return; }
      var h = card.offsetHeight, vh = window.innerHeight, top = 96;
      var fit = vh - h - 16;           /* negative when the card is taller than the window */
      card.style.setProperty('--ccb-sticky-top', Math.min(top, fit) + 'px');
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('load', place);
    if (window.ResizeObserver) new ResizeObserver(place).observe(card);
  }
})();
