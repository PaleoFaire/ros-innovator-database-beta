/* ═══════════════════════════════════════════════════════════════════════════
   ROS INNOVATOR DATABASE — PATRON BETA
   Clean, focused JavaScript for the beta version
   ═══════════════════════════════════════════════════════════════════════════ */

// ─── GLOBAL STATE ───
let map = null;
let markers = [];
let currentFilter = 'all';
let currentSearch = '';

// ─── INITIALIZATION ───
document.addEventListener('DOMContentLoaded', () => {
  console.log('🚀 ROS Innovator Database Beta initializing...');

  // Initialize components
  initStats();
  initMap();
  initCompanies();
  initSectors();
  initFunding();
  initSearch();
  initFilters();
  initModal();
  initMobileMenu();

  console.log('✅ Initialization complete');
});

// ─── STATS ───
function initStats() {
  if (typeof COMPANIES === 'undefined') return;

  const companyCount = COMPANIES.length;
  const sectorCount = typeof SECTORS !== 'undefined' ? Object.keys(SECTORS).length : 0;

  // Calculate total funding
  let totalFunding = 0;
  COMPANIES.forEach(c => {
    if (c.totalRaised) {
      const match = c.totalRaised.match(/([\d.]+)\s*(B|M|K)?/i);
      if (match) {
        let val = parseFloat(match[1]);
        const unit = (match[2] || '').toUpperCase();
        if (unit === 'B') val *= 1000;
        else if (unit === 'K') val *= 0.001;
        totalFunding += val;
      }
    }
  });

  // Animate counters
  animateCounter('company-count', companyCount);
  animateCounter('sector-count', sectorCount);

  const fundingEl = document.getElementById('funding-count');
  if (fundingEl) {
    const fundingB = Math.round(totalFunding / 1000);
    fundingEl.textContent = `$${fundingB}B+`;
  }
}

function animateCounter(id, target) {
  const el = document.getElementById(id);
  if (!el) return;

  let current = 0;
  const duration = 1000;
  const step = target / (duration / 16);

  function tick() {
    current += step;
    if (current >= target) {
      el.textContent = target;
      return;
    }
    el.textContent = Math.floor(current);
    requestAnimationFrame(tick);
  }

  tick();
}

// ─── MAP ───
function initMap() {
  if (typeof L === 'undefined' || typeof COMPANIES === 'undefined') {
    console.error('Leaflet or COMPANIES not loaded');
    return;
  }

  const mapContainer = document.getElementById('map-view');
  if (!mapContainer) return;

  // Initialize Leaflet map
  map = L.map('map-view', {
    center: [39.8283, -98.5795], // Center of US
    zoom: 4,
    zoomControl: true,
    scrollWheelZoom: true
  });

  // Dark map tiles
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19
  }).addTo(map);

  // Add markers for all companies with coordinates
  renderMapMarkers();

  // Build legend
  buildMapLegend();

  // Map filter buttons
  document.querySelectorAll('.map-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.map-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderMapMarkers();
    });
  });

  // Map search
  const mapSearch = document.getElementById('map-search');
  if (mapSearch) {
    mapSearch.addEventListener('input', (e) => {
      currentSearch = e.target.value.toLowerCase();
      renderMapMarkers();
    });
  }
}

function renderMapMarkers() {
  // Clear existing markers
  markers.forEach(m => map.removeLayer(m));
  markers = [];

  const filteredCompanies = COMPANIES.filter(c => {
    // Must have coordinates
    if (!c.lat || !c.lng) return false;

    // Filter by sector
    if (currentFilter !== 'all' && c.sector !== currentFilter) return false;

    // Filter by search
    if (currentSearch) {
      const searchStr = `${c.name} ${c.sector} ${c.location}`.toLowerCase();
      if (!searchStr.includes(currentSearch)) return false;
    }

    return true;
  });

  filteredCompanies.forEach(company => {
    const sectorInfo = SECTORS[company.sector] || { color: '#6b7280', icon: '📦' };
    const isLeague = isInnovatorsLeague(company.name);

    // Create custom icon
    const iconHtml = `
      <div class="map-marker" style="background-color: ${sectorInfo.color};">
        ${isLeague ? '🏆' : sectorInfo.icon}
      </div>
    `;

    const icon = L.divIcon({
      html: iconHtml,
      className: 'custom-marker',
      iconSize: [32, 32],
      iconAnchor: [16, 16]
    });

    const marker = L.marker([company.lat, company.lng], { icon })
      .addTo(map);

    // Popup content
    const popupContent = `
      <div class="map-popup">
        <div class="map-popup-name">${company.name}</div>
        <div class="map-popup-sector">${sectorInfo.icon} ${company.sector}</div>
        <div class="map-popup-desc">${truncate(company.description, 100)}</div>
        <button class="map-popup-btn" onclick="openModal('${company.name.replace(/'/g, "\\'")}')">
          View Details
        </button>
      </div>
    `;

    marker.bindPopup(popupContent, {
      maxWidth: 280,
      className: 'custom-popup'
    });

    markers.push(marker);
  });

  console.log(`📍 Rendered ${markers.length} markers`);
}

