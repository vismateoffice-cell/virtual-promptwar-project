import { getCurrentUser } from '../firebase/auth.js';
import { showToast }       from '../utils/toast.js';
import { openAuthModal }   from './authModal.js';

// ==============================================================
// 2D SEAT SELECTOR — Cinematic Full-Screen Experience
// ==============================================================

const BLOCKS = [
  { id:'N-UP',  label:'NORTH PAVILION',    cat:'vip',     sA:332, eA:28,  r1:182, r2:258, color:'#7c3aed', dark:'#5b21b6' },
  { id:'NE-UP', label:'JIO PAVILION',      cat:'premium', sA:28,  eA:80,  r1:182, r2:258, color:'#db2777', dark:'#9d174d' },
  { id:'E-UP',  label:'EAST STAND',         cat:'premium', sA:80,  eA:130, r1:182, r2:258, color:'#9333ea', dark:'#6b21a8' },
  { id:'SE-UP', label:'D BLOCK',        cat:'standard',sA:130, eA:162, r1:182, r2:258, color:'#64748b', dark:'#4b5563' },
  { id:'S-CLU', label:'CLUB HOUSE',        cat:'vip',     sA:162, eA:198, r1:182, r2:258, color:'#dc2626', dark:'#991b1b' },
  { id:'SW-UP', label:'C BLOCK',       cat:'standard',sA:198, eA:230, r1:182, r2:258, color:'#64748b', dark:'#475569' },
  { id:'W-UP',  label:'WEST STAND',         cat:'general', sA:230, eA:280, r1:182, r2:258, color:'#0891b2', dark:'#0e7490' },
  { id:'NW-UP', label:'G BLOCK',     cat:'general', sA:280, eA:332, r1:182, r2:258, color:'#0891b2', dark:'#0e7490' },
];

const CATEGORIES = [
  { id:'vip',      label:'VIP Pavilion',       color:'#7c3aed', blocks:['N-UP','S-CLU'] },
  { id:'premium',  label:'Premium Tier',       color:'#db2777', blocks:['NE-UP','E-UP'] },
  { id:'standard', label:'Standard Stand',     color:'#64748b', blocks:['SE-UP','SW-UP'] },
  { id:'general',  label:'General Stand',      color:'#0891b2', blocks:['W-UP','NW-UP'] },
];

const GRID_CONFIG = { 
  vip:      { rows: 4,  cols: 10 }, 
  premium:  { rows: 6,  cols: 12 }, 
  standard: { rows: 8,  cols: 14 }, 
  general:  { rows: 10, cols: 16 } 
};

// ── State ─────────────────────────────────────────────────────
let activeCat      = null;
let activeBlock    = null;
let selectedSeat   = null;
let timerInterval  = null;
let timerSeconds   = 299;
let _lastSelectedBtn = null;

const takenCache = new Map();
function isTaken(secId, r, c) {
  const k = `${secId}-${r}-${c}`;
  if (!takenCache.has(k)) {
    let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) | 0;
    takenCache.set(k, Math.abs(h) % 10 < 3);
  }
  return takenCache.get(k);
}

// ── Initialization ──────────────────────────────────────────────
export function initSeatSelector() {
  const root = document.getElementById('seat-selector-root');
  if (!root) return;
  root.innerHTML = buildHTML();
  attachBaseListeners();
  document.addEventListener('openSeatSelector', e => openSelector(e.detail?.blockId));
}

export function openSelector(highlightBlockId) {
  const overlay = document.getElementById('ss-overlay');
  if (overlay) overlay.classList.add('active');
  showPhase1(highlightBlockId);
  startTimer();
}

function closeSelector() {
  const overlay = document.getElementById('ss-overlay');
  if (overlay) overlay.classList.remove('active');
  stopTimer();
  activeCat    = null;
  activeBlock  = null;
  selectedSeat = null;
}

// ── Timer ──────────────────────────────────────────────────────
function startTimer() {
  timerSeconds = 299;
  updateTimerDisplay();
  timerInterval = setInterval(() => {
    timerSeconds--;
    updateTimerDisplay();
    if (timerSeconds <= 0) stopTimer();
  }, 1000);
}

function stopTimer() { clearInterval(timerInterval); }

function updateTimerDisplay() {
  const el = document.getElementById('ss-timer');
  if (!el) return;
  const m = String(Math.floor(timerSeconds / 60)).padStart(2, '0');
  const s = String(timerSeconds % 60).padStart(2, '0');
  el.innerHTML = `SEAT LOCK EXPIRES IN: <strong>${m}:${s}</strong>`;
  if (timerSeconds <= 60) el.style.color = '#f87171';
  else el.style.color = '';
}

