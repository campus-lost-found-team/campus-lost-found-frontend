(function () {
  // small popup messages instead of the browser's alert, confirm and prompt
  window.alert = function (text) {
    const t = document.createElement('div');
    t.className = 'ui-toast'; t.textContent = text; document.body.append(t);
    setTimeout(function () { t.remove(); }, 3500);
  };
  window.ask = function (text, withInput, start) {
    return new Promise(function (done) {
      const d = document.createElement('dialog'); d.className = 'ui-ask';
      const p = document.createElement('p'); p.textContent = text; d.append(p);
      const input = document.createElement('input');
      input.value = start || '';
      if (withInput) d.append(input);
      [['Cancel', false], ['OK', true]].forEach(function (b) {
        const x = document.createElement('button'); x.type = 'button'; x.textContent = b[0];
        x.onclick = function () { d.close(); d.remove(); done(withInput ? (b[1] ? input.value : null) : b[1]); };
        d.append(x);
      });
      d.oncancel = function () { d.remove(); done(withInput ? null : false); };
      document.body.append(d); d.showModal();
    });
  };

  // found items: where the owner can collect it, with an optional map pin and phone
  const type = document.getElementById('reportType');
  const desc = document.getElementById('description');
  if (type && desc) {
    const box = document.createElement('div'); box.className = 'ui-kept';
    box.innerHTML = '<label>Where can the owner collect it?<input class="input" id="keptAt" maxlength="100" list="keptPlaces" placeholder="Example: Student office, room 101"></label>' +
      '<datalist id="keptPlaces"><option value="Student office"></option><option value="Security guard"></option><option value="I keep it with me"></option></datalist>' +
      '<button type="button" id="pinBtn">Add my map location (optional)</button><span id="pinText" role="status"></span>' +
      '<label>Phone or Telegram (optional)<input class="input" id="keptContact" maxlength="50"></label>' +
      '<small>Everyone who opens this report can see these details.</small>';
    (document.querySelector('label[for="description"]') || desc).before(box);
    const kept = box.querySelector('#keptAt'), contact = box.querySelector('#keptContact');
    const pin = box.querySelector('#pinBtn'), text = box.querySelector('#pinText');
    let map = '';
    pin.onclick = function () {
      if (map) { map = ''; pin.textContent = 'Add my map location (optional)'; text.textContent = ''; return; }
      text.textContent = 'Finding your location...';
      navigator.geolocation.getCurrentPosition(function (p) {
        map = 'https://maps.google.com/?q=' + p.coords.latitude.toFixed(5) + ',' + p.coords.longitude.toFixed(5);
        pin.textContent = 'Remove map location'; text.textContent = 'Location added';
      }, function () { text.textContent = 'Could not get your location. You can still type the place.'; });
    };
    const sync = function () { const found = type.value === 'found'; box.hidden = !found; kept.required = found; };
    sync(); document.addEventListener('click', function () { setTimeout(sync); });
    document.addEventListener('submit', function () {
      desc.value = desc.value.replace(/\nKept at: .*$/, '');
      if (type.value !== 'found' || !kept.value.trim()) return;
      desc.value += '\nKept at: ' + kept.value.trim() +
        (contact.value.trim() ? ' | Contact: ' + contact.value.trim() : '') + (map ? ' | Map: ' + map : '');
    }, true);
  }

  // item detail: show the collect details in their own box
  const about = document.getElementById('item-description');
  if (about) {
    new MutationObserver(function () {
      const m = /([\s\S]*?)\s*Kept at: (.*)$/.exec(about.textContent);
      if (!m) return;
      document.querySelectorAll('.ui-collect').forEach(function (n) { n.remove(); });
      const url = (/\| Map: (https:\/\/maps\.google\.com\/\?q=[-\d.,]+)/.exec(m[2]) || [])[1];
      const box = document.createElement('div'); box.className = 'ui-collect';
      box.textContent = 'Collect at: ' + m[2].replace(/ \| Map: .*$/, '');
      if (url) {
        const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Open in map';
        box.append(a);
      }
      about.after(box);
      about.textContent = m[1] || 'No description.';
    }).observe(about, { childList: true });
  }

  // cards in separate Lost, Found and Returned groups, 6 each with a Show more button
  const names = { lost: 'Lost items', found: 'Found items', returned: 'Returned items' };
  ['latestItems', 'returnedItems', 'report-results'].forEach(function (id) {
    const list = document.getElementById(id);
    if (!list) return;
    list.classList.add('ui-grouped');
    function group(key) {
      let box = list.querySelector('[data-box="' + key + '"]');
      if (box) return box;
      box = document.createElement('section'); box.dataset.box = key; box.className = 'ui-group';
      box.style.order = Object.keys(names).indexOf(key);
      const title = document.createElement('h3');
      const grid = document.createElement('div'); grid.className = 'ui-group-grid';
      const more = document.createElement('button'); more.type = 'button'; more.className = 'ui-more';
      more.onclick = function () { box.classList.toggle('is-open'); count(box); };
      box.append(title, grid, more);
      list.append(box);
      return box;
    }
    function count(box) {
      const total = box.children[1].children.length;
      const open = box.classList.contains('is-open');
      box.children[0].textContent = names[box.dataset.box] + ' (' + total + ')';
      box.children[2].hidden = total <= 6;
      box.children[2].textContent = open ? 'Show less' : 'Show ' + (total - 6) + ' more';
      box.children[2].setAttribute('aria-expanded', open);
    }
    function arrange() {
      const cards = Array.from(list.children).filter(function (c) { return c.dataset.group; });
      if (!cards.length) return;
      cards.forEach(function (c) { group(c.dataset.group).children[1].append(c); });
      list.querySelectorAll(':scope > .ui-group').forEach(count);
    }
    new MutationObserver(arrange).observe(list, { childList: true });
    arrange();
  });

  // the Report page is for lost items; the found form opens from a lost item's detail
  const query = new URLSearchParams(location.search);
  if (type) {
    const found = query.has('found');
    if (found) {
      document.querySelector('[data-type="found"]').click();
      document.getElementById('itemName').value = query.get('title') || '';
      const style = document.createElement('style');
      style.textContent = '.site-header, footer, .report-tips, .report-intro { display: none !important; } .report-layout { display: block; }';
      document.head.append(style);
    }
    document.getElementById('typeToggle').parentElement.hidden = true;
  }
  window.showFoundForm = function (item, anchor, isOpen) {
    document.querySelectorAll('.ui-found, .ui-frame').forEach(function (n) { n.remove(); });
    if (item.type !== 'lost' || !isOpen || item.is_owner) return;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'ui-found'; button.textContent = 'I found this item';
    button.onclick = function () {
      if (!Api.user()) { location.href = 'login.html'; return; }
      const frame = document.createElement('iframe');
      frame.className = 'ui-frame'; frame.title = 'I found this item';
      frame.src = 'report.html?found=1&title=' + encodeURIComponent(item.title);
      document.querySelector('.detail-main').append(frame);
      frame.onload = function () { frame.style.height = frame.contentDocument.documentElement.scrollHeight + 'px'; frame.scrollIntoView({ behavior: 'smooth' }); };
      button.disabled = true;
    };
    anchor.after(button);
  };

  // visitors get a "Sign up" link that opens the create account form
  const loginLink = document.querySelector('.main-nav a[href="login.html"]');
  if (typeof Api !== 'undefined' && !Api.user()) {
    document.querySelectorAll('.main-nav a[href="my-item.html"]').forEach(function (a) { a.hidden = true; });
    if (loginLink) {
      const signup = document.createElement('a');
      signup.className = 'nav-link'; signup.href = 'signup.html';
      if (location.pathname.endsWith('signup.html')) signup.classList.add('nav-current'); signup.textContent = 'Sign up';
      loginLink.after(signup);
    }
  }

  // logged-in users get an "Account" link in the menu
  const nav = document.querySelector('.main-nav');
  if (nav && typeof Api !== 'undefined' && Api.user()) {
    const account = document.createElement('a');
    account.className = 'nav-link'; account.href = 'account.html'; account.textContent = 'Account';
    nav.append(account);
  }

  // a card opens only from its "View details" button (or the Enter key)
  document.addEventListener('click', function (e) {
    const card = e.target.closest('.ui-group-grid > a');
    if (card && e.detail && !e.target.closest('.ui-detail-btn')) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  // forgot password: send a request that the admin sees
  const help = document.querySelector('.login-help');
  if (help && window.fetch && typeof Api !== 'undefined') {
    const link = document.createElement('button');
    link.type = 'button'; link.className = 'ui-link'; link.textContent = 'Forgot password?';
    link.onclick = async function () {
      const email = await ask('Enter your account email', true, document.getElementById('identifier').value);
      if (!email) return;
      try { alert((await Api.request('/api/auth/forgot', { method: 'POST', body: { email: email } })).message); }
      catch (err) { alert(err.message); }
    };
    help.replaceChildren(link);
  }

  // website text chosen by the admin
  if (typeof Api !== 'undefined') {
    Api.request('/api/settings').then(function (data) {
      const s = data.settings;
      const home = /(\/|index\.html)$/.test(location.pathname) && document.querySelector('main h1');
      if (home && s.home_title) home.textContent = s.home_title;
      if (home && s.home_text && home.nextElementSibling) home.nextElementSibling.textContent = s.home_text;
      if (s.announcement && document.querySelector('.site-header')) {
        const bar = document.createElement('div'); bar.className = 'ui-notice'; bar.textContent = s.announcement;
        document.querySelector('.site-header').after(bar);
      }
      if (s.site_name) document.title = document.title.replace('Campus Lost & Found', s.site_name);
    }).catch(function () {});
  }

  // Cancel inside a small form box closes the box instead of loading the Home page in it
  document.addEventListener('click', async function (e) {
    if (window === window.parent || !e.target.closest('#cancelReportBtn')) return;
    e.preventDefault();
    e.stopPropagation();
    if (!(await ask('Cancel this report? Your details will be lost.'))) return;
    const frame = window.frameElement;
    if (frame.classList.contains('ui-frame')) {
      const button = window.parent.document.querySelector('.ui-found');
      frame.remove();
      if (button) { button.disabled = false; button.scrollIntoView({ block: 'center' }); }
    } else {
      window.parent.document.querySelector('.sidebar a[href="admin-dashboard.html"]').click();
    }
  }, true);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
})();

/* every Log out asks first */
(function () {
  let sure = false;
  window.addEventListener('click', async function (e) {
    const button = e.target.closest && e.target.closest('a, button');
    if (!button || sure) return;
    if (!button.matches('#logout, #logout-btn') && !(button.closest('.main-nav') && button.textContent.trim() === 'Log out')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!(await ask('Are you sure you want to log out?'))) return;
    sure = true;
    button.click();
    sure = false;
  }, true);
})();