function buildMapLegend() {
  const legendContainer = document.getElementById('map-legend');
  if (!legendContainer || typeof SECTORS === 'undefined') return;

  const legendHTML = Object.entries(SECTORS).map(([name, info]) => `
    <div class="legend-item">
      <div class="legend-dot" style="background-color: ${info.color};"></div>
      <span>${info.icon} ${name}</span>
    </div>
  `).join('');

  legendContainer.innerHTML = legendHTML;
}

// ─── COMPANIES ───
function initCompanies() {
  renderCompanies(COMPANIES);

  // Populate sector filter
  const sectorFilter = document.getElementById('sector-filter');
  if (sectorFilter && typeof SECTORS !== 'undefined') {
    Object.keys(SECTORS).sort().forEach(sector => {
      const opt = document.createElement('option');
      opt.value = sector;
      opt.textContent = sector;
      sectorFilter.appendChild(opt);
    });
  }
}

function renderCompanies(companies) {
  const grid = document.getElementById('companies-grid');
  const countEl = document.getElementById('results-count');
  if (!grid) return;

  if (countEl) {
    countEl.textContent = companies.length;
  }

  const cardsHTML = companies.map((company, index) => {
    const sectorInfo = SECTORS[company.sector] || { color: '#6b7280', icon: '📦' };
    const isLeague = isInnovatorsLeague(company.name);

    return `
      <div class="company-card ${isLeague ? 'innovators-league' : ''}"
           onclick="openModal('${company.name.replace(/'/g, "\\'")}')"
           style="animation-delay: ${index * 0.02}s">
        <div class="card-header">
          <div>
            ${isLeague ? '<div class="card-league-badge">🏆 Innovators League</div>' : ''}
            <div class="card-name">${company.name}</div>
          </div>
          <div class="card-sector" style="background: ${sectorInfo.color}20; color: ${sectorInfo.color};">
            ${sectorInfo.icon}
          </div>
        </div>
        <p class="card-description">${company.description}</p>
        <div class="card-meta">
          ${company.location ? `<span class="card-meta-item">📍 ${company.location}</span>` : ''}
          ${company.totalRaised ? `<span class="card-meta-item card-funding">💰 ${company.totalRaised}</span>` : ''}
          ${company.fundingStage ? `<span class="card-meta-item">📊 ${company.fundingStage}</span>` : ''}
        </div>
      </div>
    `;
  }).join('');

  grid.innerHTML = cardsHTML;
}

// ─── SECTORS ───
function initSectors() {
  const grid = document.getElementById('sectors-grid');
  if (!grid || typeof SECTORS === 'undefined') return;

  const sectorsHTML = Object.entries(SECTORS).map(([name, info]) => {
    const count = COMPANIES.filter(c => c.sector === name).length;

    return `
      <div class="sector-card" onclick="filterBySector('${name}')">
        <div class="sector-icon">${info.icon}</div>
        <div class="sector-name">${name}</div>
        <p class="sector-description">${info.description}</p>
        <div class="sector-count"><strong>${count}</strong> companies</div>
      </div>
    `;
  }).join('');

  grid.innerHTML = sectorsHTML;
}

function filterBySector(sector) {
  // Set filter dropdown
  const sectorFilter = document.getElementById('sector-filter');
  if (sectorFilter) {
    sectorFilter.value = sector;
  }

  // Apply filter
  applyFilters();

  // Scroll to companies
  document.getElementById('companies').scrollIntoView({ behavior: 'smooth' });
}

// ─── FUNDING ───
function initFunding() {
  const grid = document.getElementById('funding-grid');
  if (!grid || typeof FUNDING_ROUNDS === 'undefined') return;

  // Sort by date, most recent first
  const sortedFunding = [...FUNDING_ROUNDS]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 20); // Show top 20

  const headerHTML = `
    <div class="funding-row header">
      <div>Company</div>
      <div>Sector</div>
      <div>Amount</div>
      <div>Stage</div>
      <div>Date</div>
    </div>
  `;

  const rowsHTML = sortedFunding.map((round, index) => {
    const company = COMPANIES.find(c => c.name === round.company);
    const sector = company?.sector || 'Unknown';

    return `
      <div class="funding-row"
           onclick="openModal('${round.company.replace(/'/g, "\\'")}')"
           style="animation-delay: ${index * 0.03}s">
        <div class="funding-company">${round.company}</div>
        <div class="funding-sector">${sector}</div>
        <div class="funding-amount">${round.amount}</div>
        <div class="funding-stage">${round.round}</div>
        <div class="funding-date">${formatDate(round.date)}</div>
      </div>
    `;
  }).join('');

  grid.innerHTML = headerHTML + rowsHTML;
}

