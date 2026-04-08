import QRCode from 'qrcode';
import { showToast } from '../utils/toast.js';
import { getUserTickets } from '../firebase/firestore.js';
import { getCurrentUser } from '../firebase/auth.js';

// ==============================================================
// TICKET MODAL — QR code generation, ticket display
// ==============================================================

export function initTicketModal() {
  const root = document.getElementById('ticket-modal-root');
  root.innerHTML = `
    <div class="modal-overlay" id="ticket-overlay">
      <div class="ticket-modal glass" id="ticket-modal-inner">
        <!-- Populated dynamically -->
      </div>
    </div>
  `;

  document.getElementById('ticket-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) closeTicketModal();
  });

  // Listen for ticket creation
  document.addEventListener('ticketCreated', e => openTicketModal(e.detail.ticket));

  // HUD My Tickets button
  document.getElementById('hud-tickets-btn').addEventListener('click', showMyTickets);
}

export async function openTicketModal(ticket) {
  const inner = document.getElementById('ticket-modal-inner');

  const matchDate = ticket.matchDate
    ? new Date(ticket.matchDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
    : 'April 15, 2026';

  inner.innerHTML = `
    <div class="ticket-header">
      <div class="ticket-match">🏏 VIRTUAL PROMPT WAR CRICKET</div>
      <div class="ticket-teams">${ticket.teams || 'India vs Pakistan'}</div>
      <div class="ticket-venue">VPW Stadium · ${ticket.venue || 'Virtual Prompt War Stadium'}</div>
    </div>
    <div class="ticket-body">
      <div class="ticket-details">
        <div class="ticket-status-badge">✓ Pass Confirmed</div>
        <div class="ticket-detail-row">
          <div class="ticket-detail-label">Section</div>
          <div class="ticket-detail-value">${ticket.sectionLabel || ticket.sectionId}</div>
        </div>
        <div class="ticket-detail-row">
          <div class="ticket-detail-label">Seat</div>
          <div class="ticket-detail-value">${ticket.seatCode}</div>
        </div>
        <div class="ticket-detail-row">
          <div class="ticket-detail-label">Tier</div>
          <div class="ticket-detail-value">${(ticket.tier || '').toUpperCase()}</div>
        </div>
        <div class="ticket-detail-row">
          <div class="ticket-detail-label">Date</div>
          <div class="ticket-detail-value">${matchDate}</div>
        </div>
        <div class="ticket-detail-row">
          <div class="ticket-detail-label">Ticket ID</div>
          <div class="ticket-detail-value" style="font-size:0.75rem; color: var(--text-secondary)">${ticket.ticketId || ticket.id || 'VPW-DEMO'}</div>
        </div>
      </div>
      <div class="ticket-qr">
        <canvas id="ticket-qr-canvas" width="110" height="110"></canvas>
        <div class="ticket-qr-label">Scan to verify</div>
      </div>
    </div>
    <div class="ticket-footer">
      <button class="btn-secondary" id="ticket-download-btn">Download</button>
      <button class="btn-primary" style="flex:1" id="ticket-close-btn">Done</button>
    </div>
  `;

  // Generate QR
  const qrData = JSON.stringify({
    ticketId:  ticket.ticketId || ticket.id || 'VPW-' + Date.now(),
    seatCode:  ticket.seatCode,
    section:   ticket.sectionId,
    timestamp: Date.now(),
  });

  try {
    await QRCode.toCanvas(document.getElementById('ticket-qr-canvas'), qrData, {
      width: 110,
      color: { dark: '#E5E7EB', light: '#11161C' },
      errorCorrectionLevel: 'M',
    });
  } catch (e) {
    console.warn('QR generation failed:', e);
  }

  document.getElementById('ticket-close-btn').addEventListener('click', closeTicketModal);
  document.getElementById('ticket-download-btn').addEventListener('click', () => downloadTicket(inner, ticket));

  document.getElementById('ticket-overlay').classList.add('active');
}

function closeTicketModal() {
  document.getElementById('ticket-overlay').classList.remove('active');
}

async function showMyTickets() {
  const user = getCurrentUser();
  if (!user) {
    showToast('Please sign in to view your tickets.', 'error');
    document.getElementById('hud-auth-btn').click();
    return;
  }

  try {
    const tickets = await getUserTickets(user.uid);
    if (!tickets.length) {
      showToast('You have no tickets yet. Pick a seat!', 'info');
      return;
    }
    openTicketModal(tickets[0]);
  } catch (err) {
    showToast('Could not load tickets.', 'error');
  }
}

function downloadTicket(container, ticket) {
  // Simple text download as fallback (full canvas download would need html2canvas)
  const blob = new Blob([
    `VPW CRICKET STADIUM\n` +
    `====================\n` +
    `Teams:   ${ticket.teams || 'India vs Pakistan'}\n` +
    `Section: ${ticket.sectionLabel || ticket.sectionId}\n` +
    `Seat:    ${ticket.seatCode}\n` +
    `Tier:    ${ticket.tier}\n` +
    `ID:      ${ticket.ticketId || ticket.id || 'VPW-DEMO'}\n`,
  ], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `vpw-ticket-${ticket.seatCode}.txt`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Ticket downloaded!', 'success');
}