// ── Phase 1: Stadium Map ──────────────────────────────────────
function showPhase1(highlightBlockId) {
  const p1 = document.getElementById('ss-phase-1');
  const p2 = document.getElementById('ss-phase-2');
  if (p1) p1.style.display = 'flex';
  if (p2) p2.style.display = 'none';

  selectedSeat = null;
  activeCat    = null;
  renderCategoryPanel();
  renderSVGMap(highlightBlockId);
}

function renderCategoryPanel() {
  const panel = document.getElementById('ss-cat-panel');
  if (!panel) return;

  panel.innerHTML = `
    <div style="padding: 0 20px 16px; border-bottom: 1px solid rgba(255,255,255,0.06); margin-bottom: 12px;">
      <h3 style="font-size:0.95rem; font-weight:900; color:#fff; margin:0; letter-spacing:1px">TICKET TIERS</h3>
      <p style="font-size:0.65rem; color:#64748b; margin:4px 0 0; text-transform:uppercase">Pick a category to filter</p>
    </div>
  ` + CATEGORIES.map(cat => `
    <div class="ss-cat-item ${activeCat === cat.id ? 'active' : ''}" data-cat="${cat.id}" role="button">
      <div class="ss-cat-header">
        <span class="ss-cat-dot" style="background:${cat.color}; box-shadow: 0 0 10px ${cat.color}66"></span>
        <span class="ss-cat-label">${cat.label}</span>
      </div>
    </div>
  `).join('');

  panel.querySelectorAll('.ss-cat-item').forEach(el => {
    el.addEventListener('click', () => {
      const cid = el.dataset.cat;
      activeCat = activeCat === cid ? null : cid;
      renderCategoryPanel();
      renderSVGMap();
    });
  });
}

// ── SVG Math ──────────────────────────────────────────────────
const SVG_CX = 320, SVG_CY = 310;
const deg2rad = d => d * Math.PI / 180;
const ptOnArc = (cx, cy, r, angleDeg) => {
  const a = deg2rad(angleDeg);
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
};

function arcPath(cx, cy, r1, r2, startA, endA) {
  let sa = startA, ea = endA;
  if (ea <= sa) ea += 360;
  const large = (ea - sa) > 180 ? 1 : 0;
  const [x1, y1] = ptOnArc(cx, cy, r1, sa);
  const [x2, y2] = ptOnArc(cx, cy, r1, ea);
  const [x3, y3] = ptOnArc(cx, cy, r2, ea);
  const [x4, y4] = ptOnArc(cx, cy, r2, sa);
  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${r1} ${r1} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${r2} ${r2} 0 ${large} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    'Z'
  ].join(' ');
}

function renderSVGMap(highlightBlockId) {
  const container = document.getElementById('ss-map-container');
  if (!container) return;

  const catBlockIds = activeCat
    ? new Set(CATEGORIES.find(c => c.id === activeCat)?.blocks || [])
    : null;

  const svg = `
  <svg viewBox="0 0 640 620" class="ss-svg-main" style="width:95vmin; height:95vmin; filter: drop-shadow(0 0 50px rgba(0,0,0,0.9))">
    <defs>
      <filter id="blockGlow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="8" result="blur" />
        <feComposite in="SourceGraphic" in2="blur" operator="over" />
      </filter>
      <radialGradient id="fieldGrad" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#15803d" />
        <stop offset="100%" stop-color="#052e16" />
      </radialGradient>
    </defs>

    <!-- Blocks -->
    ${BLOCKS.map(blk => {
      const isHighlighted = highlightBlockId === blk.id;
      const isCatMatched = catBlockIds ? catBlockIds.has(blk.id) : false;
      const isDimmed = catBlockIds && !catBlockIds.has(blk.id);
      
      const d = arcPath(SVG_CX, SVG_CY, blk.r1, blk.r2, blk.sA, blk.eA);
      const midA = (blk.sA + (blk.eA < blk.sA ? blk.eA + 360 : blk.eA)) / 2;
      const midR = (blk.r1 + blk.r2) / 2;
      const [lx, ly] = ptOnArc(SVG_CX, SVG_CY, midR, midA);
      let rot = midA; if (midA > 180 && midA <= 360) rot -= 180;

      const fill = isDimmed ? '#0f172a' : (isHighlighted || isCatMatched) ? blk.color : blk.color + 'aa';
      
      return `
        <g class="ss-block-group" data-id="${blk.id}" style="cursor:pointer; transition: opacity 0.4s" opacity="${isDimmed ? 0.15 : 1}">
          <path d="${d}" fill="${fill}" stroke="#020617" stroke-width="2" 
            ${(isHighlighted || isCatMatched) ? 'filter="url(#blockGlow)"' : ''} />
          <text transform="rotate(${rot.toFixed(1)}, ${lx.toFixed(1)}, ${ly.toFixed(1)})"
            x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" font-size="9" 
            fill="#fff" font-weight="900" font-family="Inter, sans-serif" pointer-events="none" dy="3">
            ${blk.label}
          </text>
        </g>`;
    }).join('')}

    <!-- Infield/Pitch -->
    <circle cx="${SVG_CX}" cy="${SVG_CY}" r="90" fill="url(#fieldGrad)" stroke="#166534" stroke-width="2" />
    <rect x="${SVG_CX - 5}" y="${SVG_CY - 40}" width="10" height="80" rx="2" fill="#ca8a04" opacity="0.6" />
  </svg>`;

  container.innerHTML = svg;

  container.querySelectorAll('.ss-block-group').forEach(el => {
    const blk = BLOCKS.find(b => b.id === el.dataset.id);
    el.addEventListener('click', () => showPhase2(blk));
    el.addEventListener('mouseenter', () => { if (el.getAttribute('opacity') !== '0.15') el.style.transform = 'scale(1.02)'; });
    el.addEventListener('mouseleave', () => { el.style.transform = 'scale(1)'; });
  });
}