// ─── SEARCH & FILTERS ───
function initSearch() {
  const searchInput = document.getElementById('company-search');
  if (!searchInput) return;

  searchInput.addEventListener('input', debounce(() => {
    applyFilters();
  }, 200));
}

function initFilters() {
  const sectorFilter = document.getElementById('sector-filter');
  const stageFilter = document.getElementById('stage-filter');
  const sortFilter = document.getElementById('sort-filter');

  [sectorFilter, stageFilter, sortFilter].forEach(filter => {
    if (filter) {
      filter.addEventListener('change', applyFilters);
    }
  });
}

function applyFilters() {
  const searchTerm = document.getElementById('company-search')?.value.toLowerCase() || '';
  const sectorValue = document.getElementById('sector-filter')?.value || 'all';
  const stageValue = document.getElementById('stage-filter')?.value || 'all';
  const sortValue = document.getElementById('sort-filter')?.value || 'name';

  let filtered = [...COMPANIES];

  // Filter by search
  if (searchTerm) {
    filtered = filtered.filter(c => {
      const searchStr = `${c.name} ${c.sector} ${c.location} ${c.description}`.toLowerCase();
      return searchStr.includes(searchTerm);
    });
  }

  // Filter by sector
  if (sectorValue !== 'all') {
    filtered = filtered.filter(c => c.sector === sectorValue);
  }

  // Filter by stage
  if (stageValue !== 'all') {
    filtered = filtered.filter(c => {
      if (!c.fundingStage) return false;
      const stage = c.fundingStage.toLowerCase();
      if (stageValue === 'Series C') {
        return stage.includes('series c') || stage.includes('series d') || stage.includes('series e');
      }
      return stage.includes(stageValue.toLowerCase());
    });
  }

  // Sort
  if (sortValue === 'name') {
    filtered.sort((a, b) => a.name.localeCompare(b.name));
  } else if (sortValue === 'funding') {
    filtered.sort((a, b) => {
      const aVal = parseFunding(a.totalRaised);
      const bVal = parseFunding(b.totalRaised);
      return bVal - aVal;
    });
  } else if (sortValue === 'recent') {
    filtered.sort((a, b) => {
      const aDate = a.addedDate || '2020-01';
      const bDate = b.addedDate || '2020-01';
      return bDate.localeCompare(aDate);
    });
  }

  renderCompanies(filtered);
}

// ─── MODAL ───
function initModal() {
  const overlay = document.getElementById('modal-overlay');
  const closeBtn = document.getElementById('modal-close');

  if (closeBtn) {
    closeBtn.addEventListener('click', closeModal);
  }

  if (overlay) {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        closeModal();
      }
    });
  }

  // Close on escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
    }
  });
}

