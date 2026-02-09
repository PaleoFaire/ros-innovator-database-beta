/* ═══════════════════════════════════════════════════════════════════════════
   INNOVATORS LEAGUE — DEDICATED JAVASCRIPT
   Renders the Top 50 rankings
   ═══════════════════════════════════════════════════════════════════════════ */

document.addEventListener('DOMContentLoaded', () => {
  initLeagueRankings();
  initLeagueFilters();
});

function initLeagueRankings() {
  if (typeof INNOVATOR_50 === 'undefined') {
    console.error('INNOVATOR_50 data not loaded');
    return;
  }

  renderLeagueRankings(INNOVATOR_50);

  // Populate sector filter
  const sectorFilter = document.getElementById('league-sector-filter');
  if (sectorFilter) {
    const sectors = [...new Set(INNOVATOR_50.map(c => c.category))].sort();
    sectors.forEach(sector => {
      const opt = document.createElement('option');
      opt.value = sector;
      opt.textContent = sector;
      sectorFilter.appendChild(opt);
    });
  }
}

function initLeagueFilters() {
  const sectorFilter = document.getElementById('league-sector-filter');
  if (sectorFilter) {
    sectorFilter.addEventListener('change', (e) => {
      const sector = e.target.value;
      const filtered = sector === 'all'
        ? INNOVATOR_50
        : INNOVATOR_50.filter(c => c.category === sector);
      renderLeagueRankings(filtered);
    });
  }
}

function renderLeagueRankings(companies) {
  const grid = document.getElementById('rankings-grid');
  if (!grid) return;

  const cardsHTML = companies.map((item, index) => {
    const company = typeof COMPANIES !== 'undefined'
      ? COMPANIES.find(c => c.name === item.company)
      : null;

    const sectorInfo = typeof SECTORS !== 'undefined'
      ? SECTORS[item.category] || { icon: '📦', color: '#6b7280' }
      : { icon: '📦', color: '#6b7280' };

    const isTop3 = item.rank <= 3;
    const medal = item.rank === 1 ? '🥇' : item.rank === 2 ? '🥈' : item.rank === 3 ? '🥉' : '';

    // Movement badge
    let movementBadge = '';
    if (item.yoyChange === 'new') {
      movementBadge = '<span class="league-badge movement new">NEW</span>';
    } else if (item.yoyChange === 'up') {
      movementBadge = '<span class="league-badge movement">↑</span>';
    } else if (item.yoyChange === 'down') {
      movementBadge = '<span class="league-badge movement down">↓</span>';
    }

    // Valuation
    const valuation = company?.valuation || '';

    // Highlights (show first 2)
    const highlights = item.highlights?.slice(0, 2) || [];

    return `
      <div class="league-card ${isTop3 ? 'top-3' : ''}"
           onclick="openModal('${item.company.replace(/'/g, "\\'")}')"
           style="animation-delay: ${index * 0.03}s">
        <div class="league-rank">
          <span class="rank-number">#${item.rank}</span>
          ${medal ? `<span class="rank-medal">${medal}</span>` : ''}
        </div>
        <div class="league-info">
          <div class="league-company-name">${item.company}</div>
          <div class="league-sector">${sectorInfo.icon} ${item.category}</div>
          ${highlights.length > 0 ? `
            <div class="league-highlights">
              ${highlights.map(h => `<span class="league-highlight">${truncateHighlight(h)}</span>`).join('')}
            </div>
          ` : ''}
        </div>
        <div class="league-badges">
          ${valuation ? `<span class="league-badge valuation">${valuation}</span>` : ''}
          ${movementBadge}
        </div>
      </div>
    `;
  }).join('');

  grid.innerHTML = cardsHTML;
}

function truncateHighlight(text) {
  if (!text) return '';
  const maxLength = 60;
  return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}