// ── Phase 2: Seat Grid ────────────────────────────────────────
function showPhase2(block) {
  activeBlock = block;
  const p1 = document.getElementById('ss-phase-1');
  const p2 = document.getElementById('ss-phase-2');
  if (p1) p1.style.display = 'none';
  if (p2) p2.style.display = 'block';

  const nameEl = document.getElementById('ss2-block-name');
  const dotEl  = document.getElementById('ss2-block-dot');
  if (nameEl) nameEl.textContent = block.label;
  if (dotEl)  dotEl.style.background = block.color;

  renderSeatGrid(block);
}

function renderSeatGrid(block) {
  const grid = document.getElementById('ss2-seat-grid');
  if (!grid) return;

  const cat = CATEGORIES.find(c => c.blocks.includes(block.id))?.id || 'general';
  const { rows, cols } = GRID_CONFIG[cat];
  
  grid.innerHTML = '<div style="margin-bottom:24px; text-align:center; color:#22c55e; font-size:0.75rem; font-weight:900; letter-spacing:4px; opacity:0.8">FIELD VIEW →</div>';

  for (let r = 0; r < rows; r++) {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex; gap:8px; justify-content:center; margin-bottom:8px;';
    
    const label = document.createElement('span');
    label.style.cssText = 'width:24px; font-size:0.65rem; color:#475569; font-weight:800; display:flex; align-items:center';
    label.textContent = String.fromCharCode(65 + r);
    row.appendChild(label);

    for (let c = 0; c < cols; c++) {
      const taken = isTaken(block.id, r, c);
      const btn = document.createElement('button');
      btn.className = 'ss-seat-btn';
      btn.style.cssText = `width:28px; height:24px; border-radius:6px; border:none; cursor:${taken ? 'not-allowed' : 'pointer'}; background:${taken ? '#1e293b' : block.color}; opacity:${taken ? 0.3 : 1}; transition: all 0.2s;`;
      
      if (!taken) {
        btn.addEventListener('click', () => selectSeat(block, r, c, btn));
      }
      row.appendChild(btn);
    }
    grid.appendChild(row);
  }
}

function selectSeat(block, row, col, btn) {
  if (_lastSelectedBtn) {
    _lastSelectedBtn.style.background = activeBlock.color;
    _lastSelectedBtn.style.boxShadow = 'none';
  }
  _lastSelectedBtn = btn;
  btn.style.background = '#f59e0b';
  btn.style.boxShadow = '0 0 15px #f59e0b99';
  
  const rowL = String.fromCharCode(65 + row);
  selectedSeat = { block, row, col, seatCode: `${rowL}${col + 1}` };
  
  const chosenEl = document.getElementById('ss2-chosen-seat');
  const confirmBtn = document.getElementById('ss-confirm-btn');
  if (chosenEl) chosenEl.textContent = `ROW ${rowL} · SEAT ${col + 1}`;
  if (confirmBtn) confirmBtn.style.display = 'inline-block';
}

