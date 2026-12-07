/* ==========================================================================
   YAZHGO TAXI — ADMIN DASHBOARD SCRIPT
   Uses Bearer token authentication stored in sessionStorage.
   ========================================================================== */

const API_BASE_URL =
  (window.__YAZHGO_CONFIG__ && window.__YAZHGO_CONFIG__.API_BASE_URL) ||
  (window.location.hostname.includes('github.io') ? 'https://yazhgo-taxi.onrender.com' : '');

const TOKEN_KEY = 'yazhgo_admin_token';
let allLoadedBookings = [];
let searchDebounceTimer = null;

document.addEventListener('DOMContentLoaded', () => {
  if (window.lucide) window.lucide.createIcons();
  verifyExistingSession();
});

function getToken() {
  return sessionStorage.getItem(TOKEN_KEY);
}

function escapeHtml(val) {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

async function verifyExistingSession() {
  const token = getToken();
  if (!token) {
    showLoginView();
    return;
  }

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) {
      showDashboardView();
      loadBookings();
    } else {
      sessionStorage.removeItem(TOKEN_KEY);
      showLoginView();
    }
  } catch {
    showLoginView();
  }
}

function showLoginView() {
  document.getElementById('loginView').style.display = 'block';
  document.getElementById('dashboardView').style.display = 'none';
  document.getElementById('logoutBtn').style.display = 'none';
}

function showDashboardView() {
  document.getElementById('loginView').style.display = 'none';
  document.getElementById('dashboardView').style.display = 'block';
  document.getElementById('logoutBtn').style.display = 'inline-flex';
}

async function handleAdminLogin(e) {
  e.preventDefault();
  const errEl = document.getElementById('loginError');
  const btn = document.getElementById('loginSubmitBtn');
  errEl.style.display = 'none';
  btn.disabled = true;
  btn.textContent = 'Signing in...';

  const username = document.getElementById('adminUsername').value.trim();
  const password = document.getElementById('adminPassword').value;

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const data = await res.json();

    if (!res.ok || !data.success || !data.token) {
      errEl.textContent = data.message || 'Login failed. Please verify your credentials.';
      errEl.style.display = 'block';
      return;
    }

    sessionStorage.setItem(TOKEN_KEY, data.token);
    document.getElementById('adminPassword').value = '';
    showDashboardView();
    loadBookings();
  } catch {
    errEl.textContent = 'Unable to reach backend server. Check API configuration.';
    errEl.style.display = 'block';
  } finally {
    btn.disabled = false;
    btn.textContent = 'Sign In to Dashboard';
  }
}

function adminLogout() {
  sessionStorage.removeItem(TOKEN_KEY);
  showLoginView();
}

function debouncedLoadBookings() {
  clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(loadBookings, 300);
}

function resetFilters() {
  document.getElementById('filterSearch').value = '';
  document.getElementById('filterDate').value = '';
  document.getElementById('filterVehicle').value = '';
  document.getElementById('filterStatus').value = '';
  loadBookings();
}