function openModal(companyName) {
  const company = COMPANIES.find(c => c.name === companyName);
  if (!company) return;

  const sectorInfo = SECTORS[company.sector] || { color: '#6b7280', icon: '📦' };
  const isLeague = isInnovatorsLeague(company.name);

  // Find Innovator 50 rank if applicable
  const leagueEntry = isLeague ? INNOVATOR_50.find(i => i.company === companyName) : null;

  // Find investors
  const investors = typeof VC_FIRMS !== 'undefined'
    ? VC_FIRMS.filter(f => f.portfolioCompanies?.includes(company.name)).map(f => f.shortName || f.name)
    : [];

  const modalBody = document.getElementById('modal-body');
  modalBody.innerHTML = `
    <div class="modal-sector-badge" style="background: ${sectorInfo.color}20; color: ${sectorInfo.color}; border: 1px solid ${sectorInfo.color}40;">
      ${sectorInfo.icon} ${company.sector}
    </div>
    <h2 class="modal-company-name">${company.name}</h2>
    ${company.founder ? `<p class="modal-founder">Founded by ${company.founder}</p>` : ''}
    <p class="modal-location">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
        <circle cx="12" cy="10" r="3"/>
      </svg>
      ${company.location}
    </p>

    ${isLeague && leagueEntry ? `
      <div class="modal-league-badge">
        <span>🏆</span>
        <span>Innovators League — #${leagueEntry.rank} of 50</span>
      </div>
    ` : ''}

    <div class="modal-stats">
      ${company.fundingStage ? `
        <div class="modal-stat">
          <span class="modal-stat-label">Stage</span>
          <span class="modal-stat-value">${company.fundingStage}</span>
        </div>
      ` : ''}
      ${company.totalRaised ? `
        <div class="modal-stat">
          <span class="modal-stat-label">Total Raised</span>
          <span class="modal-stat-value">${company.totalRaised}</span>
        </div>
      ` : ''}
      ${company.valuation ? `
        <div class="modal-stat">
          <span class="modal-stat-label">Valuation</span>
          <span class="modal-stat-value">${company.valuation}</span>
        </div>
      ` : ''}
    </div>

    <p class="modal-description">${company.description}</p>

    ${company.insight ? `
      <div class="modal-insight">
        <h4>💡 Stephen's Take</h4>
        <p>${company.insight}</p>
      </div>
    ` : ''}

    ${company.thesis && company.thesis.bull ? `
      <div class="modal-thesis">
        <div class="thesis-item bull">
          <h4>📈 Bull Case</h4>
          <p>${company.thesis.bull}</p>
        </div>
        ${company.thesis.bear ? `
          <div class="thesis-item bear">
            <h4>📉 Bear Case</h4>
            <p>${company.thesis.bear}</p>
          </div>
        ` : ''}
      </div>
    ` : ''}

    ${company.competitors && company.competitors.length > 0 ? `
      <div class="modal-competitors">
        <h4>⚔️ Competitors</h4>
        <div class="competitor-chips">
          ${company.competitors.map(c => `<span class="competitor-chip" onclick="openModal('${c.replace(/'/g, "\\'")}')">${c}</span>`).join('')}
        </div>
      </div>
    ` : ''}

    ${company.tags && company.tags.length > 0 ? `
      <div class="modal-tags">
        ${company.tags.map(t => `<span class="tag">${t}</span>`).join('')}
      </div>
    ` : ''}

    ${investors.length > 0 ? `
      <div class="modal-investors">
        <h4>💰 Investors</h4>
        <div class="investor-chips">
          ${investors.map(i => `<span class="investor-chip">${i}</span>`).join('')}
        </div>
      </div>
    ` : ''}

    ${company.recentEvent ? `
      <div class="modal-recent-event">
        <span class="event-type">${getEventIcon(company.recentEvent.type)} ${company.recentEvent.type.toUpperCase()}</span>
        <span class="event-text">${company.recentEvent.text}</span>
        ${company.recentEvent.date ? `<span class="event-date">${company.recentEvent.date}</span>` : ''}
      </div>
    ` : ''}
  `;

  document.getElementById('modal-overlay').classList.add('active');
  document.body.style.overflow = 'hidden';
}

function getEventIcon(type) {
  const icons = {
    funding: '💰',
    valuation: '📈',
    partnership: '🤝',
    contract: '📜',
    launch: '🚀',
    acquisition: '🎯',
    ipo: '🔔'
  };
  return icons[type] || '📢';
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('active');
  document.body.style.overflow = '';
}

// ─── MOBILE MENU ───
function initMobileMenu() {
  const menuBtn = document.querySelector('.mobile-menu-btn');
  const navLinks = document.querySelector('.nav-links');

  if (menuBtn && navLinks) {
    menuBtn.addEventListener('click', () => {
      navLinks.classList.toggle('active');
    });
  }
}

// ─── UTILITIES ───
function isInnovatorsLeague(companyName) {
  if (typeof INNOVATOR_50 === 'undefined') return false;
  return INNOVATOR_50.some(i => i.company === companyName);
}

function truncate(str, length) {
  if (!str) return '';
  return str.length > length ? str.substring(0, length) + '...' : str;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function parseFunding(fundingStr) {
  if (!fundingStr) return 0;
  const match = fundingStr.match(/([\d.]+)\s*(B|M|K)?/i);
  if (!match) return 0;
  let val = parseFloat(match[1]);
  const unit = (match[2] || '').toUpperCase();
  if (unit === 'B') val *= 1000;
  else if (unit === 'K') val *= 0.001;
  return val;
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

// ─── CUSTOM MAP MARKER STYLES ───
const markerStyle = document.createElement('style');
markerStyle.textContent = `
  .custom-marker {
    background: none !important;
    border: none !important;
  }

  .map-marker {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.4);
    border: 2px solid rgba(255, 255, 255, 0.3);
    transition: transform 0.2s;
  }

  .map-marker:hover {
    transform: scale(1.2);
  }

  .custom-popup .leaflet-popup-content-wrapper {
    background: #151517;
    border: 1px solid #27272a;
    border-radius: 12px;
  }

  .custom-popup .leaflet-popup-tip {
    background: #151517;
  }
`;
document.head.appendChild(markerStyle);
