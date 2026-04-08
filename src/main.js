/**
 * MAIN ENTRY POINT — Virtual Prompt War
 * 
 * This file coordinates the premium landing page, authentication, 
 * and the 2D seat selection experience.
 */

import { renderLanding }   from './components/landing.js';
import { initAuthModal }   from './components/authModal.js';
import { initTicketModal } from './components/ticketModal.js';
import { initAdminPanel }  from './components/adminPanel.js';
import { initSeatSelector } from './components/seatSelector.js';
import { initAIAssistant } from './components/aiAssistant.js';

// Firebase Auth listeners
import { setupAuthListener, signOutUser } from './firebase/auth.js';
import { getUserRole }                    from './firebase/firestore.js';

// ── App Initialization ──────────────────────────────────────────

// Initialize all UI components
initAuthModal();
initTicketModal();
initAdminPanel();
initSeatSelector();
initAIAssistant();

// Setup UI state listener (handles login/logout visuals)
setupAuthListener(handleLogin, handleLogout);

// Initial View: Render Premium Landing
renderLanding();

// ── Global HUD Handlers ────────────────────────────────────────

document.getElementById('hud-signout-btn')?.addEventListener('click', async () => {
  await signOutUser();
  handleLogout();
  window.location.reload(); // Refresh to clean state
});

document.querySelectorAll('[id$="-tickets-btn"]').forEach(btn => {
  btn.addEventListener('click', () => {
    import('./components/ticketModal.js').then(m => m.showMyTickets && m.showMyTickets());
  });
});

// ── Auth Logic Hooks ──────────────────────────────────────────

/**
 * Handle successful login: Update UI to show user profile
 */
async function handleLogin(user) {
  const hud = document.getElementById('hud');
  const userInfo = document.getElementById('hud-user-info');
  
  if (hud) hud.classList.remove('hidden');
  if (userInfo) userInfo.classList.remove('hidden');

  // Hide landing page sign-in button if it exists
  const navBtn = document.getElementById('header-signin-btn');
  if (navBtn) navBtn.style.display = 'none';

  const avatar = document.getElementById('hud-user-avatar');
  const nameDisplay = document.getElementById('hud-user-name');
  
  const initial = (user.displayName || user.email || 'U')[0].toUpperCase();
  if (avatar) avatar.textContent = initial;
  if (nameDisplay) nameDisplay.textContent = user.displayName || user.email?.split('@')[0] || 'Fan';

  try {
    const role = await getUserRole(user.uid);
    if (role === 'admin') {
      document.getElementById('hud-admin-btn')?.classList.remove('hidden');
    }
  } catch (err) {
    console.warn('[VPW] Role check failed:', err);
  }
}

/**
 * Handle logout: Hide user-specific UI
 */
function handleLogout() {
  document.getElementById('hud')?.classList.add('hidden');
  document.getElementById('hud-user-info')?.classList.add('hidden');
  document.getElementById('hud-admin-btn')?.classList.add('hidden');

  // Show landing page sign-in button again
  const navBtn = document.getElementById('header-signin-btn');
  if (navBtn) navBtn.style.display = 'block';
}