async function loadBookings() {
  const token = getToken();
  if (!token) return showLoginView();

  const errEl = document.getElementById('dashError');
  errEl.style.display = 'none';

  const params = new URLSearchParams();
  const search = document.getElementById('filterSearch').value.trim();
  const date = document.getElementById('filterDate').value;
  const vehicle = document.getElementById('filterVehicle').value;
  const status = document.getElementById('filterStatus').value;

  if (search) params.set('search', search);
  if (date) params.set('date', date);
  if (vehicle) params.set('vehicle', vehicle);
  if (status) params.set('status', status);

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/bookings?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` }
    });

    if (res.status === 401) {
      adminLogout();
      return;
    }

    const data = await res.json();
    if (!res.ok || !data.success) {
      errEl.textContent = data.message || 'Failed to load bookings.';
      errEl.style.display = 'block';
      return;
    }

    allLoadedBookings = data.bookings || [];
    renderStats(data.stats || {});
    renderTable(allLoadedBookings);
  } catch {
    errEl.textContent = 'Network error while fetching bookings.';
    errEl.style.display = 'block';
  }
}

function renderStats(stats) {
  document.getElementById('statTotal').textContent = stats.total || 0;
  document.getElementById('statPending').textContent = stats.pending || 0;
  document.getElementById('statConfirmed').textContent = stats.confirmed || 0;
  document.getElementById('statCompleted').textContent = stats.completed || 0;
  document.getElementById('statRevenue').textContent = `₹${Number(stats.revenue || 0).toLocaleString('en-IN')}`;
}

function renderTable(bookings) {
  const tbody = document.getElementById('bookingsTableBody');
  if (bookings.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:32px; color:#6C6D64;">No bookings match your filters.</td></tr>';
    return;
  }

  tbody.innerHTML = bookings.map((b) => `
    <tr>
      <td><strong>${escapeHtml(b.bookingId)}</strong></td>
      <td>
        <strong>${escapeHtml(b.customerName)}</strong><br>
        <small>${escapeHtml(b.phone)}</small>
      </td>
      <td>
        <strong>${escapeHtml(b.pickup)}</strong> &rarr; <strong>${escapeHtml(b.drop)}</strong><br>
        <small>${escapeHtml(b.distanceKm)} km (Billable: ${escapeHtml(b.billableKm)} km)</small>
      </td>
      <td>
        ${escapeHtml(b.pickupDate)}<br>
        <small>${escapeHtml(b.pickupTime)}${b.returnDate ? ` • Ret: ${escapeHtml(b.returnDate)}` : ''}</small>
      </td>
      <td>
        ${escapeHtml(b.vehicleKey.toUpperCase())}<br>
        <small>${escapeHtml(b.tripCategory)} • ${escapeHtml(b.tripMode)}</small>
      </td>
      <td>
        <strong>₹${Number(b.totalFare).toLocaleString('en-IN')}</strong><br>
        <small>₹${escapeHtml(b.appliedRate)}/km</small>
      </td>
      <td>
        <select class="status-select" onchange="updateStatus('${escapeHtml(b.bookingId)}', this.value)">
          ${['Pending', 'Confirmed', 'Completed', 'Cancelled'].map((s) =>
            `<option value="${s}" ${b.status === s ? 'selected' : ''}>${s}</option>`
          ).join('')}
        </select>
      </td>
      <td>
        <div style="display:flex; gap:6px;">
          <button class="btn btn-dark" style="padding:6px 12px; min-height:32px;" onclick="openDetail('${escapeHtml(b.bookingId)}')">View</button>
          <button class="btn btn-danger" style="padding:6px 12px; min-height:32px;" onclick="deleteBooking('${escapeHtml(b.bookingId)}')">Delete</button>
        </div>
      </td>
    </tr>
  `).join('');
}

async function updateStatus(bookingId, newStatus) {
  const token = getToken();
  if (!token) return adminLogout();

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/bookings/${encodeURIComponent(bookingId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ status: newStatus })
    });
    if (res.status === 401) return adminLogout();
    if (res.ok) loadBookings();
  } catch {
    alert('Failed to update status.');
  }
}

async function deleteBooking(bookingId) {
  if (!confirm(`Delete booking ${bookingId}? This action cannot be undone.`)) return;
  const token = getToken();
  if (!token) return adminLogout();

  try {
    const res = await fetch(`${API_BASE_URL}/api/admin/bookings/${encodeURIComponent(bookingId)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.status === 401) return adminLogout();
    if (res.ok) loadBookings();
  } catch {
    alert('Failed to delete booking.');
  }
}

function openDetail(bookingId) {
  const b = allLoadedBookings.find((item) => item.bookingId === bookingId);
  if (!b) return;

  const fields = [
    ['Booking ID', b.bookingId],
    ['Status', b.status],
    ['Customer Name', b.customerName],
    ['Mobile Number', b.phone],
    ['Pickup Location', b.pickup],
    ['Drop Location', b.drop],
    ['Trip Category', b.tripCategory],
    ['Trip Mode', b.tripMode],
    ['Vehicle', b.vehicleName],
    ['Passengers', b.passengers],
    ['Pickup Date & Time', `${b.pickupDate} ${b.pickupTime}`],
    ['Return Date', b.returnDate || 'N/A'],
    ['Actual Distance', `${b.distanceKm} km`],
    ['Billable Distance', `${b.billableKm} km`],
    ['Applied Rate', `₹${b.appliedRate}/km`],
    ['Total Fare', `₹${Number(b.totalFare).toLocaleString('en-IN')}`],
    ['Telegram Alert', b.telegramNotified ? 'Delivered' : 'Not Delivered'],
    ['Created At', new Date(b.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })]
  ];

  document.getElementById('detailContent').innerHTML = fields.map(([k, v]) => `
    <div class="detail-item">
      <small>${escapeHtml(k)}</small>
      <strong>${escapeHtml(v)}</strong>
    </div>
  `).join('');

  document.getElementById('detailModal').style.display = 'flex';
}

function closeDetailModal() {
  document.getElementById('detailModal').style.display = 'none';
}
