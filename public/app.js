function saveAuth(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}

function getToken() {
  return localStorage.getItem('token');
}

function getUser() {
  const raw = localStorage.getItem('user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/login.html';
}

async function apiFetch(url, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return fetch(url, {
    ...options,
    headers,
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function statusBadge(status) {
  if (status === 'confirmed') {
    return '<span class="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">Расталды</span>';
  }
  if (status === 'cancelled') {
    return '<span class="text-xs px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 font-medium">Бас тартылды</span>';
  }
  return '<span class="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">Күтілуде</span>';
}

function renderNavbar() {
  const nav = document.getElementById('navAuth');
  if (!nav) return;

  const user = getUser();
  if (!user) {
    nav.innerHTML = `
      <a href="/login.html" class="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">
        Кіру / Тіркелу
      </a>
    `;
    return;
  }

  const adminLink =
    user.role === 'admin'
      ? `<a href="/admin.html" class="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-medium hover:bg-slate-900">Админ панель</a>`
      : '';

  nav.innerHTML = `
    <span class="text-slate-600">
      <strong>${escapeHtml(user.full_name)}</strong>
      <span class="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 ml-1">${escapeHtml(user.role)}</span>
    </span>
    ${adminLink}
    <button onclick="logout()" class="px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-100 font-medium">
      Шығу
    </button>
  `;
}