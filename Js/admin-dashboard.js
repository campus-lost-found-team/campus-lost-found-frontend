/* =====================================================================
   admin-dashboard.js : Admin dashboard
   What it does:
     1) Gets the dashboard data from the API
     2) Draws the numbers, the "needs attention" cards and the two lists
     3) Refreshes by itself every 30 seconds
     4) Opens and closes the menu on phones, and logs out
   ===================================================================== */

(function () {
  'use strict';

  /* ================== 1. SETTINGS: edit only here ================== */
  const SETTINGS = {
    refreshSeconds: 30,          // ask for new data every 30 seconds
    newestCount: 5,              // how many reports in "Newest reports"
    activityCount: 5,            // how many rows in "Recent activity"
    loginPage: 'login.html',
    reportSearchPage: 'brows.html'
  };
  // Optional: change settings from the HTML without editing this file
  //   <script>window.ADMIN_CONFIG = { refreshSeconds: 5 };</script>
  if (window.ADMIN_CONFIG) Object.assign(SETTINGS, window.ADMIN_CONFIG);


  /* ================== 2. DATA SHAPE  ================== 
     The backend must send the same shape. GET /api/admin/dashboard  (admin only)
     {
       stats: { total, lost, found, returned, users },
       pendingClaims: 1,
       newToday: 2,                       // reports created in the last 24 hours
       unreadNotifications: 3,
       telegram: 'connected',             // 'connected' | 'error' | 'off'
       newestReports: [ { id, type, title, location, status, created_at } ],
       activity: [ { kind, title, detail, created_at } ]
     }
     type = 'lost' | 'found'      status = 'open' | 'pending' | 'claimed' | 'returned'
     kind = 'claim' | 'telegram' | 'report' | 'returned'
  ================================================================================ */
  /* ================== 3. GET THE DATA ================== */
  function goToLogin() {
    Api.logout();
    window.location.href = SETTINGS.loginPage;
  }

  function fetchDashboard() {
    return Api.request('/api/admin/dashboard');
  }


  /* ================== 4. SMALL HELPERS ================== */
  const $ = function (id) { return document.getElementById(id); };

  const ICON_PATHS = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    list:      '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    claim:     '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="m9 15 2 2 4-4"/>',
    search:    '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    box:       '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    logout:    '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
    plus:      '<path d="M12 5v14M5 12h14"/>',
    bell:      '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    menu:      '<path d="M4 6h16M4 12h16M4 18h16"/>',
    send:      '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
    check:     '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>'
  };

  function svg(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (ICON_PATHS[name] || '') + '</svg>';
  }

  // Fill every element with a data-icon name with its drawing
  function drawIcons() {
    document.querySelectorAll('[data-icon]').forEach(function (el) {
      el.innerHTML = svg(el.getAttribute('data-icon'));
    });
  }

  // "2 hours ago", "Yesterday", ...
  function timeAgo(dateString) {
    const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
    if (isNaN(seconds) || seconds < 60) return 'Just now';
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return minutes + (minutes === 1 ? ' minute ago' : ' minutes ago');
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return hours + (hours === 1 ? ' hour ago' : ' hours ago');
    const days = Math.floor(hours / 24);
    return days === 1 ? 'Yesterday' : days + ' days ago';
  }

  function plural(n, word) {
    return n === 1 ? word : word + 's';
  }

  // Create an element with a class and text. textContent is safe: user text can never run as code.
  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  // Which colour and label a report gets
  function look(item) {
    if (item.status === 'returned')                          return { tone: 'is-returned', label: 'Returned', icon: 'check' };
    if (item.status === 'pending' || item.status === 'claimed')
                                                             return { tone: 'is-pending',  label: item.status === 'pending' ? 'Claim sent' : 'Claimed', icon: 'claim' };
    return item.type === 'found'
      ? { tone: 'is-found', label: 'Found', icon: 'check' }
      : { tone: 'is-lost',  label: 'Lost',  icon: 'search' };
  }


  /* ================== 5. DRAW THE PAGE ================== */
  function renderStats(data) {
    document.querySelectorAll('[data-stat]').forEach(function (el) {
      const value = data.stats[el.getAttribute('data-stat')];
      el.textContent = (value === undefined || value === null) ? '0' : String(value);
    });
  }

  // One "needs attention" card. tone = is-warning | is-info | is-ok | is-quiet
  function setAttention(prefix, tone, title, sub, showButton) {
    $('card-' + prefix).className = 'attention ' + tone;
    $(prefix + '-title').textContent = title;
    $(prefix + '-sub').textContent = sub;
    $(prefix + '-btn').hidden = !showButton;
  }

  function renderAttention(data) {
    const claims = data.pendingClaims || 0;
    if (claims > 0) {
      setAttention('claims', 'is-warning', claims + ' pending ' + plural(claims, 'claim'), 'Waiting for your review', true);
    } else {
      setAttention('claims', 'is-ok', 'No pending claims', 'All caught up', false);
    }

    const fresh = data.newToday || 0;
    if (fresh > 0) {
      setAttention('reports', 'is-info', fresh + ' new ' + plural(fresh, 'report') + ' today', 'In the last 24 hours', true);
    } else {
      setAttention('reports', 'is-quiet', 'No new reports today', 'Nothing in the last 24 hours', false);
    }
  }

  function renderTopbar(data) {
    // menu numbers
    const reportsBadge = $('nav-reports-badge');
    reportsBadge.textContent = data.newToday;
    reportsBadge.hidden = !(data.newToday > 0);

    const claimsBadge = $('nav-claims-badge');
    claimsBadge.textContent = data.pendingClaims;
    claimsBadge.hidden = !(data.pendingClaims > 0);

    // bell
    const bell = $('bell-badge');
    const unread = data.unreadNotifications || 0;
    bell.textContent = unread > 9 ? '9+' : String(unread);
    bell.hidden = unread === 0;

    // Telegram chip
    const states = {
      connected: { cls: 'is-ok',    text: 'Telegram: connected' },
      error:     { cls: 'is-error', text: 'Telegram: problem' },
      off:       { cls: 'is-off',   text: 'Telegram: off' }
    };
    const t = states[data.telegram] || states.off;
    $('telegram-chip').className = 'chip ' + t.cls;
    $('telegram-text').textContent = t.text;
  }

  function renderNewest(data) {
    const list = $('newest-list');
    list.innerHTML = '';

    if (!data.newestReports || data.newestReports.length === 0) {
      list.appendChild(make('li', 'empty', 'No reports yet.'));
      return;
    }

    data.newestReports.forEach(function (item) {
      const v = look(item);

      const li = make('li');
      const link = make('a', 'report');
      link.href = SETTINGS.reportSearchPage + '?q=' + encodeURIComponent(item.title);

      const tile = make('span', 'tile ' + v.tone);
      tile.innerHTML = svg(v.icon);

      const text = make('div', 'report-text');
      text.appendChild(make('p', 'report-title', item.title));
      text.appendChild(make('p', 'report-meta', item.location + ' \u00B7 ' + timeAgo(item.created_at)));

      link.appendChild(tile);
      link.appendChild(text);
      link.appendChild(make('span', 'badge ' + v.tone, v.label));
      li.appendChild(link);
      list.appendChild(li);
    });
  }

  function renderActivity(data) {
    const list = $('activity-list');
    list.innerHTML = '';

    if (!data.activity || data.activity.length === 0) {
      list.appendChild(make('li', 'empty', 'No activity yet.'));
      return;
    }

    data.activity.forEach(function (a) {
      const li = make('li');
      const row = make('div', 'activity');

      const text = make('div', 'activity-text');
      text.appendChild(make('strong', '', a.title));
      text.appendChild(document.createTextNode(' ' + a.detail));
      text.appendChild(make('p', 'activity-time', timeAgo(a.created_at)));

      row.appendChild(make('span', 'dot is-' + a.kind));
      row.appendChild(text);
      li.appendChild(row);
      list.appendChild(li);
    });
  }

  function renderAll(data) {
    renderStats(data);
    renderAttention(data);
    renderTopbar(data);
    renderNewest(data);
    renderActivity(data);
  }


  /* ================== 6. LOAD, THEN REFRESH BY ITSELF ================== */
  let lastUpdated = null;

  function showUpdatedText() {
    if (!lastUpdated) return;
    const seconds = Math.floor((Date.now() - lastUpdated) / 1000);
    $('updated').textContent = seconds < 10 ? 'Updated just now' : 'Updated ' + timeAgo(new Date(lastUpdated).toISOString());
  }

  async function load() {
    try {
      renderAll(await fetchDashboard());
      lastUpdated = Date.now();
      $('error-banner').hidden = true;
      showUpdatedText();
    } catch (err) {
      console.error('Cannot load the dashboard:', err);
      $('error-banner').hidden = false;       // keep showing the old numbers
      if (!lastUpdated) $('updated').textContent = 'Not loaded';
    }
  }


  /* ================== 7. MENU, LOG OUT, PROFILE ================== */
  function setupMenu() {
    const button = $('menu-btn');
    function setOpen(open) {
      document.body.classList.toggle('nav-open', open);
      button.setAttribute('aria-expanded', String(open));
      button.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    }
    button.addEventListener('click', function () { setOpen(!document.body.classList.contains('nav-open')); });
    $('overlay').addEventListener('click', function () {
      setOpen(false);
      button.focus();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && document.body.classList.contains('nav-open')) {
        setOpen(false);
        button.focus();
      }
    });
  }

  function setupProfile() {
    const user = Api.user();
    if (!user || !user.name) return;               // keep the default "Admin Office"
    $('profile-name').textContent = user.name;
    const letters = user.name.trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('');
    $('profile-initials').textContent = letters.toUpperCase();
  }


  /* ================== START ================== */
  function init() {
    const user = Api.user();
    if (!user || user.role !== 'admin') { goToLogin(); return; }

    drawIcons();
    setupMenu();
    setupProfile();
    $('logout-btn').addEventListener('click', goToLogin);

    load();
    setInterval(load, SETTINGS.refreshSeconds * 1000);
    setInterval(showUpdatedText, 10 * 1000);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) load(); });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
