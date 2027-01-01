/* smooth reveal, hover lift, scroll progress and back-to-top */
(function () {
  const seen = new IntersectionObserver(function (entries) {
    entries.filter(function (e) { return e.isIntersecting; }).forEach(function (e, i) {
      setTimeout(function () { e.target.classList.add('fx-in'); }, i * 70);
      seen.unobserve(e.target);
    });
  });
  const cards = '.stat, .stat-card, .card, [class*="item-showcase"]:not([class*="-"] *), #latestItems > *, #returnedItems > *, #report-results > *';
  function reveal() {
    document.querySelectorAll(cards).forEach(function (c) {
      if (c.classList.contains('fx') || c.parentElement.closest('.fx')) return;
      c.classList.add('fx');
      if (!c.matches('.login-card, .report-card') && !c.querySelector('form, table, ul')) c.classList.add('fx-lift');
      seen.observe(c);
    });
  }
  reveal();
  new MutationObserver(reveal).observe(document.body, { childList: true, subtree: true });

  const bar = document.createElement('div');
  bar.className = 'fx-bar';
  const top = document.createElement('button');
  top.type = 'button'; top.className = 'fx-top'; top.setAttribute('aria-label', 'Back to top');
  top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  top.onclick = function () { window.scrollTo({ top: 0 }); };
  document.body.append(bar, top);
  function onScroll() {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.width = (max > 0 ? scrollY / max * 100 : 0) + '%';
    top.classList.toggle('show', scrollY > 300);
    const header = document.querySelector('.site-header');
    if (header) header.classList.toggle('is-scrolled', scrollY > 10);
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
})();
