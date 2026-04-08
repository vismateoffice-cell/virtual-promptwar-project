import { showToast } from '../utils/toast.js';
import {
  adminAddMatch,
  adminRemoveMatch,
  listAllUsers,
  listAllTickets,
  listMatches,
} from '../firebase/firestore.js';
import { getCurrentUser } from '../firebase/auth.js';

// ==============================================================
// ADMIN PANEL — Add/remove matches, view users & tickets
// Access restricted to admin role only
// ==============================================================

export function initAdminPanel() {
  const root = document.getElementById('admin-panel-root');
  root.innerHTML = `
    <div class="admin-panel" id="admin-panel">
      <div class="admin-header">
        <h1 class="admin-title">Admin <span>Dashboard</span></h1>
        <button class="hud-btn" id="admin-close-btn">✕ Close</button>
      </div>

      <div class="admin-tabs">
        <button class="admin-tab active" id="atab-matches" data-tab="matches">Matches</button>
        <button class="admin-tab"        id="atab-users"   data-tab="users">Users</button>
        <button class="admin-tab"        id="atab-tickets" data-tab="tickets">Tickets</button>
      </div>

      <div class="admin-content" id="admin-content">
        <!-- Populated by tab -->
      </div>
    </div>
  `;

  document.getElementById('admin-close-btn').addEventListener('click', () => {
    document.getElementById('admin-panel').classList.remove('open');
  });

  document.querySelectorAll('.admin-tab').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.admin-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadAdminTab(btn.dataset.tab);
    });
  });

  document.getElementById('hud-admin-btn').addEventListener('click', openAdminPanel);
}

async function openAdminPanel() {
  const user = getCurrentUser();
  if (!user) { showToast('Unauthorized.', 'error'); return; }

  document.getElementById('admin-panel').classList.add('open');
  loadAdminTab('matches');
}

async function loadAdminTab(tab) {
  const content = document.getElementById('admin-content');
  content.innerHTML = `<div style="color:var(--text-muted);padding:20px">Loading…</div>`;

  if (tab === 'matches') await renderMatchesTab(content);
  if (tab === 'users')   await renderUsersTab(content);
  if (tab === 'tickets') await renderTicketsTab(content);
}

async function renderMatchesTab(content) {
  let matches = [];
  try { matches = await listMatches(); } catch (_) {}

  content.innerHTML = `
    <div style="margin-bottom:32px">
      <h2 style="font-size:1rem;font-weight:700;color:var(--text-primary);margin-bottom:16px">Add Match</h2>
      <div class="add-match-form">
        <div class="form-group">
          <label class="form-label" for="m-team1">Team 1</label>
          <input class="form-input" id="m-team1" placeholder="e.g. India" />
        </div>
        <div class="form-group">
          <label class="form-label" for="m-team2">Team 2</label>
          <input class="form-input" id="m-team2" placeholder="e.g. Pakistan" />
        </div>
        <div class="form-group">
          <label class="form-label" for="m-date">Match Date</label>
          <input class="form-input" id="m-date" type="date" />
        </div>
        <div class="form-group">
          <label class="form-label" for="m-venue">Venue</label>
          <input class="form-input" id="m-venue" value="VPW Stadium" />
        </div>
        <div class="full-width">
          <button class="btn-primary" id="add-match-btn" style="width:auto;padding:12px 32px">Add Match</button>
        </div>
      </div>
    </div>

    <h2 style="font-size:1rem;font-weight:700;color:var(--text-primary);margin-bottom:16px">All Matches</h2>
    <table class="admin-table">
      <thead>
        <tr>
          <th>Teams</th>
          <th>Date</th>
          <th>Venue</th>
          <th>Status</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody id="matches-tbody">
        ${matches.length ? matches.map(m => `
          <tr>
            <td>${m.teams || 'TBD'}</td>
            <td>${m.date ? new Date(m.date).toLocaleDateString('en-IN') : '—'}</td>
            <td>${m.venue || '—'}</td>
            <td><span class="badge badge-active">${m.status || 'Active'}</span></td>
            <td><button class="btn-danger" data-id="${m.id}">Remove</button></td>
          </tr>
        `).join('') : '<tr><td colspan="5" style="color:var(--text-muted);text-align:center;padding:24px">No matches yet.</td></tr>'}
      </tbody>
    </table>
  `;

  document.getElementById('add-match-btn').addEventListener('click', async () => {
    const team1 = document.getElementById('m-team1').value.trim();
    const team2 = document.getElementById('m-team2').value.trim();
    const date  = document.getElementById('m-date').value;
    const venue = document.getElementById('m-venue').value.trim();

    if (!team1 || !team2 || !date) { showToast('Please fill all fields.', 'error'); return; }

    try {
      await adminAddMatch({ teams: `${team1} vs ${team2}`, date, venue, sport: 'cricket', status: 'active' });
      showToast('Match added!', 'success');
      loadAdminTab('matches');
    } catch (e) { showToast(e.message || 'Failed to add match.', 'error'); }
  });

  document.querySelectorAll('[data-id]').forEach(btn => {
    btn.addEventListener('click', async () => {
      if (!confirm('Remove this match?')) return;
      try {
        await adminRemoveMatch(btn.dataset.id);
        showToast('Match removed.', 'success');
        loadAdminTab('matches');
      } catch (e) { showToast('Failed to remove match.', 'error'); }
    });
  });
}

async function renderUsersTab(content) {
  let users = [];
  try { users = await listAllUsers(); } catch (_) {}

  content.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr><th>Email</th><th>Role</th><th>Joined</th></tr>
      </thead>
      <tbody>
        ${users.length ? users.map(u => `
          <tr>
            <td>${u.email || '—'}</td>
            <td><span class="badge ${u.role === 'admin' ? 'badge-admin' : 'badge-user'}">${u.role || 'user'}</span></td>
            <td>${u.createdAt ? new Date(u.createdAt.toDate ? u.createdAt.toDate() : u.createdAt).toLocaleDateString() : '—'}</td>
          </tr>
        `).join('') : '<tr><td colspan="3" style="color:var(--text-muted);text-align:center;padding:24px">No users yet.</td></tr>'}
      </tbody>
    </table>
  `;
}

async function renderTicketsTab(content) {
  let tickets = [];
  try { tickets = await listAllTickets(); } catch (_) {}

  content.innerHTML = `
    <table class="admin-table">
      <thead>
        <tr><th>Seat</th><th>Section</th><th>User</th><th>Status</th><th>Created</th></tr>
      </thead>
      <tbody>
        ${tickets.length ? tickets.map(t => `
          <tr>
            <td>${t.seatCode || '—'}</td>
            <td>${t.sectionLabel || t.sectionId || '—'}</td>
            <td style="font-size:0.8rem;color:var(--text-secondary)">${t.userEmail || t.userId || '—'}</td>
            <td><span class="badge ${t.status === 'confirmed' ? 'badge-active' : 'badge-pending'}">${t.status || 'pending'}</span></td>
            <td>${t.createdAt ? new Date(t.createdAt.toDate ? t.createdAt.toDate() : t.createdAt).toLocaleDateString() : '—'}</td>
          </tr>
        `).join('') : '<tr><td colspan="5" style="color:var(--text-muted);text-align:center;padding:24px">No tickets yet.</td></tr>'}
      </tbody>
    </table>
  `;
}
