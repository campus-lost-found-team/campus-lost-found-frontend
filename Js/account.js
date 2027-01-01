/* account.html: the logged-in user's profile */
(async function () {
  if (!Api.user()) return Api.goToLogin();
  const $ = function (id) { return document.getElementById(id); };
  let user, remove = false;

  function picture(src) {
    document.querySelectorAll('.avatar').forEach(function (i) { i.src = src; });
  }
  function show() {
    remove = false;
    $('image').value = '';
    $('name').value = user.name;
    $('email').value = user.email;
    $('sideName').textContent = user.name;
    if (user.role === 'admin' && !document.body.classList.contains('is-admin')) {
      document.body.classList.add('is-admin');
      document.querySelector('h1').textContent = 'Administrator account';
      document.querySelectorAll('aside a[href^="my-item"]').forEach(function (a) { a.remove(); });
      const dash = document.createElement('a'); dash.href = 'admin-dashboard.html'; dash.textContent = 'Dashboard';
      document.querySelector('aside a').before(dash);
    }
    picture(user.avatar_url ? Api.photo({ image_url: user.avatar_url }) : 'image/user-avatar.png');
  }
  function say(text) { $('msg').textContent = text; window.scrollTo(0, 0); }

  $('image').onchange = function () {
    if (this.files[0]) { remove = false; picture(URL.createObjectURL(this.files[0])); }
  };
  $('remove').onclick = function () { remove = true; $('image').value = ''; picture('image/user-avatar.png'); };
  $('profile').onreset = function (e) { e.preventDefault(); show(); };
  $('profile').onsubmit = async function (e) {
    e.preventDefault();
    const body = new FormData();
    body.append('name', $('name').value);
    if (remove) body.append('remove_avatar', '1');
    if ($('image').files[0]) body.append('image', $('image').files[0]);
    try { user = (await Api.request('/api/auth/me', { method: 'PUT', body: body })).user; show(); say('Profile saved.'); }
    catch (err) { say(err.message); }
  };
  $('password').onsubmit = async function (e) {
    e.preventDefault();
    try {
      await Api.request('/api/auth/password', { method: 'PUT', body: { current_password: $('current').value, new_password: $('next').value } });
      this.reset(); say('Password changed.');
    } catch (err) { say(err.message); }
  };
  $('logout').onclick = function (e) { e.preventDefault(); Api.logout(); location.href = 'index.html'; };

  try { user = (await Api.request('/api/auth/me')).user; show(); }
  catch (err) { say(err.message); }
})();