async function handleConfirm() {
  const user = getCurrentUser();
  if (!user) { closeSelector(); openAuthModal(); return; }
  
  const btn = document.getElementById('ss-confirm-btn');
  btn.disabled = true; btn.textContent = 'RESERVING...';
  
  try {
    const { createTicketFlow } = await import('../firebase/firestore.js');
    await createTicketFlow(user.uid, { 
      matchId: 'icc-2026-mumbai', 
      blockId: selectedSeat.block.id, 
      seatCode: selectedSeat.seatCode, 
      cat: CATEGORIES.find(c => c.blocks.includes(selectedSeat.block.id))?.id || 'standard'
    });
    closeSelector();
    showToast(`SUCCESS! Seat ${selectedSeat.seatCode} is yours.`, 'success');
  } catch (err) {
    showToast('Reservation failed. Please try again.', 'error');
  } finally {
    btn.disabled = false; btn.textContent = 'CONFIRM SEAT';
  }
}

function attachBaseListeners() {
  document.getElementById('ss-close-btn')?.addEventListener('click', closeSelector);
  document.getElementById('ss-back-btn')?.addEventListener('click', () => showPhase1());
  document.getElementById('ss-confirm-btn')?.addEventListener('click', handleConfirm);
}

function buildHTML() {
  return `
  <div class="modal-overlay" id="ss-overlay">
    <div class="ss-modal">
      <div class="ss-timer-bar-floating" id="ss-timer"></div>
      
      <button class="close-btn" id="ss-close-btn" style="position:absolute; top:40px; right:40px; z-index:1100; width:60px; height:60px; background:rgba(255,255,255,0.05); backdrop-filter:blur(15px); border:1px solid rgba(255,255,255,0.1); border-radius:50%; color:#fff; font-size:1.4rem; cursor:pointer; display:flex; align-items:center; justify-content:center; transition: background 0.3s">✕</button>

      <!-- Stadium View -->
      <div id="ss-phase-1" style="width:100%; height:100%; position:relative; overflow:hidden; display:flex">
         <aside class="ss-cat-floating" id="ss-cat-panel"></aside>
         <div class="ss-map-area" id="ss-map-container"></div>
         
         <div style="position:absolute; bottom:50px; left:50%; transform:translateX(-50%); text-align:center; pointer-events:none; background:rgba(4,8,15,0.4); backdrop-filter:blur(10px); padding:20px 40px; border-radius:30px; border:1px solid rgba(255,255,255,0.05)">
            <h2 style="font-size:2.2rem; font-weight:900; color:#fff; letter-spacing:-0.04em; margin:0">VPW STADIUM</h2>
            <p style="font-size:0.9rem; color:#64748b; margin:6px 0 0; text-transform:uppercase; letter-spacing:3px">WORLD CUP 2026 · MUMBAI</p>
         </div>
      </div>

      <!-- Seat Grid View -->
      <div id="ss-phase-2" style="display:none; width:100%; height:100%; background:rgba(2,6,12,0.98); position:relative; z-index:1050; animation: fade-in 0.4s ease">
        <div style="max-width:800px; margin:0 auto; padding:120px 20px; text-align:center; height:100%; overflow-y:auto">
          <button id="ss-back-btn" class="link-btn" style="margin-bottom:40px; text-decoration:none; color:#64748b; font-size:0.9rem; letter-spacing:1px">← BACK TO STADIUM</button>
          
          <div style="display:flex; align-items:center; justify-content:center; gap:16px; margin-bottom:12px">
            <span id="ss2-block-dot" style="width:18px; height:18px; border-radius:50%; box-shadow: 0 0 15px rgba(255,255,255,0.2)"></span>
            <h3 id="ss2-block-name" style="font-size:2rem; font-weight:900; color:#fff; margin:0; letter-spacing:-0.02em"></h3>
          </div>
          <p style="color:#64748b; font-size:0.9rem; margin-bottom:40px; text-transform:uppercase; letter-spacing:2px">Select your exact seat position</p>

          <div id="ss2-seat-grid" style="background:rgba(255,255,255,0.03); padding:60px 40px; border-radius:40px; border:1px solid rgba(255,255,255,0.05); margin-bottom:40px; display:inline-block; min-width:min(100%, 600px)"></div>
          
          <div style="height:100px">
            <div id="ss2-chosen-seat" style="font-size:1.4rem; font-weight:900; color:#f59e0b; margin-bottom:24px; letter-spacing:2px"></div>
            <button id="ss-confirm-btn" class="btn-primary" style="display:none; padding:22px 80px; font-size:1.2rem; border-radius:16px; box-shadow: 0 15px 30px rgba(59,130,246,0.4)">CONFIRM RESERVATION</button>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}
