/* =====================================================================
   admin-dashboard.js : Admin dashboard
   What it does:
     1) Gets the dashboard data (fake data now, real API later)
     2) Draws the numbers, the "needs attention" cards and the two lists
     3) Refreshes by itself every 30 seconds
     4) Opens and closes the menu on phones, and logs out
   ===================================================================== */

(function () {
  'use strict';

  /* ================== 1. SETTINGS: edit only here ================== */
  const SETTINGS = {
    useMock: true,               // true = fake data, false = real API (when the backend is ready)
    apiBase: (typeof API_BASE !== 'undefined') ? API_BASE : 'http://localhost:3000',
    refreshSeconds: 30,          // ask for new data every 30 seconds
    newestCount: 5,              // how many reports in "Newest reports"
    activityCount: 5,            // how many rows in "Recent activity"
    loginPage: 'login.html',
    reportSearchPage: 'brows.html'
  };
  // Optional: change settings from the HTML without editing this file
  //   <script>window.ADMIN_CONFIG = { refreshSeconds: 5 };</script>
  if (window.ADMIN_CONFIG) Object.assign(SETTINGS, window.ADMIN_CONFIG);


  /* ================== 2. FAKE DATA (used while useMock = true) ==================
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
  function minutesAgo(n) {
    return new Date(Date.now() - n * 60 * 1000).toISOString();
  }

  // [type, title, location, status, minutes ago]   (7 lost, 9 found, 1 returned)
  const MOCK_REPORTS = [
    ['lost',  'Black backpack',   'Library',        'open',      10],
    ['found', 'Water bottle',     'Cafeteria',      'open',      120],
    ['lost',  'USB drive',        'Lab 3',          'pending',   1560],
    ['found', 'Student ID card',  'Main gate',      'open',      1700],
    ['lost',  'Math textbook',    'Room A101',      'open',      2900],
    ['found', 'Set of keys',      'Main gate',      'returned',  3200],
    ['found', 'Grey hoodie',      'Gym',            'open',      4300],
    ['lost',  'Brown wallet',     'Computer lab',   'open',      5800],
    ['found', 'Wireless earbuds', 'Library',        'open',      7200],
    ['lost',  'Umbrella',         'Room B203',      'open',      8600],
    ['found', 'Phone charger',    'Room A102',      'open',      10100],
    ['lost',  'Notebook',         'Cafeteria',      'open',      11500],
    ['found', 'Glasses case',     'Library',        'open',      14400],
    ['lost',  'Water flask',      'Gym',            'open',      17000],
    ['found', 'Calculator',       'Lab 2',          'open',      20000],
    ['found', 'Pen set',          'Room B201',      'open',      28800]
  ];

  const MOCK_CLAIMS_PENDING = 1;

  // [kind, title, detail, minutes ago]
  const MOCK_ACTIVITY = [
    ['claim',    'Claim sent',          'for USB drive',            8],
    ['telegram', 'Telegram alert sent', 'for Black backpack',       10],
    ['report',   'New report',          'Water bottle (found)',     120],
    ['telegram', 'Telegram alert sent', 'for Water bottle',         120],
    ['returned', 'Admin Office',        'marked Set of keys as returned', 3000]
  ];

  function buildMockData() {
    const reports = MOCK_REPORTS.map(function (r, i) {
      return { id: i + 1, type: r[0], title: r[1], location: r[2], status: r[3], created_at: minutesAgo(r[4]) };
    });
    const dayAgo = Date.now() - 24 * 60 * 60 * 1000;

    return {
      stats: {
        total: reports.length,
        lost: reports.filter(function (r) { return r.type === 'lost'; }).length,
        found: reports.filter(function (r) { return r.type === 'found'; }).length,
        returned: reports.filter(function (r) { return r.status === 'returned'; }).length,
        users: 4
      },
      pendingClaims: MOCK_CLAIMS_PENDING,
      newToday: reports.filter(function (r) { return new Date(r.created_at).getTime() > dayAgo; }).length,
      unreadNotifications: 3,
      telegram: 'connected',
      newestReports: reports
        .slice()
        .sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); })
        .slice(0, SETTINGS.newestCount),
      activity: MOCK_ACTIVITY.slice(0, SETTINGS.activityCount).map(function (a) {
        return { kind: a[0], title: a[1], detail: a[2], created_at: minutesAgo(a[3]) };
      })
    };
  }


  /* ================== 3. GET THE DATA ================== */
  function readUser() {
    let user = null;
    const savedUser = localStorage.getItem('user');
    if (savedUser) {
      try {
        const parsed = JSON.parse(savedUser);
        if (parsed && typeof parsed === 'object') user = parsed;
      } catch (error) {
        console.warn('Ignoring invalid saved user data:', error);
      }
    }

    return {
      role: (user && user.role) || sessionStorage.getItem('campusLostFoundRole') || '',
      name: (user && user.name) || sessionStorage.getItem('campusLostFoundName') || ''
    };
  }

  function goToLogin() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    sessionStorage.removeItem('campusLostFoundRole');
    sessionStorage.removeItem('campusLostFoundName');
    window.location.href = SETTINGS.loginPage;
  }

  async function fetchDashboard() {
    if (SETTINGS.useMock) return buildMockData();

    const token = localStorage.getItem('token');
    const res = await fetch(SETTINGS.apiBase + '/api/admin/dashboard', {
      headers: { Authorization: 'Bearer ' + token }
    });
    if (res.status === 401 || res.status === 403) {
      goToLogin();
      throw new Error('Not allowed');
    }
    if (!res.ok) throw new Error('API error ' + res.status);
    return res.json();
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
    const user = readUser();
    if (!user || !user.name) return;               // keep the default "Admin Office"
    $('profile-name').textContent = user.name;
    const letters = user.name.trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('');
    $('profile-initials').textContent = letters.toUpperCase();
  }


  /* ================== START ================== */
  function init() {
    const user = readUser();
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