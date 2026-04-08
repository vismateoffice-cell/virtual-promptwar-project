// ==============================================================
// LANDING PAGE — Premium Cinema-style Experience
// Sections: Hero → Player Spotlight → Matches → Tiers → Footer
// Features: Skeleton Loading, Glassmorphism, Cinematic Player Cards
// ==============================================================

const MATCHES = [
  {
    id: 'ind-pak',
    team1: { name: 'India',     flag: '🇮🇳', score: '287/4 (45)' },
    team2: { name: 'Pakistan',  flag: '🇵🇰', score: '—' },
    series: 'ICC World Cup 2026 · Group Stage',
    date: 'Apr 15, 2026',
    time: '7:00 PM IST',
    venue: 'VPW Stadium, Mumbai',
    status: 'live',
  },
  {
    id: 'aus-eng',
    team1: { name: 'Australia', flag: '🇦🇺', score: '—' },
    team2: { name: 'England',   flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿', score: '—' },
    series: 'ICC World Cup 2026 · Group Stage',
    date: 'Apr 18, 2026',
    time: '3:00 PM IST',
    venue: 'VPW Stadium, Mumbai',
    status: 'upcoming',
  },
  {
    id: 'sa-nz',
    team1: { name: 'South Africa', flag: '🇿🇦', score: '—' },
    team2: { name: 'New Zealand',  flag: '🇳🇿', score: '—' },
    series: 'ICC World Cup 2026 · Group Stage',
    date: 'Apr 22, 2026',
    time: '11:00 AM IST',
    venue: 'VPW Stadium, Mumbai',
    status: 'upcoming',
  }
];

const PLAYERS = [
  {
    name: 'Virat Kohli',
    role: 'The King',
    image: '/player1.png',
    stats: { matches: '275', runs: '13K', avg: '57.3' }
  },
  {
    name: 'Jasprit Bumrah',
    role: 'The Spearhead',
    image: '/player2.png',
    stats: { matches: '142', wickets: '254', econ: '4.6' }
  },
  {
    name: 'Rohit Sharma',
    role: 'The Hitman',
    image: '/player3.png',
    stats: { matches: '262', runs: '10K', sr: '92.4' }
  }
];

const TIERS = [
  { name: 'VIP Pavilion', tier: 'vip', price: 'Free', perks: ['Private Box Access', 'Player Tunnel View', 'Premium F&B'] },
  { name: 'Premium Stand', tier: 'middle', price: 'Free', perks: ['Priority Entry', 'Lounge Access', 'Panoramic View'] },
  { name: 'General Admission', tier: 'lower', price: 'Free', perks: ['Boundary Seating', 'Live Atmosphere', 'Standard Access'] }
];

export function renderLanding() {
  const el = document.getElementById('landing-screen');
  if (!el) return;
  renderFullLanding(el);
}

function renderSkeleton(parent) {
  parent.innerHTML = `
    <div class="skeleton-wrapper" style="padding: 40px; background: #04080f; min-height: 100vh;">
      <div class="skeleton skeleton-title" style="margin-bottom: 40px; width: 40%;"></div>
      <div class="skeleton skeleton-card" style="width: 100%; height: 60vh; margin-bottom: 60px;"></div>
      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 32px;">
        <div class="skeleton skeleton-card"></div>
        <div class="skeleton skeleton-card"></div>
        <div class="skeleton skeleton-card"></div>
      </div>
    </div>
  `;
}

function fadeOutSkeleton(callback) {
  const el = document.getElementById('landing-screen');
  el.style.opacity = '0';
  el.style.transition = 'opacity 0.5s ease';
  setTimeout(() => {
    el.style.opacity = '1';
    callback();
  }, 500);
}

function renderFullLanding(el) {
  el.innerHTML = `
    <!-- HEADER -->
    <header class="main-header">
      <div class="header-logo">🏏 VPW Stadium</div>
      <nav class="header-nav">
        <a href="#matches">Matches</a>
        <a href="#players">Players</a>
        <a href="#seating">Seating</a>
        <button id="header-signin-btn" class="btn-signin">Sign In</button>
      </nav>
    </header>

    <!-- NEW PREMIUM HERO -->
    <section class="hero-premium">
      <div class="hero-premium-bg">
        <img src="/hero.png" class="hero-premium-img" alt="Stadium Hero" />
        <div class="hero-premium-overlay"></div>
      </div>
      <div class="hero-premium-content">
        <div class="hero-eyebrow">
          <span class="live-dot"></span> ICC World Cup 2026 Official Venue
        </div>
        <h1 class="hero-premium-title">EXPERIENCE<br/>THE INTENSITY</h1>
        <p class="hero-premium-sub">
          Secure your place at the heart of the action. VPW Stadium, Mumbai — where legends are forged and history is made.
        </p>
        <div class="hero-actions">
          <button class="btn-hero-primary" id="hero-book-btn">Book Your Seat →</button>
          <button class="btn-hero-secondary" onclick="document.getElementById('matches').scrollIntoView({behavior:'smooth'})">View Matches</button>
        </div>
      </div>
    </section>

    <!-- PLAYER SPOTLIGHT -->
    <section id="players" class="player-section">
      <div class="section-header" style="text-align: center; margin-bottom: 50px;">
        <div class="section-eyebrow">The Legends</div>
        <h2 class="section-title">Player Spotlight</h2>
        <p class="section-sub">Witness greatness on the field. The stars of ICC World Cup 2026.</p>
      </div>
      <div class="player-grid">
        ${PLAYERS.map(p => `
          <article class="player-card">
            <img src="${p.image}" class="player-image" alt="${p.name}" />
            <div class="player-overlay">
              <div class="player-role">${p.role}</div>
              <h3 class="player-name">${p.name}</h3>
              <div class="player-stats">
                ${Object.entries(p.stats).map(([k, v]) => `
                  <div class="player-stat-item">
                    <span class="player-stat-val">${v}</span>
                    <span class="player-stat-lbl">${k}</span>
                  </div>
                `).join('')}
              </div>
            </div>
          </article>
        `).join('')}
      </div>
    </section>

    <!-- UPCOMING MATCHES -->
    <section id="matches" class="section">
      <div class="section-header" style="margin-bottom: 40px;">
        <div class="section-eyebrow">Tournament Grid</div>
        <h2 class="section-title">Upcoming Fixtures</h2>
        <p class="section-sub">All roads lead to Mumbai. Claim your free seating pass now.</p>
      </div>
      <div class="matches-grid">
        ${MATCHES.map(buildMatchCard).join('')}
      </div>
    </section>

    <!-- SEATING TIERS -->
    <section id="seating" class="section">
      <div class="section-header" style="margin-bottom: 40px;">
        <div class="section-eyebrow">Seating</div>
        <h2 class="section-title">Choose Your Tier</h2>
      </div>
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 24px; max-width: 1200px; margin: 0 auto; padding: 0 24px;">
        ${TIERS.map(t => `
          <div class="glass" style="padding: 32px; display: flex; flex-direction: column; gap: 16px;">
            <div style="font-size: 1.2rem; font-weight: 800; color: #fff;">${t.name}</div>
            <div style="font-size: 0.75rem; color: var(--accent-blue); font-weight: 700; text-transform: uppercase;">${t.tier} Tier</div>
            <ul style="list-style: none; display: flex; flex-direction: column; gap: 8px;">
              ${t.perks.map(p => `<li style="font-size: 0.85rem; color: var(--text-secondary);">• ${p}</li>`).join('')}
            </ul>
            <button class="btn-book" style="margin-top: auto;">Select Tier</button>
          </div>
        `).join('')}
      </div>
    </section>

    <!-- FINAL CTA -->
    <section class="cta-section">
      <div class="cta-section-bg">
        <img src="/hero.png" alt="Stadium" style="width: 100%; height: 100%; object-fit: cover; filter: brightness(0.4);" />
      </div>
      <div class="cta-content" style="position: relative; z-index: 10; text-align: center; padding: 100px 24px;">
        <h2 class="cta-title" style="font-size: 3.5rem; font-weight: 900; color: #fff; margin-bottom: 24px;">Your Seat In History</h2>
        <p class="cta-sub" style="font-size: 1.2rem; color: var(--text-secondary); margin-bottom: 40px;">Don't just watch. Be there. Experience the atmosphere of a lifetime.</p>
        <button class="btn-hero-primary" id="cta-book-btn">Choose Your Seat →</button>
      </div>
    </section>

    <!-- FOOTER -->
    <footer class="footer">
      <div class="footer-logo">🏏 VPW Stadium</div>
      <p class="footer-copy">© 2026 VPW Cricket Stadium · ICC Official Venue partner · Digital Tickets Only</p>
    </footer>
  `;

  // Attach Listeners
  document.getElementById('header-signin-btn').addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('openAuthModal'));
  });

  document.getElementById('hero-book-btn').addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('openSeatSelector', { detail: {} }));
  });

  document.getElementById('cta-book-btn').addEventListener('click', () => {
    document.dispatchEvent(new CustomEvent('openSeatSelector', { detail: {} }));
  });

  document.querySelectorAll('.btn-book').forEach(btn => {
    btn.addEventListener('click', () => {
      document.dispatchEvent(new CustomEvent('openSeatSelector', { detail: {} }));
    });
  });
}

function buildMatchCard(m) {
  const statusClass = m.status === 'live' ? 'status-live' : 'status-upcoming';
  return `
    <article class="match-card">
      <div class="match-card-banner">
        <img src="/stadium-aerial.png" alt="Match background" />
        <div class="match-card-banner-overlay"></div>
        <div class="match-card-status ${statusClass}">${m.status.toUpperCase()}</div>
      </div>
      <div class="match-card-body">
        <div class="match-teams">
          <div class="team">
            <span class="team-flag">${m.team1.flag}</span>
            <span class="team-name">${m.team1.name}</span>
          </div>
          <div class="vs-badge">VS</div>
          <div class="team">
            <span class="team-flag">${m.team2.flag}</span>
            <span class="team-name">${m.team2.name}</span>
          </div>
        </div>
        <div class="match-meta">
          <span>📅 ${m.date}</span>
          <span>⏰ ${m.time}</span>
        </div>
        <button class="btn-book">Book Now</button>
      </div>
    </article>
  `;
}