/* Keep every page inside the dashboard */
(function () {
  const content = document.querySelector('.main .content');
  const frame = document.createElement('iframe');
  frame.className = 'page-frame';
  frame.title = 'Page';
  frame.hidden = true;
  content.after(frame);

  const panel = document.createElement('main');
  panel.className = 'content panel';
  panel.hidden = true;
  content.after(panel);
  const el = Api.el;
  let view = {};
  let seq = 0;

  function button(text, run, danger) {
    const b = el('button', 'act' + (danger ? ' danger' : ''), text);
    b.type = 'button';
    b.onclick = run;
    return b;
  }
  async function act(question, method, path) {
    if (!(await window.ask(question))) return;
    try { await Api.request(path, { method: method }); load(); }
    catch (err) { window.alert(err.message); }
  }
  function choice(label, key, values) {
    const s = el('select');
    s.setAttribute('aria-label', label);
    [''].concat(values).forEach(function (v) {
      const o = el('option', '', v || 'All ' + label);
      o.value = v;
      s.append(o);
    });
    s.value = view[key] || '';
    s.onchange = function () { view[key] = s.value; view.page = 1; load(); };
    return s;
  }

  // number cards above each table
  async function cards(claims) {
    let list;
    if (claims) {
      const totals = await Promise.all(['', 'pending', 'approved', 'rejected'].map(function (st) {
        return Api.request('/api/claims?limit=1' + (st ? '&status=' + st : ''));
      }));
      list = ['Total claims', 'Pending', 'Approved', 'Rejected'].map(function (n, i) { return [n, totals[i].total]; });
    } else {
      const st = (await Api.request('/api/admin/dashboard')).stats;
      list = [['Total', st.total], ['Lost', st.lost], ['Found', st.found], ['Returned', st.returned]];
    }
    const box = el('div', 'sum');
    list.forEach(function (c) {
      const d = el('div', '', c[0]);
      d.append(el('strong', '', String(c[1])));
      box.append(d);
    });
    return box;
  }

  async function load() {
    const n = ++seq;
    if (view.settings) return settingsView(n);
    const claims = view.name === 'claims';
    const q = new URLSearchParams({ page: view.page, limit: view.cards || (claims && view.q) ? 50 : 10 });
    ['q', 'type', 'status', 'mine'].forEach(function (k) { if (view[k]) q.set(k, view[k]); });
    const bar = el('div', 'panel-bar');
    bar.append(el('h2', '', claims ? 'Claims' : view.mine ? 'My items' : view.cards ? 'Browse items' : 'Reports'));
    if (!claims) bar.append(choice('types', 'type', ['lost', 'found']));
    bar.append(choice('statuses', 'status', claims ? ['pending', 'approved', 'rejected'] : ['open', 'claimed', 'returned']));

    let data, sum = '';
    try { if (!view.mine && !view.inline) sum = await cards(claims); data = await Api.request((claims ? '/api/claims?' : '/api/items?') + q); }
    catch (err) { panel.replaceChildren(bar, el('p', '', err.message)); return; }

    if (n !== seq) return;
    if (view.cards) {
      const grid = el('div', 'ui-group-grid');
      data.items.forEach(function (item) { grid.append(Api.card(item)); });
      panel.replaceChildren(bar, data.items.length ? grid : el('p', '', 'No items found.'));
      return;
    }

    const table = el('table');
    const head = table.insertRow();
    (claims ? ['Item', 'Claimed by', 'Proof', 'Status', 'Actions'] : ['Title', 'Type', 'Location', 'Status', 'Dates', 'Actions'])
      .forEach(function (t) { head.append(el('th', '', t)); });
    const find = (view.q || '').toLowerCase();
    const rows = !claims ? data.items : data.claims.filter(function (r) {
      return (r.item_title + ' ' + r.claimant_name + ' ' + r.message).toLowerCase().indexOf(find) > -1;
    });
    rows.forEach(function (r) {
      const tr = table.insertRow();
      (claims ? [r.item_title, r.claimant_name, r.message, r.status] : [r.title, r.type, r.location, r.status, Api.when(r)])
        .forEach(function (v, i) {
          const td = tr.insertCell();
          td.append(i === 3 || (!claims && i === 1) ? el('span', 'tag ' + v, v) : v || '');
        });
      const td = tr.insertCell();
      if (claims && r.status === 'pending') {
        td.append(button('Approve', function () { act('Approve this claim?', 'PATCH', '/api/claims/' + r.id + '/approve'); }),
          button('Reject', function () { act('Reject this claim?', 'PATCH', '/api/claims/' + r.id + '/reject'); }, true));
      } else if (!claims) {
        td.append(button(r.image_url ? 'Change photo' : 'Add photo', function () {
          const file = el('input');
          file.type = 'file'; file.accept = 'image/png,image/jpeg,image/webp';
          file.onchange = async function () {
            const body = new FormData();
            body.append('image', file.files[0]);
            try { await Api.request('/api/items/' + r.id + '/image', { method: 'POST', body: body }); load(); }
            catch (err) { window.alert(err.message); }
          };
          file.click();
        }));
        td.append(button('Edit', async function () {
          const title = await window.ask('New title', true, r.title);
          if (!title) return;
          try { await Api.request('/api/items/' + r.id, { method: 'PUT', body: { title: title } }); load(); }
          catch (err) { window.alert(err.message); }
        }));
        if (r.status !== 'returned') td.append(button('Returned', function () { act('Mark "' + r.title + '" as returned?', 'PATCH', '/api/items/' + r.id + '/returned'); }));
        td.append(button('Delete', function () { act('Delete "' + r.title + '"? This cannot be undone.', 'DELETE', '/api/items/' + r.id); }, true));
      }
    });

    const pager = el('div', 'panel-bar');
    const prev = button('Previous', function () { view.page--; load(); });
    const next = button('Next', function () { view.page++; load(); });
    prev.disabled = view.page <= 1;
    next.disabled = view.page * 10 >= data.total;
    pager.append(el('span', '', data.total + ' records, page ' + view.page), prev, next);

    const wrap = el('div', 'table-wrap');
    wrap.append(table);
    panel.replaceChildren(sum, bar, wrap, pager);
  }

  async function settingsView(n) {
    const data = await Promise.all([Api.request('/api/settings'), Api.request('/api/meta'), Api.request('/api/admin/users')]);
    if (n !== seq) return;
    const now = data[0].settings;
    const form = el('form', 'set');
    form.append(el('h2', '', 'Website settings'));
    [['site_name', 'Website name'], ['home_title', 'Home page title'], ['home_text', 'Home page text'], ['announcement', 'Announcement (empty = hidden)'],
      ['categories', 'Categories, one per line'], ['locations', 'Locations, one per line']].forEach(function (f) {
      const many = f[0] === 'categories' || f[0] === 'locations';
      const input = el(many ? 'textarea' : 'input');
      input.name = f[0];
      input.value = many ? data[1][f[0]].join('\n') : now[f[0]] || '';
      if (many) input.rows = 6;
      const label = el('label', '', f[1]);
      label.append(input);
      form.append(label);
    });
    form.append(el('button', 'act', 'Save settings'));
    form.onsubmit = async function (e) {
      e.preventDefault();
      try {
        await Api.request('/api/admin/settings', { method: 'PUT', body: Object.fromEntries(new FormData(form)) });
        window.alert('Settings saved');
      } catch (err) { window.alert(err.message); }
    };
    const table = el('table');
    const head = table.insertRow();
    ['Name', 'Email', 'Role', 'Actions'].forEach(function (t) { head.append(el('th', '', t)); });
    data[2].users.forEach(function (u) {
      const tr = table.insertRow();
      [u.name, u.email, u.role].forEach(function (v) { tr.insertCell().textContent = v; });
      if (u.reset_requested_at) tr.cells[0].append(el('span', 'tag lost', 'forgot password'));
      const td = tr.insertCell();
      td.append(button('Reset password', async function () {
        if (!(await window.ask('Did you check the ID of ' + u.name + '? Create a temporary password?'))) return;
        try {
          const res = await Api.request('/api/admin/users/' + u.id + '/reset', { method: 'POST' });
          await window.ask('Give this temporary password to the user. It is shown only now.', true, res.password);
          load();
        } catch (err) { window.alert(err.message); }
      }), button(u.role === 'admin' ? 'Make user' : 'Make admin', async function () {
        if (!(await window.ask('Change the role of ' + u.name + '?'))) return;
        try { await Api.request('/api/admin/users/' + u.id + '/role', { method: 'PATCH', body: { role: u.role === 'admin' ? 'user' : 'admin' } }); load(); }
        catch (err) { window.alert(err.message); }
      }, true));
    });
    const wrap = el('div', 'table-wrap');
    wrap.append(table);
    panel.replaceChildren(form, el('h2', '', 'Users'), wrap);
  }

  function mark(href) {
    let done = false;
    document.querySelectorAll('.sidebar a.nav-link').forEach(function (a) {
      const on = !done && a.getAttribute('href') === href;
      done = done || on;
      a.classList.toggle('is-active', on);
    });
  }
  function showDashboard() {
    frame.hidden = true;
    panel.hidden = true;
    content.hidden = false;
    mark('admin-dashboard.html');
  }
  function open(href, inline) {
    if (href.indexOf('admin-dashboard.html') === 0) return showDashboard();
    content.hidden = !inline;
    if (inline) document.querySelector('.quick').after(panel); else content.after(panel);
    const url = new URL(href, window.location.href);
    const file = url.pathname.split('/').pop();
    const table = file === 'brows.html' || file === 'my-item.html';
    panel.hidden = !table;
    frame.hidden = table;
    if (table) {
      const p = url.searchParams;
      view = {
        inline: inline,
        settings: p.get('view') === 'settings',
        cards: p.get('view') === 'cards',
        name: p.get('tab') === 'claims' ? 'claims' : 'items',
        page: 1,
        q: p.get('q'),
        type: p.get('type'),
        status: p.get('status'),
        mine: file === 'my-item.html' && p.get('tab') !== 'claims' ? 'true' : ''
      };
      load();
    } else {
      frame.src = href;
    }
    if (!inline) mark(href);
    document.body.classList.remove('nav-open');
  }

  document.querySelector('.layout').addEventListener('click', function (e) {
    const link = e.target.closest('a[href]');
    if (!link) return;
    const href = link.getAttribute('href');
    if (href.charAt(0) === '#') return showDashboard();
    if (href.indexOf('.html') === -1) return;
    e.preventDefault();
    open(href, Boolean(link.closest('.quick')) && !href.startsWith('report.html'));
  });

  // results change while the admin types, and come back when the box is cleared
  let wait;
  document.getElementById('search-input').addEventListener('input', function () {
    const text = this.value.trim();
    clearTimeout(wait);
    wait = setTimeout(function () {
      if (!panel.hidden && !view.settings) { view.q = text; view.page = 1; load(); }
      else if (text) open('brows.html?q=' + encodeURIComponent(text));
    }, 300);
  });

  document.querySelector('.topbar .search').addEventListener('submit', function (e) {
    e.preventDefault();
    const text = document.getElementById('search-input').value;
    if (!panel.hidden && view.name === 'claims') { view.q = text; view.page = 1; load(); return; }
    open('brows.html?q=' + encodeURIComponent(text));
  });

  // inside the frame, hide that page's own header and footer
  frame.addEventListener('load', function () {
    if (frame.hidden) return;
    const page = frame.contentWindow;
    if (page.location.pathname.endsWith('login.html')) { window.location.href = 'login.html'; return; }
    if (page.location.pathname.endsWith('admin-dashboard.html')) return showDashboard();
    const style = page.document.createElement('style');
    style.textContent = '.site-header, .site-footer, footer { display: none !important; }';
    page.document.head.appendChild(style);
  });
})();

/* the admin box opens the admin profile and shows the profile picture */
(function () {
  const box = document.querySelector('.sidebar .profile');
  if (!box) return;
  box.tabIndex = 0;
  box.setAttribute('role', 'link');
  box.title = 'Open my profile';
  function go() { location.href = 'account.html'; }
  box.addEventListener('click', go);
  box.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });

  function picture() {
    Api.request('/api/auth/me').then(function (data) {
      const old = box.firstElementChild;
      if (!old || !data.user.avatar_url) return;
      const img = document.createElement('img');
      img.className = old.className + ' profile-photo';
      img.alt = '';
      img.src = Api.photo({ image_url: data.user.avatar_url });
      old.replaceWith(img);
    }).catch(function () {});
  }
  picture();
  // coming back with the Back button shows the newest picture
  addEventListener('pageshow', function (e) { if (e.persisted) location.reload(); });
})();
